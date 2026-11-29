fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            "timer_state",
            "start_timer",
            "pause_timer",
            "resume_timer",
            "stop_timer",
            "hide_menu",
            "quit_app",
            "get_settings",
            "set_settings",
            "menu_model",
            "today_totals",
            "finish_guide",
            "set_compact",
            "fit_menu",
        ]),
    ))
    .expect("failed to run tauri-build");
}
