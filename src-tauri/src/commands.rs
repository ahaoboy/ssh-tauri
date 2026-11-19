// ── Tauri commands (thin wrappers over the `ssh` module) ────────────────

use tauri::Emitter;
use tracing::warn;

use crate::error::AppError;
use crate::ssh::{
    CONNECT_TIMEOUT_SECS, ConnectParams, SshError, SshEventSink, SshSession,
};
use crate::state::{AppState, wait_cancelled};

// ── Tauri ↔ SSH bridge ──────────────────────────────────────────────────

/// Adapter that forwards [`SshEventSink`] calls to Tauri events.
#[derive(Clone)]
struct TauriSink {
    app: tauri::AppHandle,
}

impl SshEventSink for TauriSink {
    fn on_connected(&self) {
        if let Err(e) = self.app.emit("ssh-connected", ()) {
            warn!("Failed to emit ssh-connected event: {e}");
        }
    }

    fn on_data(&self, data: String) {
        if let Err(e) = self.app.emit("ssh-data", data) {
            warn!("Failed to emit ssh-data event: {e}");
        }
    }

    fn on_closed(&self) {
        if let Err(e) = self.app.emit("ssh-closed", ()) {
            warn!("Failed to emit ssh-closed event: {e}");
        }
    }
}

// ── Commands ────────────────────────────────────────────────────────────

/// Connect to an SSH server and start an interactive shell.
#[tauri::command]
pub(crate) async fn ssh_connect(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    params: ConnectParams,
) -> Result<(), String> {
    // Tear down any existing connection (silent — no `on_closed` emit).
    {
        let mut ssh = state.ssh.lock().map_err(|_| AppError::Lock)?;
        let _ = ssh.take();
    }

    let (generation, cancel_rx) = state.connect_cancel.subscribe();

    let result = tokio::select! {
        result = tokio::time::timeout(
            std::time::Duration::from_secs(CONNECT_TIMEOUT_SECS),
            SshSession::connect(params.into(), TauriSink { app }),
        ) => match result {
            Ok(Ok(session)) => Ok(session),
            Ok(Err(e)) => Err(e),
            Err(_) => Err(SshError::Timeout(CONNECT_TIMEOUT_SECS)),
        },
        _ = wait_cancelled(generation, cancel_rx) => {
            Err(SshError::Other("Connection cancelled".into()))
        }
    };

    let session = result.map_err(AppError::from)?;

    {
        let mut ssh = state.ssh.lock().map_err(|_| AppError::Lock)?;
        *ssh = Some(session);
    }

    Ok(())
}

/// Cancel an in-flight SSH connection attempt.
///
/// Dropping the pending connect future closes the underlying TCP socket.
#[tauri::command]
pub(crate) async fn ssh_cancel_connect(
    state: tauri::State<'_, AppState>,
) -> Result<(), String> {
    state.connect_cancel.cancel_all();
    Ok(())
}

/// Send terminal input to the SSH session.
#[tauri::command]
pub(crate) async fn ssh_write(
    state: tauri::State<'_, AppState>,
    data: String,
) -> Result<(), String> {
    let ssh = state.ssh.lock().map_err(|_| AppError::Lock)?;
    let session = ssh
        .as_ref()
        .ok_or_else(|| AppError::Other("Not connected".into()))?;
    session.write(data).map_err(AppError::from)?;
    Ok(())
}

/// Resize the remote PTY.
#[tauri::command]
pub(crate) async fn ssh_resize(
    state: tauri::State<'_, AppState>,
    cols: u32,
    rows: u32,
    _width_px: u32,
    _height_px: u32,
) -> Result<(), String> {
    let ssh = state.ssh.lock().map_err(|_| AppError::Lock)?;
    let session = ssh
        .as_ref()
        .ok_or_else(|| AppError::Other("Not connected".into()))?;
    session.resize(cols, rows).map_err(AppError::from)?;
    Ok(())
}

/// Disconnect the active SSH session.
#[tauri::command]
pub(crate) async fn ssh_disconnect(
    state: tauri::State<'_, AppState>,
) -> Result<(), String> {
    let mut ssh = state.ssh.lock().map_err(|_| AppError::Lock)?;
    if let Some(mut s) = ssh.take() {
        s.disconnect();
    }
    Ok(())
}

/// Check whether an SSH session is currently active.
#[tauri::command]
pub(crate) async fn ssh_is_connected(
    state: tauri::State<'_, AppState>,
) -> Result<bool, String> {
    let ssh = state.ssh.lock().map_err(|_| AppError::Lock)?;
    Ok(ssh.as_ref().map(|s| s.is_connected()).unwrap_or(false))
}

/// Largest identity file we are willing to read (OpenSSH keys are a few KiB).
const MAX_IDENTITY_FILE_BYTES: u64 = 1024 * 1024;

/// Expand a leading `~` to the current user's home directory.
fn expand_home(path: &str) -> String {
    let rest = if let Some(rest) = path
        .strip_prefix("~/")
        .or_else(|| path.strip_prefix("~\\"))
    {
        Some(rest)
    } else if path == "~" {
        Some("")
    } else {
        None
    };

    let Some(rest) = rest else {
        return path.to_string();
    };

    let home = std::env::var("HOME")
        .or_else(|_| std::env::var("USERPROFILE"))
        .unwrap_or_default();
    if home.is_empty() {
        return path.to_string();
    }
    if rest.is_empty() {
        return home;
    }
    std::path::Path::new(&home)
        .join(rest)
        .to_string_lossy()
        .into_owned()
}

/// Read a private key file referenced by a pasted `ssh -i <path>` command.
///
/// This runs in Rust instead of the JS `fs` plugin so the user's `~/.ssh`
/// directory is readable without expanding the webview's fs scope.
#[tauri::command]
pub(crate) fn ssh_read_identity_file(path: String) -> Result<String, String> {
    let display = path.trim();
    if display.is_empty() {
        return Err("Empty identity file path".into());
    }

    let resolved = expand_home(display);
    let metadata = std::fs::metadata(&resolved)
        .map_err(|e| format!("Cannot access {display}: {e}"))?;
    if !metadata.is_file() {
        return Err(format!("{display} is not a file"));
    }
    if metadata.len() > MAX_IDENTITY_FILE_BYTES {
        return Err(format!("{display} is too large to be a private key"));
    }

    std::fs::read_to_string(&resolved).map_err(|e| format!("Cannot read {display}: {e}"))
}
