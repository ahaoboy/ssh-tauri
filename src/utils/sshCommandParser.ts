// ── Parse pasted SSH connection strings into form fields ─────────────────

export type SshInputKind = "ssh" | "url" | "target" | "privateKey";

export interface ParsedSshInput {
  kind: SshInputKind;
  host?: string;
  /** Port as a string, matching the form field type. */
  port?: string;
  username?: string;
  /** Identity file path from `-i` / `IdentityFile=`. */
  identityFile?: string;
  /** Remote command (everything after the destination). */
  command?: string;
  /** Full PEM private key contents. */
  privateKey?: string;
}

/** SSH options that take a separate value argument. */
const OPTIONS_WITH_VALUE = new Set([
  "-b",
  "-c",
  "-D",
  "-E",
  "-e",
  "-F",
  "-I",
  "-i",
  "-J",
  "-L",
  "-l",
  "-m",
  "-O",
  "-o",
  "-p",
  "-Q",
  "-R",
  "-S",
  "-W",
  "-w",
]);

const PRIVATE_KEY_RE = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/i;

/** Split a command line into tokens, honoring single and double quotes. */
function tokenize(input: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let quote: '"' | "'" | null = null;
  let hasContent = false;

  for (const char of input) {
    if (quote) {
      if (char === quote) quote = null;
      else current += char;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      hasContent = true;
      continue;
    }
    if (/\s/.test(char)) {
      if (hasContent) tokens.push(current);
      current = "";
      hasContent = false;
      continue;
    }
    current += char;
    hasContent = true;
  }
  if (hasContent) tokens.push(current);
  return tokens;
}

/** Strip a copied shell prompt (`$ `, `PS C:\> `, `# `) from the input. */
function stripPrompt(input: string): string {
  return input.replace(/^\s*(?:\$|>|#|PS [^>\n]*>)\s+/, "").trim();
}

/** Character-level host-name / IP validation. */
function isHostLike(host: string): boolean {
  return Boolean(host) && !/[^\w.:\-[\]]/.test(host);
}

/** Split `[user@]host[:port]` into its parts. */
function parseTarget(
  target: string,
  strict: boolean,
): Pick<ParsedSshInput, "host" | "port" | "username"> | null {
  if (!target) return null;

  let username: string | undefined;
  let rest = target;

  const at = rest.lastIndexOf("@");
  if (at > 0) {
    username = rest.slice(0, at);
    rest = rest.slice(at + 1);
  }
  if (!rest) return null;

  // Bracketed IPv6, e.g. `[::1]:2222`
  const bracket = rest.match(/^\[([^\]]+)\](?::(\d+))?$/);
  if (bracket) {
    return { host: bracket[1], username, port: bracket[2] };
  }

  let host = rest;
  let port: string | undefined;
  const colon = rest.lastIndexOf(":");
  if (colon > 0) {
    const candidate = rest.slice(colon + 1);
    // Only treat the suffix as a port when it is numeric (keeps raw IPv6 intact).
    if (/^\d{1,5}$/.test(candidate)) {
      host = rest.slice(0, colon);
      port = candidate;
    }
  }

  if (!isHostLike(host)) return null;
  // Reject loose text (e.g. a pasted sentence) unless it clearly looks like a host.
  if (
    strict &&
    !username &&
    !host.includes(".") &&
    !host.includes(":") &&
    host !== "localhost"
  ) {
    return null;
  }
  return { host, username, port };
}

/** Parse an `ssh://user@host:port` URL. */
function parseUrl(input: string): ParsedSshInput | null {
  try {
    const url = new URL(input);
    const host = url.hostname.replace(/^\[|\]$/g, "");
    if (!isHostLike(host)) return null;
    return {
      kind: "url",
      host,
      port: url.port || undefined,
      username: url.username ? decodeURIComponent(url.username) : undefined,
    };
  } catch {
    return null;
  }
}

/** Re-quote tokens that contained whitespace or shell metacharacters. */
function quoteArg(arg: string): string {
  return /[\s"'`$\\|&;<>()*?]/.test(arg) ? JSON.stringify(arg) : arg;
}

/**
 * Parse pasted clipboard text into SSH form fields.
 *
 * Supported inputs:
 *  - `ssh -p 2222 root@192.168.1.1 -i ~/.ssh/id_rsa`
 *  - `ssh root@host "uptime"`
 *  - `ssh://user@host:22`
 *  - `user@host:22`
 *  - a PEM private key block
 *
 * Returns `null` when the text does not describe a connection.
 */
export function parseSshInput(raw: string): ParsedSshInput | null {
  if (!raw || !raw.trim()) return null;

  const text = raw.trim();

  // ── Private key contents ──────────────────────────────────
  if (PRIVATE_KEY_RE.test(text)) {
    return { kind: "privateKey", privateKey: text };
  }

  const singleLine = text.split(/\r?\n/).find((line) => line.trim()) ?? "";
  const input = stripPrompt(singleLine);
  if (!input) return null;

  // ── ssh:// URL ────────────────────────────────────────────
  if (/^ssh:\/\//i.test(input)) return parseUrl(input);

  const tokens = tokenize(input);
  if (tokens.length === 0) return null;

  // ── ssh command / bare destination ────────────────────────
  const isSshCommand = /^(?:ssh|ssh\.exe)$/i.test(tokens[0]);
  const args = isSshCommand ? tokens.slice(1) : tokens;

  let target: string | undefined;
  let port: string | undefined;
  let username: string | undefined;
  let identityFile: string | undefined;
  const commandParts: string[] = [];
  let commandStarted = false;

  for (let i = 0; i < args.length; i++) {
    const token = args[i];

    if (!commandStarted && token === "--") continue;

    if (!commandStarted && token.startsWith("-") && token.length > 1) {
      const flag = token.slice(0, 2);
      if (!OPTIONS_WITH_VALUE.has(flag)) continue; // boolean flag (-t, -v, -A, …)

      let value = token.slice(2);
      if (!value) {
        value = args[i + 1] ?? "";
        i++;
      }

      switch (flag) {
        case "-p":
          if (/^\d{1,5}$/.test(value)) port = value;
          break;
        case "-l":
          username = value;
          break;
        case "-i":
          identityFile = value;
          break;
        case "-o": {
          const [key, ...rest] = value.split("=");
          const optionValue = rest.join("=");
          if (!optionValue) break;
          switch (key.toLowerCase()) {
            case "port":
              if (/^\d{1,5}$/.test(optionValue)) port = optionValue;
              break;
            case "user":
              username = optionValue;
              break;
            case "identityfile":
              identityFile = optionValue;
              break;
            case "hostname":
              target = optionValue;
              break;
          }
          break;
        }
      }
      continue;
    }

    if (!target) {
      target = token;
      continue;
    }

    // Everything after the destination is the remote command.
    commandStarted = true;
    commandParts.push(token);
  }

  if (!target) return null;

  const parsedTarget = parseTarget(target, !isSshCommand);
  if (!parsedTarget) return null;

  const command = commandParts.map(quoteArg).join(" ").trim();

  return {
    kind: isSshCommand ? "ssh" : "target",
    host: parsedTarget.host,
    port: parsedTarget.port ?? port,
    username: parsedTarget.username ?? username,
    identityFile,
    command: command || undefined,
  };
}
