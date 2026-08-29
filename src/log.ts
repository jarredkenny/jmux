import { appendFileSync, mkdirSync, existsSync, statSync, renameSync } from "fs";
import { resolve, dirname } from "path";
import { homedir } from "os";

const MAX_LOG_BYTES = 512 * 1024; // 512 KB

/**
 * Where the log lives, resolved per call rather than at import.
 *
 * Cached at module scope it read whatever `$HOME` happened to be when the first
 * import ran, which makes this module untestable: a test of anything that logs
 * appends to the developer's own `~/.config/jmux/jmux.log`. The same reason
 * every function in `agent-hooks/skill.ts` takes an `env`.
 */
function logPath(): string {
  // `||`, not `??`. This codebase blanks environment variables with `""` — see
  // the `JMUX: ""` / `TMUX: ""` spawns in boot-smoke.test.ts — and `""` is not
  // nullish, so `??` would keep it and `resolve` would then anchor the path to
  // the working directory. jmux would start writing its log into whatever repo
  // it happened to be launched from.
  return resolve(process.env.HOME || homedir(), ".config", "jmux", "jmux.log");
}

const ensuredDirs = new Set<string>();

function ensureDir(dir: string): void {
  if (ensuredDirs.has(dir)) return;
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  ensuredDirs.add(dir);
}

export function logError(tag: string, msg: string): void {
  try {
    const path = logPath();
    ensureDir(dirname(path));
    if (existsSync(path) && statSync(path).size > MAX_LOG_BYTES) {
      renameSync(path, path + ".old");
    }
    const ts = new Date().toISOString();
    appendFileSync(path, `${ts} [${tag}] ${msg}\n`);
  } catch {}
}

// --- User-facing notices ---
//
// jmux's stderr *is* the user's terminal. Once the alt screen is up, every byte
// written there lands on the composited frame, over whatever the renderer had
// just painted — and nothing repaints it away, because the renderer only
// re-emits cells whose attributes changed. A boot-time adapter failure was
// therefore reported by corrupting the first frame.
//
// So there is one primitive and it picks the channel from one fact: whether the
// TUI owns the terminal. Before the alt screen, stderr is right and is what a
// user watching their first run is looking at. After it, the toast is the only
// surface they can see. The log gets it either way, because that is the record
// that survives both.

export type NoticeSink = (message: string) => void;

let tuiActive = false;
let sink: NoticeSink | null = null;
let pendingNotice: string | null = null;
const noticedOnce = new Set<string>();

/**
 * Declare whether the alt screen is up.
 *
 * Called with `true` immediately after the alt-screen enable and `false` in
 * teardown, so the window in which stderr is unsafe is exactly the window in
 * which it is suppressed.
 */
export function setTuiActive(active: boolean): void {
  tuiActive = active;
}

/**
 * Register where a notice goes while the TUI owns the terminal.
 *
 * Injected rather than imported because the sink is `showToast`, which lives in
 * main.ts and reaches bindings this module must not know about — the same shape
 * of dependency as `resolveTitleConfig`'s injected `warn`.
 *
 * A notice raised before the sink exists is held and flushed here. Only the
 * most recent one: the toast is a single slot with a timeout, so flushing a
 * queue would show the last of them anyway, and the log already has them all.
 */
export function setNoticeSink(fn: NoticeSink | null): void {
  sink = fn;
  if (fn && pendingNotice !== null) {
    const held = pendingNotice;
    pendingNotice = null;
    fn(held);
  }
}

/** Forget which messages have been said once. Tests only. */
export function resetNotices(): void {
  tuiActive = false;
  sink = null;
  pendingNotice = null;
  noticedOnce.clear();
}

/**
 * Tell the user something went wrong, on whichever channel can carry it.
 *
 * `once` suppresses a repeat of the same message. It is opt-in, not the
 * default: a configuration complaint repeats on every hot reload and is noise
 * the second time, but an adapter that fails to authenticate again after a
 * credential swap is a new fact about a new attempt and must speak up.
 */
export function notify(tag: string, message: string, opts: { once?: boolean } = {}): void {
  if (opts.once) {
    if (noticedOnce.has(message)) return;
    noticedOnce.add(message);
  }
  logError(tag, message);
  if (tuiActive) {
    if (sink) sink(message);
    else pendingNotice = message;
    return;
  }
  try {
    process.stderr.write(`jmux: ${message}\n`);
  } catch {}
}


// --- Handler error classification ---
//
// The decision a guarded event handler makes about a throw: is the terminal
// gone (nothing left to paint on, tear down), is this worth a log line, or has
// this exact fault already been recorded? It lives here because this module
// already owns where an error report goes, and because main.ts cannot be
// imported by a test — so logic left there is logic nothing asserts.

/**
 * Whether an error means the terminal itself has gone away.
 *
 * Classified by errno alone. Narrowing it further — also requiring
 * `syscall === "write"` — was considered and rejected: if the runtime does not
 * populate `syscall`, teardown would never fire and a dead tty would become an
 * endless error loop instead of a clean exit. A rare misclassification is the
 * cheaper failure.
 */
export function isTerminalGone(err: unknown): boolean {
  const code = (err as NodeJS.ErrnoException | undefined)?.code;
  return code === "EIO" || code === "EPIPE" || code === "EBADF" || code === "ENXIO";
}

export type HandlerErrorAction = "teardown" | "report" | "cap-notice" | "ignore";

/**
 * Decides what a throw out of a guarded handler costs.
 *
 * Deduped on tag *and* message, because a fault that reproduces on every event
 * would otherwise write a log line per repaint — up to 60 a second.
 *
 * Capped, because the key includes the message and a message that varies (a
 * coordinate, an index, a path) defeats the dedupe. That is the same repeating
 * fault this exists for, so failing open would grow the set at the repaint rate
 * for the life of the process. At the cap it returns `cap-notice` **once** and
 * `ignore` thereafter: an unbounded log and a log that silently ends are the
 * same bug twice, and a reader cannot tell "it stopped failing" from "we
 * stopped listening" without being told.
 */
export class HandlerErrorFilter {
  private seen = new Set<string>();
  private capped = false;

  constructor(readonly cap = 64) {}

  classify(tag: string, err: unknown): HandlerErrorAction {
    if (isTerminalGone(err)) return "teardown";
    const key = `${tag}: ${err instanceof Error ? err.message : String(err)}`;
    if (this.seen.has(key)) return "ignore";
    if (this.seen.size >= this.cap) {
      if (this.capped) return "ignore";
      this.capped = true;
      return "cap-notice";
    }
    this.seen.add(key);
    return "report";
  }
}
