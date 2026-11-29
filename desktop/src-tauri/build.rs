fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            "timer_state",
            "start_timer",
            "pause_timer",
            "resume_timer",
            "stop_timer",
            "hide_menu",
            "open_site",
            "quit_app",
            "get_settings",
            "set_settings",
        ]),
    ))
    .expect("failed to run tauri-build");
}
