// jmux's stderr *is* the user's terminal. Once the alt screen is up, a byte
// written there lands on the composited frame and stays until something
// repaints that cell — which the renderer, emitting only what changed, may
// never do. A GitLab adapter that failed to authenticate reported it by
// corrupting the first frame of every boot.
//
// So the channel is picked from one fact, and this covers the decision table.

import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { mkdtempSync, rmSync, readFileSync, existsSync } from "fs";
import { tmpdir } from "os";
import { resolve } from "path";
import { notify, setTuiActive, setNoticeSink, resetNotices, isTerminalGone, HandlerErrorFilter } from "../log";

let home: string;
let realHome: string | undefined;
let stderrLines: string[];
let realWrite: typeof process.stderr.write;

beforeEach(() => {
  home = mkdtempSync(resolve(tmpdir(), "jmux-notice-"));
  realHome = process.env.HOME;
  process.env.HOME = home;
  stderrLines = [];
  realWrite = process.stderr.write.bind(process.stderr);
  process.stderr.write = ((chunk: string) => {
    stderrLines.push(String(chunk));
    return true;
  }) as typeof process.stderr.write;
  resetNotices();
});

afterEach(() => {
  process.stderr.write = realWrite;
  if (realHome === undefined) delete process.env.HOME;
  else process.env.HOME = realHome;
  rmSync(home, { recursive: true, force: true });
  resetNotices();
});

function logContents(): string {
  const path = resolve(home, ".config", "jmux", "jmux.log");
  return existsSync(path) ? readFileSync(path, "utf-8") : "";
}

describe("notify", () => {
  test("before the alt screen, it writes to stderr", () => {
    notify("jmux", "gitlab adapter auth failed");
    expect(stderrLines.join("")).toBe("jmux: gitlab adapter auth failed\n");
  });

  test("while the TUI owns the terminal, it does not", () => {
    setTuiActive(true);
    const toasts: string[] = [];
    setNoticeSink((m) => toasts.push(m));
    notify("jmux", "gitlab adapter auth failed");
    expect(stderrLines).toEqual([]);
    expect(toasts).toEqual(["gitlab adapter auth failed"]);
  });

  test("the log gets it on either channel", () => {
    notify("jmux", "before");
    setTuiActive(true);
    setNoticeSink(() => {});
    notify("jmux", "after");
    const log = logContents();
    expect(log).toContain("[jmux] before");
    expect(log).toContain("[jmux] after");
  });

  // main.ts enables the alt screen ~1100 lines before `showToast`'s bindings
  // exist, and a notice raised in that gap must not fall back to stderr — the
  // frame is already up.
  test("a notice raised before the sink exists is held, not written to stderr", () => {
    setTuiActive(true);
    notify("jmux", "raised in the gap");
    expect(stderrLines).toEqual([]);

    const toasts: string[] = [];
    setNoticeSink((m) => toasts.push(m));
    expect(toasts).toEqual(["raised in the gap"]);
  });

  test("only the most recent held notice is flushed", () => {
    setTuiActive(true);
    notify("jmux", "first");
    notify("jmux", "second");
    const toasts: string[] = [];
    setNoticeSink((m) => toasts.push(m));
    expect(toasts).toEqual(["second"]);
    // Both are still on the record.
    expect(logContents()).toContain("[jmux] first");
  });

  test("once suppresses a repeat of the same message", () => {
    notify("jmux", "bad setting", { once: true });
    notify("jmux", "bad setting", { once: true });
    notify("jmux", "a different bad setting", { once: true });
    expect(stderrLines).toEqual([
      "jmux: bad setting\n",
      "jmux: a different bad setting\n",
    ]);
  });

  // A second failed authentication is a fact about a second attempt — after a
  // credential swap, for instance — so the default must repeat.
  test("without once, the same message repeats", () => {
    notify("jmux", "gitlab adapter auth failed");
    notify("jmux", "gitlab adapter auth failed");
    expect(stderrLines.length).toBe(2);
  });

  test("teardown hands the channel back to stderr", () => {
    setTuiActive(true);
    setNoticeSink(() => {});
    setTuiActive(false);
    setNoticeSink(null);
    notify("jmux", "jmux failed to start");
    expect(stderrLines.join("")).toBe("jmux: jmux failed to start\n");
  });
});

// What a throw out of a guarded event handler costs. This is the decision the
// frame loop, SIGWINCH, the pty reader and the screen-bridge write all share —
// and it lived in main.ts, which no test can import, so nothing asserted it.

describe("isTerminalGone", () => {
  test("the errnos that mean the tty is gone", () => {
    for (const code of ["EIO", "EPIPE", "EBADF", "ENXIO"]) {
      expect(isTerminalGone(Object.assign(new Error("write"), { code }))).toBe(true);
    }
  });

  test("an ordinary fault in a frame is not the terminal dying", () => {
    expect(isTerminalGone(new Error("cannot read property of undefined"))).toBe(false);
    expect(isTerminalGone(Object.assign(new Error("nope"), { code: "ENOENT" }))).toBe(false);
    expect(isTerminalGone(undefined)).toBe(false);
    expect(isTerminalGone("a string")).toBe(false);
  });
});

describe("HandlerErrorFilter", () => {
  test("a terminal-gone error always tears down, cap or no cap", () => {
    const filter = new HandlerErrorFilter(1);
    const gone = Object.assign(new Error("i/o error, write"), { code: "EIO" });
    expect(filter.classify("render", gone)).toBe("teardown");
    filter.classify("render", new Error("fills the cap"));
    expect(filter.classify("render", gone)).toBe("teardown");
  });

  test("a fault reproducing every frame is reported once", () => {
    const filter = new HandlerErrorFilter();
    const err = new Error("same every repaint");
    expect(filter.classify("render", err)).toBe("report");
    expect(filter.classify("render", err)).toBe("ignore");
    expect(filter.classify("render", err)).toBe("ignore");
  });

  // The tag is part of the key: the same message out of the pty reader and out
  // of the frame loop are different facts about different code.
  test("the same message under a different tag is a different fault", () => {
    const filter = new HandlerErrorFilter();
    expect(filter.classify("render", new Error("boom"))).toBe("report");
    expect(filter.classify("pty", new Error("boom"))).toBe("report");
  });

  // A message carrying a coordinate or an index defeats the dedupe, which is
  // exactly the repeating fault this exists for — so the cap is what stops the
  // log growing at the repaint rate for the life of the process.
  test("varying messages are capped, and the cap announces itself once", () => {
    const filter = new HandlerErrorFilter(3);
    for (let i = 0; i < 3; i++) {
      expect(filter.classify("render", new Error(`failed at column ${i}`))).toBe("report");
    }
    expect(filter.classify("render", new Error("failed at column 3"))).toBe("cap-notice");
    expect(filter.classify("render", new Error("failed at column 4"))).toBe("ignore");
    expect(filter.classify("render", new Error("failed at column 5"))).toBe("ignore");
  });

  test("a non-Error throw is classified rather than crashing the classifier", () => {
    const filter = new HandlerErrorFilter();
    expect(filter.classify("pty", "just a string")).toBe("report");
    expect(filter.classify("pty", "just a string")).toBe("ignore");
    expect(filter.classify("pty", undefined)).toBe("report");
  });
});
