//! Tray-only Nepsis timer.
//!
//! The menu is a small always-on-top window with no taskbar button. The timer
//! itself lives in `nepsis-timer-core` and keeps running while the menu is
//! hidden. Nothing in this process sends analytics or opens a connection of
//! its own; "Άνοιξε το site" only asks the operating system to open a browser.

use std::sync::{Condvar, Mutex, MutexGuard};
use std::time::{Duration, Instant};

use nepsis_timer_core::{
    append_session, load_settings, now_ms, place_popup, read_sessions, save_settings,
    today_summary, PhaseKind, SessionRecord, Settings, Timer, TimerError, TodaySummary, WaitHint,
};
use tauri::image::Image;
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{
    AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, Position, Size, State,
    WebviewWindow, WindowEvent,
};
use tauri_plugin_autostart::ManagerExt as AutostartExt;
use tauri_plugin_notification::NotificationExt;

const TRAY_ID: &str = "nepsis";
const MENU_LABEL: &str = "menu";
const TRAY_IDLE: &[u8] = include_bytes!("../icons/tray-idle.png");
const TRAY_ACTIVE: &[u8] = include_bytes!("../icons/tray-active.png");

struct AppState {
    timer: Mutex<Timer>,
    settings: Mutex<Settings>,
    sessions_path: std::path::PathBuf,
    settings_path: std::path::PathBuf,
    wake: Condvar,
    ignore_blur_until: Mutex<Instant>,
    hidden_on_blur_at: Mutex<Option<Instant>>,
    icon_active: Mutex<bool>,
}

#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct TimerView {
    phase: &'static str,
    label: String,
    remaining_ms: i64,
    duration_ms: i64,
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|error| error.into_inner())
}

fn copy(key: &str) -> String {
    let catalog: serde_json::Value =
        serde_json::from_str(include_str!("../../ui/strings.json")).expect("strings.json");
    catalog["el"][key]
        .as_str()
        .unwrap_or(if key == "finished" {
            "Τελείωσε η συνεδρία σου. Καλή δουλειά."
        } else {
            "Nepsis"
        })
        .to_string()
}

fn snapshot(timer: &Timer, now: i64) -> TimerView {
    let phase = match timer.phase_kind() {
        PhaseKind::Idle => "idle",
        PhaseKind::Running => "running",
        PhaseKind::Paused => "paused",
    };
    TimerView {
        phase,
        label: timer.tray_label(now).unwrap_or_default(),
        remaining_ms: timer.remaining_ms(now),
        duration_ms: timer.planned_ms(),
    }
}

fn present(app: &AppHandle, view: &TimerView) {
    let active = view.phase != "idle";
    if let Some(state) = app.try_state::<AppState>() {
        let mut shown = lock(&state.icon_active);
        let changed = *shown != active;
        *shown = active;
        drop(shown);
        if let Some(tray) = app.tray_by_id(TRAY_ID) {
            let tip = if view.label.is_empty() {
                None
            } else {
                Some(view.label.as_str())
            };
            let _ = tray.set_tooltip(tip);
            // Windows ignores the title. macOS and some Linux panels show it
            // beside the icon, which is the "where supported" path.
            let _ = tray.set_title(tip);
            if changed {
                let bytes: &[u8] = if active { TRAY_ACTIVE } else { TRAY_IDLE };
                if let Ok(icon) = Image::from_bytes(bytes) {
                    let _ = tray.set_icon(Some(icon));
                }
            }
        }
    }
    for label in [MENU_LABEL, "compact", "guide"] {
        if let Some(window) = app.get_webview_window(label) {
            let _ = window.emit("timer-state", view);
        }
    }
}

fn commit_session(app: &AppHandle, record: &SessionRecord, announce: bool) {
    let Some(state) = app.try_state::<AppState>() else {
        return;
    };
    if let Err(error) = append_session(&state.sessions_path, record) {
        eprintln!("session log: {error}");
    }
    if !announce {
        return;
    }
    if record.completed {
        let settings = lock(&state.settings).clone();
        if settings.notification {
            notify(app);
        }
        if settings.sound {
            play_chime();
        }
        let _ = app.emit("timer-notice", "finished");
    } else {
        let _ = app.emit("timer-notice", "stoppedEarly");
    }
}

fn notify(app: &AppHandle) {
    let _ = app
        .notification()
        .builder()
        .title(copy("title"))
        .body(copy("finished"))
        .show();
}

fn play_chime() {
    #[cfg(windows)]
    {
        std::thread::spawn(|| unsafe {
            // Opt-in only. Beep blocks, so it runs off the timer thread.
            Beep(523, 140);
            Beep(659, 180);
        });
    }
}

#[cfg(windows)]
#[link(name = "kernel32")]
extern "system" {
    fn Beep(frequency: u32, duration: u32) -> i32;
}

fn publish(app: &AppHandle, view: &TimerView) {
    if let Some(state) = app.try_state::<AppState>() {
        state.wake.notify_one();
    }
    present(app, view);
}

fn physical_point(position: Position, scale: f64) -> (i32, i32) {
    match position {
        Position::Physical(point) => (point.x, point.y),
        Position::Logical(point) => (
            (point.x * scale).round() as i32,
            (point.y * scale).round() as i32,
        ),
    }
}

fn physical_size(size: Size, scale: f64) -> (i32, i32) {
    match size {
        Size::Physical(size) => (size.width as i32, size.height as i32),
        Size::Logical(size) => (
            (size.width * scale).round() as i32,
            (size.height * scale).round() as i32,
        ),
    }
}

fn place_menu(app: &AppHandle, window: &WebviewWindow, anchor: Option<tauri::Rect>) {
    let anchor = anchor.or_else(|| {
        app.tray_by_id(TRAY_ID)
            .and_then(|tray| tray.rect().ok().flatten())
    });
    let Some(anchor) = anchor else {
        return;
    };
    let scale = window.scale_factor().unwrap_or(1.0);
    let (anchor_x, anchor_y) = physical_point(anchor.position, scale);
    let (anchor_w, anchor_h) = physical_size(anchor.size, scale);
    let Ok(monitors) = window.available_monitors() else {
        return;
    };
    // The tray icon sits in the taskbar, outside the work area, so match the
    // full monitor rectangle and then clamp the menu to the work area.
    let monitor = monitors.into_iter().find(|monitor| {
        let origin = monitor.position();
        let size = monitor.size();
        anchor_x >= origin.x
            && anchor_y >= origin.y
            && anchor_x < origin.x + size.width as i32
            && anchor_y < origin.y + size.height as i32
    });
    let Some(monitor) = monitor.or_else(|| window.primary_monitor().ok().flatten()) else {
        return;
    };
    let monitor_scale = monitor.scale_factor();
    let area = monitor.work_area();
    let work_x = area.position.x;
    let work_y = area.position.y;
    let work_w = area.size.width as i32;
    let work_h = area.size.height as i32;
    let (popup_w, popup_h) = window
        .outer_size()
        .map(|size| (size.width as i32, size.height as i32))
        .unwrap_or((
            (280.0 * monitor_scale).round() as i32,
            (360.0 * monitor_scale).round() as i32,
        ));
    let place = place_popup(
        anchor_x,
        anchor_y,
        anchor_w,
        anchor_h,
        popup_w.max(1),
        popup_h.max(1),
        work_x,
        work_y,
        work_w.max(1),
        work_h.max(1),
    );
    let _ = window.set_position(PhysicalPosition::new(place.x, place.y));
}

fn show_menu(app: &AppHandle, anchor: Option<tauri::Rect>) {
    let Some(window) = app.get_webview_window(MENU_LABEL) else {
        return;
    };
    if let Some(state) = app.try_state::<AppState>() {
        *lock(&state.ignore_blur_until) = Instant::now() + Duration::from_millis(350);
    }
    place_menu(app, &window, anchor);
    let _ = window.show();
    let _ = window.set_focus();
    if let Some(state) = app.try_state::<AppState>() {
        let timer = lock(&state.timer);
        let view = snapshot(&timer, now_ms());
        drop(timer);
        let _ = window.emit("timer-state", &view);
    }
}

fn toggle_menu(app: &AppHandle, anchor: Option<tauri::Rect>) {
    let Some(window) = app.get_webview_window(MENU_LABEL) else {
        return;
    };
    if window.is_visible().unwrap_or(false) {
        let _ = window.hide();
        return;
    }
    if let Some(state) = app.try_state::<AppState>() {
        if let Some(hidden_at) = *lock(&state.hidden_on_blur_at) {
            if hidden_at.elapsed() < Duration::from_millis(280) {
                *lock(&state.hidden_on_blur_at) = None;
                return;
            }
        }
    }
    show_menu(app, anchor);
}

fn spawn_engine(app: AppHandle) {
    std::thread::Builder::new()
        .name("nepsis-timer".into())
        .spawn(move || engine_loop(app))
        .expect("timer thread");
}

fn engine_loop(app: AppHandle) {
    loop {
        let now = now_ms();
        let state = app.state::<AppState>();
        let mut timer = lock(&state.timer);
        if let Some(record) = timer.poll(now) {
            let view = snapshot(&timer, now);
            drop(timer);
            commit_session(&app, &record, true);
            publish(&app, &view);
            continue;
        }
        let view = snapshot(&timer, now);
        drop(timer);
        present(&app, &view);

        let state = app.state::<AppState>();
        let guard = lock(&state.timer);
        // Re-read under the lock so a click that landed while we updated the
        // tray cannot be missed, and so idle/paused time is a real wait.
        let hint = guard.wait_hint(now_ms());
        match hint {
            WaitHint::Park => {
                let _guard = state
                    .wake
                    .wait(guard)
                    .unwrap_or_else(|error| error.into_inner());
            }
            WaitHint::Timeout(duration) => {
                let (_guard, _) = state
                    .wake
                    .wait_timeout(guard, duration)
                    .unwrap_or_else(|error| error.into_inner());
            }
        }
    }
}

fn apply_autostart(app: &AppHandle, settings: &Settings) -> Result<(), String> {
    let autostart = app.autolaunch();
    if settings.autostart {
        autostart.enable().map_err(|error| error.to_string())
    } else {
        autostart.disable().map_err(|error| error.to_string())
    }
}

#[tauri::command]
fn timer_state(state: State<'_, AppState>) -> TimerView {
    let timer = lock(&state.timer);
    snapshot(&timer, now_ms())
}

#[tauri::command]
fn start_timer(
    app: AppHandle,
    state: State<'_, AppState>,
    minutes: u32,
) -> Result<TimerView, String> {
    let now = now_ms();
    let mut timer = lock(&state.timer);
    let previous = timer
        .start(minutes, now)
        .map_err(|error: TimerError| match error {
            TimerError::MinutesOutOfRange => copy("minutesInvalid"),
        })?;
    let view = snapshot(&timer, now);
    drop(timer);
    if let Some(previous) = previous {
        // Replacing a running session keeps the log, without the "you stopped" line,
        // because the person just started another one. A session that had already
        // ended still gets its completion notice.
        commit_session(&app, &previous, previous.completed);
    }
    remember_choice(&state, minutes);
    publish(&app, &view);
    Ok(view)
}

fn remember_choice(state: &AppState, minutes: u32) {
    let mut settings = lock(&state.settings);
    settings.last_minutes = Some(minutes);
    if !matches!(minutes, 5 | 15 | 25 | 45) {
        settings.last_custom_minutes = Some(minutes);
    }
    let _ = save_settings(&state.settings_path, &settings);
}

#[tauri::command]
fn pause_timer(app: AppHandle, state: State<'_, AppState>) -> Result<TimerView, String> {
    let now = now_ms();
    let mut timer = lock(&state.timer);
    if !timer.pause(now) {
        if let Some(record) = timer.poll(now) {
            let view = snapshot(&timer, now);
            drop(timer);
            commit_session(&app, &record, true);
            publish(&app, &view);
            return Ok(view);
        }
    }
    let view = snapshot(&timer, now);
    drop(timer);
    publish(&app, &view);
    Ok(view)
}

#[tauri::command]
fn resume_timer(app: AppHandle, state: State<'_, AppState>) -> Result<TimerView, String> {
    let now = now_ms();
    let mut timer = lock(&state.timer);
    timer.resume(now);
    let view = snapshot(&timer, now);
    drop(timer);
    publish(&app, &view);
    Ok(view)
}

#[tauri::command]
fn stop_timer(app: AppHandle, state: State<'_, AppState>) -> Result<TimerView, String> {
    let now = now_ms();
    let mut timer = lock(&state.timer);
    let record = timer.stop(now);
    let view = snapshot(&timer, now);
    drop(timer);
    if let Some(record) = record {
        commit_session(&app, &record, true);
    }
    publish(&app, &view);
    Ok(view)
}

#[tauri::command]
fn hide_menu(app: AppHandle) {
    if let Some(window) = app.get_webview_window(MENU_LABEL) {
        let _ = window.hide();
    }
}

#[tauri::command]
fn quit_app(app: AppHandle) {
    app.exit(0);
}

#[tauri::command]
fn get_settings(state: State<'_, AppState>) -> Settings {
    lock(&state.settings).clone()
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct SettingsPatch {
    sound: bool,
    notification: bool,
    autostart: bool,
}

#[tauri::command]
fn set_settings(
    app: AppHandle,
    state: State<'_, AppState>,
    settings: SettingsPatch,
) -> Result<Settings, String> {
    let mut stored = lock(&state.settings).clone();
    stored.sound = settings.sound;
    stored.notification = settings.notification;
    stored.autostart = settings.autostart;
    apply_autostart(&app, &stored)?;
    save_settings(&state.settings_path, &stored).map_err(|error| error.to_string())?;
    *lock(&state.settings) = stored.clone();
    Ok(stored)
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct MenuModel {
    settings: Settings,
    durations: Vec<u32>,
}

#[tauri::command]
fn menu_model(state: State<'_, AppState>) -> MenuModel {
    let settings = lock(&state.settings).clone();
    MenuModel {
        durations: nepsis_timer_core::ordered_durations(settings.last_minutes),
        settings,
    }
}

#[tauri::command]
fn today_totals(state: State<'_, AppState>, offset_east_minutes: i32) -> TodaySummary {
    let sessions = read_sessions(&state.sessions_path);
    today_summary(&sessions, now_ms(), offset_east_minutes)
}

#[tauri::command]
fn finish_guide(app: AppHandle, state: State<'_, AppState>, autostart: bool) -> Settings {
    let mut settings = lock(&state.settings).clone();
    settings.guide_seen = true;
    settings.autostart = autostart;
    if let Err(error) = apply_autostart(&app, &settings) {
        eprintln!("autostart: {error}");
    }
    let _ = save_settings(&state.settings_path, &settings);
    *lock(&state.settings) = settings.clone();
    if let Some(window) = app.get_webview_window("guide") {
        let _ = window.hide();
    }
    settings
}

#[tauri::command]
fn fit_menu(window: tauri::WebviewWindow, height: f64) {
    if window.label() != MENU_LABEL {
        return;
    }
    let height = height.clamp(300.0, 720.0);
    let _ = window.set_size(LogicalSize::new(280.0, height));
}

#[tauri::command]
fn set_compact(app: AppHandle, open: bool) {
    if let Some(window) = app.get_webview_window("compact") {
        if open {
            let _ = window.show();
            let _ = window.set_focus();
        } else {
            let _ = window.hide();
        }
    }
}

fn install_tray(app: &tauri::App) -> tauri::Result<()> {
    let icon = Image::from_bytes(TRAY_IDLE)?;
    let _tray = TrayIconBuilder::with_id(TRAY_ID)
        .icon(icon)
        .show_menu_on_left_click(false)
        .on_tray_icon_event(|tray, event| {
            let anchor = match event {
                TrayIconEvent::Click {
                    button: MouseButton::Left | MouseButton::Right,
                    button_state: MouseButtonState::Up,
                    rect,
                    ..
                } => Some(rect),
                _ => None,
            };
            if let Some(rect) = anchor {
                toggle_menu(tray.app_handle(), Some(rect));
            }
        })
        .build(app)?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default();
    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_menu(app, None);
        }));
    }
    builder
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .plugin(tauri_plugin_opener::init())
        .on_window_event(|window, event| match event {
            WindowEvent::CloseRequested { api, .. } => {
                api.prevent_close();
                if window.label() == "guide" {
                    if let Some(state) = window.try_state::<AppState>() {
                        let mut settings = lock(&state.settings).clone();
                        settings.guide_seen = true;
                        let _ = save_settings(&state.settings_path, &settings);
                        *lock(&state.settings) = settings;
                    }
                }
                let _ = window.hide();
            }
            WindowEvent::Focused(false) if window.label() == MENU_LABEL => {
                let Some(state) = window.try_state::<AppState>() else {
                    return;
                };
                if Instant::now() < *lock(&state.ignore_blur_until) {
                    return;
                }
                let _ = window.hide();
                *lock(&state.hidden_on_blur_at) = Some(Instant::now());
            }
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![
            timer_state,
            start_timer,
            pause_timer,
            resume_timer,
            stop_timer,
            hide_menu,
            quit_app,
            get_settings,
            set_settings,
            menu_model,
            today_totals,
            finish_guide,
            set_compact,
            fit_menu
        ])
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            let settings_path = dir.join("settings.json");
            let settings = load_settings(&settings_path);
            app.manage(AppState {
                timer: Mutex::new(Timer::new()),
                settings: Mutex::new(settings.clone()),
                sessions_path: dir.join("sessions.json"),
                settings_path,
                wake: Condvar::new(),
                ignore_blur_until: Mutex::new(Instant::now()),
                hidden_on_blur_at: Mutex::new(None),
                icon_active: Mutex::new(false),
            });
            install_tray(app)?;
            if let Some(window) = app.get_webview_window(MENU_LABEL) {
                let _ = window.hide();
            }
            if let Some(window) = app.get_webview_window("compact") {
                let _ = window.hide();
            }
            if let Err(error) = apply_autostart(app.handle(), &settings) {
                eprintln!("autostart: {error}");
            }
            if !settings.guide_seen {
                if let Some(guide) = app.get_webview_window("guide") {
                    let _ = guide.center();
                    let _ = guide.show();
                    let _ = guide.set_focus();
                }
            } else if let Some(guide) = app.get_webview_window("guide") {
                let _ = guide.hide();
            }
            // Clear the placeholder tooltip once the idle state is presented.
            spawn_engine(app.handle().clone());
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("failed to build Nepsis Timer")
        .run(|_app, event| {
            if let tauri::RunEvent::ExitRequested { code, api, .. } = event {
                // Closing the menu must not quit the tray app. Έξοδος calls exit(0).
                if code.is_none() {
                    api.prevent_exit();
                }
            }
        });
}
