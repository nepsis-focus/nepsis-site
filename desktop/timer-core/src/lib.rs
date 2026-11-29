//! Wall-clock focus timer.
//!
//! Remaining time is always `ends_at - now`. A sleep or wake that moves the
//! system clock therefore changes the remaining time on the next read, with no
//! accumulated tick count to drift. While the timer is idle or paused there is
//! nothing to poll: [`Timer::wait_hint`] is [`WaitHint::Park`].

use std::path::Path;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use time::format_description::well_known::Rfc3339;
use time::{OffsetDateTime, UtcOffset};

pub const SITE_URL: &str = "https://nepsis-focus.github.io/nepsis-site/";
pub const PRESET_MINUTES: [u32; 4] = [5, 15, 25, 45];
pub const MIN_MINUTES: u32 = 1;
pub const MAX_MINUTES: u32 = 180;
const PAUSE_MARK: &str = "⏸";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TimerError {
    MinutesOutOfRange,
}

impl std::fmt::Display for TimerError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            TimerError::MinutesOutOfRange => {
                write!(f, "minutes must be from {MIN_MINUTES} to {MAX_MINUTES}")
            }
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PhaseKind {
    Idle,
    Running,
    Paused,
}

/// What the tray loop should do. Park means block until the state changes,
/// so an idle app does not wake on a timer.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum WaitHint {
    Park,
    Timeout(Duration),
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SessionRecord {
    pub started_at_ms: i64,
    pub minutes: u32,
    pub completed: bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
enum Phase {
    Idle,
    Running {
        started_at_ms: i64,
        ends_at_ms: i64,
        duration_ms: i64,
    },
    Paused {
        started_at_ms: i64,
        remaining_ms: i64,
        duration_ms: i64,
    },
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Timer {
    phase: Phase,
}

impl Default for Timer {
    fn default() -> Self {
        Self::new()
    }
}

impl Timer {
    pub fn new() -> Self {
        Self { phase: Phase::Idle }
    }

    pub fn phase_kind(&self) -> PhaseKind {
        match self.phase {
            Phase::Idle => PhaseKind::Idle,
            Phase::Running { .. } => PhaseKind::Running,
            Phase::Paused { .. } => PhaseKind::Paused,
        }
    }

    /// Starts a session. A session already in progress is closed first.
    /// An out-of-range value leaves the current session untouched.
    pub fn start(
        &mut self,
        minutes: u32,
        now_ms: i64,
    ) -> Result<Option<SessionRecord>, TimerError> {
        if !(MIN_MINUTES..=MAX_MINUTES).contains(&minutes) {
            return Err(TimerError::MinutesOutOfRange);
        }
        let previous = self.stop(now_ms);
        let duration_ms = (minutes as i64).saturating_mul(60_000);
        self.phase = Phase::Running {
            started_at_ms: now_ms,
            ends_at_ms: now_ms.saturating_add(duration_ms),
            duration_ms,
        };
        Ok(previous)
    }

    /// Freezes the remaining time. Returns false when nothing is running,
    /// including when the end has already been reached (call [`Timer::poll`]).
    pub fn pause(&mut self, now_ms: i64) -> bool {
        let Phase::Running {
            started_at_ms,
            ends_at_ms,
            duration_ms,
        } = self.phase
        else {
            return false;
        };
        if now_ms >= ends_at_ms {
            return false;
        }
        self.phase = Phase::Paused {
            started_at_ms,
            remaining_ms: ends_at_ms.saturating_sub(now_ms),
            duration_ms,
        };
        true
    }

    /// Continues from the frozen remaining time, using `now_ms` as the new start
    /// of that remainder. Time spent paused is not counted.
    pub fn resume(&mut self, now_ms: i64) -> bool {
        let Phase::Paused {
            started_at_ms,
            remaining_ms,
            duration_ms,
        } = self.phase
        else {
            return false;
        };
        self.phase = Phase::Running {
            started_at_ms,
            ends_at_ms: now_ms.saturating_add(remaining_ms),
            duration_ms,
        };
        true
    }

    /// Closes the session, if one exists. Reaching the end counts as completed
    /// with the planned minutes. Stopping earlier records whole focus minutes
    /// already spent (pauses are not included) and `completed: false`.
    pub fn stop(&mut self, now_ms: i64) -> Option<SessionRecord> {
        let record = self.session_at(now_ms);
        if record.is_some() {
            self.phase = Phase::Idle;
        }
        record
    }

    /// Completes a running session whose end is now or in the past.
    pub fn poll(&mut self, now_ms: i64) -> Option<SessionRecord> {
        match self.phase {
            Phase::Running { ends_at_ms, .. } if now_ms >= ends_at_ms => self.stop(now_ms),
            _ => None,
        }
    }

    pub fn planned_ms(&self) -> i64 {
        match self.phase {
            Phase::Idle => 0,
            Phase::Running { duration_ms, .. } | Phase::Paused { duration_ms, .. } => duration_ms,
        }
    }

    pub fn remaining_ms(&self, now_ms: i64) -> i64 {
        match self.phase {
            Phase::Idle => 0,
            Phase::Running {
                ends_at_ms,
                duration_ms,
                ..
            } => ends_at_ms.saturating_sub(now_ms).min(duration_ms),
            Phase::Paused { remaining_ms, .. } => remaining_ms.max(0),
        }
    }

    /// Tray text. Idle is `None` (icon only). Pause is `⏸ 18:42`.
    pub fn tray_label(&self, now_ms: i64) -> Option<String> {
        match self.phase_kind() {
            PhaseKind::Idle => None,
            PhaseKind::Running => Some(format_remaining(self.remaining_ms(now_ms))),
            PhaseKind::Paused => Some(format!(
                "{PAUSE_MARK} {}",
                format_remaining(self.remaining_ms(now_ms))
            )),
        }
    }

    pub fn wait_hint(&self, now_ms: i64) -> WaitHint {
        match self.phase {
            Phase::Idle | Phase::Paused { .. } => WaitHint::Park,
            Phase::Running { .. } => {
                let remaining = self.remaining_ms(now_ms);
                let millis = if remaining <= 0 {
                    0
                } else {
                    remaining.min(1_000) as u64
                };
                WaitHint::Timeout(Duration::from_millis(millis))
            }
        }
    }

    fn session_at(&self, now_ms: i64) -> Option<SessionRecord> {
        match self.phase {
            Phase::Idle => None,
            Phase::Running {
                started_at_ms,
                ends_at_ms,
                duration_ms,
            } => {
                if now_ms >= ends_at_ms {
                    Some(SessionRecord {
                        started_at_ms,
                        minutes: whole_minutes(duration_ms),
                        completed: true,
                    })
                } else {
                    let elapsed = duration_ms.saturating_sub(ends_at_ms.saturating_sub(now_ms));
                    Some(SessionRecord {
                        started_at_ms,
                        minutes: whole_minutes(elapsed),
                        completed: false,
                    })
                }
            }
            Phase::Paused {
                started_at_ms,
                remaining_ms,
                duration_ms,
            } => Some(SessionRecord {
                started_at_ms,
                minutes: whole_minutes(duration_ms.saturating_sub(remaining_ms.max(0))),
                completed: false,
            }),
        }
    }
}

pub fn format_remaining(ms: i64) -> String {
    let total_seconds = (ms.max(0) / 1_000) as u64;
    let minutes = total_seconds / 60;
    let seconds = total_seconds % 60;
    format!("{minutes}:{seconds:02}")
}

fn whole_minutes(ms: i64) -> u32 {
    ms.max(0).div_euclid(60_000) as u32
}

pub fn now_ms() -> i64 {
    use std::time::{SystemTime, UNIX_EPOCH};
    match SystemTime::now().duration_since(UNIX_EPOCH) {
        Ok(duration) => i64::try_from(duration.as_millis()).unwrap_or(i64::MAX),
        Err(_) => 0,
    }
}

pub fn format_started_at(ms: i64) -> String {
    let nanos = i128::from(ms.max(0)).saturating_mul(1_000_000);
    let Ok(moment) = OffsetDateTime::from_unix_timestamp_nanos(nanos) else {
        return "1970-01-01T00:00:00Z".to_string();
    };
    moment
        .format(&Rfc3339)
        .unwrap_or_else(|_| "1970-01-01T00:00:00Z".to_string())
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StoredSession {
    pub started_at: String,
    pub minutes: u32,
    pub completed: bool,
}

impl StoredSession {
    pub fn from_record(record: &SessionRecord) -> Self {
        Self {
            started_at: format_started_at(record.started_at_ms),
            minutes: record.minutes,
            completed: record.completed,
        }
    }
}

/// Appends one session. A missing file is created. A file that is not a JSON
/// array is replaced by a new array containing this session, so one bad write
/// cannot block later sessions.
pub fn append_session(path: &Path, record: &SessionRecord) -> std::io::Result<()> {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)?;
        }
    }
    let mut sessions = match std::fs::read(path) {
        Ok(bytes) => serde_json::from_slice::<Vec<StoredSession>>(&bytes).unwrap_or_default(),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Vec::new(),
        Err(error) => return Err(error),
    };
    sessions.push(StoredSession::from_record(record));
    let mut json = serde_json::to_vec_pretty(&sessions).map_err(invalid_data)?;
    json.push(b'\n');
    std::fs::write(path, json)
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    #[serde(default)]
    pub sound: bool,
    #[serde(default = "default_true")]
    pub notification: bool,
    #[serde(default = "default_true")]
    pub autostart: bool,
    #[serde(default)]
    pub guide_seen: bool,
    #[serde(default)]
    pub last_minutes: Option<u32>,
    #[serde(default)]
    pub last_custom_minutes: Option<u32>,
}

fn default_true() -> bool {
    true
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            sound: false,
            notification: true,
            autostart: true,
            guide_seen: false,
            last_minutes: None,
            last_custom_minutes: None,
        }
    }
}

/// The last chosen preset is offered first. A custom length does not reorder the presets.
pub fn ordered_durations(last_minutes: Option<u32>) -> Vec<u32> {
    let mut durations = PRESET_MINUTES.to_vec();
    if let Some(last) = last_minutes {
        if let Some(index) = durations.iter().position(|value| *value == last) {
            let chosen = durations.remove(index);
            durations.insert(0, chosen);
        }
    }
    durations
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TodaySummary {
    pub sessions: u32,
    pub minutes: u32,
}

pub fn read_sessions(path: &Path) -> Vec<StoredSession> {
    let Ok(bytes) = std::fs::read(path) else {
        return Vec::new();
    };
    serde_json::from_slice(&bytes).unwrap_or_default()
}

/// Sessions whose start falls on the same local day as `now_ms`.
/// `offset_east_minutes` is minutes ahead of UTC, for example 120 in Athens winter.
pub fn today_summary(
    sessions: &[StoredSession],
    now_ms: i64,
    offset_east_minutes: i32,
) -> TodaySummary {
    let Some(offset) = east_offset(offset_east_minutes) else {
        return TodaySummary {
            sessions: 0,
            minutes: 0,
        };
    };
    let Some(today) = local_date_from_ms(now_ms, offset) else {
        return TodaySummary {
            sessions: 0,
            minutes: 0,
        };
    };
    let mut count = 0;
    let mut minutes = 0;
    for session in sessions {
        let Ok(moment) = OffsetDateTime::parse(&session.started_at, &Rfc3339) else {
            continue;
        };
        if moment.to_offset(offset).date() == today {
            count += 1;
            minutes += session.minutes;
        }
    }
    TodaySummary {
        sessions: count,
        minutes,
    }
}

fn east_offset(offset_east_minutes: i32) -> Option<UtcOffset> {
    UtcOffset::from_whole_seconds(offset_east_minutes.saturating_mul(60)).ok()
}

fn local_date_from_ms(ms: i64, offset: UtcOffset) -> Option<time::Date> {
    let moment =
        OffsetDateTime::from_unix_timestamp_nanos(i128::from(ms.max(0)) * 1_000_000).ok()?;
    Some(moment.to_offset(offset).date())
}

pub fn load_settings(path: &Path) -> Settings {
    let Ok(bytes) = std::fs::read(path) else {
        return Settings::default();
    };
    serde_json::from_slice(&bytes).unwrap_or_default()
}

pub fn save_settings(path: &Path, settings: &Settings) -> std::io::Result<()> {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)?;
        }
    }
    let mut json = serde_json::to_vec_pretty(settings).map_err(invalid_data)?;
    json.push(b'\n');
    std::fs::write(path, json)
}

fn invalid_data(error: serde_json::Error) -> std::io::Error {
    std::io::Error::new(std::io::ErrorKind::InvalidData, error)
}

/// Top-left of the menu, in physical pixels, kept inside the work area.
/// The menu's right edge lines up with the tray icon, and it sits above the
/// icon unless that would leave the work area.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct PopupPlace {
    pub x: i32,
    pub y: i32,
}

pub fn place_popup(
    anchor_x: i32,
    anchor_y: i32,
    anchor_w: i32,
    anchor_h: i32,
    popup_w: i32,
    popup_h: i32,
    work_x: i32,
    work_y: i32,
    work_w: i32,
    work_h: i32,
) -> PopupPlace {
    let x = anchor_x.saturating_add(anchor_w).saturating_sub(popup_w);
    let mut y = anchor_y.saturating_sub(popup_h).saturating_sub(8);
    if y < work_y {
        y = anchor_y.saturating_add(anchor_h).saturating_add(8);
    }
    let max_x = work_x.saturating_add(work_w).saturating_sub(popup_w);
    let max_y = work_y.saturating_add(work_h).saturating_sub(popup_h);
    PopupPlace {
        x: x.clamp(work_x, max_x.max(work_x)),
        y: y.clamp(work_y, max_y.max(work_y)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn started(minutes: u32, now: i64) -> Timer {
        let mut timer = Timer::new();
        timer.start(minutes, now).unwrap();
        timer
    }

    #[test]
    fn start_sets_the_end_from_the_wall_clock() {
        let timer = started(25, 1_000);
        assert_eq!(timer.phase_kind(), PhaseKind::Running);
        assert_eq!(timer.remaining_ms(1_000), 25 * 60_000);
        assert_eq!(timer.remaining_ms(1_000 + 60_000), 24 * 60_000);
        assert_eq!(timer.tray_label(1_000), Some("25:00".to_string()));
    }

    #[test]
    fn minutes_outside_1_to_180_are_rejected_without_touching_the_session() {
        let mut timer = started(10, 0);
        assert_eq!(
            timer.start(0, 1_000).unwrap_err(),
            TimerError::MinutesOutOfRange
        );
        assert_eq!(
            timer.start(181, 1_000).unwrap_err(),
            TimerError::MinutesOutOfRange
        );
        assert_eq!(timer.phase_kind(), PhaseKind::Running);
        assert_eq!(timer.remaining_ms(1_000), 10 * 60_000 - 1_000);
        assert!(timer.start(1, 0).is_ok());
        assert!(Timer::new().start(180, 0).is_ok());
    }

    #[test]
    fn sleep_adjusts_remaining_from_the_wall_clock() {
        let mut timer = started(25, 1_000);
        assert_eq!(timer.remaining_ms(1_000 + 10 * 60_000), 15 * 60_000);
        assert!(timer.poll(1_000 + 10 * 60_000).is_none());
        let done = timer.poll(1_000 + 30 * 60_000).unwrap();
        assert!(done.completed);
        assert_eq!(done.minutes, 25);
        assert_eq!(done.started_at_ms, 1_000);
        assert_eq!(timer.phase_kind(), PhaseKind::Idle);
        assert_eq!(timer.tray_label(1_000 + 30 * 60_000), None);
        assert!(timer.poll(1_000 + 40 * 60_000).is_none());
    }

    #[test]
    fn pause_resume_and_stop_use_focus_time_not_paused_time() {
        let mut timer = started(25, 0);
        assert!(timer.pause(5 * 60_000));
        assert_eq!(timer.tray_label(5 * 60_000), Some("⏸ 20:00".to_string()));
        assert_eq!(timer.phase_kind(), PhaseKind::Paused);
        assert_eq!(
            timer.remaining_ms(5 * 60_000 + 3 * 60 * 60_000),
            20 * 60_000
        );
        assert!(timer.poll(5 * 60_000 + 3 * 60 * 60_000).is_none());
        assert_eq!(
            timer.wait_hint(5 * 60_000 + 3 * 60 * 60_000),
            WaitHint::Park
        );
        assert!(!timer.pause(5 * 60_000));
        assert!(timer.resume(5 * 60_000 + 3 * 60 * 60_000));
        assert_eq!(
            timer.remaining_ms(5 * 60_000 + 3 * 60 * 60_000),
            20 * 60_000
        );
        assert_eq!(
            timer.remaining_ms(5 * 60_000 + 3 * 60 * 60_000 + 60_000),
            19 * 60_000
        );
        assert_eq!(
            timer.tray_label(5 * 60_000 + 3 * 60 * 60_000 + 60_000),
            Some("19:00".to_string())
        );
    }

    #[test]
    fn stop_records_elapsed_focus_minutes_as_incomplete() {
        let mut timer = started(25, 5_000);
        let session = timer.stop(5_000 + 90_000).unwrap();
        assert!(!session.completed);
        assert_eq!(session.minutes, 1);
        assert_eq!(session.started_at_ms, 5_000);
        assert_eq!(timer.phase_kind(), PhaseKind::Idle);
        assert!(timer.stop(5_000 + 90_000).is_none());

        let mut early = started(5, 0);
        let under_a_minute = early.stop(59_000).unwrap();
        assert_eq!(under_a_minute.minutes, 0);
        assert!(!under_a_minute.completed);

        let mut paused = started(45, 0);
        assert!(paused.pause(6 * 60_000 + 40_000));
        let after_pause = paused.stop(6 * 60_000 + 40_000 + 60 * 60_000).unwrap();
        assert_eq!(after_pause.minutes, 6);
        assert!(!after_pause.completed);
        assert_eq!(after_pause.started_at_ms, 0);
    }

    #[test]
    fn stopping_exactly_at_the_end_counts_as_completed() {
        let mut timer = started(25, 0);
        assert!(timer.poll(25 * 60_000 - 1).is_none());
        assert_eq!(timer.remaining_ms(25 * 60_000 - 1), 1);
        let session = timer.stop(25 * 60_000).unwrap();
        assert!(session.completed);
        assert_eq!(session.minutes, 25);
    }

    #[test]
    fn starting_again_closes_the_previous_session() {
        let mut timer = started(25, 0);
        let previous = timer.start(15, 2 * 60_000).unwrap().unwrap();
        assert!(!previous.completed);
        assert_eq!(previous.minutes, 2);
        assert_eq!(timer.remaining_ms(2 * 60_000), 15 * 60_000);
    }

    #[test]
    fn idle_and_paused_do_not_ask_for_a_tick() {
        let mut idle = Timer::new();
        assert_eq!(idle.wait_hint(0), WaitHint::Park);
        assert!(!idle.pause(0));
        assert!(!idle.resume(0));
        let mut running = started(5, 0);
        assert_eq!(
            running.wait_hint(0),
            WaitHint::Timeout(Duration::from_millis(1_000))
        );
        assert_eq!(
            running.wait_hint(5 * 60_000 - 400),
            WaitHint::Timeout(Duration::from_millis(400))
        );
        assert!(running.pause(1_000));
        assert_eq!(running.wait_hint(1_000), WaitHint::Park);
        assert!(running.resume(1_000));
        assert_eq!(running.phase_kind(), PhaseKind::Running);
    }

    #[test]
    fn remaining_text_is_minutes_and_seconds() {
        assert_eq!(format_remaining((18 * 60 + 42) * 1_000), "18:42");
        assert_eq!(format_remaining(0), "0:00");
        assert_eq!(format_remaining(5 * 60_000), "5:00");
        assert_eq!(format_remaining(180 * 60_000), "180:00");
        assert_eq!(format_remaining(-5), "0:00");
        let timer = started(25, 0);
        assert_eq!(
            timer.tray_label((25 * 60 - (18 * 60 + 42)) * 1_000),
            Some("18:42".to_string())
        );
    }

    #[test]
    fn session_log_stores_start_minutes_and_completed() {
        let dir = std::env::temp_dir().join(format!("nepsis-timer-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let path = dir.join("nested").join("sessions.json");
        let completed = SessionRecord {
            started_at_ms: 60_000,
            minutes: 25,
            completed: true,
        };
        let stopped = SessionRecord {
            started_at_ms: 120_000,
            minutes: 6,
            completed: false,
        };
        append_session(&path, &completed).unwrap();
        append_session(&path, &stopped).unwrap();
        let parsed: Vec<serde_json::Value> =
            serde_json::from_slice(&std::fs::read(&path).unwrap()).unwrap();
        assert_eq!(parsed.len(), 2);
        assert_eq!(parsed[0]["minutes"], 25);
        assert_eq!(parsed[0]["completed"], true);
        assert_eq!(parsed[0]["startedAt"], "1970-01-01T00:01:00Z");
        assert!(parsed[0].get("started_at").is_none());
        assert_eq!(parsed[1]["minutes"], 6);
        assert_eq!(parsed[1]["completed"], false);

        std::fs::write(&path, b"not-json").unwrap();
        append_session(&path, &completed).unwrap();
        let replaced: Vec<StoredSession> =
            serde_json::from_slice(&std::fs::read(&path).unwrap()).unwrap();
        assert_eq!(replaced.len(), 1);
        assert_eq!(replaced[0].minutes, 25);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn settings_default_to_silent_notifications_and_autostart() {
        let defaults = Settings::default();
        assert!(!defaults.sound);
        assert!(defaults.notification);
        assert!(defaults.autostart);
        assert!(!defaults.guide_seen);
        assert_eq!(defaults.last_minutes, None);
        assert_eq!(defaults.last_custom_minutes, None);

        let dir =
            std::env::temp_dir().join(format!("nepsis-timer-settings-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let path = dir.join("settings.json");
        assert_eq!(load_settings(&path), Settings::default());
        let chosen = Settings {
            sound: true,
            notification: false,
            autostart: false,
            guide_seen: true,
            last_minutes: Some(25),
            last_custom_minutes: Some(40),
        };
        save_settings(&path, &chosen).unwrap();
        assert_eq!(load_settings(&path), chosen);
        std::fs::write(&path, br#"{"sound":true}"#).unwrap();
        let partial = load_settings(&path);
        assert!(partial.sound);
        assert!(partial.notification);
        assert!(partial.autostart);
        assert!(!partial.guide_seen);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn last_preset_is_offered_first_and_custom_does_not_reorder() {
        assert_eq!(ordered_durations(None), vec![5, 15, 25, 45]);
        assert_eq!(ordered_durations(Some(25)), vec![25, 5, 15, 45]);
        assert_eq!(ordered_durations(Some(5)), vec![5, 15, 25, 45]);
        assert_eq!(ordered_durations(Some(40)), vec![5, 15, 25, 45]);
    }

    #[test]
    fn custom_minutes_accept_1_to_180_and_reject_the_rest() {
        let mut timer = Timer::new();
        assert!(timer.start(1, 0).is_ok());
        assert!(timer.start(180, 0).is_ok());
        assert_eq!(
            timer.start(0, 0).unwrap_err(),
            TimerError::MinutesOutOfRange
        );
        assert_eq!(timer.planned_ms(), 180 * 60_000);
        assert_eq!(
            timer.start(181, 0).unwrap_err(),
            TimerError::MinutesOutOfRange
        );
        assert_eq!(timer.planned_ms(), 180 * 60_000);
    }

    #[test]
    fn today_counts_only_the_local_day() {
        let sessions = vec![
            StoredSession {
                started_at: "2026-11-29T22:30:00Z".to_string(),
                minutes: 25,
                completed: true,
            },
            StoredSession {
                started_at: "2026-11-29T10:00:00Z".to_string(),
                minutes: 15,
                completed: false,
            },
            StoredSession {
                started_at: "2026-11-29T22:50:00Z".to_string(),
                minutes: 40,
                completed: true,
            },
        ];
        let now = OffsetDateTime::parse("2026-11-29T23:00:00Z", &Rfc3339)
            .unwrap()
            .unix_timestamp()
            * 1000;
        let athens = today_summary(&sessions, now, 120);
        assert_eq!(athens.sessions, 2);
        assert_eq!(athens.minutes, 65);
        let utc = today_summary(&sessions, now, 0);
        assert_eq!(utc.sessions, 3);
        assert_eq!(utc.minutes, 80);
    }

    #[test]
    fn popup_stays_inside_1080p_and_768p_work_areas() {
        let full_hd = place_popup(1880, 1048, 24, 24, 280, 360, 0, 0, 1920, 1040);
        assert!(full_hd.x >= 0 && full_hd.x + 280 <= 1920, "{full_hd:?}");
        assert!(full_hd.y >= 0 && full_hd.y + 360 <= 1040, "{full_hd:?}");
        assert_eq!(full_hd.x, 1624);
        assert_eq!(full_hd.y, 680);

        let smaller = place_popup(1320, 736, 24, 24, 280, 360, 0, 0, 1366, 728);
        assert!(smaller.x >= 0 && smaller.x + 280 <= 1366, "{smaller:?}");
        assert!(smaller.y >= 0 && smaller.y + 360 <= 728, "{smaller:?}");
        assert_eq!(smaller.x, 1064);
        assert_eq!(smaller.y, 368);

        let taller = place_popup(1320, 736, 24, 24, 300, 520, 0, 0, 1366, 728);
        assert!(taller.x >= 0 && taller.x + 300 <= 1366, "{taller:?}");
        assert!(taller.y >= 0 && taller.y + 520 <= 728, "{taller:?}");
    }

    #[test]
    fn popup_flips_below_the_icon_when_it_would_leave_the_top() {
        let placed = place_popup(100, 10, 20, 16, 280, 360, 0, 0, 800, 600);
        assert_eq!(placed.x, 0);
        assert_eq!(placed.y, 34);
    }

    #[test]
    fn ui_copy_matches_the_spec_and_english_covers_every_key() {
        let catalog: serde_json::Value =
            serde_json::from_str(include_str!("../../ui/strings.json")).unwrap();
        assert_eq!(catalog["locale"], "el");
        assert_eq!(catalog["durations"], serde_json::json!([5, 15, 25, 45]));
        assert_eq!(catalog["minMinutes"], MIN_MINUTES);
        assert_eq!(catalog["maxMinutes"], MAX_MINUTES);
        let el = &catalog["el"];
        assert_eq!(el["title"], "Nepsis");
        assert_eq!(
            el["empty"],
            "Διάλεξε πόση ώρα θες να μείνεις συγκεντρωμένος."
        );
        assert_eq!(el["during"], "Ένα βήμα τη φορά.");
        assert_eq!(el["paused"], "Παύση. Γύρνα όποτε θες.");
        assert_eq!(el["finished"], "Τελείωσε η συνεδρία σου. Καλή δουλειά.");
        assert_eq!(el["stoppedEarly"], "Σταμάτησες. Όλα καλά.");
        assert_eq!(el["custom"], "Δικός μου χρόνος");
        assert_eq!(el["minutesInvalid"], "Διάλεξε από 1 έως 180 λεπτά.");
        assert_eq!(
            el["openFailed"],
            "Δεν άνοιξε η σελίδα. Δοκίμασε ξανά σε λίγο."
        );
        assert_eq!(
            el["guideStep1"],
            "Βρες το εικονίδιο Nepsis στο βελάκι ^ της γραμμής εργασιών."
        );
        assert_eq!(el["guideStep2"], "Κάνε κλικ για να ξεκινήσεις.");
        assert_eq!(
            el["guideStep3"],
            "Συνδέσου για να αποθηκεύεται η πρόοδός σου."
        );
        assert_eq!(el["pinButton"], "Σύρε το εικονίδιο στη γραμμή εργασιών");
        assert_eq!(el["startWithWindows"], "Ξεκίνα με τα Windows");
        assert_eq!(el["start"], "Ξεκίνα");
        assert_eq!(el["pause"], "Παύση");
        assert_eq!(el["resume"], "Συνέχεια");
        assert_eq!(el["stop"], "Σταμάτα");
        assert_eq!(el["openSite"], "Άνοιξε το site");
        assert_eq!(el["exit"], "Έξοδος");
        let greek = el.as_object().unwrap();
        let english = catalog["en"].as_object().unwrap();
        for key in greek.keys() {
            assert!(english.contains_key(key), "{key}");
            assert!(!english[key].as_str().unwrap().is_empty(), "{key}");
        }
        assert_eq!(SITE_URL, "https://nepsis-focus.github.io/nepsis-site/");
    }
}
