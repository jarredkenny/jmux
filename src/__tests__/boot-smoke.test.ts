import { describe, expect, test, afterAll } from "bun:test";
import { Terminal } from "bun-pty";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

// Does jmux start?
//
// This is the suite's one integration test, and it earns the exception. Every
// other test here is a pure unit test over a logic module, on purpose — but
// `main.ts` is the one file no unit test can reach: it spawns tmux at import
// time, so nothing can import it, and its ~7000 lines of module-scope wiring
// are therefore covered by nothing at all.
//
// It exists because that gap shipped a bug. A function defined near the top of
// main.ts and *called* at module scope reached a `let` declared 1500 lines
// below it, and died in its temporal dead zone before the first frame. tsc
// can't see it (the access is through a call, not a direct reference), 2300
// unit tests can't see it, and the crash surfaces only as jmux failing to
// start. The assertion is deliberately dumb — after booting, is it still
// alive? — because that is exactly the question no other test asks.
//
// Skipped rather than failed when tmux is missing: this must never be the
// reason a clean checkout can't run its tests.

const TMUX = Bun.which("tmux");
const SOCKET = `jmux-boot-smoke-${process.pid}`;

function killServer(): void {
  if (!TMUX) return;
  try {
    Bun.spawnSync([TMUX, "-L", SOCKET, "kill-server"], { stdout: "ignore", stderr: "ignore" });
  } catch {}
  // kill-server leaves the socket file behind when the server is already gone,
  // and this test runs with a fresh pid-suffixed name every time — so without
  // this the socket directory accumulates one dead entry per run, forever.
  // tmux's default socket directory is `/tmp/tmux-<uid>` — literally /tmp, not
  // $TMPDIR, which on macOS is a per-user path somewhere else entirely.
  try {
    rmSync(join(process.env.TMUX_TMPDIR || `/tmp/tmux-${process.getuid?.() ?? 0}`, SOCKET), {
      force: true,
    });
  } catch {}
}

afterAll(killServer);

describe("jmux boots", () => {
  test.skipIf(!TMUX)(
    "starts under a real pty and stays up",
    async () => {
      const home = mkdtempSync(join(tmpdir(), "jmux-boot-"));
      let output = "";
      let exitCode: number | null = null;

      const pty = new Terminal(
        process.execPath,
        ["run", join(import.meta.dir, "..", "main.ts"), "--socket", SOCKET],
        {
          name: "xterm-256color",
          cols: 120,
          rows: 40,
          env: {
            ...process.env,
            // A scratch HOME so the run can't read the developer's real config
            // or append to their crash log.
            HOME: home,
            TERM: "xterm-256color",
            JMUX: "",
            TMUX: "",
            TMUX_PANE: "",
          },
        },
      );
      pty.onData((d: string) => { output += d; });
      pty.onExit((e: { exitCode: number }) => { exitCode = e.exitCode; });

      // Long enough to clear boot: config load, tmux spawn, control-mode
      // attach, first frame. A module-scope throw lands well inside this.
      await Bun.sleep(6000);

      const alive = exitCode === null;
      try { pty.kill(); } catch {}
      killServer();
      rmSync(home, { recursive: true, force: true });

      // On failure the pty output is the only diagnostic — jmux deliberately
      // keeps crashes off stderr so they can't corrupt the alt screen.
      expect({ alive, exitCode, tail: output.slice(-400) }).toMatchObject({ alive: true });

      // It got far enough to own the terminal.
      expect(output).toContain("\x1b[?1049h");
    },
    20_000,
  );
});

// A corrupt config must stop jmux *before* it reaches the pty. This is the one
// startup behaviour no unit test can assert: ConfigStore's throw is covered in
// config.test.ts, but whether main.ts turns it into a diagnostic and a clean
// exit — rather than an unhandled stack and a half-started terminal — is only
// observable by running the thing.
//
// Deliberately not skipped when tmux is absent: the whole point is that jmux
// exits before it would need tmux at all.
describe("jmux refuses a corrupt config", () => {
  test("exits nonzero with a diagnostic naming the file", () => {
    const dir = mkdtempSync(join(tmpdir(), "jmux-corrupt-boot-"));
    const cfg = join(dir, "config.json");
    writeFileSync(cfg, "{ this is not json");
    try {
      const proc = Bun.spawnSync(
        ["bun", "run", join(import.meta.dir, "..", "main.ts"), "--config", cfg],
        {
          stdout: "pipe",
          stderr: "pipe",
          // jmux refuses to nest, and that refusal is also a nonzero exit with
          // a diagnostic — so inheriting these from a developer running the
          // suite inside jmux satisfies the exit-code assertion for the wrong
          // reason and fails only on the message.
          env: { ...process.env, JMUX: "", TMUX: "", TMUX_PANE: "" },
        },
      );
      expect(proc.exitCode).not.toBe(0);
      const err = new TextDecoder().decode(proc.stderr);
      expect(err).toContain("config.json");
      expect(err).toContain("not valid JSON");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});


// Nothing may write to stderr while the alt screen is up.
//
// jmux's stderr *is* the terminal it has just taken over, so a byte written
// there lands on the composited frame — and the renderer, which re-emits only
// cells whose attributes changed, may never paint over it. The adapter auth
// report is the case that always hit: `initAdapters` runs from a
// `queueMicrotask`, so it cannot resolve before module evaluation has enabled
// the alt screen, and a machine with a code host configured and no token
// corrupted its first frame every single boot.
//
// This is invisible to every unit test either side of the glue: the notice
// module's channel selection is covered in notice.test.ts, and what it is worth
// depends entirely on main.ts setting the flag in the same breath as the escape
// sequence that makes it true.
describe("jmux keeps stderr off the alt screen", () => {
  test.skipIf(!TMUX)(
    "an adapter that cannot authenticate reports without touching the frame",
    async () => {
      const home = mkdtempSync(join(tmpdir(), "jmux-stderr-"));
      mkdirSync(join(home, ".config", "jmux"), { recursive: true });
      // A host no credential can be found for, so the failure is deterministic
      // and needs no network: `readGlabToken` asks glab about `127.0.0.1:9`,
      // which it has never heard of, and the scratch HOME holds no token file.
      writeFileSync(
        join(home, ".config", "jmux", "config.json"),
        JSON.stringify({ adapters: { codeHost: { type: "gitlab", url: "http://127.0.0.1:9/api/v4" } } }),
      );

      let output = "";
      let exitCode: number | null = null;
      const pty = new Terminal(
        process.execPath,
        ["run", join(import.meta.dir, "..", "main.ts"), "--socket", SOCKET],
        {
          name: "xterm-256color",
          cols: 120,
          rows: 40,
          env: {
            ...process.env,
            HOME: home,
            TERM: "xterm-256color",
            JMUX: "",
            TMUX: "",
            TMUX_PANE: "",
            // Or the developer's own token makes this adapter authenticate and
            // the test passes while asserting nothing.
            GITLAB_TOKEN: "",
            GITLAB_PRIVATE_TOKEN: "",
            GITLAB_PERSONAL_ACCESS_TOKEN: "",
          },
        },
      );
      pty.onData((d: string) => { output += d; });
      pty.onExit((e: { exitCode: number }) => { exitCode = e.exitCode; });

      await Bun.sleep(6000);
      // Read before killing — `pty.kill()` fires onExit, so a check after it
      // reports the teardown rather than the boot.
      const alive = exitCode === null;
      try { pty.kill(); } catch {}
      killServer();

      const logPath = join(home, ".config", "jmux", "jmux.log");
      const log = existsSync(logPath) ? readFileSync(logPath, "utf-8") : "";
      rmSync(home, { recursive: true, force: true });

      expect({ alive, tail: output.slice(-400) }).toMatchObject({ alive: true });
      // The notice really fired — without this the assertion below passes for
      // the wrong reason on any boot that never reached the adapters.
      expect(log).toContain("gitlab adapter auth failed");
      // And it did not arrive as a raw stderr line on the frame. The `jmux: `
      // prefix belongs to the stderr channel alone; the toast carries the bare
      // message, so this discriminates between the two.
      const altScreen = output.indexOf("\x1b[?1049h");
      expect(altScreen).toBeGreaterThanOrEqual(0);
      expect(output.slice(altScreen)).not.toContain("jmux: gitlab adapter");
    },
    20_000,
  );
});
