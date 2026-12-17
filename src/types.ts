// ── Shared types for the SSH client application ─────────────────────────────

/** Available authentication methods. */
export type AuthMethod = "password" | "privateKey";

/** Current state of the SSH connection. */
export type ConnectionState =
  "disconnected" | "connecting" | "connected" | "error";

/** Parameters sent to the Rust backend to establish an SSH connection. */
export interface ConnectParams {
  host: string;
  port: number;
  username: string;
  password?: string;
  /** Must stay camelCase: the Rust `ConnectParams` renames this field. */
  privateKey?: string;
  /** Optional remote command to execute instead of the default shell (SSH -t flag). */
  command?: string;
  cols: number;
  rows: number;
}

/** A saved connection configuration, identified by a unique id. */
export interface SavedConfig {
  id: string;
  label: string;
  host: string;
  port: string;
  username: string;
  authMethod: AuthMethod;
  password: string;
  privateKey: string;
  /** Optional remote command (SSH -t flag equivalent). */
  command: string;
  /** Identity file path detected from a pasted `ssh -i` command (informational). */
  identityFile?: string;
}
