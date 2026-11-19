// ── Early SSH output buffer ───────────────────────────────────────────────
//
// The backend starts streaming shell output as soon as the connection is
// established, but the xterm instance only mounts afterwards (the terminal is
// lazy-loaded). Anything emitted in that window used to be dropped — which
// made fish wait 10 s for a Primary Device Attribute reply and then disable
// some features.
//
// A chunk is only discarded once the terminal confirms it has parsed it.
// xterm parses asynchronously, so a write followed by an immediate
// `dispose()` (React StrictMode's mount → unmount → mount cycle) would
// otherwise swallow both the output and the replies it triggered.

/** Maximum characters kept while no terminal is attached (~256 KiB). */
const MAX_PENDING_CHARS = 256 * 1024;

/** Writer signature: `write(data, onParsed)` — call `onParsed` once parsed. */
type Writer = (data: string, onParsed: () => void) => void;

interface Chunk {
  id: number;
  data: string;
}

let writer: Writer | null = null;
let nextId = 1;
/** Chunks waiting to be handed to the terminal. */
let queue: Chunk[] = [];
/** Chunks handed to the terminal whose parse is not confirmed yet. */
let inFlight: Chunk[] = [];

/** Feed output from the backend into the terminal (or the early buffer). */
export function pushTerminalData(data: string): void {
  if (!data) return;
  queue.push({ id: nextId++, data });
  drain();
}

/** Hand queued chunks to the attached terminal, which confirms parsing. */
function drain(): void {
  const active = writer;
  if (!active) return;

  while (queue.length > 0) {
    const chunk = queue.shift() as Chunk;
    inFlight.push(chunk);
    active(chunk.data, () => {
      const index = inFlight.indexOf(chunk);
      if (index >= 0) inFlight.splice(index, 1);
    });
  }

  // Guard against unbounded memory growth while detached.
  let pending = queue.reduce((total, chunk) => total + chunk.data.length, 0);
  while (pending > MAX_PENDING_CHARS && queue.length > 1) {
    pending -= (queue.shift() as Chunk).data.length;
  }
}

/**
 * Attach the terminal writer and flush buffered output.
 * Returns a detach function; unparsed chunks are re-queued so a remount can
 * replay them.
 */
export function attachTerminalWriter(next: Writer): () => void {
  writer = next;
  drain();
  return () => {
    if (writer === next) writer = null;
    if (inFlight.length > 0) {
      queue.unshift(...inFlight);
      inFlight = [];
    }
  };
}

/** Drop buffered output and the writer (called when a new session starts). */
export function resetTerminalBuffer(): void {
  writer = null;
  queue = [];
  inFlight = [];
}
