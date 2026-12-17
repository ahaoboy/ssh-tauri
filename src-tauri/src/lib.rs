// ── Module declarations ──────────────────────────────────────────────────

mod commands;
mod error;
mod ssh;
mod state;

use commands::{
    ssh_cancel_connect, ssh_connect, ssh_disconnect, ssh_is_connected, ssh_read_identity_file,
    ssh_resize, ssh_write,
};
use state::{AppState, ConnectCancel};
use std::sync::Mutex;
use tracing::info;

// ── Entry point ───────────────────────────────────────────────────────────

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Initialize tracing: respects RUST_LOG env var (defaults to "info").
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| tracing_subscriber::EnvFilter::new("info")),
        )
        .init();

    info!("Starting SSH Tauri application");

    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_fs::init())
        // Both plugins are granted in `capabilities/*.json`; register them or
        // the frontend calls (`platform()`, clipboard) fail at runtime.
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_clipboard_manager::init());

    #[cfg(target_os = "windows")]
    let builder = builder
        // .plugin(tauri_plugin_media::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_single_instance::init(|_app, _args, _cwd| {}));

    builder
        .manage(AppState {
            ssh: Mutex::new(None),
            connect_cancel: ConnectCancel::default(),
        })
        .invoke_handler(tauri::generate_handler![
            ssh_connect,
            ssh_cancel_connect,
            ssh_write,
            ssh_resize,
            ssh_disconnect,
            ssh_is_connected,
            ssh_read_identity_file,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
