import { $ } from "bun";
import { TmuxPty } from "./tmux-pty";
import { clipboardCopyCommand } from "./platform";
import { MIN_TMUX_VERSION, tmuxVersionOk } from "./tmux-version";
import { configFileIn, materializeAssets, skillIn } from "./assets";
import { currentChannel, upgradeCommand } from "./channel";
import {
  compareGeneration,
  DETACH_ON_DESTROY_COMMAND,
  GENERATION_OPTION,
  stampCommand,
  staleGenerationNotice,
  staleGenerationTitle,
} from "./config-generation";
import {
  editableUserTmuxConfig,
  formatUserTmuxConfig,
  parseUserTmuxConfig,
  resolveUserTmuxConfig,
  userTmuxConfigPath,
  userTmuxConfigWarning,
} from "./tmux-user-config";
import { detectSkill, installSkill, installSkills, uninstallIntegrations } from "./agent-hooks/skill";
import { OnboardingModal, type OnboardingPort } from "./onboarding/modal";
import { deriveStatus, type SetupFacts } from "./onboarding/status";
import { applyAdapterCredential } from "./adapter-credential";
import { ScreenBridge } from "./screen-bridge";
import { Renderer, getToolbarButtonRanges, getToolbarTabRanges, getModalPosition, buildToolbarButtons, type ToolbarConfig } from "./renderer";
import { InputRouter } from "./input-router";
import { sidebarWidthForCol, panelWidthForCol, type DragHandle } from "./drag";
import { Sidebar, rebuildSidebarColors } from "./sidebar";
import {
  GROUP_MODES, SORT_MODES, FILTER_MODES,
  groupModeLabel, sortModeLabel, filterModeLabel, migrateLegacySort,
  groupModeShort, sortModeShort, filterModeShort,
  cycleGroup, cycleSort, cycleFilter,
  type GroupMode, type SortMode, type FilterMode, type LegacySortMode,
} from "./sidebar-sort";
import {
  buildSessionWorkflow,
  detectDrift,
  driftSetupWarning,
  DRIFT_EVENTS,
  type SessionWorkflow,
  type StageRef,
  type WorkflowInputs,
} from "./workflow-drift";
import { buildFooter, layoutFooter, type FooterModel } from "./footer";
import { CommandPalette } from "./command-palette";
import { HelpModal } from "./help-modal";
import { KEYMAP, bindingsBySection, keysFor, shortKeys } from "./keymap";
import { InputModal } from "./input-modal";
import { ListModal, type ListItem } from "./list-modal";
import { ContentModal, type StyledLine } from "./content-modal";
import { renderMarkdownToStyledLines } from "./markdown";
import {
  NewSessionModal,
  tq,
  type NewSessionResult,
  type NewSessionProviders,
} from "./new-session-modal";
import { CaptureModal, type CaptureResult } from "./capture-modal";
import { buildPinCommands } from "./cli/pane";
import { buildGridHiddenCommands } from "./cli/session";
import type { CellAttrs } from "./cell-grid";
import { createGrid } from "./cell-grid";
import type { Modal } from "./modal";
import { rebuildModalAttrs, resizeOrClose } from "./modal";
import { rebuildChromeTokens } from "./chrome-tokens";
import {
  theme,
  neutralFg,
  setTheme,
  deriveTheme,
  pack,
  toHex,
  OSC11_QUERY,
} from "./theme";
import { StdinGate } from "./stdin-gate";
import { GRAPHICS_PROBE, CELL_SIZE_PROBE, DEFAULT_CELL_PIXELS, type CellPixels } from "./images/kitty";
import { ImageStore } from "./images/store";
import { ImagePlane } from "./images/plane";
import { scanForGraphics, PlacementTracker } from "./images/passthrough";
import { PtyPixels } from "./pty-pixels";
import { devServerUrl, scanDevServers, type DevServerDeps } from "./dev-servers";
import { BROWSER_BINARY, BROWSER_PANE_OPTION, BROWSER_PANE_FORMAT, BROWSER_RUNTIME_OPTION, browserSplitCommand, browserRuntimeBase, browserRuntimeDir, runtimeDirFits, browserActionArgv, browserActionEnv, parseBrowserPanes, pickBrowserPane, type BrowserPane } from "./browser-pane";
import { StoreImagePort, setImagePort } from "./images/port";
import { TmuxControl, type ControlEvent } from "./tmux-control";
import { DiffPanel } from "./diff-panel";
import { HunkClient } from "./hunk/client";
import {
  diffStats,
  formatDiffBadge,
  formatReviewPrompt,
  sessionByPid,
  supportsControlPlane,
  userNotes,
  type HunkNote,
  type HunkSession,
} from "./hunk/protocol";
import { DEFAULT_VIEW, parseSupportedFlags, sameView, spawnArgs, viewLabel, viewRequiredFlag, type HunkView } from "./hunk/view";
import { InfoPanel, rebuildInfoPanelColors } from "./info-panel";
import { parseViews, suggestLayout, cycleGroupBy, cycleSortBy, toggleSortOrder, matchesIssueFilter, pickUpNext, applyFilterPatch, toggleFilterValue, parkedStages, toggleParkedState, effectiveFilter, stageForState, stageInSidebar, stageShowsUnstarted, type PanelView } from "./panel-view";
import { transformIssues, transformMrs, buildViewNodes, itemsInGroup, checkedItems, renderView, createViewState, moveSelection, filterItems, rebuildPanelViewColors, computeViewLayout, splitRatioForSepRow, previewTabAtCol, previewTabRow, stepPreviewIndex, resolveActiveTab, DEFAULT_PANEL_SPLIT_RATIO, type ViewState, type ViewNode, type IssueSessionInfo } from "./panel-view-renderer";
import { formatIssueBadge, orderedSessionIssues } from "./session-view";
import {
  SESSION_TITLE_OPTION,
  TITLE_SIGNATURE_OPTION,
  PROMPT_OPTION,
  TITLE_CAPTURE_OPTION,
  MANUAL_SIGNATURE,
  displaySessionName, shouldGenerateTitle,
} from "./session-title/display";
import {
  titleSignature,
  buildTitlePrompt,
  parseTitle,
  promptTextFromHook,
  type TitleInput,
} from "./session-title/prompt";
import {
  TitleGenerator, spawnTitleRunner, resolveTitleConfig,
  MAX_CHARS_DEFAULT, MAX_CHARS_MIN, MAX_CHARS_MAX,
} from "./session-title/generator";
import {
  TITLE_PRESETS, TITLE_OFF, TITLE_CUSTOM, presetForCommand, commandForPreset,
  titlePresetOptions, formatTitleCommand, parseTitleCommand,
} from "./session-title/presets";
import {
  linkKey,
  drivingIssue,
  isIssueFinished,
  slugifyName,
  sanitizeBranchName,
  parseIssueLinkOption,
  formatIssueLinkOption,
  mergeIssueLinkIds,
  isIssueLinkFor,
  withoutIssueLink,
  ISSUE_LINK_OPTION,
  issueWorktreePath,
  resolveIssueSession,
  resolveIssueSessionName as sharedIssueSessionName,
} from "./issue-session";
import { createAdapters } from "./adapters/registry";
import { ActiveAdapters } from "./adapters/active-set";
import { writeCredential, readCredentials, resolveCredential, describeCredential } from "./credentials";
import { GITLAB_ENV_NAMES } from "./adapters/gitlab";
import { GITHUB_ENV_NAMES } from "./adapters/github";
import { PollCoordinator } from "./adapters/poll-coordinator";
import { SessionState } from "./session-state";
import type { SessionContext, WorkflowState, AdapterConfig } from "./adapters/types";
import { stageForIssue, STAGE_ORDER, STAGE_LABELS } from "./work-stage";
import {
  selectGhosts, ghostCapValue, formatGhostCap, editGhostCap, parseGhostCap, stepGhostCap,
  GHOST_CAP_ALL, type GhostQueue, type GhostCap,
} from "./ghosts";
import {
  detectMrTransitions,
  transitionTarget,
  TRANSITION_LABELS,
  sharedStatuses,
  type MrSnapshot,
  type TransitionEvent,
} from "./transitions";
import {
  isParked,
  clearStaleOverride,
  captureBaseline,
  detectSignals,
  DEFAULT_PARKING,
  UNPARK_TRIGGERS,
  UNPARK_TRIGGER_LABELS,
  UNPARK_TRIGGER_SHORT,
  parkingSetupWarning,
  type ParkingConfig,
  type ParkBaseline,
  type ParkContext,
  type UnparkTrigger,
} from "./parking";
import type { DemoContext } from "./demo/setup";
import type { SessionInfo, WindowTab, PaletteCommand, PaletteResult, AgentState } from "./types";
import { loadProjectDirsCache, saveProjectDirsCache } from "./project-dirs-cache";
import { ConfigStore, ConfigCorruptError, sanitizeTmuxSessionName, DEFAULT_IMAGE_MAX_ROWS, DEFAULT_BROWSER_PANE_SIZE, DEFAULT_BROWSER_DISPLAY_SCALE, DEFAULT_BROWSER_FPS, type JmuxConfig, type PipelineConfig } from "./config";
import {
  RepoFactsCache,
  canonicalizeRepoPath,
  buildWorktreeCommand,
  type RepoSettings,
  type WorkStage,
} from "./repo-settings";
import { buildProvisionPlan, SETUP_PANE_SIZE } from "./issue-provision";
import {
  resolveStateColors,
  STATE_COLOR_NAMES,
  DEFAULT_STATE_COLORS,
} from "./state-colors";
import { INTERNAL_SESSION_FILTER, PARK_SESSION } from "./glass/internal-sessions";
import { PinnedPaneTracker } from "./glass/pinned-pane-tracker";
import type { PaneLocation } from "./glass/types";
import { US, splitFields } from "./tmux-fields";
import { resolveIssueProject, attachProjectDrift, mayOfferLinearProjectRoute, prunableIssueRoutes } from "./project-routing";
import {
  PROJECT_SETTING_DEFAULTS,
  PROJECT_OPTION,
  isWritableProjectId,
  resolveProjectSettings,
  resolveSettingsFor,
  resolveLegacyTeams,
  projectById,
  projectForDir,
  projectSettingScope,
  projectLabel,
  makeProjectId,
  liveProjects,
  type ProjectSettings,
  type ProjectConfig,
  type ResolvedProjectSettings,
} from "./project";
import {
  PANE_ROW_FORMAT,
  parsePaneRowLines,
  electRepresentative,
  type PaneRow,
} from "./glass/representative";
import { orderSessions } from "./session-order";
import { applyGridExceptions, isGridHiddenValue } from "./glass/exceptions";
import { ReconcileLoop } from "./glass/reconcile-loop";
import { commitLeaveGlass, leaveGlassWithFallback } from "./glass/leave-glass";
import {
  normalizeViews,
  normalizeAxes,
  resolveActiveViewId,
  reloadViews,
  switchView,
  deleteView,
  addView,
  renameView,
  axesDiffer,
  type CommandCenterAxes,
  type CommandCenterView,
} from "./glass/views";
import { GlassView, type GlassTileSpec } from "./glass/view";
import { buildCcCommands } from "./glass/cc-commands";
import { renderStrip, layoutStrip, layoutStripActions, STRIP_ROWS, type StripAxisId, type PlacedAxisChip } from "./glass/strip";
import { DENSITIES, cycleDensity, normalizeDensity, type Density } from "./glass/density";
import { chipAtCol, type PlacedChip } from "./band-layout";
import { OtelReceiver } from "./otel-receiver";
import { computeFrameLayout, sidebarBottomRow, SIDEBAR_MIN_TERM_COLS, type FrameLayout } from "./frame-layout";
import { AgentStateTracker, coerceStaleAgentState } from "./agent-state";
import { logError, notify, setTuiActive, setNoticeSink, HandlerErrorFilter } from "./log";
import { AGENT_INTEGRATIONS, installAllAgents, screenTierMayWrite } from "./agent-hooks/registry";
import { BUILTIN_SIGNATURES, classifyPaneScreen, compileSignatures, hasSignatureFor } from "./agent-screen";
import { resolve, dirname, basename } from "path";
import { writeFileSync, readFileSync, existsSync, mkdirSync, appendFileSync, rmSync } from "fs";
import { homedir } from "os";
import pkg from "../package.json" with { type: "json" };

// --- Crash logging ---
// Fatal errors during boot were being swallowed by `start().catch(cleanup)` (and
// runtime uncaught errors only flashed on the alt-screen before teardown), which
// made real crashes undiagnosable. Record full stacks to ~/.config/jmux/crash.log.
function logCrash(kind: string, err: unknown): void {
  const stack = err instanceof Error && err.stack ? err.stack : String(err);
  const line = `${new Date().toISOString()} [${kind}] ${stack}\n`;
  try {
    const dir = `${homedir()}/.config/jmux`;
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    appendFileSync(`${dir}/crash.log`, line);
  } catch {}
  // Deliberately NOT writing to stderr: while the alt-screen TUI is active,
  // stderr bleeds into and corrupts the rendered screen. crash.log is the
  // reliable record; `cat ~/.config/jmux/crash.log` to read it.
}
/**
 * What a throw out of a guarded handler costs. The rules are in `log.ts`, which
 * a test can import; this file only performs the verdict.
 *
 * Up here with `cleanupRunning`, and for the same reason: `reportHandlerError`
 * reads it, and it is reachable from `renderFrame()` call sites that sit above
 * where it would naturally live.
 */
const handlerErrors = new HandlerErrorFilter();

/**
 * The single teardown in flight, if any. See `cleanup` for what it guards.
 *
 * Declared *here*, thousands of lines above the function that owns it, because
 * `reportHandlerError` calls `cleanup()` from the frame loop's catch block —
 * and `function cleanup` is hoisted while a `let` is not. A terminal-gone error
 * raised while module evaluation is still running would otherwise throw a
 * temporal-dead-zone `ReferenceError` out of the one block whose job is to stop
 * an error killing the process. That is the hazard CLAUDE.md names and
 * boot-smoke.test.ts exists for, and no test can reach it: the happy path never
 * enters the branch.
 */
let cleanupRunning: Promise<void> | null = null;

process.on("uncaughtException", (e) => {
  logCrash("uncaughtException", e);
  // Minimal terminal restore (exit alt-screen, show cursor) then fail fast.
  try {
    process.stdout.write("\x1b[?1049l\x1b[?25h");
  } catch {}
  process.exit(1);
});
// Log-only: preserve the runtime's default rejection handling (no forced exit),
// so a previously-survivable background rejection can't newly kill the TUI.
process.on("unhandledRejection", (e) => {
  logCrash("unhandledRejection", e);
});

// --- CLI commands (run and exit before TUI) ---

const VERSION = pkg.version;
const MIN_BUN_VERSION = "1.3.8";

function checkBunVersion(): void {
  // parseInt parses leading digits and stops at the first non-digit, so
  // canary/prerelease suffixes like "1.3.8-pre.1" survive intact.
  const parsePart = (s: string) => {
    const n = parseInt(s, 10);
    return Number.isFinite(n) ? n : 0;
  };
  const cur = Bun.version.split(".").map(parsePart);
  const min = MIN_BUN_VERSION.split(".").map(parsePart);
  for (let i = 0; i < min.length; i++) {
    if ((cur[i] ?? 0) > min[i]) return;
    if ((cur[i] ?? 0) < min[i]) {
      process.stderr.write(
        `jmux requires Bun ${MIN_BUN_VERSION}+ (you have ${Bun.version}). Run: bun upgrade\n`,
      );
      process.exit(1);
    }
  }
}

/**
 * The Keybindings block of `jmux --help`, built from src/keymap.ts. Written by
 * hand it drifted; generated it cannot.
 *
 * Lists only bindings with no `context`: a chord that works solely inside the
 * Command Center or a focused info panel means nothing to someone reading
 * `--help` before they have started jmux. `Ctrl-a ?` shows those in place,
 * which is what the section header points at.
 */
function helpKeybindings(): string {
  return bindingsBySection()
    .map(({ section, bindings }) => {
      const rows = bindings.filter((b) => !b.context);
      if (rows.length === 0) return null;
      const body = rows
        .map((b) => `    ${b.keys.padEnd(20)} ${b.label}`)
        .join("\n");
      return `  ${section}\n${body}`;
    })
    .filter((s): s is string => s !== null)
    .join("\n\n");
}

const HELP = `jmux — the terminal workspace for agentic development

Agents, editors, servers, logs.
All running. All visible. One terminal.

Run Claude Code, Codex, or aider in parallel — jmux shows you which
agents are working, which finished, and which need your review.
No Electron. No lock-in. Just your terminal.

Usage:
  jmux [session-name] [options]

Options:
  -L, --socket <name>      Use a separate tmux server socket
  --config <path>          Use a specific config file
                           (default ~/.config/jmux/config.json)
  --demo                   Run in demo mode with mock data
  --live                   With --demo: run real agents in the demo sessions
                           (needs the claude CLI; spends real tokens)
  --install-agent-hooks    Install agent state hooks (Claude Code, Codex, pi)
  --install-skill          Install the jmux-control skill for Claude Code
  --uninstall-integrations Remove everything the two commands above installed
  -v, --version            Show version
  -h, --help               Show this help

Examples:
  jmux                     Start with default session
  jmux my-project          Start with named session
  jmux -L work             Use isolated tmux server
  jmux --install-agent-hooks  Set up agent state tracking
  jmux --install-skill     Teach agents the jmux ctl CLI

Agent Control (JSON output):
  jmux ctl session list          List sessions
  jmux ctl session create        Create a session
  jmux ctl run-claude            Launch Claude Code in a new session
  jmux ctl pane capture          Read pane contents
  jmux ctl workflow board        Your stages, their sessions and unstarted work
  jmux ctl workflow board --group project
                                 The same sessions, bucketed by project
  jmux ctl workflow next --start Start the next thing in the queue
  jmux ctl --help                Show all ctl subcommands

Keybindings (Ctrl-a ? shows these in the app, and everything else):
${helpKeybindings()}

  Mouse
    Click sidebar        Switch to that session
    Click ? in toolbar   Keyboard shortcuts

https://github.com/jarredkenny/jmux`;

if (process.argv[2] === "ctl") {
  const { runCtl } = await import("./cli");
  await runCtl(process.argv.slice(3));
  process.exit(0);
}

if (process.argv.includes("-h") || process.argv.includes("--help")) {
  console.log(HELP);
  process.exit(0);
}

if (process.argv.includes("-v") || process.argv.includes("--version")) {
  console.log(`jmux ${VERSION}`);
  process.exit(0);
}

// --- Asset materialization (must precede every subcommand that reads assets) ---
//
// `bun build --compile` collapses `import.meta.dir` to `/$bunfs`, which tmux —
// a separate process — cannot read. The embedded assets are written to a real
// path here and `$JMUX_DIR` points at it.
//
// This sits above the subcommand branches deliberately: `--install-agent-hooks`
// reads the materialized pi extension, and it is handled below. Per CLAUDE.md,
// anything called at module scope may only touch bindings declared above it —
// `materializeAssets` is an import, so it qualifies.
let jmuxDir: string;
try {
  jmuxDir = materializeAssets();
} catch (err) {
  process.stderr.write(`${(err as Error).message}\n`);
  process.exit(1);
}
const configFile = configFileIn(jmuxDir);

// Export JMUX_DIR so every tmux subprocess (PTY, control, Restorer) inherits
// it. The config file expands "$JMUX_DIR/config/defaults.conf", which is
// resolved at config-load time against the tmux server's environment — which
// is inherited from this process. Setting it here means we don't need to
// `set-environment -g JMUX_DIR ...` after control-mode attaches.
process.env.JMUX_DIR = jmuxDir;
// Same mechanism, same reason: defaults.conf's `C-a y` bind pipes into
// $JMUX_COPY. Resolved here rather than in the conf so the platform branch is
// testable and lives in one place. Empty is meaningful — the bind reports it.
process.env.JMUX_COPY = clipboardCopyCommand();

if (process.argv.includes("--install-agent-hooks")) {
  installAgentHooks();
  process.exit(0);
}

if (process.argv.includes("--install-skill")) {
  process.exit(installSkill() ? 0 : 1);
}

if (process.argv.includes("--uninstall-integrations")) {
  process.exit(uninstallIntegrations() ? 0 : 1);
}

function installAgentHooks(): void {
  const reports = installAllAgents();

  const touched = reports.filter((r) => r.kind === "installed" || r.kind === "migrated");
  const failed = reports.filter((r) => r.kind === "failed");

  for (const report of reports) {
    const status =
      report.kind === "skipped"
        ? "not installed on this machine — skipped"
        : report.kind === "noop"
          ? "already up to date"
          : report.kind === "failed"
            ? "FAILED"
            : report.kind;
    console.log(`${report.label}: ${status}`);
    for (const note of report.notes) console.log(`  ${note}`);
  }

  if (touched.length > 0) {
    console.log("");
    console.log("Your jmux sidebar will show RUNNING / WAITING / COMPLETE per agent pane.");
  }
  if (failed.length > 0) process.exit(1);
}

// --- Bun version gate (TUI requires Bun.markdown.ansi) ---

checkBunVersion();

// --- Nesting guard (after CLI commands, before TUI) ---

if (process.env.JMUX) {
  console.error("Already running inside jmux.");
  process.exit(1);
}
process.env.JMUX = "1";

// --- TUI startup ---

// Check for --demo flag early (before config, before arg loop)
const demoMode = process.argv.includes("--demo");

// Same reason, and it must be the same shape: the config is built ~40 lines
// below, and the main arg loop does not run until several hundred lines after
// that. Without an early scan there is no way to point jmux at a config file
// other than the real one — which makes the corrupt-config startup path
// testable only against the developer's own ~/.config/jmux/config.json.
const configFlagAt = process.argv.indexOf("--config");
const configPathOverride: string | null =
  configFlagAt >= 0 ? (process.argv[configFlagAt + 1] ?? null) : null;
if (configFlagAt >= 0 && configPathOverride === null) {
  console.error("--config requires a path");
  process.exit(1);
}
let demoCtx: DemoContext | null = null;
let demoCleanup: ((ctx: DemoContext) => void) | null = null;

if (demoMode) {
  const mod = await import("./demo/setup");
  // `configFile` is resolved above (line ~268) — demo mode *starts* the tmux
  // server itself, and `-f` is only honored by the process that does, so this
  // is jmux's one chance to apply its config to the demo socket.
  demoCtx = mod.setupDemo({ configFile });
  demoCleanup = mod.cleanupDemo;

  // `--live` runs real agents in the demo's sessions instead of seeding their
  // state. Opt-in because it spends real tokens against the user's own agent
  // credentials — demo mode's promise is "no credentials needed", and this is
  // the one flag that breaks it, so it must never be reachable by accident.
  if (process.argv.includes("--live")) {
    const live = await import("./demo/live-agents");
    if (!live.agentAvailable()) {
      console.error("--live needs the `claude` CLI on PATH; running with seeded state instead.");
    } else {
      const ctx = demoCtx;
      live.startLiveAgents(ctx);
      // Deliberately not awaited: the trust dialog takes seconds to appear and
      // blocking here would hold the first frame behind it. jmux boots, the
      // panes settle in the background, and the sidebar picks up the state as
      // the emitters write it. The watcher then stays up for the life of the
      // demo so sessions created later — by `Ctrl-a u`, or `n` in the issue
      // panel — don't strand their agent on the same dialog.
      void live.acceptWorkspaceTrust(ctx);
      live.watchWorkspaceTrust(ctx);
    }
  }
}

/**
 * Report a bad configuration value once.
 *
 * `once` is what stops a hot reload of an unrelated key repeating a complaint
 * the user has already read. Keyed on the message itself: the same bad value
 * stays quiet, a *newly* bad one still speaks up.
 *
 * The channel is `notify`'s to pick. This runs both at boot — before the alt
 * screen, where stderr is what a user watching their first run sees — and from
 * the config watcher, which rebuilds the title generator long after the alt
 * screen has taken the terminal and where stderr is frame corruption.
 */
function warnConfig(message: string): void {
  notify("jmux", message, { once: true });
}

let configStore: ConfigStore;
try {
  configStore = new ConfigStore(demoCtx?.configPath ?? configPathOverride ?? undefined);
} catch (e) {
  if (e instanceof ConfigCorruptError) {
    // Deliberately before the alt screen, the snapshot restore and the tmux
    // pty — all of which start below this line. Exiting here costs the user
    // nothing but a message; starting anyway meant the first setting change
    // overwrote a file they could still have fixed by hand.
    process.stderr.write(
      `jmux: ${e.message}\n` +
      `jmux: refusing to start rather than overwrite it.\n` +
      `jmux: fix the file, or move it aside and jmux will start with defaults.\n`,
    );
    process.exit(1);
  }
  throw e;
}

// --- Which tmux config jmux sources on the user's behalf ---
//
// Resolved once, here, and never again: tmux reads `-f` only when it *starts* a
// server, so this process gets exactly one chance to decide. Everything
// downstream — the `$JMUX_USER_CONF` export the loader reads, the generation
// stamp, the settings row's "restart to apply" — has to agree about what that
// decision was, which is why they all read this binding rather than re-deriving
// it from config.
//
// Demo mode is forced off rather than left to config: it *started* its server
// above, before this line existed, with no user config in its environment. A
// resolution that disagreed would stamp the server with a config it never
// loaded.
const userTmuxConfig = resolveUserTmuxConfig(
  demoCtx ? false : configStore.config.userTmuxConfig,
  { home: homedir(), xdgConfigHome: process.env.XDG_CONFIG_HOME },
  existsSync,
);
const userTmuxConfPath = userTmuxConfigPath(userTmuxConfig);
const userTmuxConfigNotice = userTmuxConfigWarning(userTmuxConfig);
if (userTmuxConfigNotice) warnConfig(userTmuxConfigNotice);
// Empty is meaningful and is the whole off switch — config/tmux.conf gates its
// step 2 on this being non-empty. Same mechanism as JMUX_DIR and JMUX_COPY: the
// tmux server inherits this process's environment, and expands the variable
// when it loads the config.
process.env.JMUX_USER_CONF = userTmuxConfPath;

let sidebarWidth = configStore.config.sidebarWidth || 26;
// `Ctrl-a \` — the sidebar hidden by the user, as opposed to by the terminal
// being too narrow for it. Deliberately not persisted: this is "give the panes
// the whole terminal for a minute", not a preference, and a hidden sidebar
// that survived a restart would take away the surface that explains how to get
// it back.
let sidebarHidden = false;
const BORDER_WIDTH = 1;
// Drag-handle chrome + live-resize state. `hoveredHandle` drives the accent
// that makes the one-column handles findable at all, and stays lit for the
// duration of a drag. `pendingDragResize` holds the most recent tracked
// handle position; applyPendingDragResize() turns it into a real relayout,
// throttled to DRAG_RESIZE_INTERVAL_MS so a fast drag can't fire a tmux
// resize + xterm reflow per pointer event.
let hoveredHandle: DragHandle | null = null;
let pendingDragResize: { handle: DragHandle; col: number } | null = null;
let dragResizeTimer: ReturnType<typeof setTimeout> | null = null;
let lastDragResizeAt = 0;
// Whether the in-flight drag has actually changed a width yet. A cancel only
// persists if it has — otherwise a stray press-then-keystroke would rewrite
// config for a drag that never moved.
let dragDidResize = false;
// Where the info panel's list/detail split sits, as a fraction of the
// splittable rows. Unlike the two width drags this needs no relayout — the
// panel grid is rebuilt every frame — so it applies straight through with no
// throttle.
let infoPanelSplitRatio =
  configStore.config.infoPanelSplitRatio ?? DEFAULT_PANEL_SPLIT_RATIO;
const DRAG_RESIZE_INTERVAL_MS = 33; // ~30fps, matching RENDER_INTERVAL_ACTIVE
const toolbarEnabled = true;
// Opt-in second toolbar row showing each window's git branch. Read once at
// startup; changing it requires a restart (toolbarHeight feeds PTY sizing).
const windowBranchesEnabled = configStore.config.windowBranches === true;
const toolbarHeight = toolbarEnabled ? (windowBranchesEnabled ? 2 : 1) : 0;
// Per-repo workflow settings. Only the git facts are cached (see RepoFactsCache);
// the config half is read fresh on every resolution so a settings edit applies
// without an invalidation step. There is deliberately no module-level
// `claudeCommand` any more — the answer depends on which repo you are asking about.
const repoFacts = new RepoFactsCache();

/** Effective workflow settings for a directory. A null dir yields global defaults. */
/**
 * Effective workflow settings for a directory.
 *
 * Resolves through **Projects**, not `repos[key]`: the migration removes that
 * map, so continuing to read it would silently drop every per-repo setting a
 * user had — their agent command, their base branch — the moment they upgraded.
 *
 * The Project comes from the directory when exactly one claims it. A shared
 * directory resolves to no Project and falls to the global tier, which is the
 * honest answer: that ambiguity is precisely what the `@jmux-project` stamp
 * exists to settle, and callers holding a session should pass its id.
 *
 * Runtime bare-repo detection still seeds `wtmIntegration`, exactly as
 * `resolveForRepo` did.
 */
function repoSettingsFor(
  dir: string | null | undefined,
  projectId?: string | null,
): ResolvedProjectSettings {
  return resolveSettingsFor(configStore.config, {
    dir,
    projectId,
    bare: dir ? repoFacts.get(dir).bare : false,
  });
}

/** Settings for a live session, preferring its Project stamp over its path. */
function sessionSettingsFor(sessionName: string): ResolvedProjectSettings {
  const session = currentSessions.find((s) => s.name === sessionName);
  return repoSettingsFor(sessionDir(sessionName), session?.projectId ?? null);
}

/**
 * The Project the attached session belongs to, preferring its stamp.
 *
 * Falls back to the directory, which is unambiguous for every Project that does
 * not share a `dir` — and null when it is, since that is exactly what the stamp
 * is for and guessing would edit settings on the wrong Project.
 */
/**
 * Route an issue to a Project, with everything this process knows.
 *
 * The one call site for `resolveIssueProject` in the TUI, so the sidebar, the
 * ghost preview and group start cannot answer differently.
 */
/**
 * Cached because the callers are hot and quadratic without it.
 *
 * `issueRepoDir` resolves through the router, and `recomputeSessionBands` reaches
 * it once per issue per drift event on every poll — rebuilding this map each
 * time is sessions x contexts per call, so the poll became O(n^2) the moment
 * repo resolution stopped being a plain map lookup.
 *
 * Invalidated wherever the session list is replaced or a context updates, which
 * are the only two things it derives from. Cheap to rebuild, so a missed
 * invalidation costs a stale answer for one tick rather than a leak — but both
 * writers are listed below so there is nowhere else to forget.
 */
let sessionIssueIndex: Map<string, SessionInfo> | null = null;

function invalidateSessionIssueIndex(): void {
  sessionIssueIndex = null;
}

function sessionByIssueId(): Map<string, SessionInfo> {
  if (sessionIssueIndex) return sessionIssueIndex;
  const index = new Map<string, SessionInfo>();
  for (const sess of currentSessions) {
    for (const i of pollCoordinator.getContext(sess.name)?.issues ?? []) {
      if (!index.has(i.id)) index.set(i.id, sess);
    }
  }
  sessionIssueIndex = index;
  return index;
}

function resolveIssueProjectFor(
  issue: Pick<import("./adapters/types").Issue, "id" | "team" | "teamId" | "linearProjectId">,
  index: Map<string, SessionInfo> = sessionByIssueId(),
): import("./project-routing").RoutingOutcome {
  const linked = index.get(issue.id);
  return resolveIssueProject(
    {
      id: issue.id,
      teamId: issue.teamId,
      teamName: issue.team ?? undefined,
      linearProjectId: issue.linearProjectId,
    },
    configStore.config.projects ?? [],
    configStore.config.routes ?? {},
    { hasSession: !!linked, sessionProjectId: linked?.projectId ?? null },
  );
}

/** One sentence naming what went wrong, for a notice or a preflight line. */
function describeRoutingOutcome(
  issue: import("./adapters/types").Issue,
  outcome: import("./project-routing").RoutingOutcome,
): string {
  switch (outcome.kind) {
    case "resolved":
      return `${issue.identifier} → ${outcome.project.title} (${outcome.via})`;
    case "unclaimed":
      return `${issue.identifier} belongs to team "${outcome.teamName ?? "?"}", which no project claims.`;
    case "ambiguous":
      return `${issue.identifier} could go to ${outcome.candidates.map((c) => c.title).join(" or ")}.`;
    case "conflict":
      return `${issue.identifier} has conflicting routes — ${outcome.evidence.join("; ")}.`;
    case "orphaned":
      return `${issue.identifier}'s session names a project that no longer exists.`;
  }
}

function projectForCurrentSession(): ProjectConfig | null {
  const session = currentSessions.find((s) => s.id === currentSessionId);
  if (!session) return null;
  const all = configStore.config.projects ?? [];
  return projectById(all, session.projectId ?? null)
    ?? projectForDir(all, sessionDir(session.name));
}

/** The directory a live session is rooted in, or null if we don't know it yet. */
function sessionDir(name: string): string | null {
  const session = currentSessions.find((s) => s.name === name);
  return session ? (sessionDetailsCache.get(session.id)?.path ?? null) : null;
}

/** Effective settings for the session the user is currently attached to. */
function currentRepoSettings(): ResolvedProjectSettings {
  const name = currentSessions.find((s) => s.id === currentSessionId)?.name;
  return repoSettingsFor(name ? sessionDir(name) : null);
}

/** The global-default tier alone, with built-in defaults filled in. */
function repoDefaultsView(): ResolvedProjectSettings {
  return resolveProjectSettings(configStore.config.projectDefaults, undefined);
}

let cacheTimersEnabled = configStore.config.cacheTimers !== false;
let agentPaneRegex = configStore.config.agentPaneCommandRegex ?? "codex";
let pinnedSessions = new Set<string>(configStore.config.pinnedSessions ?? []);
let infoPanelWidth: number | null = configStore.config.infoPanelWidth ?? null;
let diffPanelSplitRatio = configStore.config.diffPanel?.splitRatio ?? 0.4;
let hunkCommand = configStore.config.diffPanel?.hunkCommand ?? "hunk";

/**
 * The session-title generator, or null when titling is off.
 *
 * `sessionTitle.command` unset is the entire off switch — no second boolean —
 * so a null generator is what every caller checks, and the whole feature
 * disappears behind one `?.`. A *malformed* `sessionTitle` block lands on the
 * same null, but says so first: see `resolveTitleConfig` for why silence there
 * is indistinguishable from the off state and therefore unusable.
 *
 * Everything this touches *at call time* is declared above it (`configStore`,
 * `warnConfig`). `currentSessions`, `control` and `showToast` are only
 * reached from inside the callbacks, which cannot run before the first title
 * comes back — see boot-smoke.test.ts for why that distinction is load-bearing
 * at module scope in this file.
 */
function makeTitleGenerator(): TitleGenerator | null {
  const cfg = resolveTitleConfig(configStore.config.sessionTitle ?? null, warnConfig);
  if (!cfg) return null;
  return new TitleGenerator(
    cfg,
    spawnTitleRunner,
    (sessionName, title, signature) => {
      const session = currentSessions.find((s) => s.name === sessionName);
      if (!session) return;
      control
        .sendCommand(
          `set-option -t ${tq(session.id)} ${SESSION_TITLE_OPTION} ${tq(title)} ; ` +
            `set-option -t ${tq(session.id)} ${TITLE_SIGNATURE_OPTION} ${tq(signature)}`,
        )
        .catch(() => {});
    },
    // Explicitly-requested runs only — the generator decides which those are.
    (sessionName, reason) => {
      logError("jmux", `session title for ${sessionName} failed: ${reason}`);
      showToast(`Could not name ${sessionName} — ${reason}`);
    },
  );
}

let titleGenerator: TitleGenerator | null = makeTitleGenerator();

/** The capture gate the prompt hook reads, as this config wants it set. */
function titleCaptureCommand(): string {
  return titleGenerator
    ? `set-option -g ${TITLE_CAPTURE_OPTION} 1`
    : `set-option -gu ${TITLE_CAPTURE_OPTION}`;
}

// jmuxDir / configFile are resolved far above, before the subcommand branches.

// Parse args: jmux [session] [--socket name] [--demo]
let sessionName: string | undefined;
let socketName: string | undefined = demoCtx?.socketName;
for (let i = 2; i < process.argv.length; i++) {
  const arg = process.argv[i];
  if (arg === "--demo") {
    continue; // already handled above
  } else if (arg === "--live") {
    // Handled above, but only meaningful alongside --demo. Silently ignoring it
    // would leave someone watching a sidebar of seeded state believing they
    // were looking at real agents.
    if (!demoMode) {
      console.error("--live requires --demo");
      process.exit(1);
    }
    continue;
  } else if (arg === "--config") {
    i++; // already read above, before the config store was built
    continue;
  } else if (arg === "--socket" || arg === "-L") {
    if (demoMode) {
      console.error("--socket cannot be used with --demo");
      process.exit(1);
    }
    socketName = process.argv[++i];
  } else if (arg.startsWith("-")) {
    console.error(`Unknown option: ${arg}`);
    console.error("Run 'jmux --help' for usage.");
    process.exit(1);
  } else if (!sessionName) {
    sessionName = arg;
  } else {
    console.error(`Unexpected argument: ${arg}`);
    console.error("Run 'jmux --help' for usage.");
    process.exit(1);
  }
}
// Preflight checks — offer to install missing dependencies
function hasCommand(cmd: string[]): boolean {
  try {
    return Bun.spawnSync(cmd, { stdout: "pipe", stderr: "pipe" }).exitCode === 0;
  } catch {
    return false;
  }
}

/** `tmux -V` output, or null when tmux is not installed. */
function tmuxVersionOutput(): string | null {
  try {
    const result = Bun.spawnSync(["tmux", "-V"], { stdout: "pipe", stderr: "pipe" });
    if (result.exitCode !== 0) return null;
    return new TextDecoder().decode(result.stdout).trim();
  } catch {
    return null;
  }
}

async function preflight(): Promise<void> {
  const missing: string[] = [];
  const version = tmuxVersionOutput();

  if (version === null) {
    missing.push("tmux");
  } else if (!tmuxVersionOk(version)) {
    // Previously this only checked that `tmux -V` exited 0, so a user on 2.8
    // sailed through and hit a confusing failure later. This path serves the
    // brew and npm channels, which the shell installer never touches.
    console.log(`\njmux requires tmux ${MIN_TMUX_VERSION} or newer (you have ${version.replace(/^tmux /, "")}).`);
    console.log(
      process.platform === "darwin"
        ? "Upgrade with:\n\n  brew upgrade tmux\n"
        : "Upgrade it with your package manager, or build from source.\n",
    );
    process.exit(1);
  }

  if (missing.length === 0) return;

  const isMac = process.platform === "darwin";
  const hasBrew = isMac && hasCommand(["brew", "--version"]);
  const hasApt = !isMac && hasCommand(["apt", "--version"]);

  // Plain stdout, deliberately: there is no alt screen yet, and on a clean
  // machine this may have to install tmux before jmux can run at all. What it
  // can be is the first step of one flow rather than an error report — the
  // person reading this has just installed jmux and wants to use it.
  console.log(`\nWelcome to jmux.\n`);
  console.log("It runs several coding agents at once, each in its own tmux session,");
  console.log(`so it needs ${missing.join(" and ")} before it can start.\n`);

  if (hasBrew || hasApt) {
    const pm = hasBrew ? "brew" : "sudo apt";
    const installCmd = `${pm} install ${missing.join(" ")}`;
    console.log(`  ${installCmd}\n`);

    process.stdout.write("Run that now, and carry on into jmux? [Y/n] ");
    const response = await new Promise<string>((resolve) => {
      process.stdin.setRawMode?.(false);
      process.stdin.resume();
      process.stdin.once("data", (data) => {
        process.stdin.pause();
        resolve(data.toString().trim().toLowerCase());
      });
    });

    if (response === "" || response === "y" || response === "yes") {
      console.log(`\nRunning: ${installCmd}\n`);
      try {
        const args = hasBrew
          ? ["brew", "install", ...missing]
          : ["sudo", "apt-get", "install", "-y", ...missing];
        const result = Bun.spawnSync(args, { stdout: "inherit", stderr: "inherit" });
        if (result.exitCode !== 0) {
          console.error(`\nThat didn't work. Install ${missing.join(" and ")} yourself, then run jmux again.`);
          process.exit(1);
        }
      } catch {
        console.error(`\nThat didn't work. Install ${missing.join(" and ")} yourself, then run jmux again.`);
        process.exit(1);
      }
      console.log("\nDone. Starting jmux — it will walk you through the rest.\n");
      return;
    }
  } else {
    // No package manager detected — just show instructions
    if (isMac) {
      console.log("Install Homebrew first — https://brew.sh — then run:");
      console.log(`  brew install ${missing.join(" ")}`);
    } else {
      console.log("Install it with your package manager, then run jmux again:");
      console.log(`  apt install ${missing.join(" ")}`);
      console.log(`  dnf install ${missing.join(" ")}`);
      console.log(`  pacman -S ${missing.join(" ")}`);
    }
  }

  process.exit(1);
}
await preflight();

const cols = process.stdout.columns || 80;
const rows = process.stdout.rows || 24;
// Single source of truth for the frame's column geometry (sidebar │ border │
// main │ divider │ panel) — see src/frame-layout.ts. `relayout()` (defined
// once `pty`/`bridge`/`sidebar`/`inputRouter` exist, below) recomputes this on
// every resize/diff-panel/sidebar-width change; this initial call only seeds
// the values needed to construct those objects at boot.
let layout: FrameLayout = computeFrameLayout({
  termCols: cols,
  termRows: rows,
  sidebarWidth,
  sidebarHidden,
  borderWidth: BORDER_WIDTH,
  toolbarRows: toolbarHeight,
  diffState: "off",
  requestedPanelCols: 0,
  // Matches relayout()'s `base` (below) — the top rule is on from first
  // paint; the footer is disabled (see main.ts footer-removal notes).
  frameRulesEnabled: true,
  footerEnabled: false,
});
let mainCols = layout.main.w;

// The settings, workflow and ghost-preview screens are full-screen takeovers
// with no window tabs — they pass toolbar: null — so they render through
// this dedicated chrome-less layout instead of the shared `layout` above:
// toolbarRows: 0 collapses resolveChrome's whole ladder to NONE (see
// frame-layout.ts), so there's no blank toolbar-row strip above them and no
// footer band clipping their bottom. Column geometry (sidebar span,
// borderCol, main.x) is identical to `layout` — only the row bands differ —
// so this is recomputed alongside `layout` everywhere `layout` changes
// (relayout()) and applied via applyChromeLayout() whenever such a surface
// is entered or left (those transitions don't go through relayout()). The
// Command Center is not one of these: it shares the frame with the docked
// panel, so `layout` itself carries its row bands while the grid is up.
let fullScreenLayout: FrameLayout = computeFrameLayout({
  termCols: cols,
  termRows: rows,
  sidebarWidth,
  sidebarHidden,
  borderWidth: BORDER_WIDTH,
  toolbarRows: 0,
  diffState: "off",
  requestedPanelCols: 0,
  frameRulesEnabled: false,
  footerEnabled: false,
});

// Toolbar buttons and window tabs
let hoveredToolbarButton: string | null = null;
let currentWindows: WindowTab[] = [];
let hoveredTabId: string | null = null;
let hoveredPanelTabId: string | null = null;
let startupComplete = false;

function getSnapshotHealth(): import("./snapshot").SnapshotHealth {
  // Suppressed when the user has explicitly opted out of snapshots.
  if (!configStore.config.snapshot?.enabled) return "disabled";
  // A permanently-lost control channel is reported first — capture is stopped.
  if (controlChannelLost) return "control_channel_lost";
  // Once the Snapshotter is up it owns the health verdict (per-subsystem signals).
  if (snapshotter) return snapshotter.getHealth();
  // Before/without a Snapshotter, fall back to the boot lock outcome so a
  // locked-out or errored boot still surfaces a specific state (this is the
  // exact gap that hid the two-month silent failure).
  return boot?.lockHealth ?? "starting";
}

/** Maps a health verdict to a short toolbar label, or null when nothing is wrong. */
function snapshotChipLabel(h: import("./snapshot").SnapshotHealth): string | null {
  switch (h) {
    case "disabled":
    case "healthy":
    case "starting":
      return null;
    case "locked_live":
      return "snapshot: other jmux";
    case "stale":
      return "snapshot stale";
    case "error":
      return "snapshot error";
    case "stopped":
      return "snapshot off";
    case "control_channel_lost":
      return "control lost";
  }
}

/**
 * Name and key for the hovered toolbar button, read out of src/keymap.ts so
 * the toolbar can never name a chord the keymap disagrees with.
 *
 * Button ids and binding ids line up for all but the panel toggle, whose
 * button is `panel` and whose binding is the palette command `diff-toggle`.
 * One alias beats renaming either, both of which are wired to live actions.
 */
const TOOLBAR_BUTTON_BINDING: Record<string, string> = { panel: "diff-toggle" };

function toolbarHoverHint(): { label: string; keys: string } | null {
  if (!hoveredToolbarButton) return null;
  const id = TOOLBAR_BUTTON_BINDING[hoveredToolbarButton] ?? hoveredToolbarButton;
  const binding = KEYMAP.find((b) => b.id === id);
  if (!binding) return null;
  return { label: binding.label, keys: shortKeys(binding.keys) };
}

/**
 * Root for the private runtime directories browser panes get, one per pane.
 *
 * Under the real runtime home rather than a temp dir, so the sockets inside
 * inherit the permissions and lifetime the user's system already gives that
 * tree. Namespaced by pid so two jmux instances cannot hand out the same
 * directory, and so shutdown knows which subtree is ours to remove.
 */
function browserRuntimeRoot(): string {
  return `${browserRuntimeBase()}/browser/${process.pid}`;
}

let browserRuntimeSeq = 0;

/**
 * A directory no other browser pane will be given.
 *
 * Created here rather than left to terminal-browser: it makes the directory it
 * needs, but only after deciding there is no daemon to attach to, and that
 * decision is the whole point of handing it a fresh one.
 */
function allocBrowserRuntimeDir(): string {
  const dir = browserRuntimeDir(`${process.pid}/${++browserRuntimeSeq}`);
  if (!runtimeDirFits(dir)) {
    // The socket terminal-browser puts under here would be over the platform's
    // limit, and the failure it produces is a bare EINVAL that says nothing
    // about path length. Sharing is the lesser wrong: panes mirror each other,
    // which is at least visible.
    logError("browser runtime dir", `too long for a unix socket: ${dir}`);
    return "";
  }
  try {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
  } catch (err) {
    // Nothing to do but share, which is the pre-isolation behaviour: panes
    // mirror each other, and that beats refusing to open a browser at all.
    logError("browser runtime dir", String(err));
    return "";
  }
  return dir;
}

/**
 * Is terminal-browser on PATH? Memoized: makeToolbar runs on every frame, and
 * a PATH walk per frame to answer a question whose answer changes at most once
 * per install is not a question worth asking twice.
 */
let browserInstalled: boolean | null = null;
function isBrowserInstalled(): boolean {
  if (browserInstalled === null) browserInstalled = Bun.which(BROWSER_BINARY) !== null;
  return browserInstalled;
}

/**
 * Forget the cached answer. Called from the one place that discovers the
 * truth the hard way — a keypress that found nothing installed — so a browser
 * installed since startup surfaces the toolbar button instead of leaving it
 * hidden until a restart while `Ctrl-a b` quietly works.
 */
function forgetBrowserInstalled(): void {
  browserInstalled = null;
}

/**
 * Whether the checklist still has work the user has not declined.
 *
 * Cached per frame's worth of time: every row's detector touches the
 * filesystem, and this runs from makeToolbar, which runs on every frame.
 */
let setupOutstandingCache: { at: number; value: boolean } | null = null;
const SETUP_OUTSTANDING_TTL_MS = 5000;
function setupStepsOutstanding(): boolean {
  const now = Date.now();
  if (setupOutstandingCache && now - setupOutstandingCache.at < SETUP_OUTSTANDING_TTL_MS) {
    return setupOutstandingCache.value;
  }
  let value = false;
  try {
    value = deriveStatus(buildSetupFacts()).outstanding;
  } catch {
    // A detector throwing must not take the toolbar down with it.
    value = false;
  }
  setupOutstandingCache = { at: now, value };
  return value;
}

/**
 * The checklist's last step: prove the configuration actually works.
 *
 * Green configuration rows prove configuration. This proves *function* — the
 * same reason `--wait` polls for the setup pane exiting rather than trusting
 * that a directory exists.
 *
 * Deliberately read-only. An earlier shape provisioned a throwaway session and
 * tore it down, which on a wtm repo means creating and deleting a real worktree
 * and branch on somebody's machine to answer a question — and leaves debris if
 * it fails halfway, which is exactly when it would fail. Every gate below is
 * the same fact the real path reads, checked without writing anything.
 */
interface PreflightCheck {
  label: string;
  ok: boolean;
  detail: string;
}

/**
 * The checks that need a subprocess, run on demand rather than derived.
 *
 * `runSetupPreflight` proves *configuration* — a directory exists, a binary is
 * on PATH. These prove *function*: that the directory is a git repo at all, and
 * that the base branch Start would fork from actually resolves. Both are
 * ordinary reasons a Start fails with everything above it green.
 *
 * Deliberately read-only. The spec called for a throwaway session provisioned
 * and torn down, and that is a destructive act — it creates a branch and a
 * worktree in the user's repo — which is not something a checklist row should
 * fire without asking. These catch the same failures without touching anything.
 */
let deepPreflight: { dir: string; isRepo: boolean; base: string | null } | null = null;

async function runDeepPreflight(): Promise<void> {
  const projects = (configStore.config.projects ?? []).filter((p) => p.deletedAt === undefined);
  const project = projectForCurrentSession() ?? (projects.length === 1 ? projects[0] : null);
  if (!project) { deepPreflight = null; return; }
  const isRepo = (await gitOutput(project.dir, ["rev-parse", "--git-dir"])) !== null;
  const base = isRepo ? await resolveBaseBranch(project.dir) : null;
  deepPreflight = { dir: project.dir, isRepo, base };
  scheduleRender();
}

function runSetupPreflight(): PreflightCheck[] {
  const checks: PreflightCheck[] = [];
  const projects = (configStore.config.projects ?? []).filter((p) => p.deletedAt === undefined);

  // Only the Project actually in play, or the sole one when there is exactly
  // one. Falling back to projects[0] reported on a Project the user has nothing
  // to do with — and a preflight that passes for the wrong thing is worse than
  // one that fails.
  const project = projectForCurrentSession() ?? (projects.length === 1 ? projects[0] : null);
  checks.push({
    label: "A project to work in",
    ok: project !== null,
    detail: project
      ? project.title
      : projects.length === 0
        ? "none configured — add one in Settings"
        : "not in a project session — switch to one, or open this from its session",
  });

  const dirOk = project !== null && existsSync(project.dir);
  checks.push({
    label: "Its repository exists",
    ok: dirOk,
    detail: project ? project.dir.replace(homedir(), "~") : "—",
  });

  const settings = project ? repoSettingsFor(project.dir, project.id) : null;

  const agent = settings?.agentCommand ?? "";
  const agentBin = agent.trim().split(/\s+/)[0] ?? "";
  const agentOk = agentBin.length > 0 && Bun.which(agentBin) !== null;
  checks.push({
    label: "The agent command runs",
    ok: agentOk,
    detail: agentOk ? agent : `${agentBin || "unset"} is not on PATH`,
  });

  const wtm = settings?.wtmIntegration === true;
  const toolOk = !wtm || Bun.which("wtm") !== null;
  checks.push({
    label: "The worktree tool is available",
    ok: toolOk,
    detail: wtm ? (toolOk ? "wtm" : "wtm is not on PATH") : "git worktree",
  });

  const present = AGENT_INTEGRATIONS.filter((a) => a.isPresent());
  const hooksOk = present.length === 0 || present.every((a) => a.detect() === "current");
  checks.push({
    label: "Agent state reaches the sidebar",
    ok: hooksOk,
    detail: present.length === 0
      ? "no agents installed"
      : hooksOk ? present.map((a) => a.label).join(", ") : "hooks out of date",
  });

  // Only reported once actually run, and only for the Project it was run
  // against — a stale answer about a different repo is worse than none.
  const deep = project && deepPreflight?.dir === project.dir ? deepPreflight : null;
  checks.push({
    label: "It is a git repository",
    ok: deep === null || deep.isRepo,
    detail: deep === null
      ? "not checked yet — press Enter"
      : deep.isRepo ? "yes" : "no git repository at that path",
  });
  checks.push({
    label: "The base branch resolves",
    ok: deep === null || deep.base !== null,
    detail: deep === null
      ? "not checked yet — press Enter"
      : deep.base ?? "no main, master or configured branch exists",
  });

  const tracker = adapters.issueTracker;
  const declined = configStore.config.setup?.tracker === "never";
  checks.push({
    label: "The tracker answers",
    ok: declined || tracker?.authState === "ok",
    detail: declined
      ? "not using one"
      : tracker?.authState === "ok"
        ? (tracker.identity?.organization ?? "connected")
        : `not connected — check ${tracker?.authHint ?? "the tracker settings"}`,
  });

  return checks;
}

function makeToolbar(): ToolbarConfig {
  return {
    buttons: buildToolbarButtons({
      panelActive: diffPanel.isActive(),
      // Both conditions, because the button stands for an action that needs
      // both — openBrowserPane refuses on either, and a button that opens a
      // notice is not a button.
      browserAvailable: isBrowserInstalled() && imagesOn(),
      setupPending: setupStepsOutstanding(),
    }),
    mainCols,
    hoveredButton: hoveredToolbarButton,
    hoverHint: toolbarHoverHint(),
    tabs: currentWindows,
    hoveredTabId,
    // A live undo takes the chip: it is transient and time-boxed, and being
    // able to take the write back matters more for those 20s than ambient
    // snapshot health does.
    statusChip: undoChipLabel() ?? toastLabel() ?? snapshotChipLabel(getSnapshotHealth()),
  };
}

/**
 * Builds the footer's model from live state. The footer itself is disabled
 * (footerEnabled: false) — the snapshot chip and version indicator moved
 * back to the toolbar and sidebar respectively (see makeToolbar()'s
 * statusChip and sidebar.ts's version render / isVersionRow). This stays
 * only so footer.ts remains trivially re-enableable; it's unused at runtime.
 */
function makeFooter(): FooterModel {
  return buildFooter({
    snapshotChip: snapshotChipLabel(getSnapshotHealth()),
    version: sidebar.getVersion(),
    updateAvailable: sidebar.hasUpdate() ? `v${sidebar.getLatestVersion()} avail` : null,
  });
}

// --- Durable-session boot helper ---

async function performBoot(opts: {
  socketName: string | undefined;
  configFile: string;
  config: import("./config").JmuxConfig;
  sessionState: import("./session-state").SessionState;
  pinnedSessions: Set<string>;
}): Promise<{
  attachSessionName: string | null;
  snapshotDir: string;
  postRestoreActions: Array<() => void>;
  snapshotLock: import("./snapshot/deps").Lock | null;
  lockedOut: boolean;
  lockHealth: import("./snapshot").SnapshotHealth;
}> {
  const {
    ProductionFileSystem,
    ProductionTmuxRunner,
    ProductionClock,
    Restorer,
    resolveSnapshotDir,
    isSnapshotTempName,
  } = await import("./snapshot");

  const dir = resolveSnapshotDir({
    override: opts.config.snapshot?.dir ?? null,
    socketName: opts.socketName ?? null,
    xdgDataHome: process.env.XDG_DATA_HOME ?? null,
    home: process.env.HOME ?? "/tmp",
  });

  if (!opts.config.snapshot?.enabled) {
    return { attachSessionName: null, snapshotDir: dir, postRestoreActions: [], snapshotLock: null, lockedOut: false, lockHealth: "disabled" };
  }

  const fs = new ProductionFileSystem();
  const runner = new ProductionTmuxRunner(opts.socketName ?? null);
  const clock = new ProductionClock();

  // Sweep orphaned temp files from a prior crash. writeAtomic names them
  // `<file>.tmp.<pid>.<counter>`, so match that pattern (not just `.tmp`).
  const entries = await fs.readDir(dir).catch(() => [] as string[]);
  for (const e of entries) {
    if (isSnapshotTempName(e)) await fs.unlink(`${dir}/${e}`).catch(() => undefined);
  }
  const scrollbackDir = `${dir}/scrollback`;
  const sessionDirs = await fs.readDir(scrollbackDir).catch(() => [] as string[]);
  for (const sd of sessionDirs) {
    const files = await fs.readDir(`${scrollbackDir}/${sd}`).catch(() => [] as string[]);
    for (const f of files) {
      if (isSnapshotTempName(f)) await fs.unlink(`${scrollbackDir}/${sd}/${f}`).catch(() => undefined);
    }
  }

  // Migration: builds <=0.21.1 left a 0-byte O_EXCL lock file at `${dir}/.lock`
  // that never auto-released and permanently deadlocked snapshotting. proper-lockfile
  // uses `${dir}/.lock.lock` instead, so the legacy file is inert — remove it so
  // it can't confuse tooling or a human inspecting the directory.
  const legacyLock = await fs.stat(`${dir}/.lock`).catch(() => null);
  if (legacyLock && legacyLock.size === 0) {
    await fs.unlink(`${dir}/.lock`).catch(() => undefined);
  }

  // Collect actions that require OtelReceiver (constructed after performBoot).
  const postRestoreActions: Array<() => void> = [];

  // Mutable variable filled in after eligibility check; the agentStateSink
  // closure is only ever called during restorer.run() which requires
  // eligibility.ok === true, so capturedAt is always set by call time.
  let restoreCapturedAt: string = "";

  const restorer = new Restorer({
    dir,
    fs,
    runner,
    clock,
    jmuxVersion: process.env.JMUX_VERSION ?? "dev",
    userShell: process.env.SHELL ?? "/bin/sh",
    resolveClaudeCommand: (cwd) => repoSettingsFor(cwd).agentCommand,
    configFile: opts.configFile,
    // If our held lock is reclaimed while running, tell the Snapshotter so it
    // stops capturing and surfaces `error` instead of silently double-writing.
    onLockCompromised: (e) => snapshotter?.handleCompromised(e),
    sessionLinksSink: (name, links) => opts.sessionState.upsertLinksForSession(name, links),
    // Re-stamp @jmux-project before anything resolves Project-scoped settings
    // or polls: tmux options die with the server, so without this every
    // restored session reads as unstamped and falls back to the global tier.
    projectIdSink: (name, projectId) => {
      if (!projectId || !isWritableProjectId(projectId)) return;
      void control
        .sendCommand(`set-option -t ${tq(name)} ${PROJECT_OPTION} ${tq(projectId)}`)
        .catch(() => {});
    },
    pinnedSink: (name, pinned) => {
      if (pinned && !opts.pinnedSessions.has(name)) {
        opts.pinnedSessions.add(name);
        // Persist the restored pinned state — configStore is in scope at call site.
        configStore.set("pinnedSessions", [...opts.pinnedSessions]);
      }
    },
    agentStateSink: (name, agentState) => {
      if (!agentState) return;
      const TEN_MIN_MS = 10 * 60 * 1000;
      const coerced = coerceStaleAgentState(
        agentState,
        restoreCapturedAt,
        Date.now(),
        TEN_MIN_MS,
      );
      if (!coerced) return;
      const sinceEpoch = Math.floor(Date.parse(coerced.since) / 1000);
      // Chain so a partial failure can't leave state set with stale-or-missing since.
      // Fire-and-forget; failures on restore are harmless (the renderer falls back
      // to the empty state via the row-1 timer chain).
      void (async () => {
        try {
          await runner.run(["set-option", "-t", name, "@jmux-agent-state", coerced.state]);
          await runner.run(["set-option", "-t", name, "@jmux-agent-state-since", String(sinceEpoch)]);
        } catch {
          // Best-effort: tmux runner failure during restore is non-fatal.
        }
      })();
    },
    permissionModeSink: (name, mode) => {
      postRestoreActions.push(() => {
        otelReceiverRef.current?.setPermissionMode(name, mode);
      });
    },
    otelSink: (name, otel) => {
      if (!otel) return;
      postRestoreActions.push(() => {
        otelReceiverRef.current?.setSessionSnapshot(name, otel);
      });
    },
  });

  const eligibility = await restorer.checkEligibility();

  // Another live jmux holds the lock — we cannot restore or capture.
  // Skip Snapshotter construction entirely (lockedOut=true signals this to the caller).
  if (!eligibility.ok && eligibility.reason === "locked") {
    return { attachSessionName: null, snapshotDir: dir, postRestoreActions: [], snapshotLock: null, lockedOut: true, lockHealth: "locked_live" };
  }

  // The lock layer hit a hard error (e.g. EACCES / unwritable dir). We can't
  // snapshot, but this is a problem to surface, not a normal "another jmux".
  if (!eligibility.ok && eligibility.reason === "lock_error") {
    return { attachSessionName: null, snapshotDir: dir, postRestoreActions: [], snapshotLock: null, lockedOut: true, lockHealth: "error" };
  }

  // For all other outcomes (ok or ineligible-but-not-locked) the lock IS held by the
  // Restorer.  Transfer it to the caller so it can be handed to the Snapshotter.
  const snapshotLock = restorer.takeLock();

  if (eligibility.ok) {
    restoreCapturedAt = eligibility.snapshot.capturedAt;
    process.stdout.write(
      `restoring ${eligibility.snapshot.sessions.length} sessions from ${eligibility.snapshot.capturedAt}...\n`,
    );
    await restorer.run(eligibility.snapshot);
    return {
      attachSessionName: restorer.attachTarget(),
      snapshotDir: dir,
      postRestoreActions,
      snapshotLock,
      lockedOut: false,
      lockHealth: "healthy",
    };
  }

  return { attachSessionName: null, snapshotDir: dir, postRestoreActions: [], snapshotLock, lockedOut: false, lockHealth: "healthy" };
}

// Enter alternate screen, raw mode, enable mouse tracking
process.stdout.write("\x1b[?1049h");
// From this byte on, stderr is the rendered frame. `notify` reads this flag to
// pick its channel, so it has to be set in the same breath as the escape that
// makes it true — see setTuiActive.
setTuiActive(true);
process.stdout.write("\x1b[?1000h"); // mouse button tracking
process.stdout.write("\x1b[?1003h"); // mouse motion tracking (hover)
process.stdout.write("\x1b[?1006h"); // SGR extended mouse mode
process.stdout.write("\x1b[?2004h"); // bracketed paste mode
// Focus reporting. jmux does nothing with these itself — it enables them so it
// has something to forward. `focus-events on` in defaults.conf only makes tmux
// *relay* focus it has been told about, and nothing was ever telling it, so
// every program in every pane believed it was permanently unfocused: no
// FocusGained in vim, no focus event for a browser pane that asked for one.
process.stdout.write("\x1b[?1004h"); // focus in/out reporting
if (process.stdin.setRawMode) {
  process.stdin.setRawMode(true);
}

// Ask the terminal for its background color so modal/sidebar surfaces can be
// derived from the real theme rather than a hardcoded dark palette. The reply
// arrives asynchronously on stdin; terminals that don't support OSC 11 simply
// never answer and we keep DEFAULT_THEME.
process.stdout.write(OSC11_QUERY);

// Wire stdin to the gate from the moment the query is sent — before the async
// boot below. This is load-bearing: Bun discards data that lands on a resumed
// stream with no `data` listener, so a fast terminal's OSC 11 reply would be
// dropped across `await performBoot`, leaving every chrome surface on the dark
// fallback theme (the light-theme bug). The gate resolves the background the
// instant its reply arrives and buffers any keystrokes until the input pipeline
// is live — see stdinGate.markReady() further down.
let stdinReady = false;
let lastDetectedBg: number | null = null;
// Declared here — before `await performBoot` below — because onBackground can
// fire during boot (when the OSC 11 reply lands) and reaches applyPaneStyles,
// which reads controlStarted. Declaring it after the await would leave it in the
// temporal dead zone at that moment and crash the boot.
let controlStarted = false;
const stdinGate = new StdinGate({
  onBackground: (rgb) => {
    const packed = pack(rgb);
    // Live re-detection re-queries periodically; ignore replies that report the
    // same background so a steady theme is a no-op, not a re-theme every poll.
    if (packed === lastDetectedBg) return;
    lastDetectedBg = packed;
    setTheme(deriveTheme(rgb));
    // Must run FIRST: the chrome tokens (accent, neutral ramp, rules) are
    // derived from the freshly-detected theme, and rebuildSidebarColors/
    // rebuildModalAttrs/etc. below read tokens.* — so a stale token here would
    // leave every chrome surface on the dark defaults over a light terminal.
    rebuildChromeTokens();
    rebuildModalAttrs();
    rebuildSidebarColors();
    rebuildInfoPanelColors();
    rebuildSettingsColors();
    rebuildWorkflowColors();
    rebuildGhostPreviewColors();
    rebuildRaisesColors();
    // rebuildPanelViewColors also re-derives the shared issue-detail attrs, so
    // the preview's body tracks the theme through the same call.
    rebuildPanelViewColors();
    applyPaneStyles(); // re-issue tmux window-style fades for the new theme
    // hunk resolves its theme once, at startup, and the panel's content changes
    // by respawning rather than reloading — so a live light/dark switch needs a
    // respawn too, or the one surface jmux doesn't paint stays on the old
    // theme. Skipped unless the resolved theme actually differs: a respawn
    // costs the user hunk's scroll position, which is too much to spend on a
    // background that changed to something the panel renders identically.
    //
    // `stdinReady` first, and not merely as an optimisation: this handler runs
    // during `await performBoot`, when `diffPty` is still in its temporal dead
    // zone, and reading it there kills the boot. Nothing is lost by skipping —
    // the panel opens on a keystroke, so it cannot exist before stdin is live.
    if (stdinReady && diffPty && resolveHunkTheme() !== spawnedHunkTheme) {
      void spawnHunk(getDiffPanelCols(), layout.ptyRows);
    }
    // Pre-ready, the first paint after boot reads the freshly themed values;
    // once live (startup done or a theme change), an explicit repaint is needed.
    if (stdinReady) scheduleRender();
  },
  onInput: (str) => {
    markInputActivity();
    inputRouter.handleInput(str);
  },
  // Only ever fires while armed, which is after the graphics state below is
  // declared — see probeTerminalGraphics().
  onImageProbe: ({ supported, cellPx }) => {
    if (supported !== null) imagesSupported = supported;
    if (cellPx) {
      imageCellPx = cellPx;
      imageCellPxProbed = true;
    }
    applyImageSupport();
    // A new cell size only reaches tmux through a resize — see pty-pixels.ts.
    if (cellPx && stdinReady) applyPtyPixels();
  },
  gridSize: () => ({ cols: process.stdout.columns || 80, rows: process.stdout.rows || 24 }),
});
process.stdin.on("data", (data: Buffer) => stdinGate.feed(data.toString()));
process.stdin.resume();

// SessionState must be constructed before performBoot so restore can populate links.
const sessionStatePath = demoCtx?.statePath ?? resolve(homedir(), ".config", "jmux", "state.json");
const sessionState = new SessionState(sessionStatePath);

// Forward reference used by performBoot's deferred otel sinks.
// OtelReceiver is constructed just after performBoot; sinks are replayed immediately after.
const otelReceiverRef: { current: OtelReceiver | null } = { current: null };

// Run restore-before-attach boot phase.
let boot: Awaited<ReturnType<typeof performBoot>>;
try {
  boot = await performBoot({
    socketName,
    configFile,
    config: configStore.config,
    sessionState,
    pinnedSessions,
  });
} catch (err) {
  process.stdout.write("\x1b[?1049l");
  process.stdin.setRawMode?.(false);
  throw err;
}

// Core components
let attachMode: "strictAttach" | "createOrAttach" = "createOrAttach";
let attachSessionName = boot.attachSessionName ?? undefined;
if (boot.attachSessionName) {
  // Confirm the restored session still exists before committing to strictAttach.
  // There is a window between performBoot and TmuxPty construction where the session
  // could have been destroyed, which would cause tmux attach-session to exit immediately.
  const { ProductionTmuxRunner: BootRunner } = await import("./snapshot");
  const check = await new BootRunner(socketName || null).run(["has-session", "-t", boot.attachSessionName]);
  if (check.exitCode === 0) {
    attachMode = "strictAttach";
  } else {
    // session vanished post-restore — fall back, let tmux pick a session
    attachSessionName = undefined;
  }
}
const pty = new TmuxPty({
  sessionName: attachSessionName ?? sessionName,
  socketName,
  configFile,
  jmuxDir,
  cols: mainCols,
  rows: layout.ptyRows,
  attachMode,
});
const bridge = new ScreenBridge(mainCols, layout.ptyRows);
const renderer = new Renderer();

// --- Terminal graphics -------------------------------------------------------
//
// Inline images in issue previews, drawn with the kitty graphics protocol.
// jmux can do this at all because it is the outermost program on the terminal —
// tmux runs inside a pty it owns, so none of this goes through tmux and none of
// tmux's passthrough rules apply.
//
// The whole feature hangs off one switch: with no port installed, issue detail
// linkifies images exactly as it always did. So a terminal that can't draw, a
// terminal that never answers the probe, and a user who turned it off all take
// the identical, well-worn path — there is no degraded mode to keep working.
const imageStore = new ImageStore(process.pid);
const imagePlane = new ImagePlane(
  (id) => imageStore.getById(id),
  () => imageStore.takeFreedIds(),
);
let imageCellPx: CellPixels = DEFAULT_CELL_PIXELS;
/**
 * Whether `imageCellPx` came from the terminal rather than from the fallback.
 *
 * Matters only where the figure is published to something else: telling tmux a
 * guess is worse than telling it nothing, because tmux already has a guess and
 * downstream cannot tell the two apart. Layout is happy either way, which is
 * why DEFAULT_CELL_PIXELS exists at all.
 */
let imageCellPxProbed = false;
let imagesSupported: boolean | null = null;
const storeImagePort = new StoreImagePort(imageStore, {
  cellPx: () => imageCellPx,
  maxRows: () => configStore.config.images?.maxRows ?? DEFAULT_IMAGE_MAX_ROWS,
});
imageStore.onChange(() => scheduleRender());

/**
 * Config wins over detection in both directions. Forcing this on won't make an
 * incapable terminal draw pictures — it'll make it print escape sequences — but
 * a terminal that answers the probe wrongly is exactly the case a detected
 * default can't fix by itself.
 */
function imagesOn(): boolean {
  const forced = configStore.config.images?.enabled;
  return forced !== undefined ? forced : imagesSupported === true;
}

function applyImageSupport(): void {
  const on = imagesOn();
  setImagePort(on ? storeImagePort : null);
  renderer.setImagePlane(on ? imagePlane : null);
  // Guarded exactly like the OSC 11 background handler's repaint, and for the
  // same two reasons. Pre-ready there is no frame to repaint — the first paint
  // after boot reads this state anyway — and, load-bearing, this function runs
  // once at module scope, where `scheduleRender` would touch module state
  // declared further down the file and die in its temporal dead zone. Any
  // startup-time call from up here owes the same check.
  if (stdinReady) scheduleRender();
}

/** How long the stdin scanner stays armed waiting for a probe reply. */
const IMAGE_PROBE_WINDOW_MS = 1500;
let cellSizeProbeAt = 0;

function probeTerminalGraphics(cellSizeOnly = false): void {
  stdinGate.armImageProbe();
  process.stdout.write(cellSizeOnly ? CELL_SIZE_PROBE : GRAPHICS_PROBE + CELL_SIZE_PROBE);
  cellSizeProbeAt = Date.now();
  setTimeout(() => stdinGate.disarmImageProbe(), IMAGE_PROBE_WINDOW_MS);
}

/**
 * Re-ask for cell geometry after a resize — the same window can come back with
 * a different font size, and every image's aspect ratio is computed from it.
 * Throttled because a dragged window corner fires SIGWINCH continuously.
 */
function maybeReprobeCellSize(): void {
  if (!imagesOn()) return;
  if (Date.now() - cellSizeProbeAt < 1000) return;
  probeTerminalGraphics(true);
}

applyImageSupport();
probeTerminalGraphics();
const sidebar = new Sidebar(sidebarWidth, sidebarBottomRow(layout));
sidebar.setStateColors(resolveStateColors(configStore.config.stateColors));
// Restore the persisted group + sort modes (filter is deliberately ephemeral — a
// persisted filter that hides sessions is the "where did they go?" trap). Prefer
// the split axes; if only the pre-split `sidebarSort` is present, migrate it.
{
  const savedGroup = configStore.config.sidebarGroupBy;
  const savedSort = configStore.config.sidebarSortBy;
  const hasSplit =
    (savedGroup && (GROUP_MODES as readonly string[]).includes(savedGroup)) ||
    (savedSort && (SORT_MODES as readonly string[]).includes(savedSort));
  if (hasSplit) {
    if (savedGroup && (GROUP_MODES as readonly string[]).includes(savedGroup)) {
      sidebar.setGroupMode(savedGroup);
    }
    if (savedSort && (SORT_MODES as readonly string[]).includes(savedSort)) {
      sidebar.setSortMode(savedSort);
    }
  } else {
    const legacy = configStore.config.sidebarSort;
    const LEGACY: readonly string[] = ["project", "status", "activity", "name"];
    if (legacy && LEGACY.includes(legacy)) {
      const { groupBy, sortBy } = migrateLegacySort(legacy as LegacySortMode);
      sidebar.setGroupMode(groupBy);
      sidebar.setSortMode(sortBy);
    }
  }
}

/** Set the sidebar group mode and persist it, so it survives restart. */
function applySidebarGroup(mode: GroupMode): void {
  sidebar.setGroupMode(mode);
  configStore.set("sidebarGroupBy", mode);
  // The grouping axis decides both where ghosts land and which stages they come
  // from — per-stage on the stage axis, the Up next set anywhere else — so the
  // set has to be rebuilt when the axis changes, not just re-placed.
  recomputeGhosts();
}
/** Set the sidebar member-sort mode and persist it, so it survives restart. */
function applySidebarSort(mode: SortMode): void {
  sidebar.setSortMode(mode);
  configStore.set("sidebarSortBy", mode);
}

/**
 * Set the sidebar filter, and say so when the chosen one cannot bite here.
 *
 * Nothing is persisted — a filter that hides sessions must not survive a
 * restart, which is the "where did my sessions go?" trap the original filter
 * design named. The reason this has a home of its own is the disclosure:
 *
 * "started only" suppresses ghost rows on the stage axis, where they are
 * interleaved into every band. On the other axes it is deliberately identical to
 * "all" — so choosing it there draws an unchanged sidebar under a header chip
 * reading "Started": a filter announcing it is filtering while filtering
 * nothing. That is the failure `sectionedViewNotice` and the workflow screen's
 * "off globally" row exist to prevent, and it is worse when the only evidence is
 * a chip that says the opposite.
 *
 * Unlike `g` on a sectioned view this does *not* refuse the mode: it is not
 * permanently inert, it starts acting the moment the user switches to
 * group=stage, and refusing would mean the filter could not be armed first.
 * Cycling the group axis afterwards is silent by contrast — there the ghost rows
 * visibly appear or disappear, which is its own feedback.
 *
 * Both entry points (`Ctrl-a f` and the palette submenu) route through here so
 * they cannot disagree about whether the disclosure appears.
 */
function applySidebarFilter(mode: FilterMode): void {
  sidebar.setFilterMode(mode);
  if (mode === "started" && sidebar.getGroupMode() !== "stage") {
    showToast("started only: hides unstarted work when grouped by stage (Ctrl-a G)");
  }
}
const agentStateTracker = new AgentStateTracker();

/**
 * The first prompt each session's human gave an agent, keyed by session id.
 * Already extracted from the `@jmux-prompt` hook document — see `fetchAgentState`.
 *
 * First one wins rather than an `outranks()` rollup: that helper ranks by
 * *urgency*, which a prompt does not have, and the hook writes each pane's value
 * exactly once, so the first value is deterministic. Filled from the same
 * `list-panes` sweep that feeds the tracker, since it is the only place jmux
 * already reads every pane's options.
 */
const firstPromptBySession = new Map<string, string>();

agentStateTracker.onChange((sessionId) => {
  const record = agentStateTracker.getRecord(sessionId);
  sidebar.setAgentStateRecord(sessionId, record);
  // "Agent needs attention" is an unpark trigger, so a state change can pull a
  // session back out of the band.
  recomputeSessionBands();

  // Mirror to snapshot if snapshotter is up.
  const sessionName = currentSessions.find((s) => s.id === sessionId)?.name;
  if (sessionName) {
    const snapState = record
      ? { state: record.state, since: new Date(record.since).toISOString() }
      : null;
    snapshotter?.onAgentState(sessionName, snapState);
  }

  scheduleRender();
});
// --- Pane-of-glass wiring ---

const pinnedTracker = new PinnedPaneTracker();

// Whether the Overview (pane-of-glass) view is currently shown, and its renderer.
let inGlass = false;
/** The real session the interactive client was on before glass parked it. */
let preGlassSessionId: string | null = null;
let glassView: GlassView | null = null;
let currentStripChips: PlacedChip[] = [];
/** The strip's right-cluster axis chips, placed by the last frame. */
let currentStripActions: PlacedAxisChip[] = [];

// The Command Center's saved views and its live (possibly dirty) axes. The
// axes are what `reconcileGrid` derives membership from; the registry is what
// phase 7's keys select between.
let commandCenterViews: CommandCenterView[] = normalizeViews(
  configStore.config.commandCenterViews,
);
let activeViewId: string = resolveActiveViewId(
  configStore.config.commandCenterActiveViewId,
  commandCenterViews,
);
let gridAxes: CommandCenterAxes = normalizeAxes(
  configStore.config.commandCenterAxes,
  commandCenterViews.find((v) => v.id === activeViewId) ?? commandCenterViews[0],
);
/**
 * The grid's tile-size floor, named. Unlike `commandCenter.maxTiles` this is
 * hot-applied (`GlassView.setDensity` only resizes existing clients, never
 * spawns or tears one down) — both from `Ctrl-a D` and from a config-file
 * edit, in the config watcher below.
 */
let commandCenterDensity: Density = normalizeDensity(configStore.config.commandCenter?.density);

/** Sessions currently kept off the grid by `@jmux-grid-hidden`, refreshed by
 *  every `applyGridSnapshot` — the palette's "Show hidden sessions" needs this
 *  synchronously, and the grid reconciler already re-reads it on every tick
 *  regardless of whether the grid is on screen. */
let gridHiddenSessionIds: Set<string> = new Set();

/**
 * The pane fields a grid reconcile reads. Declared here for the same reason
 * `gridReconciler` is, and it is not merely tidiness: `readGridState()` is a
 * hoisted function, so it is callable long before the `const` it reads is
 * initialised. Left beside its one use site it sat ~9000 lines below the
 * scheduler that drives it, and a reconcile reaching it during module
 * evaluation died in the temporal dead zone — surfacing only as a
 * `reconcileGrid` line in jmux.log, with the Command Center simply never
 * populating. A pure join over two imported values, so it can live anywhere
 * above its readers.
 */
const GRID_PANE_FORMAT = [PANE_ROW_FORMAT, "#{session_id}", "#{window_id}"].join(US);

/**
 * The grid's reconcile scheduler. Declared here, above every caller, because
 * `invalidateGrid` is reachable from listeners registered at module scope —
 * the temporal-dead-zone hazard `boot-smoke.test.ts` exists to catch. The two
 * halves it drives (`readGridState` / `applyGridSnapshot`) are hoisted function
 * declarations further down and only run when a reconcile does.
 */
const gridReconciler = new ReconcileLoop({
  run: async () => applyGridSnapshot(await readGridState()),
  onError: (error) => logError("reconcileGrid", String(error)),
});

/**
 * Something that can change the grid happened: membership, order, labels,
 * faces or the exceptions. Coalesced onto the trailing edge of the tick — see
 * `ReconcileLoop` for why this is a state machine and not a debounce.
 */
function invalidateGrid(): void {
  gridReconciler.invalidate();
}

/**
 * Run one tmux command with argv rather than a command string.
 *
 * The control channel takes a *string*, so anything containing user or agent
 * text has to be quoted into it correctly. This path takes an argument vector
 * straight to the process, which is why the review send uses it: a review note
 * is arbitrary prose and quoting it into a control-mode line is a bug waiting
 * to be written.
 */
function runTmux(args: string[]): { ok: boolean; lines: string[] } {
  const socketArgs = socketName ? ["-L", socketName] : [];
  const proc = Bun.spawnSync(["tmux", ...socketArgs, ...args], {
    stdout: "pipe",
    stderr: "pipe",
  });
  const ok = (proc.exitCode ?? 1) === 0;
  const lines = proc.stdout
    .toString()
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  return { ok, lines };
}

const glassRunner = { run: runTmux };

const otelReceiver = new OtelReceiver({
  onAgentResumeHint: (sessionName) => {
    const id = currentSessions.find((s) => s.name === sessionName)?.id;
    if (!id) return;
    if (agentStateTracker.getState(id) !== "waiting") return;
    // Correct every pane of this session that is parked in `waiting`. This has
    // to be a per-pane write: state is pane-scoped now, so a session-scoped
    // set-option would be shadowed by any pane holding its own value and the
    // stale `waiting` would survive.
    const stuck = agentStateTracker.findPanesInState(id, "waiting");
    if (stuck.length === 0) return;
    // Chain the two writes so we never leave a pane with state=running
    // and since=stale-from-waiting. Fire-and-forget; failures are harmless.
    void (async () => {
      const since = Math.floor(Date.now() / 1000);
      for (const paneId of stuck) {
        try {
          await control.sendCommand(
            `set-option -p -t ${tq(paneId)} @jmux-agent-state running`,
          );
          await control.sendCommand(
            `set-option -p -t ${tq(paneId)} @jmux-agent-state-since ${since}`,
          );
        } catch {
          // Best-effort: control-channel failure leaves the previous state intact.
        }
      }
    })();
  },
});
otelReceiverRef.current = otelReceiver;
// Replay any restore actions that required OtelReceiver (permissionMode, otel state).
for (const fn of boot.postRestoreActions) fn();
sidebar.cacheTimersEnabled = cacheTimersEnabled;
sidebar.setPinnedSessions(pinnedSessions);
const control = new TmuxControl();
const diffPanel = new DiffPanel();
let diffBridge: ScreenBridge | null = null;
let diffPty: import("bun-pty").Terminal | null = null;
let diffPanelFocused = false;

// --- hunk control plane ---
//
// A hunk session is more than the bytes it paints: its daemon can say which
// files changed, by how much, and what the user has written on them. jmux is
// the only thing that knows *both* that and which agent produced the diff, so
// this is what turns the panel from a viewer into a review loop.
//
// All of it is optional. `hunkSessionId` stays null when hunk is older than the
// daemon, when the daemon isn't answering, or when the user turns it off, and
// every consumer below treats that as "no control plane" — which lands on
// exactly the behaviour the panel had before any of this existed.
const hunkClient = new HunkClient();
/** Our own hunk's daemon id, resolved from the pty child pid. */
let hunkSessionId: string | null = null;
/** Latest poll, for the tab badge and the review send. */
let hunkSessionState: HunkSession | null = null;
let hunkPollTimer: ReturnType<typeof setInterval> | null = null;
/** The changeset the panel is pointed at. Per-panel, not per-session. */
let diffView: HunkView = DEFAULT_VIEW;
/** The session `syncPanelSubject` last pointed the panel at. */
let panelSubjectId: string | null = null;
const settingsScreen = new SettingsScreen();
const workflowScreen = new WorkflowScreen();
const ghostPreview = new GhostPreview();
const raisesScreen = new RaisesScreen();

import { SettingsScreen, rebuildSettingsColors, type SettingDef, type SettingsCategory, type SettingsAction } from "./settings-screen";
import { numberSetting, editNumber, parseNumber, rangeHint, type NumberSpec } from "./setting-number";
import { WorkflowScreen, rebuildWorkflowColors, TRANSITIONS_BAND, type WorkflowPort, type WorkflowBand, type SettingsTier } from "./workflow-screen";
import { GhostPreview, rebuildGhostPreviewColors, type GhostPreviewPort, type StartOutcome } from "./ghost-preview";
import { buildPreflight, type Preflight } from "./ghost-preflight";
import { resolveNavStep, type NavFocus } from "./nav-order";
import { RaisesScreen, rebuildRaisesColors, raiseJumpTarget, raisesFileTouched, type RaisesPort } from "./raises-screen";
import { readRaises, raisesPathFor } from "./raises/store";
import { applyRaiseEvent } from "./cli/raise";

// Mutable behind an epoch, so a tracker change applies without a restart. Every
// existing `adapters.issueTracker` / `adapters.codeHost` read still works —
// they are getters. See src/adapters/active-set.ts for why the epoch exists.
const adapters = new ActiveAdapters(
  demoCtx
    ? { codeHost: demoCtx.codeHost, issueTracker: demoCtx.issueTracker }
    : createAdapters(configStore.config.adapters),
);
const infoPanel = new InfoPanel({ viewIds: [], viewLabels: new Map() });
let panelViews = parseViews(configStore.config.panelViews, warnConfig);
const viewStates = new Map<string, ViewState>();
for (const view of panelViews) {
  viewStates.set(view.id, createViewState());
}

/**
 * Report an adapter that failed to authenticate at startup.
 *
 * This is the one notice that is *always* raised with the alt screen already
 * up: `initAdapters` runs from a `queueMicrotask`, so it cannot resolve before
 * module evaluation has enabled it. Writing to stderr here therefore painted
 * the failure over the first frame every boot — which is how the reasoning
 * below was arrived at the wrong way round. It used to be stderr alone, which
 * the alt screen swallows, so the whole visible consequence of a failed code
 * host was that the MR tabs were not there with nothing saying why; the fix
 * added a second channel rather than choosing between them. `notify` chooses,
 * and the toast is the half a user is actually looking at.
 *
 * Deliberately not `once`: an adapter re-authenticated after a credential swap
 * is a new attempt, and a second failure is a fact about it.
 */
function reportAdapterAuthFailure(adapter: { type: string; authState: string; authHint: string }): void {
  const why = adapter.authState === "unreachable"
    ? "could not be reached"
    : `auth failed — check ${adapter.authHint}`;
  notify("jmux", `${adapter.type} adapter ${why}`);
}

async function initAdapters(): Promise<void> {
  if (adapters.codeHost) {
    await adapters.codeHost.authenticate();
    if (adapters.codeHost.authState !== "ok") reportAdapterAuthFailure(adapters.codeHost);
  }
  if (adapters.issueTracker) {
    await adapters.issueTracker.authenticate();
    if (adapters.issueTracker.authState !== "ok") reportAdapterAuthFailure(adapters.issueTracker);
  }
  refreshPanelViews();
}

/**
 * Item count per issues tab, for the tab strip. Recomputed on each poll so the
 * strip answers "is anything urgent?" without switching tabs.
 */
function panelViewCounts(views: PanelView[]): Map<string, number> {
  const counts = new Map<string, number>();
  const states = getIssueSessionStates();
  const mrs = mrsByUrl();
  for (const view of views) {
    if (view.source !== "issues") continue;
    const items = transformIssues(issuesForView(view), new Set(), states, mrs);
    counts.set(view.id, buildViewNodes(items, view, new Set()).filter((n) => n.kind === "item").length);
  }
  return counts;
}

/**
 * Apply an adapter configuration change without a restart.
 *
 * Builds and *verifies* the replacement before publishing it: a bad token must
 * never displace a working adapter, and `authenticate()` now makes a real
 * identity request, so "verified" means something. `unreachable` is refused
 * too — jmux cannot tell a good token on a dead network from a bad one, so it
 * keeps what works and says which case it could not distinguish.
 */
async function swapAdapters(next: AdapterConfig): Promise<boolean> {
  const candidate = createAdapters(next);
  if (candidate.issueTracker) await candidate.issueTracker.authenticate();
  if (candidate.codeHost) await candidate.codeHost.authenticate();

  const bad =
    (candidate.issueTracker && candidate.issueTracker.authState !== "ok" ? candidate.issueTracker : null) ??
    (candidate.codeHost && candidate.codeHost.authState !== "ok" ? candidate.codeHost : null);
  if (bad) {
    showToast(
      bad.authState === "unreachable"
        ? `${bad.type}: could not reach it — keeping the current connection`
        : `${bad.type}: not connected — check ${bad.authHint}`,
    );
    return false;
  }

  adapters.swap(candidate);
  pollCoordinator.setAdapters(candidate);
  // Provider-scoped and outside the coordinator, so they are cleared here.
  cachedTeams = [];
  cachedWorkflowStates = [];
  lastTeamFetchMs = 0;
  refreshPanelViews();
  void refreshTeams();
  void pollCoordinator.pollGlobal();
  scheduleRender();
  const org = candidate.issueTracker?.identity?.organization;
  showToast(org ? `Connected to ${org}` : "Connection updated");
  return true;
}

/** Re-publish the visible tab set to the panel (after auth, or a saved view). */
function refreshPanelViews(): void {
  const visibleViews = panelViews.filter((v) => {
    if (v.source === "issues") return adapters.issueTracker?.authState === "ok";
    if (v.source === "mrs") return adapters.codeHost?.authState === "ok";
    return false;
  });
  infoPanel.updateConfig({
    viewIds: visibleViews.map((v) => v.id),
    viewLabels: new Map(visibleViews.map((v) => [v.id, v.label])),
    viewCounts: panelViewCounts(visibleViews),
  });
}

const pollCoordinator = new PollCoordinator({
  codeHost: adapters.codeHost,
  issueTracker: adapters.issueTracker,
  onUpdate: (sessionName) => {
    // Contexts are the index's other input, so a poll that changed one must not
    // leave a stale answer behind for recomputeSessionBands to read below.
    invalidateSessionIssueIndex();
    sidebar.setSessionContexts(pollCoordinator.getAllContexts());
    // A poll is the main way a stage changes (and the only way an unpark
    // signal arrives), so both bands are re-derived on every one.
    recomputeSessionBands();
    checkMrTransitions();
    refreshPanelViews();
    if (sessionName === "__global__") refreshTeams();
    // Issues are the strongest naming input and this is where they arrive —
    // typically seconds after boot, long after the `fetchSessions` that found
    // no context at all. Without this the primary tier would almost never fire.
    void requestSessionTitles(currentSessions);
    scheduleRender();
  },
  getSessionDir: (name) => {
    const session = currentSessions.find((s) => s.name === name);
    return session ? (sessionDetailsCache.get(session.id)?.path ?? null) : null;
  },
  sessionState,
});

/**
 * Resolve a repo directory to its git common dir, for the Projects migration.
 *
 * Async and bounded via `gitOutput` rather than the synchronous
 * `resolveRepoRoot`: this runs once per configured repo at startup, and a
 * worktree on a stalled mount would otherwise freeze the first frame.
 */
async function commonDirForMigration(dir: string): Promise<string | null> {
  const out = await gitOutput(dir, ["rev-parse", "--path-format=absolute", "--git-common-dir"]);
  return out ? canonicalizeRepoPath(out) : null;
}

// Deferred one microtask off module scope, because `initAdapters()` reaches
// `refreshPanelViews()`, which reads `currentSessions` — a `let` declared ~800
// lines below this call.
//
// It is async, so with an adapter configured the first `await` yields, module
// evaluation runs past the declaration, and by the time it resumes the binding
// exists. With *no* adapters configured there is no await at all:
// refreshPanelViews() runs during module evaluation and dies in the temporal
// dead zone. That is precisely a fresh install — so on the one boot where
// onboarding matters, polling, teams and every issue view silently never
// started, and the `.catch` below turned it into a single log line.
//
// This is the hazard boot-smoke.test.ts exists for, and the reason it could not
// catch this one: jmux stays alive and draws, just with nothing behind it.
// Module top-level code completes before any microtask, so this is enough.
queueMicrotask(() => {
  initAdapters().then(() => {
    pollCoordinator.start();
    pollCoordinator.pollGlobal();
    refreshTeams();
    scheduleRender();
  }).catch((e) => {
    logError("jmux", `adapter init failed, panel running without adapters: ${(e as Error).message}`);
  });
});

let cachedTeams: Array<{ id: string; name: string }> = [];
let lastTeamFetchMs = 0;
const TEAM_REFRESH_INTERVAL_MS = 300_000; // 5 minutes

async function refreshTeams(): Promise<void> {
  if (adapters.issueTracker?.authState !== "ok") return;
  // Before the TTL guard, not after it. The migration runs in late startup and
  // races the first team fetch: with a warm cache and freshly migrated Projects,
  // a resolver behind the guard would not run for five minutes — and until it
  // does, group start fails and the checklist says "awaiting" with nothing on
  // screen explaining why. Cheap and idempotent, so calling it every time costs
  // nothing when there is nothing to resolve.
  resolveLegacyTeamNames();
  if (Date.now() - lastTeamFetchMs < TEAM_REFRESH_INTERVAL_MS && cachedTeams.length > 0) return;
  // These caches live outside PollCoordinator, so its epoch does not protect
  // them: a swap during either await would land one workspace's teams and
  // statuses in the caches the pickers and the workflow screen read.
  const epoch = adapters.epoch;
  try {
    const teams = await adapters.issueTracker.getTeams();
    if (!adapters.isCurrent(epoch)) return;
    cachedTeams = teams;
    lastTeamFetchMs = Date.now();
  } catch (e) {
    if (!adapters.isCurrent(epoch)) return;
    logError("jmux", `team fetch failed: ${(e as Error).message}`);
  }
  try {
    const states = await adapters.issueTracker.listWorkflowStates();
    if (!adapters.isCurrent(epoch)) return;
    cachedWorkflowStates = states;
  } catch (e) {
    if (!adapters.isCurrent(epoch)) return;
    logError("jmux", `workflow state fetch failed: ${(e as Error).message}`);
  }
  resolveLegacyTeamNames();
}

/**
 * Turn a migrated `legacyTeamName` into a real `teamId`.
 *
 * The migration can only carry the *name*, because `teamRepoMap` was keyed on
 * one and ids need an authenticated tracker. Without this step nothing ever
 * assigns `teamId`, so `projectsClaimingTeam` returns the empty array forever
 * and every issue routes to `unclaimed` — which silently killed group start and
 * left the "attach a team" checklist step permanently unsatisfiable.
 *
 * Runs after every team fetch. A name that matches nothing is *kept*, not
 * cleared: the team may have been renamed in the tracker, and dropping the only
 * record of what the user configured would make the misconfiguration
 * unrecoverable rather than merely visible.
 */
function resolveLegacyTeamNames(): void {
  const changed = resolveLegacyTeams(configStore.config.projects ?? [], cachedTeams);
  if (changed.length === 0) return;
  configStore.upsertProjects(changed);
  scheduleRender();
}


/**
 * Every workflow state the tracker offers, for the stage/transition pickers.
 * Empty when the tracker is unauthenticated or exposes no real workflow —
 * settings surfaces that rather than showing an empty picker with no reason.
 */
let cachedWorkflowStates: WorkflowState[] = [];

function workflowStateOptions(): Array<{ id: string; label: string }> {
  return cachedWorkflowStates.map((s) => ({ id: s.name, label: s.name }));
}

// --- Parking ---
//
// Baselines are in-memory only. On restart a parked session simply re-parks
// and captures a fresh baseline, so signals raised while jmux was down are not
// replayed. The main path survives that: a QA-Failed issue changes *stage*, and
// stage is re-derived from the tracker on every poll.
const parkBaselines = new Map<string, ParkBaseline>();

function parkingConfig(): ParkingConfig {
  const p = configStore.config.pipeline;
  return {
    unparkOn: p?.unparkOn ?? DEFAULT_PARKING.unparkOn,
    autoParkIdleDays: p?.autoParkIdleDays ?? DEFAULT_PARKING.autoParkIdleDays,
  };
}

/** Statuses that park, as a stage map. The one thing behaviour keys off. */
function parkedStates(): string[] {
  return configStore.config.pipeline?.parkedStates ?? [];
}

function derivedStages(): Record<WorkStage, string[]> {
  return parkedStages(parkedStates());
}

/** Stage of a session's driving issue, or null when it has none. */
function stageOfSession(name: string): WorkStage | null {
  const issue = drivingIssue(pollCoordinator.getContext(name)?.issues ?? []);
  if (!issue) return null;
  return stageForIssue(issue, derivedStages());
}

/**
 * The two lookups `workflow-drift.ts` needs, resolved from live config.
 *
 * Rebuilt per pass rather than memoised: `panelViews` and repo settings both
 * change under the config watcher, and a stale closure here would keep the
 * sidebar reporting a workflow the user has already edited.
 */
function workflowInputs(): WorkflowInputs {
  return {
    stageOf: (status: string): StageRef | null => {
      const view = stageForState(panelViews, status);
      if (!view) return null;
      return {
        id: view.id,
        label: view.label,
        rank: panelViews.indexOf(view),
        inSidebar: stageInSidebar(view),
      };
    },
    targetFor: (issue, event) => transitionTarget(
      event,
      repoSettingsFor(issueRepoDir(issue)),
    ),
  };
}

/**
 * Every session's workflow position, kept for the fix key — which must act on
 * the same answer the sidebar drew, not re-derive one that could differ.
 */
const sessionWorkflow = new Map<string, SessionWorkflow>();

/**
 * Recompute where each session sits in the sidebar: the Parked band, and the
 * workflow stage it groups under. Cheap and idempotent, so it can run on any
 * signal that might change the answer (session list changes, poll updates,
 * agent-state changes, config edits).
 *
 * Both bands are derived from the same fact — the session's linked issue — so
 * they are computed in one pass. Splitting them would mean two functions that
 * always have to be called together, from every one of these call sites.
 */
/**
 * Drop routes that have done their job.
 *
 * A route only has to survive the gap between answering the question and the
 * session existing — after that `@jmux-project` on the session is the record.
 * Without this, `prunableIssueRoutes` had no callers and `routes.issue` grew
 * once per answered question, forever.
 *
 * Deliberately never prunes on *absence*: `getMyIssues` filters completed and
 * canceled issues out, so an issue vanishing from the poll may equally have
 * been unassigned, moved team, or the tracker may simply be down.
 */
function pruneSettledRoutes(): void {
  const routes = configStore.config.routes;
  if (!routes?.issue || Object.keys(routes.issue).length === 0) return;
  const stamped = new Set<string>();
  for (const sess of currentSessions) {
    if (!sess.projectId) continue;
    for (const i of pollCoordinator.getContext(sess.name)?.issues ?? []) stamped.add(i.id);
  }
  for (const id of prunableIssueRoutes(routes, { stamped, terminal: new Set() })) {
    configStore.clearRoute("issue", id);
  }
}

function recomputeSessionBands(): void {
  pruneSettledRoutes();
  const config = parkingConfig();
  const now = Date.now();
  const parked = new Set<string>();
  const inputs = workflowInputs();
  sessionWorkflow.clear();
  const live = new Set(currentSessions.map((s) => s.name));

  for (const session of currentSessions) {
    const name = session.name;
    const stage = stageOfSession(name);

    // An override answers "for this situation"; once the stage moves on it no
    // longer applies, or one manual unpark would suppress parking forever.
    const stored = sessionState.getParkOverride(name);
    const fresh = clearStaleOverride(stored, stage);
    if (stored && !fresh) sessionState.setParkOverride(name, null);

    const ctx = pollCoordinator.getContext(name);

    // The stage band, the word row 2 leads with and the drift marker, from one
    // resolution. Rank is the stage's position in `panelViews`, which is the
    // priority order the workflow screen reorders — so the sidebar headers read
    // top-to-bottom in the order they arranged their workflow, and "behind" in
    // drift means behind in that same order.
    const workflow = buildSessionWorkflow(ctx?.issues ?? [], ctx?.mrs ?? [], inputs);
    if (workflow) sessionWorkflow.set(name, workflow);

    const baseline = parkBaselines.get(name);
    const parkCtx: ParkContext = {
      stage,
      issues: ctx?.issues ?? [],
      mrs: ctx?.mrs ?? [],
    };
    const signals = baseline ? detectSignals(baseline, parkCtx) : new Set<UnparkTrigger>();
    const info = sidebar.getSortInfo(name);

    const shouldPark = isParked(
      {
        name,
        stage,
        manual: fresh?.manual ?? null,
        attention: info?.status === "waiting",
        signals,
        lastActivity: info?.lastActivity ?? now,
      },
      config,
      now,
    );

    if (shouldPark) {
      parked.add(name);
      // Capture the baseline on the parking edge, so "changed since parked"
      // has something to compare against.
      if (!baseline) parkBaselines.set(name, captureBaseline(parkCtx));
    } else {
      parkBaselines.delete(name);
    }
  }

  for (const name of parkBaselines.keys()) {
    if (!live.has(name)) parkBaselines.delete(name);
  }

  sidebar.setParkedSessions(parked);
  sidebar.setSessionWorkflow(sessionWorkflow);
  recomputeGhosts();
  // Parking is membership (`includeParked: false`) and the stage is a band on
  // the `groupBy: "stage"` axis, so every signal that lands here can move the
  // grid. This is also the funnel every session-list change already routes
  // through, which is why `fetchSessions` needs no invalidation of its own.
  invalidateGrid();
}

/** The stored ghost-row cap. Conversions all live in ghosts.ts. */
function storedGhostCap(): unknown {
  return configStore.config.pipeline?.showUnstartedInSidebar ?? null;
}

/** The effective cap: 0 for off, Infinity for "all". */
function ghostCap(): number {
  return ghostCapValue(storedGhostCap());
}

/** Persist a new cap and repaint the band. */
function setGhostCap(next: GhostCap): void {
  configStore.setPipeline("showUnstartedInSidebar", next);
  recomputeGhosts();
  scheduleRender();
}

/**
 * Rebuild the sidebar's Up next band: the issues in your pull queues that have
 * no session yet.
 *
 * Called from `recomputeSessionBands` so it can never go stale — every signal
 * that changes the answer (a poll, a session appearing, a config edit) already
 * routes there. That funnel also carries signals which can't change the answer
 * (agent state, a few times a second), so this recomputes more often than it
 * strictly must. Measured at 0.24ms for 300 issues across 7 queues — well
 * inside a frame, and not worth an input-signature guard. The obvious candidate
 * for one, comparing `getGlobalIssues()` by reference, is unsound anyway: that
 * array is mutated in place by `addGlobalIssue` and by the targeted per-issue
 * refresh, so exactly the status change that should add or remove a ghost would
 * keep its identity and be missed.
 *
 * With the feature off it returns before doing any of the work.
 */
function recomputeGhosts(): void {
  const cap = ghostCap();
  if (cap === 0) {
    sidebar.setGhostSessions([]);
    return;
  }

  // Which stages contribute depends on where the rows will land.
  //
  // Grouped by stage, every stage shows the work sitting in it that nobody has
  // picked up — the row is filed under its own stage, so "which stage is this?"
  // is answered by where it sits and needs no gate.
  //
  // On any other axis the rows collect into one flat band that cannot say which
  // stage anything came from, so it falls back to the Up next set: the stages
  // the user has already declared they pull new work from.
  const perStage = sidebar.getGroupMode() === "stage";
  const sources = perStage
    ? panelViews.filter((v) => v.source === "issues" && stageShowsUnstarted(v)).map((v) => v.id)
    : (configStore.config.pipeline?.upNext ?? []).filter((id) => {
        // The flat band is fed by Up next, but a stage the user has switched off
        // shouldn't leak its work back in through the other placement.
        const view = panelViews.find((v) => v.id === id);
        return !view || stageShowsUnstarted(view);
      });
  if (sources.length === 0) {
    sidebar.setGhostSessions([]);
    return;
  }

  const byView = orderedIssuesByView();
  const sessionStates = getIssueSessionStates();
  const stages = derivedStages();

  const queues: GhostQueue[] = [];
  for (const viewId of sources) {
    const view = panelViews.find((v) => v.id === viewId);
    if (!view || view.source !== "issues") continue;
    queues.push({
      viewId,
      label: view.label,
      // Priority is the stage's position in the workflow screen, NOT its
      // position in `upNext` — see the note in ghosts.ts.
      rank: panelViews.indexOf(view),
      issues: (byView.get(viewId) ?? []).map((issue) => {
        const stage = stageForIssue(issue, stages);
        return {
          id: issue.id,
          identifier: issue.identifier,
          title: issue.title,
          hasSession: sessionStates.get(issue.id)?.state === "session",
          // Done and parked work never becomes a ghost. Nothing gives a
          // completed issue a session, so those rows would accumulate under a
          // "Done" stage forever with no way to clear them.
          inactive: stage === "done" || stage === "parked",
        };
      }),
    });
  }

  // One selector for both placements: the cap is per stage either way, and rows
  // are always stage-tagged — the sidebar files them by tag when it is banding
  // by stage and ignores the tag when it is not.
  sidebar.setGhostSessions(selectGhosts(queues, cap));
}

// --- Status transitions ---
//
// The one place jmux writes to a shared tracker. Everything here is opt-in per
// repo and per event; with no configuration these functions do nothing.

const UNDO_WINDOW_MS = 20_000;

/** Last-seen MR states per session, for edge detection across polls. */
const mrSnapshots = new Map<string, MrSnapshot[]>();

interface UndoMove {
  issueId: string;
  identifier: string;
  from: string;
  to: string;
}
/**
 * A *batch*, because one event can move several issues: a merge request closing
 * four tickets is one decision the user made and has to be able to take back as
 * one. A single record here meant `^a Z` reverted whichever issue happened to
 * be written last and silently stranded the rest.
 */
interface PendingUndo {
  moves: UndoMove[];
  expiresAt: number;
}
let pendingUndo: PendingUndo | null = null;

function transitionConfirmMode(): "always" | "undo-toast" | "never" {
  return configStore.config.pipeline?.transitionConfirm ?? "undo-toast";
}

/** The toolbar chip text while an undo is still available, else null. */
function undoChipLabel(): string | null {
  if (!pendingUndo) return null;
  if (Date.now() > pendingUndo.expiresAt) { pendingUndo = null; return null; }
  const moves = pendingUndo.moves;
  if (moves.length === 0) return null;
  // A batch can span targets, so only the single-move case can name one. The
  // count is the honest summary otherwise — and it is also what tells the user
  // that undo covers all of them.
  const what = moves.length === 1
    ? `${moves[0]!.identifier} → ${moves[0]!.to}`
    : `${moves.length} issues moved`;
  return `${what}  ^a Z undo`;
}

// A transient confirmation in the toolbar chip. Actions that deliberately
// leave you where you are still have to say they happened — a keypress with no
// visible effect is indistinguishable from one that failed.
let statusToast: { text: string; expiresAt: number } | null = null;
const TOAST_MS = 6_000;

function showToast(text: string): void {
  statusToast = { text, expiresAt: Date.now() + TOAST_MS };
  scheduleRender();
}

// Registered here rather than beside `setTuiActive` above, because a sink is
// only useful once the bindings it closes over exist: `showToast` is hoisted,
// but `statusToast` and `scheduleRender` are not, and calling it earlier would
// be exactly the temporal-dead-zone hazard boot-smoke.test.ts exists for.
// `notify` holds anything raised in the gap and flushes it on this line.
setNoticeSink(showToast);

function toastLabel(): string | null {
  if (!statusToast) return null;
  if (Date.now() > statusToast.expiresAt) { statusToast = null; return null; }
  return statusToast.text;
}

/**
 * Move one issue, and report what was moved rather than recording it.
 *
 * The undo record is the *caller's* to write, because undo is per-decision and
 * a decision can cover several issues. Recording it here made each write clobber
 * the last, so a batch left an undo for one of its members.
 */
async function applyTransition(
  issue: import("./adapters/types").Issue,
  event: TransitionEvent,
  target: string,
): Promise<UndoMove | null> {
  const tracker = adapters.issueTracker;
  if (!tracker || tracker.authState !== "ok") return null;
  if (issue.status === target) return null; // already there — nothing to say

  const from = issue.status;
  try {
    await tracker.updateStatus(issue.id, target);
  } catch (e) {
    logError("jmux", `transition failed for ${issue.identifier}: ${(e as Error).message}`);
    return null;
  }

  logError("jmux", `transition: ${issue.identifier} ${from} → ${target} (${TRANSITION_LABELS[event]})`);
  pollCoordinator.pollGlobal();
  scheduleRender();
  return { issueId: issue.id, identifier: issue.identifier, from, to: target };
}

/**
 * Write a status the user picked by name.
 *
 * Deliberately not an `applyTransition` with a fourth `TransitionEvent`: that
 * type means "an event happened and config says where it goes", and every part
 * of it — the per-repo target lookup, the confirm policy, the event label — is
 * about a write jmux decided to make. This one was named outright, so it needs
 * none of that. What it does share is the `UndoMove`, so a manual pick lands in
 * the same `Ctrl-a Z` batch as everything else.
 */
async function applyStatusPick(
  issue: import("./adapters/types").Issue,
  target: string,
): Promise<UndoMove | null> {
  const tracker = adapters.issueTracker;
  if (!tracker || tracker.authState !== "ok") return null;
  if (issue.status === target) return null;

  const from = issue.status;
  const epoch = adapters.epoch;
  pollCoordinator.optimisticIssueStatus(issue.id, target);
  try {
    await tracker.updateStatus(issue.id, target);
  } catch (e) {
    // Only roll back into the world this write started in. After a swap the
    // coordinator's caches belong to a different workspace, and restoring a
    // status there would invent an issue state nobody asked for.
    if (!adapters.isCurrent(epoch)) return null;
    // Put the optimistic change back: leaving it would show a status the
    // tracker never accepted until the next global poll overwrote it.
    pollCoordinator.optimisticIssueStatus(issue.id, from);
    logError("jmux", `status pick failed for ${issue.identifier}: ${(e as Error).message}`);
    scheduleRender();
    return null;
  }
  pollCoordinator.refreshGlobalItem("issue", issue.id);
  scheduleRender();
  return { issueId: issue.id, identifier: issue.identifier, from, to: target };
}

/**
 * Pick a status and write it to every issue in `issues`.
 *
 * Ticks are the reason this takes a list. `n` and `l` have read them since
 * groups proved unable to name an arbitrary set, and `s` reading only the
 * highlighted row made "these three are done" three separate trips through the
 * same modal — in exactly the multi-issue sessions where it is the common move.
 */
async function pickStatusFor(
  issues: import("./adapters/types").Issue[],
  onApplied?: () => void,
): Promise<void> {
  const tracker = adapters.issueTracker;
  if (!tracker || issues.length === 0) return;

  const available = await Promise.all(
    issues.map((i) => tracker.getAvailableStatuses(i.id).catch(() => [] as string[])),
  );
  const statuses = sharedStatuses(available);

  if (statuses.length === 0) {
    // Silence would read as a broken key. For one issue there is nothing useful
    // to say; for several the reason is specific and actionable — issues from
    // different teams can sit on entirely different workflows.
    if (issues.length > 1) {
      showNotice({
        title: "No status they all share",
        message: `${issues.length} issues, and no single status all of them can move to.`,
        hint: "Issues on different teams can have different workflows. Move them separately.",
      });
    }
    return;
  }

  const items = statuses.map((s) => ({ id: s, label: s }));
  const listModal = new ListModal({
    items,
    header: issues.length > 1 ? `Update Status — ${issues.length} issues` : "Update Status",
    ...(issues.length > 1 ? { subheader: issues.map((i) => i.identifier).join(", ") } : {}),
  });
  listModal.open();
  openModal(listModal, (selected: unknown) => {
    const sel = selected as { id: string };
    // Cancelling keeps the ticks. They are the set the user built by hand, and
    // backing out of the status list is very often a step toward picking a
    // different status for that same set.
    if (!sel?.id) return;
    onApplied?.();
    void (async () => {
      const moves: Array<UndoMove | null> = [];
      for (const issue of issues) moves.push(await applyStatusPick(issue, sel.id));
      // One undo for the whole set: the user approved it as one decision, the
      // same rule the transition checklist follows.
      recordUndo(moves);
      if (issues.length > 1) showToast(`${issues.length} → ${sel.id}`);
    })();
  });
}

/**
 * Move the focused session's issues where the workflow says they should be.
 *
 * Reads `detectDrift` — the same function the sidebar's marker is built from —
 * rather than re-deriving the set, so the key cannot move something the row
 * never claimed.
 *
 * Writes through `applyStatusPick`, not `applyTransition`: the target is named
 * outright on screen before the key is pressed, so this is a status the user
 * picked, not a write jmux decided to make. That is also why `transitionConfirm`
 * does not apply — the same reasoning as `ctl issue move`. The optimistic update
 * it carries is what clears the marker on the next frame instead of the next
 * poll.
 */
async function fixWorkflowDrift(): Promise<void> {
  const name = currentSessions.find((s) => s.id === currentSessionId)?.name;
  const ctx = name ? pollCoordinator.getContext(name) : undefined;
  if (!ctx || ctx.issues.length === 0) {
    showToast("No issues linked to this session");
    return;
  }

  const drift = detectDrift(ctx.issues, ctx.mrs, workflowInputs());
  // Silence would read as a broken key. Said out loud, the same way `Ctrl-a e`
  // reports having nothing to disclose.
  if (!drift) {
    showToast("Nothing to move — the tracker already agrees");
    return;
  }

  const moves: Array<UndoMove | null> = [];
  for (const move of drift.moves) moves.push(await applyStatusPick(move.issue, move.target));
  recordUndo(moves);

  const applied = moves.filter((m) => m !== null);
  if (applied.length === 0) {
    showNotice({
      title: "Nothing moved",
      message: `The tracker refused ${drift.moves.length === 1 ? "the write" : "every write"}.`,
      hint: "Check the tracker's auth in settings; the marker stays up until a write lands.",
    });
    return;
  }
  showToast(applied.length === 1
    ? `${applied[0]!.identifier} → ${applied[0]!.to}`
    : `${applied.length} issues moved`);
}

/**
 * The seed prompt for a set of issues, from the tracker that owns them.
 *
 * One issue takes `buildPrompt`, several take `buildGroupPrompt` — the same
 * split `provisionIssueSession` makes, so what you copy or send is what a
 * session start would have seeded. The single-issue path is not a group of one:
 * the group prompt tells the agent these share a branch and a merge request,
 * which is a claim, not a formatting choice.
 */
function promptForIssues(issues: import("./adapters/types").Issue[]): string {
  const tracker = adapters.issueTracker;
  if (!tracker || issues.length === 0) return "";
  if (issues.length === 1) return tracker.buildPrompt(issues[0]!);
  const projects = new Set(issues.map((i) => i.project ?? ""));
  return tracker.buildGroupPrompt(issues, projects.size === 1 ? [...projects][0]! : "");
}

/** Put text on the user's clipboard through the terminal, via OSC 52. */
function copyToClipboard(text: string): void {
  if (!text) return;
  process.stdout.write(`\x1b]52;c;${Buffer.from(text).toString("base64")}\x07`);
}

/** Offer the batch just written as one undo, unless the policy says never. */
function recordUndo(moves: Array<UndoMove | null>): void {
  const applied = moves.filter((m): m is UndoMove => m !== null);
  if (applied.length === 0 || transitionConfirmMode() === "never") return;
  pendingUndo = { moves: applied, expiresAt: Date.now() + UNDO_WINDOW_MS };
  scheduleRender();
}

/** Revert the most recent transition batch, if the undo window is still open. */
async function undoLastTransition(): Promise<void> {
  const undo = pendingUndo;
  if (!undo || Date.now() > undo.expiresAt) { pendingUndo = null; return; }
  pendingUndo = null;
  const tracker = adapters.issueTracker;
  if (!tracker || tracker.authState !== "ok") return;
  // Each revert is independent: one failing must not strand the others, so
  // failures are logged per issue rather than aborting the batch.
  for (const move of undo.moves) {
    try {
      await tracker.updateStatus(move.issueId, move.from);
    } catch (e) {
      logError("jmux", `undo failed for ${move.identifier}: ${(e as Error).message}`);
    }
  }
  pollCoordinator.pollGlobal();
  scheduleRender();
}

/**
 * Run a transition for one or more issues through the configured confirmation
 * policy. "always" asks first; "undo-toast" writes and leaves an undo on
 * screen; "never" writes silently.
 *
 * The list form is what a session carrying several issues needs: one merge
 * request closing four tickets is four tickets to move, and firing four
 * separate confirmations would stack four modals over each other.
 *
 * The target is resolved per issue rather than once. Transitions are configured
 * per repo, and while a group start guarantees one repo, hand-linked issues
 * can come from teams that map elsewhere — so there is no single "→ Done" to
 * put in a header, and each row carries its own.
 *
 * Two modal shapes, deliberately. A single issue keeps the yes/no question it
 * has always had; only the genuinely new case — several issues, of which the
 * user may want a subset — gets a checklist. Rewriting the common case as a
 * one-row checklist would be a worse question asked more often.
 */
async function requestTransitions(
  issues: readonly import("./adapters/types").Issue[],
  event: TransitionEvent,
): Promise<void> {
  const moves = issues
    .map((issue) => ({
      issue,
      target: transitionTarget(
        event,
        repoSettingsFor(issueRepoDir(issue)),
      ),
    }))
    .filter((m): m is { issue: import("./adapters/types").Issue; target: string } =>
      !!m.target && m.issue.status !== m.target);
  if (moves.length === 0) return;

  if (transitionConfirmMode() !== "always") {
    const applied: Array<UndoMove | null> = [];
    for (const m of moves) applied.push(await applyTransition(m.issue, event, m.target));
    recordUndo(applied);
    return;
  }

  if (moves.length === 1) {
    const { issue, target } = moves[0]!;
    const modal = new ListModal({
      header: `${issue.identifier} → ${target}?`,
      subheader: `${TRANSITION_LABELS[event]} · currently ${issue.status}`,
      items: [{ id: "yes", label: `Move to ${target}` }, { id: "no", label: "Leave it" }],
    });
    modal.open();
    openModal(modal, async (value) => {
      if ((value as ListItem).id !== "yes") return;
      recordUndo([await applyTransition(issue, event, target)]);
    });
    return;
  }

  // Everything starts checked: the reason all of these are being offered at
  // once is that one piece of work covered them, so "all of them" is the
  // answer far more often than not. Unticking is cheaper than ticking.
  const byId = new Map(moves.map((m) => [m.issue.id, m]));
  const modal = new ListModal({
    header: `${TRANSITION_LABELS[event]} — move ${moves.length} issues?`,
    subheader: "Enter applies the checked ones; Esc moves nothing",
    multiSelect: true,
    selectedIds: moves.map((m) => m.issue.id),
    items: moves.map((m) => ({
      id: m.issue.id,
      label: `${m.issue.identifier}  ${m.issue.title}`,
      annotation: `${m.issue.status} → ${m.target}`,
    })),
  });
  modal.open();
  openModal(modal, async (value) => {
    const applied: Array<UndoMove | null> = [];
    for (const picked of value as ListItem[]) {
      const move = byId.get(picked.id);
      if (move) applied.push(await applyTransition(move.issue, event, move.target));
    }
    // One undo for the whole checklist: the user approved it as one decision.
    recordUndo(applied);
  });
}

/** Detect MR edges for every session and fire whatever transitions they imply. */
function checkMrTransitions(): void {
  for (const session of currentSessions) {
    const ctx = pollCoordinator.getContext(session.name);
    if (!ctx) continue;
    const next: MrSnapshot[] = ctx.mrs.map((m) => ({ id: m.id, status: m.status }));
    const prev = mrSnapshots.get(session.name);
    mrSnapshots.set(session.name, next);
    // No baseline yet: record and stay silent. The first poll of a session is
    // observation, never a trigger.
    if (!prev) continue;

    const { opened, merged } = detectMrTransitions(prev, next);
    if (!opened && !merged) continue;
    // Every issue the session carries, not just the driving one: the MR is the
    // session's, and the session's work is all of them. Issues the tracker
    // already considers finished are left alone — re-moving a closed ticket
    // because a *later* MR merged is a write nobody asked for.
    const live = ctx.issues.filter((i) => !isIssueFinished(i));
    if (live.length === 0) continue;
    // Merged is the later edge, so it wins when both fire in one poll.
    void requestTransitions(live, merged ? "mr-merged" : "mr-open");
  }
  for (const name of mrSnapshots.keys()) {
    if (!currentSessions.some((s) => s.name === name)) mrSnapshots.delete(name);
  }
}

/** Toggle an explicit park decision for a session and re-derive the band. */
function toggleParked(name: string): void {
  const stage = stageOfSession(name);
  const current = clearStaleOverride(sessionState.getParkOverride(name), stage);
  const nowParked = sidebar.isParked(name);
  // Record the opposite of what is on screen, so the key always does the thing
  // its label promises regardless of whether the current state was derived.
  if (current?.manual === (nowParked ? "park" : "unpark")) {
    sessionState.setParkOverride(name, null);
  } else {
    sessionState.setParkOverride(name, { manual: nowParked ? "unpark" : "park", atStage: stage });
  }
  recomputeSessionBands();
  scheduleRender();
}

function setDiffFocus(focused: boolean): void {
  diffPanelFocused = focused;
  inputRouter.setPanelFocused(focused);
  if (inGlass) {
    // The pty client is parked, so there is no tmux pane to dim; the cue is
    // the focused tile giving up its accent border — keys are in no tile.
    glassView?.setInputFocus(!focused);
  } else if (focused) {
    // Dim/undim the tmux active pane to visually show focus has moved. The dim
    // color tracks the theme so it recedes correctly on light backgrounds too.
    control.sendCommand(`select-pane -P 'fg=${toHex(theme.paneInactiveFg)}'`).catch(() => {});
  } else {
    control.sendCommand("select-pane -P ''").catch(() => {});
  }
  scheduleRender();
}

// The tmux window-style / window-active-style options give inactive panes a
// faded default foreground and the active pane a strong one, as a focus cue.
// They're seeded (hardcoded, dark) in config/defaults.conf, but must be re-issued
// from the detected theme — the baked-in light-gray active fg washes out on a
// light background, making the focused pane *harder* to read. Applied once the
// control channel is up, and again whenever the terminal theme changes.
// (controlStarted is declared before the boot await — see the stdin gate setup.)
function applyPaneStyles(): void {
  if (!controlStarted) return;
  control.sendCommand(`set -g window-style 'fg=${toHex(theme.paneInactiveFg)}'`).catch(() => {});
  control.sendCommand(`set -g window-active-style 'fg=${toHex(theme.paneActiveFg)}'`).catch(() => {});
}

let currentSessionId: string | null = null;
let ptyClientName: string | null = null;
let sidebarShown = layout.sidebar !== null;
let currentSessions: SessionInfo[] = [];
let snapshotter: import("./snapshot").Snapshotter | null = null;
let lockRetrier: import("./snapshot").LockRetrier | null = null;
let controlChannelLost = false;

sidebar.setVersion(VERSION);
const lastViewedTimestamps = new Map<string, number>();
/**
 * Per-session git facts, with the two forms of a session's location kept
 * deliberately apart:
 *
 *   * `directory` — the **display** string, tilde-abbreviated (`~/Code/x`).
 *     The sidebar shows it and derives group labels from it, and its grouping
 *     treats a leading `~` specially, so it must stay abbreviated.
 *   * `path` — the **filesystem** path, absolute (`/Users/me/Code/x`).
 *     Anything that runs a command or resolves a repo needs this one.
 *
 * They were one field. Nothing expands `~` on the way to a subprocess, so
 * `git -C ~/Code/x` ran in a directory that does not exist: every session's
 * branch came back null and branch-derived issues silently vanished from the
 * sidebar. Two names is what keeps a display string out of a `cwd`.
 */
const sessionDetailsCache = new Map<string, {
  directory?: string;
  path?: string;
  gitBranch?: string;
  project?: string;
}>();

/**
 * Tell the poll coordinator where each session lives, so it can resolve the
 * session's issue and MR context.
 *
 * Called from both `fetchSessions` and `lookupSessionDetails` because a session
 * only becomes registerable once its path is cached, and the two run in the
 * wrong order to do it once: `fetchSessions` fires the (async) lookup *after*
 * this point, so on the first pass every path is still unknown. Registering
 * only there meant a session that existed at startup was never handed over at
 * all — no context, and so no issue on its sidebar row — until something
 * created or destroyed a session and forced a second pass.
 *
 * `addSession` is idempotent, so calling it from both places costs nothing.
 */
function registerSessionsWithPoller(sessions: SessionInfo[]): void {
  for (const session of sessions) {
    // The absolute path, never the display string: this becomes the `cwd` of
    // the git commands that discover the session's branch.
    const dir = sessionDetailsCache.get(session.id)?.path;
    // `issueLinks` is the `@jmux-linear-issue` option, read in the same
    // list-sessions call that produced this SessionInfo — pushed in rather than
    // pulled back out of `currentSessions`, so it cannot be read at a moment
    // when the two disagree.
    if (dir) pollCoordinator.addSession(session.name, dir, session.issueLinks ?? []);
  }
}

let cacheTimerInterval: ReturnType<typeof setInterval> | null = null;
let themeRequeryInterval: ReturnType<typeof setInterval> | null = null;

function startCacheTimerTick(): void {
  if (cacheTimerInterval) return;
  cacheTimerInterval = setInterval(() => {
    if (cacheTimersEnabled && otelReceiver.getActiveSessionIds().length > 0) {
      scheduleRender();
    }
  }, 1000);
}

function stopCacheTimerTick(): void {
  if (cacheTimerInterval) {
    clearInterval(cacheTimerInterval);
    cacheTimerInterval = null;
  }
}

otelReceiver.onUpdate = (sessionName) => {
  // Map session name → session ID for the sidebar
  const session = currentSessions.find((s) => s.name === sessionName);
  if (!session) return;
  const state = otelReceiver.getSessionState(sessionName);
  sidebar.setSessionOtelState(session.id, state);
  startCacheTimerTick();
  scheduleRender();
};

/**
 * Ctrl-Shift-Up/Down through `[Overview, ...sidebar rows]`.
 *
 * Rows are sessions *and* ghosts: landing on a session switches to it, landing
 * on a ghost previews it. Ghosts were excluded while selecting one provisioned
 * a worktree; previewing is not destructive, so the exclusion went with it.
 *
 * The stepping arithmetic lives in nav-order.ts — the empty-list and
 * stale-focus cases are easy to get wrong and worth a unit test.
 */
function switchByOffset(offset: number): void {
  const targets = sidebar.getNavOrder();
  const focus: NavFocus = inGlass
    ? { type: "overview" }
    : ghostPreview.isOpen && ghostPreview.getIssueId()
      ? { type: "ghost", issueId: ghostPreview.getIssueId()! }
      : { type: "session", sessionId: currentSessionId ?? "" };

  const next = resolveNavStep(targets, focus, offset);

  if (next.type === "overview") {
    if (!inGlass) void enterGlass();
    return;
  }
  if (next.type === "session") {
    if (inGlass) void leaveGlass(next.sessionId);
    else void switchSession(next.sessionId);
    return;
  }
  const issue = pollCoordinator.getGlobalIssues().find((i) => i.id === next.issueId);
  if (issue) openGhostPreview({ id: issue.id, identifier: issue.identifier });
}

// --- Diff panel lifecycle ---

function calcSplitPanelCols(available: number): number {
  if (infoPanelWidth !== null) {
    return Math.max(20, Math.min(infoPanelWidth, available - 20));
  }
  return diffPanel.calcPanelCols(available, diffPanelSplitRatio);
}

function getDiffPanelCols(): number {
  return layout.panel?.w ?? 0;
}

async function getSessionCwd(sessionId: string): Promise<string | null> {
  try {
    const lines = await control.sendCommand(
      `display-message -t ${tq(sessionId)} -p '#{pane_current_path}'`,
    );
    const cwd = (lines[0] || "").trim();
    return cwd || null;
  } catch {
    return null;
  }
}

function killDiffProcess(): void {
  if (diffPty) {
    try { diffPty.kill(); } catch {}
    diffPty = null;
  }
  diffBridge = null;
  // The poll follows the process, and this is the one place that owns that:
  // resolveHunkSession starts it again once a new hunk registers. The daemon
  // keeps dead sessions for up to 45s, so anything still holding this id would
  // be polling a corpse — dropping it here is what makes "no control plane"
  // the honest answer between kill and the next resolve.
  stopHunkPoll();
  hunkSessionId = null;
  hunkSessionState = null;
  infoPanel.setDiffBadge(null);
}

/**
 * Which optional flags this hunk accepts, read from its own `--help` and cached
 * per binary.
 *
 * jmux supports whatever hunk the user has installed, and they don't all take
 * the same flags: hunk 0.9 exits with "unknown option" on `--transparent-bg`
 * before drawing anything, which turns the panel into a blank "Diff viewer
 * closed" the moment jmux passes a flag it happens to know about. Asking costs
 * one subprocess the first time a given binary is used.
 *
 * Keyed on the resolved path, so a user who changes which hunk is on PATH gets
 * re-probed rather than inheriting the previous binary's answer.
 */
const hunkFlagCache = new Map<string, Set<string>>();

function hunkFlags(hunkPath: string): Set<string> {
  const cached = hunkFlagCache.get(hunkPath);
  if (cached) return cached;

  let flags = new Set<string>();
  try {
    const proc = Bun.spawnSync([hunkPath, "diff", "--help"], { stdout: "pipe", stderr: "pipe" });
    // Some builds print help on stderr; read both rather than guess.
    flags = parseSupportedFlags(proc.stdout.toString() + proc.stderr.toString());
  } catch {
    // An empty set yields the bare command, which every hunk has accepted.
  }
  hunkFlagCache.set(hunkPath, flags);
  return flags;
}

/**
 * The two themes hunk's own `--theme auto` resolves to, and the reason jmux
 * resolves them itself: hunk asks the terminal for its background at startup,
 * but the panel's hunk talks to a headless xterm on a one-way feed, so nothing
 * ever answers and `auto` always takes its dark fallback. jmux ran the same
 * OSC 11 probe against the real terminal during boot, so it already holds the
 * answer hunk is asking for.
 */
const HUNK_LIGHT_THEME = "github-light-default";
const HUNK_DARK_THEME = "github-dark-default";

/** The theme the running hunk was launched with, so a re-theme can skip a no-op respawn. */
let spawnedHunkTheme: string | null = null;

function resolveHunkTheme(): string | null {
  const configured = configStore.config.diffPanel?.theme;
  // Explicitly off: hunk's own config decides, and jmux passes nothing.
  if (configured === false) return null;
  if (typeof configured === "string" && configured.length > 0) return configured;
  // No reply yet. `theme` still holds the dark defaults here and there is no
  // way to tell that from a genuinely dark terminal, so pass nothing rather
  // than assert a guess hunk would then be stuck with for the panel's life.
  if (lastDetectedBg === null) return null;
  return theme.isLight ? HUNK_LIGHT_THEME : HUNK_DARK_THEME;
}

async function spawnHunk(cols: number, rows: number): Promise<void> {
  killDiffProcess();
  diffPanel.setHunkExited(false);

  const hunkPath = Bun.which(hunkCommand);
  if (!hunkPath) {
    diffPanel.setHunkExited(true);
    return;
  }

  const subject = focusedSessionId();
  const cwd = subject ? await getSessionCwd(subject) : null;
  if (!cwd) {
    diffPanel.setHunkExited(true);
    return;
  }

  // Content is chosen here, at spawn, and changed by respawning — never by
  // `hunk session reload`. Reload looks like the cheaper option and isn't:
  // once it retargets a session, `--watch` stops firing, so the panel goes
  // quietly stale while an agent keeps editing. A visible respawn beats a
  // panel that lies. See src/hunk/view.ts.
  const hunkTheme = resolveHunkTheme();
  const args = spawnArgs(
    diffView,
    {
      watch: configStore.config.diffPanel?.watch ?? true,
      transparentBg: configStore.config.diffPanel?.transparentBg ?? true,
      theme: hunkTheme,
    },
    hunkFlags(hunkPath),
  );
  if (!args) {
    // Either an unusable ref or a view this hunk is too old to render. Fall
    // back to the working tree rather than leaving the panel dark, and reset
    // the view so the picker's mark matches what is actually on screen.
    const refused = diffView;
    diffView = DEFAULT_VIEW;
    showNotice({
      title: "Can't show that diff",
      message: `hunk can't render "${viewLabel(refused)}" here.`,
      hint: "Showing the working tree instead. An older hunk may not support this view.",
      tone: "warn",
    });
    await spawnHunk(cols, rows);
    return;
  }

  // What was *applied*, not what was asked for: on a hunk with no `--theme`,
  // every theme resolves to the same picture, and recording the request would
  // make a background change respawn the panel to no visible effect.
  spawnedHunkTheme = args.includes("--theme") ? hunkTheme : null;

  const { Terminal } = await import("bun-pty");
  diffBridge = new ScreenBridge(cols, rows);
  const pty_ = new Terminal(hunkPath, args, {
    name: "xterm-256color",
    cols,
    rows,
    env: { ...process.env, TERM: "xterm-256color" },
    cwd,
  });
  diffPty = pty_;
  void resolveHunkSession(pty_);

  pty_.onData((data: string) => {
    if (diffPty !== pty_ || !diffBridge) return;
    diffBridge.write(data).then(() => scheduleRender());
  });

  pty_.onExit(() => {
    // Guard: if a newer hunk process replaced us, don't clobber its state
    if (diffPty !== pty_) return;
    diffPanel.setHunkExited(true);
    diffPty = null;
    stopHunkPoll();
    hunkSessionId = null;
    hunkSessionState = null;
    infoPanel.setDiffBadge(null);
    scheduleRender();
  });
}

/** ~3s of resolve window, which comfortably covers a cold daemon start. */
const HUNK_RESOLVE_ATTEMPTS = 15;
const HUNK_RESOLVE_INTERVAL_MS = 200;
/**
 * Poll cadence for diff stats and review notes. Slow on purpose: hunk's own
 * `--watch` keeps the *picture* current, and this only feeds a tab badge, so
 * there is nothing to gain from chasing frame rate.
 */
const HUNK_POLL_INTERVAL_MS = 1500;

/**
 * Find the daemon's record of the hunk we just spawned, then start polling it.
 *
 * Retried rather than asked once, because the daemon is started *by* the hunk
 * TUI: on the first hunk of a session there is nothing listening yet, and a
 * single probe would decide "no control plane" for a daemon that comes up
 * 200ms later. Bounded so a machine with no hunk daemon at all doesn't retry
 * forever — after the window, the panel simply runs without a control plane.
 *
 * Matching is by pid, never by repo: the daemon keeps dead sessions for 45s
 * and several sessions routinely share a repo root, so repo matching is both
 * stale-prone and ambiguous. The pid is exact.
 */
async function resolveHunkSession(pty_: import("bun-pty").Terminal): Promise<void> {
  if (configStore.config.diffPanel?.controlPlane === false) return;
  if (!supportsControlPlane(await hunkClient.probe())) {
    // One retry after a beat: a cold daemon is the expected first-run state.
    await Bun.sleep(HUNK_RESOLVE_INTERVAL_MS);
    if (diffPty !== pty_) return;
    if (!supportsControlPlane(await hunkClient.probe())) return;
  }

  for (let attempt = 0; attempt < HUNK_RESOLVE_ATTEMPTS; attempt++) {
    // A newer hunk replaced us mid-resolve — abandon rather than binding this
    // poll to a process that is already gone.
    if (diffPty !== pty_) return;
    const session = sessionByPid(await hunkClient.list(), pty_.pid);
    if (session) {
      if (diffPty !== pty_) return;
      hunkSessionId = session.sessionId;
      applyHunkSession(session);
      startHunkPoll();
      return;
    }
    await Bun.sleep(HUNK_RESOLVE_INTERVAL_MS);
  }
}

function startHunkPoll(): void {
  if (hunkPollTimer) return;
  hunkPollTimer = setInterval(() => void pollHunkSession(), HUNK_POLL_INTERVAL_MS);
}

function stopHunkPoll(): void {
  if (!hunkPollTimer) return;
  clearInterval(hunkPollTimer);
  hunkPollTimer = null;
}

async function pollHunkSession(): Promise<void> {
  const id = hunkSessionId;
  if (!id) return;
  const session = await hunkClient.get(id);
  // Don't clear on a miss. A momentary daemon hiccup would otherwise blank the
  // badge and re-add it a second later, which reads as flicker rather than as
  // information; the process exiting is what clears it, and that path is
  // explicit above.
  if (!session || hunkSessionId !== id) return;
  applyHunkSession(session);
}

/** Push a fresh poll into the surfaces that show it. */
function applyHunkSession(session: HunkSession): void {
  hunkSessionState = session;
  // Width drives how tightly the badge is packed. The panel is always open
  // while this polls (closing it kills hunk), so the fallback is belt-and-braces.
  const badge = formatDiffBadge(diffStats(session), userNotes(session.notes).length, getDiffPanelCols() || 80);
  infoPanel.setDiffBadge(badge);
  scheduleRender();
}

/**
 * Recomputes `layout` from current inputs (term size, sidebar width, toolbar
 * height, diff-panel state) and applies it: resizes the main pty/bridge, the
 * diff pty/bridge (if spawned), the sidebar, and pushes the new layout into
 * the input router in one shot via `setLayout`, then schedules a repaint.
 * This is the single place that turns "something affecting frame geometry
 * changed" into "everything downstream of that geometry agrees" — callers
 * mutate exactly the input that changed (`diffPanel.toggle()`/`toggleZoom()`,
 * `sidebarWidth`, or nothing for a pure terminal resize) and then call this.
 */
/**
 * The drag-handle chrome the renderer should composite this frame. Bundled
 * into one accessor so all three render paths (normal frame, settings screen,
 * Command Center) show the same affordance — the sidebar edge is draggable
 * wherever the sidebar is drawn, so its highlight must be too.
 */
function dragChrome(): { hoveredHandle: DragHandle | null } {
  return { hoveredHandle };
}

/**
 * The active panel view's row layout. Every consumer — the paint, the
 * wheel/click hit-testing, and the split drag — goes through here so they
 * can't disagree about where the list ends and the detail begins.
 */
function panelViewLayout(rows: number, viewState: ViewState) {
  return computeViewLayout(rows, viewState.filterQuery !== null, infoPanelSplitRatio);
}

/**
 * The active view state, but only when a panel view (not the diff tab) is
 * actually showing — the split handle exists only there.
 */
function activePanelViewState(): ViewState | null {
  if (!diffPanel.isActive() || infoPanel.activeTab === "diff") return null;
  const view = panelViews.find((v) => v.id === infoPanel.activeTab);
  if (!view) return null;
  return viewStates.get(view.id) ?? null;
}

/**
 * Applies the most recent tracked drag position as a real resize. Returns
 * whether anything changed — a drag that hasn't crossed a column boundary,
 * or one already clamped at its limit, resolves to the same width and must
 * not relayout, or a drag held against the edge would resize on every event.
 */
function applyPendingDragResize(): boolean {
  const pending = pendingDragResize;
  if (pending === null) return false;
  pendingDragResize = null;
  lastDragResizeAt = Date.now();

  if (pending.handle === "sidebar-edge") {
    const width = sidebarWidthForCol(layout, pending.col);
    if (width === sidebarWidth) return false;
    sidebarWidth = width;
    dragDidResize = true;
  } else {
    const width = panelWidthForCol(layout, pending.col, BORDER_WIDTH);
    if (width === infoPanelWidth) return false;
    infoPanelWidth = width;
    dragDidResize = true;
  }
  relayout();
  return true;
}

/**
 * Throttles live drag resizes: apply immediately when the last one is far
 * enough behind (so the first movement of a drag is instant), otherwise let
 * a trailing timer flush the newest position. Leading + trailing, so the
 * drag both feels responsive and never ends on a dropped final position.
 *
 * Deliberately not folded into scheduleRender()'s tick: renderFrame() bails
 * early while `writesPending > 0`, and a live resize makes tmux chatty, so
 * hanging the resize off the render tick would starve it exactly when the
 * user is dragging fastest.
 */
function scheduleDragResize(): void {
  const since = Date.now() - lastDragResizeAt;
  if (since >= DRAG_RESIZE_INTERVAL_MS) {
    applyPendingDragResize();
    return;
  }
  if (dragResizeTimer !== null) return;
  dragResizeTimer = setTimeout(() => {
    dragResizeTimer = null;
    applyPendingDragResize();
  }, DRAG_RESIZE_INTERVAL_MS - since);
}

/** Drops any queued live resize — the drag that owned it is over. */
function clearPendingDragResize(): void {
  pendingDragResize = null;
  if (dragResizeTimer !== null) {
    clearTimeout(dragResizeTimer);
    dragResizeTimer = null;
  }
}

/**
 * Writes the size a finished drag left behind. Reads the module state rather
 * than a position, so it works for a cancel — where there is no final
 * position, only whatever the live resize last applied — as well as a commit.
 */
function persistDragWidth(handle: DragHandle): void {
  if (handle === "sidebar-edge") {
    configStore.set("sidebarWidth", sidebarWidth);
  } else if (handle === "panel-divider" && infoPanelWidth !== null) {
    configStore.set("infoPanelWidth", infoPanelWidth);
  } else if (handle === "panel-split") {
    configStore.set("infoPanelSplitRatio", infoPanelSplitRatio);
  }
}

// --- Debounced setting writes ---
//
// A ◂ ▸ press applies its value live and schedules the disk write, so holding
// the key moves the sidebar every frame but writes config.json once. Same
// order as the drag handle, and for the same reason: `main.ts` assigns the
// module-level width *before* configStore.set, so the config watcher sees no
// change and doesn't fire a second resize.
//
// Trailing-only, deliberately unlike scheduleDragResize's leading+trailing
// throttle. A drag needs its first movement instant because the pointer is
// already moving; a keypress is discrete and already applied live, so the only
// thing this governs is the write, and a leading edge would write on the first
// press of every burst for nothing.
const PERSIST_DEBOUNCE_MS = 250;
const pendingPersists = new Map<string, { timer: ReturnType<typeof setTimeout>; write: () => void }>();

function persistSoon(key: string, write: () => void): void {
  const existing = pendingPersists.get(key);
  if (existing) clearTimeout(existing.timer);
  const timer = setTimeout(() => {
    pendingPersists.delete(key);
    write();
  }, PERSIST_DEBOUNCE_MS);
  pendingPersists.set(key, { timer, write });
}

/**
 * Write anything still queued. Called when the settings screen closes, so a
 * value stepped and immediately dismissed is kept rather than dropped — the
 * change was applied on screen the moment it was made, and a surface that
 * silently forgot it would be worse than one that never applied it.
 */
function flushPendingPersists(): void {
  const queued = [...pendingPersists.values()];
  pendingPersists.clear();
  for (const entry of queued) {
    clearTimeout(entry.timer);
    entry.write();
  }
}

/**
 * Step a config-backed value: apply it in memory now, coalesce the disk write.
 *
 * The rows whose live value is a module variable (the two widths) get this for
 * free — the variable is already the new value, so only the write needs
 * deferring. A row whose live value *is* the config field does not: it reads
 * straight back out of config, so `configStore.stage` has to run on the press
 * or the next one steps from a stale number.
 */
function stepConfig<K extends keyof JmuxConfig>(key: K, value: JmuxConfig[K], apply?: () => void): void {
  configStore.stage(key, value);
  apply?.();
  persistSoon(`config.${String(key)}`, () => configStore.flush());
}

/** As above, for a pipeline field. */
function stepPipeline<K extends keyof PipelineConfig>(key: K, value: PipelineConfig[K], apply?: () => void): void {
  configStore.stagePipeline(key, value);
  apply?.();
  persistSoon(`pipeline.${String(key)}`, () => configStore.flush());
}

/** Apply a stepped or typed sidebar width live, and queue the write. */
function applySidebarWidth(value: unknown): void {
  if (typeof value !== "number" || value === sidebarWidth) return;
  sidebarWidth = value;
  relayout();
  persistSoon("sidebarWidth", () => configStore.set("sidebarWidth", sidebarWidth));
}

/** As above for the info panel, where the low rung is `auto` — the key deleted. */
function applyPanelWidth(value: unknown): void {
  const next = typeof value === "number" ? value : null;
  if (next === infoPanelWidth) return;
  infoPanelWidth = next;
  relayout();
  persistSoon("infoPanelWidth", () => {
    if (infoPanelWidth === null) configStore.delete("infoPanelWidth");
    else configStore.set("infoPanelWidth", infoPanelWidth);
  });
}

// The bounds, written once. They used to be spelled out at three call sites —
// this row and both command-palette modals — with the range also restated as
// English in each modal's subheader: five copies of two numbers, and the
// surface that actually clamped the value never mentioned them.
const SIDEBAR_WIDTH_SPEC: NumberSpec = { min: 10, max: 60 };
const PANEL_WIDTH_SPEC: NumberSpec = { min: 20, max: 120, low: { label: "auto", store: null } };

/**
 * Moves the info panel's list/detail split so its separator lands on the
 * absolute grid row `pos`. Stored as a ratio rather than a row count so the
 * proportions survive a terminal or panel resize.
 */
function applyPanelSplit(pos: number): void {
  const viewState = activePanelViewState();
  if (!viewState) return;
  const ratio = splitRatioForSepRow(
    layout.ptyRows,
    viewState.filterQuery !== null,
    pos - layout.contentTop,
  );
  if (ratio === infoPanelSplitRatio) return;
  infoPanelSplitRatio = ratio;
  dragDidResize = true;
  scheduleRender();
}

/**
 * The helper that carries cell geometry to tmux, once there is a client tty to
 * write to. Null whenever it can't run, which is an ordinary state and not an
 * error — see src/pty-pixels.ts.
 */
let ptyPixels: PtyPixels | null = null;

/**
 * Resize the tmux pty, telling tmux how big a character is while we're there.
 *
 * The helper has to *own* the resize rather than patch it up afterwards:
 * bun-pty writes zeros into the pixel fields, which resets tmux to its 16×32
 * fallback, so a fix applied after the fact would both re-break on every
 * relayout and race whatever is reading the size in between.
 */
function resizeTmuxPty(cols: number, rows: number): void {
  if (ptyPixels?.apply(cols, rows, imageCellPx)) return;
  pty.resize(cols, rows);
}

/**
 * Bring the helper up (or take it down) for the current client tty.
 *
 * Called when the client name resolves and whenever the probed cell size
 * changes — a font-size change makes the old figure wrong, and tmux only
 * notices a new one through a resize, which `primeTmuxCellSize` provides.
 */
function applyPtyPixels(): void {
  // Gated on having *asked and been told*, not on the images feature. How big a
  // character is concerns every pane — mouse mapping, sixel, anything reading
  // ws_xpixel — and is only tangled up with images because that is where the
  // probe happens to live. It is also the difference between correcting tmux
  // and replacing tmux's invention with our own: unprobed, `imageCellPx` is
  // still DEFAULT_CELL_PIXELS, and asserting that is no better than the 16×32
  // it would overwrite.
  if (!ptyClientName || !imageCellPxProbed) {
    ptyPixels?.stop();
    ptyPixels = null;
    return;
  }
  if (ptyPixels?.alive) {
    primeTmuxCellSize();
    return;
  }
  ptyPixels = PtyPixels.start(
    ptyClientName,
    {
      which: (cmd) => Bun.which(cmd),
      spawn: (cmd) => {
        try {
          const p = Bun.spawn(cmd, { stdin: "pipe", stdout: "ignore", stderr: "ignore" });
          return { stdin: p.stdin, kill: () => p.kill(), exited: p.exited };
        } catch {
          return null;
        }
      },
    },
    // The helper died holding a size we told resizeTmuxPty was delivered. Hand
    // that size to the pty it was allowed to skip, or the frame stays whatever
    // it was before the resize with nothing left to correct it.
    () => { pty.resize(layout.main.w, layout.ptyRows); },
  );
  if (ptyPixels) primeTmuxCellSize();
}

/** Re-send the current size so tmux picks up the cell geometry. */
function primeTmuxCellSize(): void {
  ptyPixels?.apply(layout.main.w, layout.ptyRows, imageCellPx);
}

function relayout(): void {
  const termCols = process.stdout.columns || 80;
  const termRows = process.stdout.rows || 24;

  // Probe computeFrameLayout in off mode to derive the available width that
  // the panel-width calculation depends on.
  //
  // `layout` carries the Command Center's mode rather than glass keeping a
  // private frameless layout: in the grid the one chrome row is the view
  // strip, where the toolbar sits otherwise, and there is no rule under it.
  // Column geometry is identical either way, so the panel — which docks
  // beside the tiles exactly as it docks beside the pty — reads its width,
  // rows and `contentTop` from the same `layout` on both surfaces, and every
  // consumer of `layout.panel` (the router's hit-testing, the hunk pty
  // resize below, `panelSplit`) works in the grid with no second copy.
  const base = {
    termCols,
    termRows,
    sidebarWidth,
    sidebarHidden,
    borderWidth: BORDER_WIDTH,
    toolbarRows: inGlass ? STRIP_ROWS : toolbarHeight,
    // The top rule (+ junctions + tab underline) is on — compositeGrids
    // paints it (renderer.ts). The footer is disabled (see footer-removal
    // notes) — content reclaims the bottom row for tmux.
    frameRulesEnabled: !inGlass,
    footerEnabled: false,
  };
  const probe = computeFrameLayout({ ...base, diffState: "off", requestedPanelCols: 0 });
  const available = probe.main.w;

  let requestedPanelCols = 0;
  if (diffPanel.state === "split") {
    requestedPanelCols = calcSplitPanelCols(available);
  } else if (diffPanel.state === "full") {
    requestedPanelCols = available;
  }

  layout = computeFrameLayout({
    ...base,
    diffState: diffPanel.state,
    requestedPanelCols,
  });

  // Recomputed alongside `layout` on every geometry change so the settings,
  // workflow and ghost-preview surfaces' frameless render always has an
  // up-to-date fullScreenLayout for the current terminal size, even though
  // none of them affects diffState/requestedPanelCols (always "off"/0 here —
  // they take the whole main area, and asking for the panel *leaves* them; see
  // requestDiffPanel). The Command Center is deliberately not on this list:
  // the panel shares the frame with the grid, so glass renders through
  // `layout` above.
  fullScreenLayout = computeFrameLayout({
    termCols,
    termRows,
    sidebarWidth,
    sidebarHidden,
    borderWidth: BORDER_WIDTH,
    toolbarRows: 0,
    diffState: "off",
    requestedPanelCols: 0,
    frameRulesEnabled: false,
    footerEnabled: false,
  });

  mainCols = layout.main.w;
  sidebarShown = layout.sidebar !== null;

  resizeTmuxPty(layout.main.w, layout.ptyRows);
  bridge.resize(layout.main.w, layout.ptyRows);

  if (diffPty && diffBridge && layout.panel) {
    diffPty.resize(layout.panel.w, layout.ptyRows);
    diffBridge.resize(layout.panel.w, layout.ptyRows);
  }

  // The grid's tiles are real attached clients, so they have to be resized like
  // the main pty above rather than merely re-composited. Here rather than at
  // each caller because this is where `layout` — which `resizeGlass` reads —
  // is recomputed, so every geometry change reaches it by construction: hiding
  // the sidebar, opening or zooming the panel, dragging the sidebar border,
  // SIGWINCH. Hooking the callers instead is how the sidebar toggle came to
  // relayout the frame around tiles that stayed the old width.
  if (inGlass) resizeGlass();

  applyChromeLayout();

  scheduleRender();
}

/**
 * The layout that should currently govern the sidebar's height and the
 * input router's row classification: the frameless full-screen layout while
 * settings, the workflow screen or the ghost preview is the active view — all
 * render via `fullScreenLayout` in renderFrame() — the shared `layout`
 * otherwise, which carries the Command Center's own row bands while the grid
 * is up (see relayout). Column geometry is identical between the two; only
 * which row bands (toolbar/rules/footer) exist differs.
 */
function activeChromeLayout(): FrameLayout {
  return settingsScreen.isOpen || workflowScreen.isOpen || ghostPreview.isOpen || raisesScreen.isOpen
    ? fullScreenLayout
    : layout;
}

/**
 * The session in front of the user: the pty client's session outside the
 * Command Center, the focused tile's inside it — where `currentSessionId` is
 * the internal park session, which nothing should describe or act on. Same
 * reading `resolveCcTargetPaneId` gives "the pane in front of you". The
 * docked panel reads it for everything it shows and does (the Issue tab's
 * context, the hunk cwd, link/unlink/start, the review-notes target), and so
 * do the palette's per-session actions — kill, rename, pin, park, "switch to
 * (excluding this one)", dev servers, the browser pane. `currentSessionId`
 * stays what it is, tmux's answer, for the rail, the snapshotter and the
 * client-level plumbing.
 */
function focusedSessionId(): string | null {
  if (inGlass) return glassView?.focusedSessionId() ?? null;
  return currentSessionId;
}

function focusedSessionName(): string | null {
  const id = focusedSessionId();
  if (!id) return null;
  return currentSessions.find((s) => s.id === id)?.name ?? null;
}

/**
 * Point the panel at `focusedSessionId()` if it has changed: back to the default
 * diff view (a view is built from one worktree's refs — "Branch vs main" is a
 * different diff in every session), respawn hunk against the new cwd, make it
 * the poll's active session and put its driving issue under the cursor.
 *
 * Idempotent on the subject, and every place the subject can move calls it:
 * the pty client changing session, tile focus moving (click, Shift-arrows, a
 * reconcile that re-elected focus), and entering or leaving the grid. That is
 * what makes the ordering between those safe to ignore — leaving the grid
 * switches the client (an async `%client-session-changed`) and tears the grid
 * down, and whichever lands second sees the same answer and does nothing.
 */
function syncPanelSubject(): void {
  const subject = focusedSessionId();
  if (subject === panelSubjectId) return;
  const hadSubject = panelSubjectId !== null;
  panelSubjectId = subject;
  if (!subject) return;
  // A hunk the user quit with `q` stays quit across a switch — but a panel
  // that had no subject to spawn against (an empty grid, or boot) reports the
  // same `hunkExited`, and the first subject to arrive is its cue to start.
  if (diffPanel.isActive() && (!diffPanel.hunkExited || !hadSubject)) {
    diffView = DEFAULT_VIEW;
    void spawnHunk(getDiffPanelCols(), layout.ptyRows);
  }
  const sessionName = currentSessions.find((s) => s.id === subject)?.name;
  if (sessionName) {
    void pollCoordinator.setActiveSession(sessionName);
    focusPanelOnSessionIssue(sessionName);
  }
  scheduleRender();
}

/**
 * Applies activeChromeLayout() to the sidebar (its rendered height must
 * match whichever layout is compositing it, or blit clips its bottom rows —
 * see frame-layout.ts's sidebarBottomRow) and the input router (so mouse row
 * classification — toolbar/rule/footer/content — matches what's actually
 * painted, rather than swallowing clicks on newly-frameless content as if
 * they'd landed on chrome rows that no longer exist there).
 *
 * Called from relayout() (geometry changed) and from every settings/glass
 * entry/exit point (mode changed without a geometry change) — those
 * transitions don't go through relayout(), so without this the sidebar/input
 * router would keep the previous mode's layout until the next resize.
 */
function applyChromeLayout(): void {
  const active = activeChromeLayout();
  // NOTE: this must NOT cancel an in-flight drag. A live drag calls
  // relayout() on every tracked movement, which lands here — cancelling
  // would abort the drag on its own first motion. SIGWINCH cancels instead
  // (see the resize handler); mode changes can't strand a drag because
  // reaching them requires a keystroke, which already aborts.
  inputRouter.setLayout(active);
  sidebar.resize(sidebarWidth, sidebarBottomRow(active));
}

/**
 * Hide or show the sidebar (`Ctrl-a \`). The state is an input to
 * computeFrameLayout rather than anything the sidebar itself knows, so the
 * pty, the input router's hit-testing and the composite all follow from the
 * one relayout.
 *
 * The width rule outranks the user in one direction only: a terminal under
 * SIDEBAR_MIN_TERM_COLS has no sidebar to show, so asking for it back says so
 * instead of doing nothing — a key with no visible effect is indistinguishable
 * from a key that is broken.
 */
function toggleSidebar(): void {
  sidebarHidden = !sidebarHidden;
  relayout();
  if (!sidebarHidden && layout.sidebar === null) {
    showToast(`Sidebar needs ${SIDEBAR_MIN_TERM_COLS} columns — this terminal has ${layout.termCols}`);
  }
}

/**
 * `Ctrl-a g` — show me the panel, from wherever I am.
 *
 * On the normal frame that is the plain toggle. On a full-screen surface
 * (settings, workflow, ghost preview) it is a swap: the surface owns the whole
 * main area and the panel is docked chrome beside it, so the two cannot share
 * the frame and the surface steps aside.
 *
 * The second branch is what stops the swap from being a no-op. A panel opened
 * before the surface was is still `isActive()` while the surface paints over
 * it — invisible, because the surface render paths pass no panel — so toggling
 * blindly would close it, and `g` would read as "left the preview and nothing
 * else". Leaving the surface is what makes it visible again.
 */
function requestDiffPanel(): void {
  if (ghostPreview.isOpen || settingsScreen.isOpen || workflowScreen.isOpen || raisesScreen.isOpen) {
    if (ghostPreview.isOpen) closeGhostPreview();
    if (settingsScreen.isOpen) toggleSettingsScreen();
    if (workflowScreen.isOpen) toggleWorkflowScreen();
    if (raisesScreen.isOpen) toggleRaisesScreen();
    if (diffPanel.isActive()) {
      scheduleRender();
      return;
    }
  }
  void toggleDiffPanel();
}

async function toggleDiffPanel(): Promise<void> {
  const wasActive = diffPanel.isActive();
  diffPanel.toggle();

  if (!wasActive && diffPanel.state === "split") {
    // off → split: shrink tmux, focus the panel, then spawn hunk at the
    // now-current panel size.
    relayout();
    setDiffFocus(true);
    await spawnHunk(getDiffPanelCols(), layout.ptyRows);
  } else if (wasActive && diffPanel.state === "off") {
    // split/full → off: kill hunk, resize tmux back.
    killDiffProcess();
    relayout();
    setDiffFocus(false);
  }
}

/**
 * Point the panel at a different changeset.
 *
 * Resets to the default whenever the *session* changes rather than carrying the
 * choice across: a view is built from one worktree's refs, and "Branch vs main"
 * is a different diff in every session — silently reinterpreting it against the
 * session the user just switched to would show them a changeset they never
 * asked for.
 */
async function setDiffView(view: HunkView): Promise<void> {
  if (sameView(view, diffView) && diffPty) return;
  diffView = view;
  if (!diffPanel.isActive()) {
    await toggleDiffPanel();
    return;
  }
  infoPanel.setActiveTab("diff");
  inputRouter.setPanelTabsActive(false);
  await spawnHunk(getDiffPanelCols(), layout.ptyRows);
  scheduleRender();
}

// --- Review notes → the agent that wrote the diff ---
//
// The whole reason the control plane is worth having. hunk knows what the user
// wrote on each hunk; jmux knows which pane is running the agent that produced
// those hunks. Neither can close the loop alone.

/**
 * The pane to type at for a session — "which pane wrote this diff", so it
 * wants the live answer. Delegates to the stateless `electRepresentative`:
 * `@jmux-agent-pane` (the protocol's own answer) beats a live urgency-ranked
 * guess among the session's panes when it names one still present. This is
 * deliberately the *stateless* election, not the sticky one `GlassView` shows
 * on the grid — pasting a review must go to the pane that is actually most
 * urgent right now, not wherever a tile happened to be parked.
 */
function resolveAgentPane(sessionId: string): string | null {
  const explicit = runTmux(["show-options", "-v", "-t", sessionId, "@jmux-agent-pane"]);
  const explicitPane = explicit.ok && explicit.lines[0] ? explicit.lines[0] : null;

  const panes = runTmux(["list-panes", "-s", "-t", sessionId, "-F", PANE_ROW_FORMAT]);
  if (!panes.ok) return null;
  return electRepresentative(parsePaneRowLines(panes.lines), explicitPane, agentPaneRegex);
}

/**
 * Type text into a pane as a single paste.
 *
 * Bracketed paste, not a bare send-keys: a multi-note review contains newlines,
 * and every one of them would otherwise arrive as Enter and submit the prompt a
 * third of the way through. Wrapped in the paste markers, an agent's readline
 * takes the whole thing as one block and the trailing Enter submits it once.
 */
function pasteIntoPane(paneId: string, text: string): boolean {
  const bracketed = `\x1b[200~${text}\x1b[201~`;
  if (!runTmux(["send-keys", "-t", paneId, "-l", "--", bracketed]).ok) return false;
  return runTmux(["send-keys", "-t", paneId, "Enter"]).ok;
}

/**
 * Show the review, then send it on confirm.
 *
 * Confirmed rather than fired directly because this is the one action here that
 * puts words into an agent's context and sets it working — the user should see
 * exactly what lands before it does.
 */
async function sendReviewToAgent(): Promise<void> {
  const sessionId = focusedSessionId();
  if (!sessionId) return;

  if (!hunkSessionId) {
    showNotice({
      title: "No review to send",
      message: diffPanel.isActive()
        ? "hunk's session daemon isn't answering, so jmux can't read your notes."
        : "Open the Diff tab with Ctrl-a g and leave notes with c first.",
    });
    return;
  }

  // Read fresh rather than using the last poll: a note written in the second
  // before the keypress would otherwise be left behind without a trace.
  const notes = userNotes(await hunkClient.notes(hunkSessionId, "user"));
  if (notes.length === 0) {
    showNotice({
      title: "No review to send",
      message: "Press c in the diff panel to write a note on a hunk, then send.",
    });
    return;
  }

  const pane = resolveAgentPane(sessionId);
  if (!pane) {
    showNotice({
      title: "No agent to send to",
      message: "This session has no agent pane.",
      hint: "Run jmux --install-agent-hooks so agents report which pane they run in.",
    });
    return;
  }

  const sessionName = currentSessions.find((s) => s.id === sessionId)?.name ?? "";
  const prompt = formatReviewPrompt(notes, { title: hunkSessionState?.title });
  openReviewConfirm(notes, pane, sessionName, prompt);
}

function openReviewConfirm(
  notes: readonly HunkNote[],
  pane: string,
  sessionName: string,
  prompt: string,
): void {
  const onSurface = { bg: theme.surface, bgMode: 2 as const };
  const dim = { ...neutralFg(8), dim: true, ...onSurface };
  const lines: StyledLine[] = [[]];

  for (const note of notes) {
    const where = note.line === null ? note.filePath : `${note.filePath}:${note.line}`;
    const body = note.body.trim().split("\n")[0] ?? "";
    lines.push([
      { text: `  ${where}`, attrs: { ...neutralFg(6), ...onSurface } },
      { text: `  ${body}`, attrs: { ...neutralFg(7), ...onSurface } },
    ]);
  }

  lines.push([]);
  lines.push([
    { text: `  Sends to ${pane}`, attrs: dim },
    { text: sessionName ? ` in ${sessionName}` : "", attrs: dim },
  ]);
  lines.push([]);
  lines.push([{ text: "  Enter to send · Esc to cancel", attrs: dim }]);

  const modal = new ContentModal({
    lines,
    title: `Send ${notes.length} review note${notes.length === 1 ? "" : "s"}`,
    // Enter is the send; without it ContentModal's only outcome is dismissal.
    confirmOnEnter: true,
  });
  modal.setTermRows(process.stdout.rows || 24);
  modal.open();
  openModal(modal, (value) => {
    if (value !== true) return;
    void deliverReview(notes, pane, prompt);
  });
  scheduleRender();
}

async function deliverReview(
  notes: readonly HunkNote[],
  pane: string,
  prompt: string,
): Promise<void> {
  if (!pasteIntoPane(pane, prompt)) {
    showNotice({ title: "Couldn't reach the agent", message: `tmux refused to send to ${pane}.`, tone: "error" });
    return;
  }

  // Clear only after the send succeeded, and only the notes that were sent —
  // by id, so a note written while the modal was open survives. Losing a note
  // the user just typed is silent and unrecoverable, which is exactly the kind
  // of failure a bulk clear invites.
  if (hunkSessionId && (configStore.config.diffPanel?.clearNotesOnSend ?? true)) {
    await hunkClient.removeNotes(hunkSessionId, notes.map((n) => n.noteId));
    await pollHunkSession();
  }
  scheduleRender();
}

/**
 * Hand an agent the prompt for issues added to its session after it started.
 *
 * A session start seeds the agent with its issues. Everything linked *after* —
 * the `l` key, `ctl issue link`, a ticket that arrives mid-feature — was
 * invisible to the agent, which had no way to learn ticket two existed. The
 * only route was `c`, switch pane, paste.
 *
 * Confirmed and never automatic, for the reason `sendReviewToAgent` states:
 * this puts words into an agent's context and sets it working, so the user sees
 * exactly what lands before it does. That is also why it is its own key rather
 * than a step bolted onto `l` — claiming an issue and briefing an agent about
 * it are separate decisions, and a session may not even have an agent.
 */
function briefAgentAbout(issues: import("./adapters/types").Issue[]): void {
  const sessionId = focusedSessionId();
  if (!sessionId || issues.length === 0) return;

  const pane = resolveAgentPane(sessionId);
  if (!pane) {
    showNotice({
      title: "No agent to brief",
      message: "This session has no agent pane.",
      hint: "Run jmux --install-agent-hooks so agents report which pane they run in.",
    });
    return;
  }

  const prompt = promptForIssues(issues);
  if (!prompt) return;

  const sessionName = currentSessions.find((s) => s.id === sessionId)?.name ?? "";
  const onSurface = { bg: theme.surface, bgMode: 2 as const };
  const dim = { ...neutralFg(8), dim: true, ...onSurface };
  const lines: StyledLine[] = [[]];

  for (const issue of issues) {
    lines.push([
      { text: `  ${issue.identifier}`, attrs: { ...neutralFg(6), ...onSurface } },
      { text: `  ${issue.title}`, attrs: { ...neutralFg(7), ...onSurface } },
    ]);
  }

  lines.push([]);
  // The prompt's own length is the thing worth stating: what lands is the
  // tracker's full issue text, descriptions included, not the one-line
  // summaries listed above.
  lines.push([{ text: `  Sends the full issue prompt (${prompt.length} chars)`, attrs: dim }]);
  lines.push([
    { text: `  to ${pane}`, attrs: dim },
    { text: sessionName ? ` in ${sessionName}` : "", attrs: dim },
  ]);
  lines.push([]);
  lines.push([{ text: "  Enter to send · Esc to cancel", attrs: dim }]);

  const modal = new ContentModal({
    lines,
    title: issues.length === 1
      ? `Brief the agent on ${issues[0]!.identifier}`
      : `Brief the agent on ${issues.length} issues`,
    confirmOnEnter: true,
  });
  modal.setTermRows(process.stdout.rows || 24);
  modal.open();
  openModal(modal, (value) => {
    if (value !== true) return;
    if (!pasteIntoPane(pane, prompt)) {
      showNotice({
        title: "Couldn't reach the agent",
        message: `tmux refused to send to ${pane}.`,
        tone: "error",
      });
      return;
    }
    showToast(issues.length === 1
      ? `Briefed on ${issues[0]!.identifier}`
      : `Briefed on ${issues.length} issues`);
  });
  scheduleRender();
}

/**
 * Pick what the Diff tab shows.
 *
 * "Branch vs base" is the entry that only jmux can offer: it already resolves a
 * session's base branch to create the worktree, so it can show the whole of an
 * agent's work rather than just whatever is currently uncommitted.
 */
async function openDiffViewPicker(): Promise<void> {
  const subject = focusedSessionId();
  const cwd = subject ? await getSessionCwd(subject) : null;
  const base = cwd ? await resolveBaseBranch(cwd) : null;

  const all: Array<{ view: HunkView; hint: string }> = [
    { view: { kind: "worktree" }, hint: "uncommitted, including untracked" },
    { view: { kind: "worktree-tracked" }, hint: "uncommitted, tracked files only" },
    { view: { kind: "staged" }, hint: "what a commit would record" },
    { view: { kind: "commit", ref: "HEAD" }, hint: "the most recent commit" },
  ];
  if (base) {
    all.push({ view: { kind: "branch", base }, hint: "every commit since this branch forked" });
  }

  // Offer only what this hunk can render. A menu entry that errors on selection
  // is worse than one that was never there.
  const hunkPath = Bun.which(hunkCommand);
  const supported = hunkPath ? hunkFlags(hunkPath) : new Set<string>();
  const choices = all.filter((c) => {
    const required = viewRequiredFlag(c.view);
    return required === null || supported.has(required);
  });

  const items: ListItem[] = choices.map((c, i) => ({
    id: String(i),
    label: viewLabel(c.view),
    // Marking the current view is what stops the picker being a guess about
    // what is already on screen.
    annotation: sameView(c.view, diffView) ? "current" : c.hint,
  }));

  const modal = new ListModal({ header: "Show in the Diff tab", items });
  modal.open();
  openModal(modal, (value) => {
    const picked = value as ListItem | undefined;
    if (!picked) return;
    const choice = choices[Number(picked.id)];
    if (choice) void setDiffView(choice.view);
  });
  scheduleRender();
}

/** Long enough for a cold `git log` on a large repo, short enough to notice. */
const GIT_TIMEOUT_MS = 10_000;

/**
 * Run a git command and hand back its stdout, or null if it failed.
 *
 * Async `Bun.spawn`, never `spawnSync` — the same shape as `gitBranchForPath`
 * and for the same reason: these run on the session-refresh path, and a
 * synchronous subprocess there freezes the render loop for as long as git takes.
 */
async function gitOutput(cwd: string, args: string[]): Promise<string | null> {
  try {
    const proc = Bun.spawn(["git", "-C", cwd, ...args], { stdout: "pipe", stderr: "ignore" });
    // Bounded for the same reason `spawnTitleRunner` is: a worktree on a
    // stalled network mount makes git hang rather than fail, and callers memo
    // the *in-flight promise* — so one wedged process is not one slow session,
    // it is a permanently-pending entry that every later awaiter joins.
    const timer = setTimeout(() => proc.kill(), GIT_TIMEOUT_MS);
    try {
      const out = await new Response(proc.stdout).text();
      await proc.exited;
      // A killed git exits on a signal, so `exitCode` is null and this is a
      // failure — which is the honest answer: it produced no complete output.
      return proc.exitCode === 0 ? out : null;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

/**
 * The branch this worktree forked from, preferring what the repo is configured
 * to use over a guess. Falls back to whichever of the usual names exists, and
 * to null when neither does — the picker then simply omits the entry rather
 * than offering a comparison against a ref that isn't there.
 */
async function resolveBaseBranch(cwd: string): Promise<string | null> {
  const configured = repoSettingsFor(cwd).defaultBaseBranch;
  const candidates = [configured, "main", "master"].filter((b): b is string => !!b);
  for (const branch of candidates) {
    if ((await gitOutput(cwd, ["rev-parse", "--verify", "--quiet", branch])) !== null) {
      return branch;
    }
  }
  return null;
}

async function zoomDiffPanel(): Promise<void> {
  if (!diffPanel.isActive()) return;
  diffPanel.toggleZoom();
  relayout();

  if (diffPanel.state === "full") {
    // split → full: zooming always grabs focus. relayout() only pushes
    // geometry (inputRouter.setLayout) and never touches panel focus, so
    // that state has to be set explicitly here via setDiffFocus.
    setDiffFocus(true);
  }
}

// --- Session data helpers ---

/**
 * US-separated rather than colon-separated because the trailing fields are user
 * options and none of their values are ours: `jmux ctl issue link <session>
 * <issue>` puts caller-supplied identifiers in `@jmux-linear-issue`, and
 * `@jmux-session-title` is a sentence a model wrote. A colon in either would
 * shift every field after it.
 */
const SESSION_LIST_FORMAT = [
  "#{session_id}",
  "#{session_name}",
  "#{session_activity}",
  "#{session_attached}",
  "#{session_windows}",
  `#{${ISSUE_LINK_OPTION}}`,
  `#{${SESSION_TITLE_OPTION}}`,
  `#{${TITLE_SIGNATURE_OPTION}}`,
  `#{${PROJECT_OPTION}}`,
].join(US);

async function fetchSessions(): Promise<void> {
  try {
    const lines = await control.sendCommand(
      `list-sessions -f "${INTERNAL_SESSION_FILTER}" -F '${SESSION_LIST_FORMAT}'`,
    );
    // A row that yields no id or name is not a session, and must not become
    // one: `name` is the key for config, links, worktrees and every tmux
    // command jmux sends, so a nameless entry took the whole boot down inside
    // `tq(undefined)`. This is what an unsplittable line looks like — the
    // separator not surviving the tmux build (see tmux-fields.ts) — so it is
    // reported rather than quietly skipped.
    const malformed: string[] = [];
    const sessions: SessionInfo[] = lines
      .filter((l) => l.length > 0)
      .map((line): SessionInfo | null => {
        const [id, name, activity, attached, windows, issueLink, title, titleSig, projectId] =
          splitFields(line);
        if (!id || !name) {
          malformed.push(line);
          return null;
        }
        const cached = sessionDetailsCache.get(id);
        const issueLinks = parseIssueLinkOption(issueLink);
        return {
          id,
          name,
          activity: parseInt(activity, 10) || 0,
          attached: attached === "1",
          windowCount: parseInt(windows, 10) || 1,
          directory: cached?.directory,
          gitBranch: cached?.gitBranch,
          repoName: cached?.project,
          ...(issueLinks.length > 0 ? { issueLinks } : {}),
          ...(title ? { title } : {}),
          ...(titleSig ? { titleSignature: titleSig } : {}),
          ...(projectId ? { projectId } : {}),
        };
      })
      .filter((x): x is SessionInfo => x !== null);

    // Loud, because the only way to get here is a tmux build whose `-F` output
    // jmux cannot parse, and every downstream symptom of that (an empty
    // sidebar, no agent state, `ctl status` reporting nothing) looks like a
    // different bug entirely.
    if (malformed.length > 0) {
      logError(
        "jmux",
        `list-sessions: ${malformed.length} unparseable row(s) dropped — ` +
        `field separator did not survive this tmux build (${JSON.stringify(malformed[0]).slice(0, 200)})`,
      );
    }

    const previousSessions = currentSessions;
    currentSessions = sessions;
    invalidateSessionIssueIndex();

    // Mark sessions with activity since last viewed
    for (const session of sessions) {
      const lastViewed = lastViewedTimestamps.get(session.id) ?? 0;
      if (session.activity > lastViewed && session.id !== currentSessionId) {
        sidebar.setActivity(session.id, true);
      }
    }

    // Keep the snapshot's copy of the Project stamp current. tmux options die
    // with the server, so this is the durable half of the session → Project
    // link; without it a restore reads every session as unstamped.
    for (const session of sessions) {
      snapshotter?.onProjectId(session.name, session.projectId ?? null);
    }

    sidebar.updateSessions(sessions);

    // Update poll coordinator session list
    const knownSessions = new Set<string>();
    for (const session of sessions) {
      knownSessions.add(session.name);
    }
    registerSessionsWithPoller(sessions);
    for (const [name] of pollCoordinator.getAllContexts()) {
      if (!knownSessions.has(name)) pollCoordinator.removeSession(name);
    }
    sidebar.setSessionContexts(pollCoordinator.getAllContexts());
    // Resolved here, not in the sidebar: it knows nothing about config or the
    // @jmux-project stamp. Same boundary as setSessionWorkflow.
    const allProjects = configStore.config.projects ?? [];
    const liveProjectList = allProjects.filter((p) => p.deletedAt === undefined);
    const titles = new Map<string, string>();
    for (const sess of sessions) {
      const project = projectById(allProjects, sess.projectId ?? null)
        ?? projectForDir(allProjects, sessionDir(sess.name));
      if (!project) continue;
      // projectLabel, not project.title: two Projects on one repo is the
      // intended shape, and both migrate titled from the directory basename —
      // so the bare title produced two identical sidebar bands, exactly as it
      // produced two identical settings headers.
      const label = projectLabel(project, liveProjectList,
        (id) => cachedTeams.find((t) => t.id === id)?.name ?? null);
      titles.set(sess.name, label);
      // Stamped on the session too, so session-order's grouping and the
      // sidebar's bands read one resolution rather than two.
      sess.projectName = label;
    }
    sidebar.setSessionProjects(titles);
    recomputeSessionBands();

    // Prune state for dead sessions
    const liveNames = sessions.map((s) => s.name);
    const liveSessionNames = new Set(liveNames);
    sessionState.pruneSessions(liveSessionNames);
    otelReceiver.pruneExcept(liveNames);
    if (otelReceiver.getActiveSessionIds().length === 0) {
      stopCacheTimerTick();
    }
    // A name that comes back is a *new* session, so the generator has to be told
    // the old one died or it would refuse to name the new one — see
    // TitleGenerator.forget. Diffed against the previous list rather than the
    // poll coordinator's contexts, which the loop above has already pruned and
    // which never hold a session whose directory is not yet known.
    for (const prev of previousSessions) {
      if (liveSessionNames.has(prev.name)) continue;
      titleGenerator?.forget(prev.name);
      gitTitleInputs.delete(prev.id);
    }

    renderFrame();

    // Fire-and-forget git branch lookup (async, updates sidebar when done)
    lookupSessionDetails(sessions);
    void requestSessionTitles(sessions);
  } catch {
    // tmux server may be shutting down
  }
}

/**
 * A git-tier answer, and whether the branch settles it for good.
 *
 * `durable` is false for exactly one outcome — "this branch has no commits of
 * its own *yet*" — which is the state a fresh worktree leaves the moment its
 * agent commits, and the whole reason the tier exists. Everything else is
 * decided by the branch and cannot change while the branch doesn't.
 */
type GitTierResult = { input: TitleInput | null; durable: boolean };

/** How long a "no commits of its own yet" answer is believed before re-reading. */
const GIT_TIER_RETRY_MS = 60_000;

/**
 * The git tier's answer per session, so the only tier that costs subprocesses
 * pays for them once.
 *
 * `requestSessionTitles` runs on every session refresh, every tracker poll and
 * every agent-state change; without this, a session with no issue and no prompt
 * would re-shell `git rev-parse` and `git log` on all of them, forever, long
 * after it was named. A resolved input is kept for the life of the branch
 * rather than re-read per commit on purpose: the field names the work, and a
 * name that moves every time the agent commits is churn nobody asked for.
 *
 * The value is the in-flight promise, not the settled answer, so a burst of
 * refreshes during the first (slow) read shares one pair of subprocesses
 * instead of starting a pair each — the same single-flight discipline
 * `TitleGenerator` applies to the model call.
 *
 * **A non-durable answer is kept and expired, never dropped.** "This branch has
 * no commits of its own yet" is the one answer the branch does not settle, but
 * dropping the entry made it the one answer that cost a fresh `git rev-parse`
 * plus `git log` on *every* caller: `requestSessionTitles` runs from
 * `fetchSessions`, `lookupSessionDetails`, `fetchAgentState` (roughly once a
 * second while agents are active) and the poll coordinator's `onUpdate`. The
 * documented getting-started flow is a handful of wtm worktrees with no
 * tracker configured, which is a couple of dozen git processes a second,
 * sustained, to keep re-learning that there is still nothing to name from —
 * and a session that never commits never stops.
 * The answer can only change when a commit lands, which a minute's delay in
 * noticing costs nobody anything.
 */
interface GitTierEntry {
  branch: string;
  startedAt: number;
  pending: Promise<GitTierResult>;
  /**
   * The settled answer, or null while the read is still in flight.
   *
   * Kept on the entry so staleness is decided *without* awaiting — the check
   * runs before we know whether to reuse the promise, and awaiting first would
   * put the whole point of the single-flight memo back to front.
   */
  result: GitTierResult | null;
}

const gitTitleInputs = new Map<string, GitTierEntry>();

function startGitTierRead(
  dir: string,
  branch: string,
  project: string | undefined,
): GitTierEntry {
  // The entry has to exist before the promise, because the promise writes
  // `result` back onto it — hence the cast, resolved on the very next line.
  const entry = { branch, startedAt: Date.now(), result: null } as GitTierEntry;
  entry.pending = readGitTitleInput(dir, branch, project).then((r) => {
    entry.result = r;
    return r;
  });
  return entry;
}

async function readGitTitleInput(
  dir: string,
  branch: string,
  project: string | undefined,
): Promise<GitTierResult> {
  const base = await resolveBaseBranch(dir);
  if (!base || base === branch) return { input: null, durable: true };
  const log = await gitOutput(dir, [
    "log", "--oneline", "--no-merges", "-n", "5", `${base}..HEAD`,
  ]);
  const commits = (log ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
  if (commits.length === 0) return { input: null, durable: false };
  return {
    input: { kind: "git", repo: project ?? basename(dir), branch, commits },
    durable: true,
  };
}

async function resolveGitTitleInput(session: SessionInfo): Promise<TitleInput | null> {
  // The absolute path, never `session.directory` — that one is the display
  // string with `~` substituted in, and no git process expands a tilde.
  const dir = sessionDetailsCache.get(session.id)?.path;
  const branch = session.gitBranch;
  if (!dir || !branch) return null;

  const cached = gitTitleInputs.get(session.id);
  // An in-flight entry is always reused — that is the single flight. A settled
  // one is reused unless the branch moved, or unless it settled on the one
  // answer a branch cannot settle and the retry window has since passed.
  const settled = cached?.result ?? null;
  const expired =
    settled !== null && !settled.durable && Date.now() - cached!.startedAt >= GIT_TIER_RETRY_MS;
  const entry =
    cached && cached.branch === branch && !expired
      ? cached
      : startGitTierRead(dir, branch, session.repoName);
  gitTitleInputs.set(session.id, entry);

  return (await entry.pending).input;
}

/**
 * What this session should be named from, strongest first: its linked issues,
 * then the first thing the human asked an agent, then its own commits.
 *
 * Returns null when there is nothing worth naming from. The git tier
 * deliberately requires commits the branch does not share with its base — a
 * fresh worktree has none of its own, and naming a session after the base
 * branch's history would describe somebody else's work.
 */
async function resolveTitleInput(session: SessionInfo): Promise<TitleInput | null> {
  const ctx = pollCoordinator.getAllContexts().get(session.name);
  const issues = ctx?.issues ?? [];
  if (issues.length > 0) {
    return {
      kind: "issues",
      issues: issues.map((i) => ({
        identifier: i.identifier,
        title: i.title,
        description: i.description,
      })),
    };
  }

  const prompt = firstPromptBySession.get(session.id);
  if (prompt) return { kind: "prompt", text: prompt };

  return resolveGitTitleInput(session);
}

/**
 * Ask for a title for every session whose input has changed since the one it
 * already carries.
 *
 * `manual` is the human's own name and is never overwritten — the sentinel lives
 * in a tmux option rather than an in-memory set precisely so a restart cannot
 * forget it and re-title a session the human just named.
 *
 * Nothing here may throw: this runs `void`-ed off `fetchSessions`, whose job is
 * the session list and which must not lose a refresh because one session's git
 * tier hit a repo that has gone away underneath it.
 */
async function requestSessionTitles(sessions: readonly SessionInfo[]): Promise<void> {
  const gen = titleGenerator;
  if (!gen) return;
  for (const session of sessions) {
    if (!shouldGenerateTitle(session)) continue;
    try {
      const input = await resolveTitleInput(session);
      if (!input) continue;
      const signature = titleSignature(input);
      if (signature === session.titleSignature) continue;
      gen.request(session.name, signature, buildTitlePrompt(input, gen.maxChars()));
    } catch {
      // One unresolvable session must not stop the rest being named.
    }
  }
}

/**
 * Re-name the current session on demand.
 *
 * Three things suppress an automatic run, and an explicit request has to clear
 * all three or the command silently does nothing — the exact failure
 * `showNotice` exists to prevent:
 *
 *  - the `manual` sentinel, which is the human's own name. Asking for a
 *    generated one supersedes it; that is what the request *means*.
 *  - `TitleGenerator.attempted`, which is what stops the poll re-asking the
 *    same question forever. Here the same question is the point.
 *  - the git memo, keyed on branch rather than HEAD. Dropping the entry is what
 *    makes this command pick up commits made since the branch's first, which is
 *    the one case where the memo's narrowing is visible to a human.
 *
 * The stored title is left on screen rather than unset. It is replaced when the
 * new one lands, so the row changes once instead of flickering back to the raw
 * session name in between.
 *
 * **And every outcome answers, which is what separates this from an automatic
 * run.** "A naming failure is silent" governs writes jmux makes on its own
 * initiative — the same distinction `transitionConfirm` draws for `ctl issue
 * move`. This one was asked for, so a precondition failure, the dispatch
 * itself, and a model that never answers all say so: the model call takes tens
 * of seconds and the row does not change until it lands, so with no
 * acknowledgement the command is indistinguishable from a key that did nothing
 * — and pressing it again does nothing either, because `forget()` has already
 * run and the second press finds the same question already in flight.
 */
async function retitleCurrentSession(): Promise<void> {
  if (!titleGenerator) {
    showNotice({
      title: "Session naming is off",
      message: "No model is configured to name sessions.",
      hint: 'Set sessionTitle.command in ~/.config/jmux/config.json, e.g. ["claude", "-p"].',
      tone: "warn",
    });
    return;
  }

  // Reachable, not defensive: in the Command Center `currentSessionId` is the
  // internal park session, which `INTERNAL_SESSION_FILTER` keeps out of
  // `currentSessions` — so the command has a session to act on tmux's account
  // and none on jmux's. A bare return there is the silent no-op this whole
  // command exists to be the cure for.
  const session = currentSessions.find((s) => s.id === currentSessionId);
  if (!session) {
    showNotice({
      title: "No session to re-name",
      message: "Nothing is attached that jmux can name — the Command Center is not a session.",
      hint: "Leave the Command Center, or switch to the session you want named, and try again.",
      tone: "warn",
    });
    return;
  }

  // Before resolving, not after: `resolveGitTitleInput` returns the memo's
  // already-resolved entry for an unchanged branch rather than re-running
  // `readGitTitleInput`, so a delete that came after `resolveTitleInput` would
  // only benefit the *next* invocation. Refreshing a git-tier title frozen on
  // the branch's first commit is the whole reason this command exists, and it
  // has to work on the first press.
  gitTitleInputs.delete(session.id);

  const input = await resolveTitleInput(session);
  if (!input) {
    showNotice({
      title: "Nothing to name this session from",
      message: "This session has no linked issue, no recorded first prompt, and no commits of its own.",
      hint: "Link an issue, prompt the agent, or commit something, then try again.",
      tone: "warn",
    });
    return;
  }

  titleGenerator.forget(session.name);
  // A silent model failure leaves this call's signature un-cached by
  // `onTitle` — but `TitleGenerator.request` below still marks it attempted
  // regardless of outcome, so re-asking the identical question needs another
  // `forget()`, not a cleared option. What this unset actually guards is the
  // stored value staying `manual`: `requestSessionTitles` skips a `manual`
  // session unconditionally, so a failed attempt here must not leave the
  // automatic pipeline believing this session opted out forever — the whole
  // point of asking was to supersede that sentinel.
  await control
    .sendCommand(`set-option -t ${tq(session.id)} -u ${TITLE_SIGNATURE_OPTION}`)
    .catch(() => {});
  // `explicit` is what routes a failure back to `onFailure` above; automatic
  // runs stay silent, or one unreachable command would report itself on every
  // poll for the life of the process.
  titleGenerator.request(
    session.name,
    titleSignature(input),
    buildTitlePrompt(input, titleGenerator.maxChars()),
    true,
  );
  showToast(`Asking the model to name ${displaySessionName(session)}…`);
}

/**
 * Put the sidebar rail on the attached session — unless another surface owns
 * the main area.
 *
 * The rail marks the row whose content is on screen, not merely which session
 * tmux has us attached to. Those are the same thing most of the time, but the
 * ghost preview and the Command Center both show something else, and an
 * authoritative `%client-session-changed` from another tmux client would
 * otherwise yank the rail onto a session the user cannot currently see.
 * `currentSessionId` still tracks tmux either way; only the rail is withheld.
 *
 * Every write to the rail on the session-change path goes through here — there
 * are two (resolveClientName and the client-session-changed handler), and
 * guarding one but not the other is indistinguishable from guarding neither.
 */
function applySessionRail(): void {
  if (ghostPreview.isOpen || inGlass) return;
  sidebar.setActiveSession(currentSessionId ?? "");
}

async function resolveClientName(): Promise<void> {
  try {
    const lines = await control.sendCommand(
      "list-clients -F '#{client_name}:#{client_pid}:#{session_id}:#{session_name}'",
    );
    const pid = pty.pid.toString();
    for (const line of lines) {
      const [name, clientPid, ...rest] = line.split(":");
      if (clientPid === pid) {
        ptyClientName = name;
        applyPtyPixels();
        // rest[0] = session_id, rest.slice(1).join(":") = session_name (may contain colons)
        const sessionId = rest[0];
        if (sessionId) {
          currentSessionId = sessionId;
          applySessionRail();
        }
        return;
      }
    }
  } catch {
    // Retry on next session switch
  }
}

async function syncControlClient(): Promise<void> {
  if (currentSessionId) {
    try {
      await control.sendCommand(`switch-client -t ${tq(currentSessionId)}`);
    } catch { /* non-critical */ }
  }
}

/**
 * Returns whether the pty client actually landed on `sessionId` — `false`
 * covers both "couldn't even try" (no client name) and "tmux rejected the
 * target" (the session died before `switch-client` reached it). `leaveGlass`
 * depends on this being honest: it only tears the grid's chrome down once
 * this reports `true`.
 */
async function switchSession(sessionId: string): Promise<boolean> {
  // Choosing a session is choosing to stop previewing. Central so sidebar
  // clicks, keyboard navigation and the palette all get it for free. Guarded
  // against the unpark in closeGhostPreview, which calls back into here.
  if (ghostPreview.isOpen) {
    ghostPreview.close();
    sidebar.setFocusedGhost(null);
    previewUnparkTarget = null;
    inputRouter.setModalOpen(inputConsumerActive());
    applyChromeLayout();
  }

  if (!ptyClientName) await resolveClientName();
  if (!ptyClientName) return false;

  try {
    await control.sendCommand(
      `switch-client -c ${ptyClientName} -t ${tq(sessionId)}`,
    );
    currentSessionId = sessionId;
    sidebar.setOverviewActive(false);
    sidebar.setActiveSession(sessionId);
    sidebar.scrollToActive();
    const sessionName = currentSessions.find((s) => s.id === sessionId)?.name;
    if (sessionName) snapshotter?.onFocused(sessionName);
    syncPanelSubject();
    fetchWindows();
    renderFrame();
    return true;
  } catch {
    // Session may have been killed
    return false;
  }
}

// --- Rendering ---

let renderTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Build the active modal's overlay grid + absolute cursor position, or null when
 * no modal is open. Shared by every render branch so modals composite the same
 * way over the main view, the settings screen, and the Command Center.
 */
function computeModalOverlay(activeLayout: FrameLayout): {
  grid: import("./types").CellGrid;
  cursor: { row: number; col: number } | null;
} | null {
  if (!activeModal?.isOpen()) return null;
  const modalWidth = activeModal.preferredWidth(activeLayout.termCols);
  const grid = activeModal.getGrid(modalWidth);
  const pos = getModalPosition(activeLayout, modalWidth, grid.rows);
  const cursorPos = activeModal.getCursorPosition();
  const cursor = cursorPos
    ? { row: pos.startRow + cursorPos.row, col: pos.startCol + cursorPos.col }
    : null;
  return { grid, cursor };
}

/**
 * Report a throw that escaped an event handler, and decide whether jmux can go
 * on.
 *
 * Shared by the frame loop, SIGWINCH, the pty reader and the screen-bridge
 * write so they cannot disagree about what a fault costs. The decision is
 * `HandlerErrorFilter`'s; this is only the four effects it can ask for.
 */
function reportHandlerError(tag: string, err: unknown): void {
  switch (handlerErrors.classify(tag, err)) {
    case "teardown":
      // Nothing left to paint on, and the next frame would fail the same way.
      logCrash(tag, err);
      void cleanup();
      return;
    case "report":
      logCrash(tag, err);
      return;
    case "cap-notice":
      logError(tag, `suppressing further handler errors after ${handlerErrors.cap} distinct messages`);
      return;
    case "ignore":
      return;
  }
}

/**
 * Wrap an event handler so a throw inside it costs the event, not the process.
 *
 * Registered handlers are the one place an exception has nowhere to go: there
 * is no caller to catch it, so it reaches `uncaughtException`, which exits. The
 * pty reader is the sharpest case — it is fed arbitrary bytes written by
 * whatever is running in a pane, which is the least trustworthy input jmux
 * takes and the only one that arrives thousands of times a second.
 */
function guarded<A extends unknown[]>(tag: string, fn: (...args: A) => void): (...args: A) => void {
  return (...args: A) => {
    try {
      fn(...args);
    } catch (err) {
      reportHandlerError(tag, err);
    }
  };
}

/**
 * Paint one frame, and survive a frame that cannot be painted.
 *
 * `paintFrame` runs from a `setTimeout`, from SIGWINCH and from a dozen direct
 * callers, none of which had a guard — so any throw inside it became an
 * `uncaughtException`, and that handler exits. crash.log records six of these,
 * every one an `EIO` write against a terminal that had already gone away. A
 * dropped frame is the right cost for a fault in one: the next repaint is
 * milliseconds away and the state behind it is untouched.
 *
 * A write error is the exception, because it is not a fault in the frame — it
 * says the terminal is gone, so there is nothing left to paint on and the next
 * frame would only fail the same way. That tears down through `cleanup`, which
 * releases the snapshot lock the old `process.exit(1)` path abandoned.
 */
function renderFrame(): void {
  try {
    paintFrame();
  } catch (err) {
    reportHandlerError("render", err);
  }
}

function paintFrame(): void {
  if (writesPending > 0) return;

  // The footer is disabled (footerEnabled: false — see footer-removal notes),
  // so layout.footerRow is always null and the renderer never paints it.
  // Skip building it each frame; footer.ts stays intact for a trivial re-enable.
  const footerCells = layout.footerRow !== null ? layoutFooter(makeFooter(), layout.termCols).cells : undefined;

  // Settings screen replaces main content. It's a frameless full-screen
  // takeover — no window tabs, so no toolbar — rendered through
  // fullScreenLayout (toolbarRows: 0) rather than the shared toolbar-ful
  // `layout`: no blank toolbar-row strip above it, no footer band clipping
  // its bottom, and the sidebar beside it (resized to fullScreenLayout's
  // full-terminal height by applyChromeLayout()) fills its full height too.
  if (settingsScreen.isOpen) {
    const sidebarGrid = sidebarShown ? sidebar.getGrid() : null;
    const totalCols = fullScreenLayout.termCols;
    const contentCols = sidebarShown ? totalCols - fullScreenLayout.main.x : totalCols;
    const settingsGrid = settingsScreen.render(contentCols, fullScreenLayout.contentRows);
    // The modal overlay is composited, for the reason the ghost preview states:
    // this surface paints its own pickers and prompts, but not *only* those —
    // an action row can open a real modal over it (the code-host token prompt,
    // the remembered-routes picker), and passing null here opened those
    // invisibly. Paired with the input guard below, without which the same
    // modal would also be deaf.
    const overlay = computeModalOverlay(fullScreenLayout);
    renderer.render(
      fullScreenLayout,
      settingsGrid,
      { x: 0, y: 0 },
      sidebarGrid,
      null, // no toolbar
      overlay?.grid ?? null,
      overlay?.cursor ?? null,
      undefined, // no diff panel
      undefined, // no footer — frameless full-screen view
      dragChrome(),
    );
    return;
  }

  // The workflow screen is the same class of surface as settings: a frameless
  // full-screen takeover through fullScreenLayout, with no toolbar, no footer,
  // and no modal overlay — it paints its own pickers and prompts.
  if (workflowScreen.isOpen) {
    const sidebarGrid = sidebarShown ? sidebar.getGrid() : null;
    const totalCols = fullScreenLayout.termCols;
    const contentCols = sidebarShown ? totalCols - fullScreenLayout.main.x : totalCols;
    renderer.render(
      fullScreenLayout,
      workflowScreen.render(contentCols, fullScreenLayout.contentRows),
      { x: 0, y: 0 },
      sidebarGrid,
      null, null, null, undefined, undefined,
      dragChrome(),
    );
    return;
  }

  // The raises screen: the same frameless full-screen takeover as settings
  // and workflow — no modal overlay, because it paints its own state and
  // opens no real Modal over itself.
  if (raisesScreen.isOpen) {
    const sidebarGrid = sidebarShown ? sidebar.getGrid() : null;
    const totalCols = fullScreenLayout.termCols;
    const contentCols = sidebarShown ? totalCols - fullScreenLayout.main.x : totalCols;
    renderer.render(
      fullScreenLayout,
      raisesScreen.render(contentCols, fullScreenLayout.contentRows),
      { x: 0, y: 0 },
      sidebarGrid,
      null, null, null, undefined, undefined,
      dragChrome(),
    );
    return;
  }

  // Ghost preview: the same frameless full-screen takeover as settings and
  // workflow — but the modal overlay is composited, because unlike those two
  // this surface opens a real ListModal (the status picker) over itself.
  // Passing null here would open that picker invisibly.
  if (ghostPreview.isOpen) {
    const sidebarGrid = sidebarShown ? sidebar.getGrid() : null;
    const totalCols = fullScreenLayout.termCols;
    const contentCols = sidebarShown ? totalCols - fullScreenLayout.main.x : totalCols;
    const overlay = computeModalOverlay(fullScreenLayout);
    renderer.render(
      fullScreenLayout,
      ghostPreview.render(contentCols, fullScreenLayout.contentRows),
      { x: 0, y: 0 },
      sidebarGrid,
      null,
      overlay?.grid ?? null,
      overlay?.cursor ?? null,
      undefined, undefined,
      dragChrome(),
    );
    return;
  }

  // Command Center: the tiles fill `layout.main` under the view strip, which
  // takes the toolbar's row; the panel — when open — docks beside them
  // through the same `layout` and the same `buildDiffPanelArg()` as below,
  // describing the focused tile's session. Modals (e.g. the command palette)
  // still composite on top — otherwise they open invisibly while the grid is
  // up.
  if (inGlass && glassView) {
    const sidebarGrid = sidebarShown ? sidebar.getGrid() : null;
    const overlay = computeModalOverlay(layout);
    const stripCols = layout.main.w;

    // The strip is always visible in the grid — it's the only chrome that
    // says a view exists at all, let alone that others are a keystroke away.
    const activeView = commandCenterViews.find((v) => v.id === activeViewId) ?? commandCenterViews[0];
    const stripInput = {
      views: commandCenterViews,
      activeViewId,
      dirty: axesDiffer(activeView, gridAxes),
      droppedActive: glassView.getDroppedActive(),
      // The same short names the sidebar header's chips use, so the two
      // surfaces spell one axis one way.
      axes: {
        group: groupModeShort(gridAxes.groupBy),
        sort: sortModeShort(gridAxes.sortBy),
        filter: filterModeShort(gridAxes.filter),
        density: DENSITIES[commandCenterDensity].label,
      },
      width: stripCols,
    };
    currentStripChips = layoutStrip(stripInput);
    currentStripActions = layoutStripActions(stripInput);
    const strip = renderStrip(stripInput, currentStripChips, currentStripActions);

    // The tile grid's cursor is relative to the tiles; the renderer offsets by
    // `layout.contentTop`, the strip row, exactly as it does for the pty.
    const cursor = glassView.getFocusedCursor() ?? { x: 0, y: 0 };
    renderer.render(
      layout,
      glassView.getGrid(),
      cursor,
      sidebarGrid,
      null,
      overlay?.grid ?? null,
      overlay?.cursor ?? null,
      buildDiffPanelArg(),
      undefined,
      dragChrome(),
      strip,
    );
    return;
  }

  const grid = bridge.getGrid();
  const cursor = bridge.getCursor();
  const tb = toolbarEnabled ? makeToolbar() : null;
  const overlay = computeModalOverlay(layout);
  renderer.render(
    layout,
    grid, cursor,
    sidebarShown ? sidebar.getGrid() : null,
    tb,
    overlay?.grid ?? null,
    overlay?.cursor ?? null,
    buildDiffPanelArg(),
    footerCells,
    dragChrome(),
  );
}

/**
 * The docked panel's grid for this frame, or undefined when it is off. Shared
 * by the ordinary and Command Center render branches: the panel is the same
 * panel on both surfaces, sized from the same `layout`, describing
 * `focusedSessionName()` — the pty client's session outside the grid, the
 * focused tile's inside it.
 */
type DiffPanelArg = NonNullable<Parameters<Renderer["render"]>[7]>;

function buildDiffPanelArg(): DiffPanelArg | undefined {
  if (!diffPanel.isActive()) return undefined;
  const dpCols = getDiffPanelCols();
  const dpRows = layout.ptyRows;

  let contentGrid: import("./types").CellGrid;
  if (infoPanel.activeTab === "diff") {
    if (diffPanel.hunkExited || !diffBridge) {
      contentGrid = !Bun.which(hunkCommand)
        ? diffPanel.getNotFoundGrid(dpCols, dpRows)
        : diffPanel.getEmptyGrid(dpCols, dpRows);
    } else {
      contentGrid = diffBridge.getGrid();
    }
  } else {
    // View tab — use global panel view renderer
    const activeViewId = infoPanel.activeTab;
    const view = panelViews.find((v) => v.id === activeViewId);
    if (view) {
      const viewState = viewStates.get(view.id) ?? createViewState();

      const sessionName = focusedSessionName() ?? "";
      const ctx = pollCoordinator.getContext(sessionName);
      const linkedIssueIds = new Set(ctx?.issues.map((i) => i.id) ?? []);
      const linkedMrIds = new Set(ctx?.mrs.map((m) => m.id) ?? []);

      let rawItems: import("./panel-view-renderer").RenderableItem[];
      // Built inside the branch that needs them and shared with
      // previewTabsFor below. `getIssueSessionStates` walks every global issue
      // and stats a worktree path for each — a cost its own doc comment calls
      // out as fine once per poll and not per frame, which is what building it
      // separately for the strip briefly made it.
      let sessionStates: Map<string, IssueSessionInfo> | undefined;
      let mrsIndex: ReturnType<typeof mrsByUrl> | undefined;
      if (view.source === "issues") {
        sessionStates = getIssueSessionStates();
        mrsIndex = mrsByUrl();
        rawItems = transformIssues(issuesForView(view), linkedIssueIds, sessionStates, mrsIndex);
      } else if (view.filter.scope === "reviewing") {
        rawItems = transformMrs(pollCoordinator.getGlobalReviewMrs(), linkedMrIds);
      } else {
        rawItems = transformMrs(pollCoordinator.getGlobalMrs(), linkedMrIds);
      }

      // Apply fuzzy filter when active
      if (viewState.filterQuery) {
        rawItems = filterItems(rawItems, viewState.filterQuery);
      }

      // When filtering, flatten groups so fuzzy-score order is preserved
      const effectiveView = viewState.filterQuery
        ? { ...view, groupBy: "none" as const }
        : view;
      const nodes = buildViewNodes(rawItems, effectiveView, viewState.collapsedGroups);
      contentGrid = renderView(nodes, dpCols, dpRows, viewState, {
        splitRatio: infoPanelSplitRatio,
        splitHovered: hoveredHandle === "panel-split",
        previewTabs: previewTabsFor(view, viewState, nodes, sessionStates, mrsIndex),
      });
    } else {
      contentGrid = createGrid(dpCols, dpRows);
    }
  }

  const tabBar = infoPanel.tabBarShown ? infoPanel.getTabBarGrid(dpCols, hoveredPanelTabId) : undefined;
  return {
    grid: contentGrid,
    mode: diffPanel.state as "split" | "full",
    focused: diffPanelFocused,
    tabBar,
  };
}

const RENDER_INTERVAL_ACTIVE = 33;  // ~30fps when focused
const RENDER_INTERVAL_IDLE = 200;   // ~5fps when no recent input

let lastInputTime = Date.now();
/**
 * When a pane last produced output.
 *
 * Tracked separately from keystrokes because the idle cadence is about whether
 * *the screen* is changing, and a pane repainting on its own is exactly that.
 * Keying the interval on stdin alone meant jmux would sit on a finished repaint
 * for up to RENDER_INTERVAL_IDLE — measured at ~200ms between a browser pane's
 * placement arriving on the pty and jmux emitting it, which is most of what a
 * resize "not taking effect" looks like.
 */
let lastOutputTime = 0;

function markInputActivity(): void {
  lastInputTime = Date.now();
}

function markOutputActivity(): void {
  lastOutputTime = Date.now();
}

function scheduleRender(): void {
  if (renderTimer !== null) return;
  const elapsed = Date.now() - Math.max(lastInputTime, lastOutputTime);
  const interval = elapsed < 2000 ? RENDER_INTERVAL_ACTIVE : RENDER_INTERVAL_IDLE;
  renderTimer = setTimeout(() => {
    renderTimer = null;
    renderFrame();
  }, interval);
}

// --- Indicator clearing on interaction ---

function clearSessionIndicators(): void {
  if (!currentSessionId) return;
  const id = currentSessionId;
  if (!sidebar.hasActivity(id)) return;
  lastViewedTimestamps.set(id, Math.floor(Date.now() / 1000));
  sidebar.setActivity(id, false);
  scheduleRender();
}

function resolvePreselectedTeamId(): string | null {
  // The attached session's Project is the direct answer where it has one;
  // otherwise fall back to whichever Project contains this directory.
  const attached = projectForCurrentSession();
  if (attached?.teamId) return attached.teamId;

  const sessionDir = sessionDetailsCache.get(currentSessionId ?? "")?.path ?? null;
  if (!sessionDir) return null;
  for (const project of configStore.config.projects ?? []) {
    if (project.deletedAt !== undefined || !project.teamId) continue;
    if (sessionDir === project.dir || sessionDir.startsWith(project.dir + "/")) {
      return project.teamId;
    }
  }
  return null;
}

/**
 * The dismissable "here's why nothing happened" modal. jmux has no toast, so
 * this is how every surface explains itself — a key that silently does nothing
 * is indistinguishable from a broken one.
 *
 * One helper because there were six hand-rolled copies of these same four
 * lines, already drifting: some indented, some not, three different ways of
 * writing the same dim attrs. `tone` is the only real variation — red for
 * something that failed, yellow for something unavailable, plain for a state
 * the user can simply act on.
 */
function showNotice(opts: {
  title: string;
  message: string;
  /** Second line, dim. Usually what to do about it. */
  hint?: string;
  tone?: "error" | "warn" | "plain";
}): void {
  const onSurface = { bg: theme.surface, bgMode: 2 as const };
  const dim = { ...neutralFg(8), dim: true, ...onSurface };
  const message =
    opts.tone === "error"
      ? { fg: 1, fgMode: 1 as const, ...onSurface }
      : opts.tone === "warn"
        ? { fg: 3, fgMode: 1 as const, ...onSurface }
        : { ...neutralFg(7), ...onSurface };

  const lines: StyledLine[] = [[], [{ text: opts.message, attrs: message }]];
  if (opts.hint) lines.push([], [{ text: opts.hint, attrs: dim }]);
  lines.push([], [{ text: "Press q or Esc to close.", attrs: dim }]);

  const modal = new ContentModal({ lines, title: opts.title });
  modal.setTermRows(process.stdout.rows || 24);
  modal.open();
  openModal(modal, () => {});
  scheduleRender();
}

function explainCaptureUnavailable(reason: string, hint: string): void {
  showNotice({ title: "Can't capture an issue", message: reason, hint, tone: "warn" });
}

/**
 * A checklist built out of ListModal: each Enter toggles an option and reopens
 * the list, Esc closes. Cheaper than a bespoke multi-select modal and it keeps
 * the panel's editing surface consistent with every other picker.
 */
function openToggleList(opts: {
  header: string;
  options: Array<{ id: string; label: string; annotation?: string }>;
  selected: () => string[];
  toggle: (id: string) => void;
}): void {
  const render = (): void => {
    if (opts.options.length === 0) return;
    const chosen = new Set(opts.selected().map((s) => s.toLowerCase()));
    const items = opts.options.map((o) => ({
      id: o.id,
      label: `${chosen.has(o.id.toLowerCase()) ? "[x]" : "[ ]"} ${o.label}`,
      // Showing an already-assigned status's current home makes it obvious that
      // ticking it *moves* it rather than duplicating it.
      annotation: o.annotation,
    }));
    const modal = new ListModal({
      header: opts.header,
      subheader: "Enter toggles · Esc when done",
      items,
    });
    modal.open();
    openModal(modal, (value) => {
      const picked = value as ListItem | undefined;
      if (!picked) return;
      opts.toggle(picked.id);
      render();
    });
  };
  render();
}

/** Mutate one filter axis of a view and persist it. */
function updateViewFilter(view: PanelView, patch: Partial<PanelView["filter"]>): void {
  view.filter = applyFilterPatch(view.filter, patch);
  debouncedViewSave(view);
  scheduleRender();
}

function toggleInFilterList(
  view: PanelView,
  key: "states" | "stages" | "labels",
  id: string,
): void {
  view.filter = toggleFilterValue(view.filter, key, id);
  debouncedViewSave(view);
  scheduleRender();
}

const PRIORITY_CHOICES: Array<{ id: string; label: string }> = [
  { id: "none", label: "Any priority" },
  { id: "1", label: "Urgent only (P1)" },
  { id: "2", label: "Urgent + High (P1–P2)" },
  { id: "3", label: "P1–P3" },
  { id: "4", label: "P1–P4 (excludes no-priority)" },
];

/** The filter menu for one issues view: one entry per membership axis. */
function openViewFilterMenu(view: PanelView): void {
  const f = view.filter;
  const count = (k: "states" | "stages" | "labels") => (f[k] ?? []).length;
  const labelsAvailable = new Set<string>();
  for (const issue of pollCoordinator.getGlobalIssues()) {
    for (const l of issue.labels ?? []) labelsAvailable.add(l.name);
  }

  // A stage's statuses govern its membership, and `effectiveFilter` drops
  // `filter.states` for it — so offering a States axis here would be a control
  // that silently does nothing. The workflow screen is where its statuses live.
  const sectioned = view.states !== undefined;

  const items: ListItem[] = [
    ...(sectioned
      ? [{ id: "workflow", label: "Statuses…", annotation: "in the workflow screen" }]
      : [{ id: "states", label: `States… (${count("states") || "any"})` }]),
    { id: "stages", label: `Stages… (${count("stages") || "any"})` },
    { id: "labels", label: `Labels… (${count("labels") || "any"})` },
    {
      id: "priority",
      label: `Priority: ${f.priorityAtMost ? `P1–P${f.priorityAtMost}` : "any"}`,
    },
    { id: "clear", label: "Clear all filters" },
    { id: "workflow-screen", label: "Configure workflow…" },
  ];

  const modal = new ListModal({ header: `Filter — ${view.label}`, items });
  modal.open();
  openModal(modal, (value) => {
    const picked = (value as ListItem | undefined)?.id;
    if (!picked) return;
    if (picked === "workflow" || picked === "workflow-screen") { openWorkflowScreen(); return; }
    if (picked === "clear") {
      view.filter = { scope: view.filter.scope };
      debouncedViewSave(view);
      scheduleRender();
      return;
    }
    if (picked === "priority") {
      const pick = new ListModal({ header: "Minimum priority", items: PRIORITY_CHOICES });
      pick.open();
      openModal(pick, (v) => {
        const id = (v as ListItem | undefined)?.id;
        if (!id) return;
        updateViewFilter(view, { priorityAtMost: id === "none" ? undefined : Number(id) });
      });
      return;
    }
    if (picked === "states") {
      openToggleList({
        header: "States in this queue",
        options: workflowStateOptions(),
        selected: () => view.filter.states ?? [],
        toggle: (id) => toggleInFilterList(view, "states", id),
      });
      return;
    }
    if (picked === "stages") {
      openToggleList({
        header: "Stages in this queue",
        options: STAGE_ORDER.map((s) => ({ id: s, label: STAGE_LABELS[s] })),
        selected: () => view.filter.stages ?? [],
        toggle: (id) => toggleInFilterList(view, "stages", id),
      });
      return;
    }
    openToggleList({
      header: "Labels in this queue",
      options: [...labelsAvailable].sort().map((l) => ({ id: l, label: l })),
      selected: () => view.filter.labels ?? [],
      toggle: (id) => toggleInFilterList(view, "labels", id),
    });
  });
}

// --- Panel views ---
//
// Tabs and their sections are edited on the workflow screen (workflow-screen.ts),
// which owns its own pickers and prompts. Everything that mutates the tab list
// lands back here to be persisted.

/** Swap in an edited view list, keeping derived state consistent, and persist. */
function persistViews(next: PanelView[]): void {
  panelViews = next;
  const ids = new Set(panelViews.map((v) => v.id));
  for (const v of panelViews) if (!viewStates.has(v.id)) viewStates.set(v.id, createViewState());
  // A deleted tab must not linger in the up-next rotation, or `Ctrl-a u` would
  // silently skip a queue that no longer exists.
  const upNext = configStore.config.pipeline?.upNext ?? [];
  const pruned = upNext.filter((id) => ids.has(id));
  configStore.set("panelViews", panelViews);
  if (pruned.length !== upNext.length) configStore.setPipeline("upNext", pruned);
  refreshPanelViews();
  // A tab edit moves statuses between stages, which is exactly what the stage
  // band groups on — and though which statuses *park* is independent of tab
  // membership, an edit can still change what a session's issue resolves to.
  // Cheap and idempotent, so it runs on any edit — and the workflow screen,
  // which reports "parks its sessions (n now)" while you edit, would otherwise
  // be quoting a stale n.
  recomputeSessionBands();
  scheduleRender();
}

function openCreateIssueModal(): void {
  if (!adapters.issueTracker || adapters.issueTracker.authState !== "ok") {
    explainCaptureUnavailable(
      "No issue tracker is connected.",
      adapters.issueTracker
        ? `Authentication failed — check ${adapters.issueTracker.authHint}.`
        : "Set adapters.issueTracker in ~/.config/jmux/config.json.",
    );
    return;
  }
  if (cachedTeams.length === 0) {
    // Teams arrive from an async poll, so this is usually just "too early".
    refreshTeams();
    explainCaptureUnavailable(
      "No teams loaded from the issue tracker yet.",
      "jmux is fetching them now — try again in a moment.",
    );
    return;
  }

  const preselectedTeamId = resolvePreselectedTeamId();
  const modal = new CaptureModal({ teams: cachedTeams, preselectedTeamId });
  modal.open();
  openModal(modal, async (value) => {
    const result = value as CaptureResult;
    try {
      const issue = await adapters.issueTracker!.createIssue(result.teamId, result.title, result.description);
      pollCoordinator.addGlobalIssue(issue);
      // "Capture & start" is the same capture plus the panel's own `n` flow, so
      // an idea reaches a running agent without a second trip through the UI.
      if (result.mode === "start") {
        showToast(`${issue.identifier} created`);
        const state = getIssueSessionStates().get(issue.id);
        await startWorkOnIssue(issue, state?.state ?? "none", state?.sessionName);
        return;
      }
      // Capture-and-stay: confirm it landed, and highlight it if the list
      // happens to be on screen — but don't move the user.
      showToast(`${issue.identifier} captured`);
      selectIssueInOpenPanel(issue.id);
      scheduleRender();
    } catch (e) {
      logError("jmux", `failed to create issue: ${(e as Error).message}`);
      showToast("Issue creation failed — see jmux.log");
    }
  });
}

// --- Input Router ---

// Open a URL with the OS default handler. jmux opens links itself (see the
// InputRouter link-click path) so clicking works identically across terminals
// instead of depending on each terminal's mouse-capture bypass.
function openUrl(url: string): void {
  const opener =
    process.platform === "darwin"
      ? ["open", url]
      : process.platform === "win32"
        ? ["cmd", "/c", "start", "", url]
        : ["xdg-open", url];
  Bun.spawn(opener, { stdout: "ignore", stderr: "ignore" });
}

const inputRouter = new InputRouter(
  {
    getLinkAt: (x, y) => renderer.getLinkAt(x, y),
    onOpenLink: (url) => { void openLink(url); },
    onPtyData: (data) => {
      if (inGlass) {
        glassView?.writeFocused(data);
        return;
      }
      pty.write(data);
      clearSessionIndicators();
    },
    onSidebarClick: (row, col) => {
      if (sidebar.headerGroupToggleHit(row, col)) {
        applySidebarGroup(sidebar.cycleGroupMode());
        scheduleRender();
        return;
      }
      if (sidebar.headerSortToggleHit(row, col)) {
        applySidebarSort(sidebar.cycleSortMode());
        scheduleRender();
        return;
      }
      if (sidebar.isVersionRow(row)) {
        void showVersionInfo();
        return;
      }
      const groupKey = sidebar.getGroupKeyByRow(row);
      if (groupKey) {
        sidebar.toggleGroup(groupKey);
        scheduleRender();
        return;
      }
      // Before the row's own selection: the badge is a region inside a session
      // row, so the narrower target has to be tested first or it never fires.
      const disclosed = sidebar.disclosureHit(row, col);
      if (disclosed) {
        sidebar.toggleSessionIssues(disclosed);
        scheduleRender();
        return;
      }
      const sel = sidebar.getSelectionByRow(row);
      if (sel?.type === "overview") {
        void enterGlass();
        return;
      }
      if (sel?.type === "ghost") {
        const issue = pollCoordinator.getGlobalIssues().find((i) => i.id === sel.issueId);
        if (issue) openGhostPreview({ id: issue.id, identifier: issue.identifier });
        return;
      }
      // A disclosed issue row: go to its session and put that issue — not the
      // session's driving one — in the panel. Clicking a specific ticket and
      // landing on a different ticket's detail would make the row pointless.
      //
      // Chained rather than fired alongside: switchSession ends by calling
      // focusPanelOnSessionIssue, so a focus set beforehand would be overwritten
      // with the driving issue the moment the switch resolved.
      if (sel?.type === "sessionIssue") {
        const arrived = sel.sessionId === currentSessionId
          ? Promise.resolve()
          : inGlass ? leaveGlass(sel.sessionId) : switchSession(sel.sessionId);
        void arrived.then(() => {
          focusPanelOnIssue(sel.issueId);
          scheduleRender();
        });
        return;
      }
      const session = sidebar.getSessionByRow(row);
      if (session) {
        if (inGlass) void leaveGlass(session.id);
        else switchSession(session.id);
      }
    },
    onSidebarScroll: (delta) => {
      sidebar.scrollBy(delta);
      scheduleRender();
    },
    onToolbarClick: (col) => {
      if (!toolbarEnabled) return;
      const tb = makeToolbar();
      // Check tabs first (left side)
      const tabRanges = getToolbarTabRanges(tb);
      for (const { id, startCol, endCol } of tabRanges) {
        if (col >= startCol && col <= endCol) {
          handleTabClick(id);
          return;
        }
      }
      // Then buttons (right side)
      const ranges = getToolbarButtonRanges(tb);
      for (const { id, startCol, endCol } of ranges) {
        if (col >= startCol && col <= endCol) {
          handleToolbarAction(id);
          return;
        }
      }
    },
    onFooterClick: (col) => {
      const { ranges } = layoutFooter(makeFooter(), layout.termCols);
      for (const { startCol, endCol, onClick } of ranges) {
        if (col >= startCol && col <= endCol && onClick === "changelog") {
          void showVersionInfo();
          return;
        }
      }
    },
    onHover: (target) => {
      let changed = false;
      if (target?.area === "toolbar") {
        const tb = makeToolbar();
        // Check tab hover (left side)
        const tabRanges = getToolbarTabRanges(tb);
        let foundTab: string | null = null;
        for (const { id, startCol, endCol } of tabRanges) {
          if (target.col >= startCol && target.col <= endCol) {
            foundTab = id;
            break;
          }
        }
        if (foundTab !== hoveredTabId) {
          hoveredTabId = foundTab;
          changed = true;
        }
        // Check button hover (right side)
        const ranges = getToolbarButtonRanges(tb);
        let found: string | null = null;
        for (const { id, startCol, endCol } of ranges) {
          if (target.col >= startCol && target.col <= endCol) {
            found = id;
            break;
          }
        }
        if (found !== hoveredToolbarButton) {
          hoveredToolbarButton = found;
          changed = true;
        }
        if (sidebar.getHoveredRow() !== null) {
          sidebar.setHoveredRow(null);
          changed = true;
        }
      } else if (target?.area === "sidebar") {
        if (hoveredToolbarButton !== null) { hoveredToolbarButton = null; changed = true; }
        if (hoveredTabId !== null) { hoveredTabId = null; changed = true; }
        const prev = sidebar.getHoveredRow();
        if (prev !== target.row) {
          sidebar.setHoveredRow(target.row);
          changed = true;
        }
      } else if (target?.area === "handle") {
        if (hoveredToolbarButton !== null) { hoveredToolbarButton = null; changed = true; }
        if (hoveredTabId !== null) { hoveredTabId = null; changed = true; }
        if (sidebar.getHoveredRow() !== null) { sidebar.setHoveredRow(null); changed = true; }
      } else {
        if (hoveredToolbarButton !== null) { hoveredToolbarButton = null; changed = true; }
        if (hoveredTabId !== null) { hoveredTabId = null; changed = true; }
        if (sidebar.getHoveredRow() !== null) { sidebar.setHoveredRow(null); changed = true; }
      }
      // Handle hover is set/cleared on every hover dispatch, not just when a
      // handle is under the pointer — otherwise the accent would stick after
      // the pointer moved off.
      const nextHandle = target?.area === "handle" ? target.handle : null;
      if (nextHandle !== hoveredHandle) { hoveredHandle = nextHandle; changed = true; }
      if (changed) scheduleRender();
    },
    onModalToggle: () => togglePalette(),
    onHelp: () => toggleHelp(),
    onNewSession: () => handlePaletteAction({ commandId: "new-session" }),
    onSettings: () => handleToolbarAction("settings"),
    onCaptureIssue: () => openCreateIssueModal(),
    onStartUpNext: () => { void startUpNext(); },
    onUndoTransition: () => { void undoLastTransition(); },
    onSettingsScreen: () => toggleSettingsScreen(),
    onWorkflowScreen: () => toggleWorkflowScreen(),
    onGroupCycle: () => { applySidebarGroup(sidebar.cycleGroupMode()); scheduleRender(); },
    onSortCycle: () => { applySidebarSort(sidebar.cycleSortMode()); scheduleRender(); },
    onFilterCycle: () => { applySidebarFilter(sidebar.cycleFilterMode()); scheduleRender(); },
    onBrowserPane: () => { void openBrowserPane(); },
    onSidebarToggle: () => toggleSidebar(),
    // The full-screen surfaces that take the whole main area but keep the
    // sidebar beside them. Glass is absent because it has its own prefix arm
    // already, and modals are absent by design — see the option's doc comment.
    fullScreenSurfaceActive: () =>
      settingsScreen.isOpen || workflowScreen.isOpen || ghostPreview.isOpen || raisesScreen.isOpen,
    onToggleSessionIssues: () => {
      const name = currentSessions.find((s) => s.id === currentSessionId)?.name;
      if (!name) return;
      const state = sidebar.toggleSessionIssues(name);
      // null means the session has nothing to disclose. Said out loud rather
      // than passed over in silence: a key that does nothing is indistinguishable
      // from a key that is broken, and the reason here is worth knowing — one
      // issue is already fully named by the badge.
      if (state === null) {
        const count = sidebar.getSessionIssues(name).length;
        showToast(count === 1
          ? "One issue — already shown on the row"
          : "No issues linked to this session");
        return;
      }
      sidebar.scrollToActive();
      scheduleRender();
    },
    onFixWorkflowDrift: () => { void fixWorkflowDrift(); },
    onModalInput: (data) => {
      // Full-screen surfaces consume input while open, ahead of any modal.
      if (workflowScreen.isOpen) {
        handleWorkflowInput(data);
        return;
      }
      // The raises screen opens no real Modal over itself, so it needs no
      // `!activeModal?.isOpen()` guard the way settings/preview do below.
      if (raisesScreen.isOpen) {
        handleRaisesInput(data);
        return;
      }
      // Guarded on no modal being open, for the same reason the preview is:
      // an action row can open a real modal over this surface, and swallowing
      // input here left that modal unable to receive the keys it exists to
      // collect — invisible and deaf at once. The screen's own text editor and
      // picker are `editState`, not modals, so they are unaffected.
      if (settingsScreen.isOpen && !activeModal?.isOpen()) {
        handleSettingsInput(data);
        return;
      }
      // Guarded on no modal being open: the preview hosts the status picker,
      // and swallowing input here would leave that picker unable to receive
      // the keys it exists to collect.
      if (ghostPreview.isOpen && !activeModal?.isOpen()) {
        handleGhostPreviewInput(data);
        return;
      }
      if (!activeModal?.isOpen()) return;
      const action = activeModal.handleInput(data);
      switch (action.type) {
        case "consumed":
          scheduleRender();
          break;
        case "closed":
          closeModal();
          break;
        case "result": {
          const handler = onModalResult;
          closeModal();
          handler?.(action.value);
          break;
        }
      }
    },
    // The panel split costs nothing but a repaint (the panel grid is rebuilt
    // each frame), so it applies immediately instead of going through the
    // resize throttle the two width handles need.
    panelSplit: () => {
      const viewState = activePanelViewState();
      if (!viewState) return null;
      const view = panelViewLayout(layout.ptyRows, viewState);
      if (!view.showDetail) return null;
      // Panel-internal rows -> absolute grid rows.
      return {
        row: layout.contentTop + view.sepRow,
        minRow: layout.contentTop + view.minSepRow,
        maxRow: layout.contentTop + view.maxSepRow,
      };
    },
    onDragMove: (handle, pos) => {
      if (handle === "panel-split") {
        applyPanelSplit(pos);
        return;
      }
      pendingDragResize = { handle, col: pos };
      scheduleDragResize();
    },
    // A cancel (keystroke or wheel mid-drag) stops tracking but keeps the
    // width the drag already applied — with a live resize the new size is
    // what's on screen, and snapping back would be the surprising outcome.
    // So it persists, exactly like a commit; only the source of the final
    // position differs. The handle comes from the cancelled drag itself, not
    // from hover state: a drag that was never hovered (or whose hover moved
    // on) still has to know which width it owns.
    onDragCancel: (handle) => {
      clearPendingDragResize();
      if (dragDidResize) persistDragWidth(handle);
      dragDidResize = false;
    },
    // Commit order matters: assign the module-level width *before* writing
    // config. configStore.set fires the file watcher, which relayouts only
    // when the persisted value differs from the module state — assigning
    // first makes that check false, so the watcher doesn't fire a second,
    // visible resize on top of the one relayout() just did.
    onDragCommit: (handle, pos) => {
      if (handle === "panel-split") {
        applyPanelSplit(pos);
        persistDragWidth(handle);
        dragDidResize = false;
        return;
      }
      // Flush the final position synchronously: the last move may still be
      // sitting behind the throttle, and releasing must land exactly where
      // the pointer did.
      clearPendingDragResize();
      pendingDragResize = { handle, col: pos };
      applyPendingDragResize();
      persistDragWidth(handle);
      dragDidResize = false;
    },
    onSessionPrev: () => switchByOffset(-1),
    onSessionNext: () => switchByOffset(1),
    glassActive: () => inGlass,
    onGlassClick: (x, y) => {
      glassView?.focusAt(x, y);
      syncPanelSubject();
      scheduleRender();
    },
    onGlassMouse: (x, y, button, release) => {
      glassView?.forwardMouse(x, y, button, release);
      scheduleRender();
    },
    onGlassFocusMove: (dir) => {
      const moved = glassView?.moveFocus(dir) ?? false;
      // Off the right-most column the next thing to the right is the docked
      // panel, so the key hands focus on rather than dying at the edge. Split
      // only: in full mode the panel covers the tiles and Tab is the way in.
      if (!moved && dir === "right" && diffPanel.state === "split") setDiffFocus(true);
      syncPanelSubject();
      scheduleRender();
    },
    onGlassViewClick: (x) => {
      // Axis chips first: they and the view chips never overlap, but the
      // action cluster is the one that says which axis, so it is the one to ask.
      // chipAtCol is string-typed; the ids are StripAxisIds by construction.
      const action = chipAtCol(currentStripActions, x) as StripAxisId | null;
      if (action) { STRIP_AXIS_ACTIONS[action](); scheduleRender(); return; }
      const id = chipAtCol(currentStripChips, x);
      if (id) switchGlassView(id);
    },
    onGlassViewSwitch: (n) => { const view = commandCenterViews[n - 1]; if (view) switchGlassView(view.id); },
    onGlassViewRelative: (delta) => switchGlassViewRelative(delta),
    onGlassDetach: () => detachClient(),
    onGlassToggle: () => { void toggleCommandCenter(); },
    onGlassPinToggle: () => { void toggleGridMembership(); },
    onGlassOpenFocused: () => { void openFocusedGlassTile(); },
    onGlassCycleFace: () => glassView?.cycleFace(),
    onGlassZoom: () => glassView?.toggleZoom(),
    onGlassGroupCycle: () => cycleGridGroup(),
    onGlassSortCycle: () => cycleGridSort(),
    onGlassFilterCycle: () => cycleGridFilter(),
    onGlassCycleDensity: () => cycleGridDensity(),
    onDiffToggle: () => requestDiffPanel(),
    onDiffZoom: () => zoomDiffPanel(),
    onDiffSendReview: () => void sendReviewToAgent(),
    onDiffViewPicker: () => void openDiffViewPicker(),
    onPaneNavRight: async () => {
      // Shift+Right intercepted — check if we're at the rightmost pane
      try {
        const lines = await control.sendCommand("display-message -p '#{pane_at_right}'");
        if ((lines[0] || "").trim() === "1") {
          // At right edge — focus the diff panel
          setDiffFocus(true);
        } else {
          // Not at right edge — forward Shift+Right to tmux for normal pane switch
          pty.write("\x1b[1;2C");
        }
      } catch {
        // Control query failed — forward to tmux as fallback
        pty.write("\x1b[1;2C");
      }
    },
    onDiffPanelData: (data) => {
      // Enter revives a hunk the user quit with `q`. Without it the only way
      // back was toggling the whole panel off and on, which also throws away
      // the tab you were on.
      if (diffPanel.hunkExited && (data === "\r" || data === "\n")) {
        void spawnHunk(getDiffPanelCols(), layout.ptyRows);
        return;
      }
      if (diffPty) diffPty.write(data);
    },
    onDiffPanelFocusToggle: () => {
      if (!diffPanel.isActive() || diffPanel.state === "full") return;
      setDiffFocus(!diffPanelFocused);
    },
    onPanelPrevTab: () => {
      const viewState = viewStates.get(infoPanel.activeTab);
      if (viewState) viewState.filterQuery = null;
      infoPanel.prevTab();
      inputRouter.setPanelTabsActive(infoPanel.activeTab !== "diff");
      scheduleRender();
    },
    onPanelNextTab: () => {
      const viewState = viewStates.get(infoPanel.activeTab);
      if (viewState) viewState.filterQuery = null;
      infoPanel.nextTab();
      inputRouter.setPanelTabsActive(infoPanel.activeTab !== "diff");
      scheduleRender();
    },
    onPanelSelectPrev: () => {
      const viewState = viewStates.get(infoPanel.activeTab);
      if (viewState && viewState.selectedIndex > 0) {
        moveSelection(viewState, viewState.selectedIndex - 1);
        // Scroll list if selection is above visible area
        if (viewState.selectedIndex < viewState.scrollOffset) {
          viewState.scrollOffset = viewState.selectedIndex;
        }
        scheduleRender();
      }
    },
    onPanelSelectNext: () => {
      const viewState = viewStates.get(infoPanel.activeTab);
      if (!viewState) return;
      const view = panelViews.find((v) => v.id === infoPanel.activeTab);
      if (!view) return;
      const sessionName = focusedSessionName() ?? "";
      const ctx = pollCoordinator.getContext(sessionName);
      const linkedIssueIds = new Set(ctx?.issues.map((i) => i.id) ?? []);
      const linkedMrIds = new Set(ctx?.mrs.map((m) => m.id) ?? []);
      let rawItems: import("./panel-view-renderer").RenderableItem[];
      if (view.source === "issues") {
        rawItems = transformIssues(issuesForView(view), linkedIssueIds, getIssueSessionStates(), mrsByUrl());
      } else if (view.filter.scope === "reviewing") {
        rawItems = transformMrs(pollCoordinator.getGlobalReviewMrs(), linkedMrIds);
      } else {
        rawItems = transformMrs(pollCoordinator.getGlobalMrs(), linkedMrIds);
      }
      if (viewState.filterQuery) rawItems = filterItems(rawItems, viewState.filterQuery);
      const effectiveView = viewState.filterQuery ? { ...view, groupBy: "none" as const } : view;
      const nodes = buildViewNodes(rawItems, effectiveView, viewState.collapsedGroups);
      if (viewState.selectedIndex < nodes.length - 1) {
        moveSelection(viewState, viewState.selectedIndex + 1);
        // Scroll list if selection goes below visible area
        const dpRows = layout.ptyRows;
        const { listRows } = panelViewLayout(dpRows, viewState);
        if (viewState.selectedIndex >= viewState.scrollOffset + listRows) {
          viewState.scrollOffset = viewState.selectedIndex - listRows + 1;
        }
        scheduleRender();
      }
    },
    // Edit the active view's membership filter from the panel itself.
    //
    // Without this, `states` / `stages` / `labels` / `priorityAtMost` could only
    // be set by hand-editing config.json, which makes "build your own queue" a
    // feature only people willing to write JSON can use. The option lists come
    // from the tracker (workflow states) or from jmux's own stage set, so this
    // works in any Linear workspace without knowing a thing about it.
    onPanelEditFilter: () => {
      const view = panelViews.find((v) => v.id === infoPanel.activeTab);
      if (!view || view.source !== "issues") return;
      openViewFilterMenu(view);
    },
    onPanelCycleGroupBy: () => {
      const view = panelViews.find((v) => v.id === infoPanel.activeTab);
      if (!view) return;
      if (sectionedViewNotice(view)) return;
      view.groupBy = cycleGroupBy(view.groupBy);
      debouncedViewSave(view);
      scheduleRender();
    },
    onPanelCycleSubGroupBy: () => {
      const view = panelViews.find((v) => v.id === infoPanel.activeTab);
      if (!view) return;
      if (sectionedViewNotice(view)) return;
      view.subGroupBy = cycleGroupBy(view.subGroupBy);
      debouncedViewSave(view);
      scheduleRender();
    },
    onPanelCycleSortBy: () => {
      const view = panelViews.find((v) => v.id === infoPanel.activeTab);
      if (!view) return;
      view.sortBy = cycleSortBy(view.sortBy);
      debouncedViewSave(view);
      scheduleRender();
    },
    onPanelToggleSortOrder: () => {
      const view = panelViews.find((v) => v.id === infoPanel.activeTab);
      if (!view) return;
      view.sortOrder = toggleSortOrder(view.sortOrder);
      debouncedViewSave(view);
      scheduleRender();
    },
    onPanelToggleCollapse: () => {
      const view = panelViews.find((v) => v.id === infoPanel.activeTab);
      if (!view) return;
      const viewState = viewStates.get(view.id);
      if (!viewState) return;
      const sessionName = focusedSessionName() ?? "";
      const ctx = pollCoordinator.getContext(sessionName);
      const linkedIssueIds = new Set(ctx?.issues.map((i) => i.id) ?? []);
      const linkedMrIds = new Set(ctx?.mrs.map((m) => m.id) ?? []);
      let rawItems = view.source === "issues"
        ? transformIssues(issuesForView(view), linkedIssueIds, getIssueSessionStates(), mrsByUrl())
        : view.filter.scope === "reviewing"
          ? transformMrs(pollCoordinator.getGlobalReviewMrs(), linkedMrIds)
          : transformMrs(pollCoordinator.getGlobalMrs(), linkedMrIds);
      if (viewState.filterQuery) rawItems = filterItems(rawItems, viewState.filterQuery);
      const effectiveView = viewState.filterQuery ? { ...view, groupBy: "none" as const } : view;
      const nodes = buildViewNodes(rawItems, effectiveView, viewState.collapsedGroups);
      const selected = nodes[viewState.selectedIndex];
      if (selected?.kind === "group") {
        const key = selected.key;
        if (viewState.collapsedGroups.has(key)) viewState.collapsedGroups.delete(key);
        else viewState.collapsedGroups.add(key);
        scheduleRender();
      }
    },
    onPanelPrevPreview: () => stepPreviewTab(-1),
    onPanelNextPreview: () => stepPreviewTab(1),
    // Tick the highlighted item. Groups are not tickable: ticking is for
    // building a set the headers cannot express, and a header already has its
    // own whole-group action on `n`.
    onPanelToggleCheck: () => {
      const pc = activePanelContext();
      if (!pc) return;
      const node = pc.nodes[pc.viewState.selectedIndex];
      if (node?.kind !== "item") return;
      if (pc.viewState.checkedIds.has(node.item.id)) pc.viewState.checkedIds.delete(node.item.id);
      else pc.viewState.checkedIds.add(node.item.id);
      scheduleRender();
    },

    panelHasChecks: () => {
      const vs = viewStates.get(infoPanel.activeTab);
      return (vs?.checkedIds.size ?? 0) > 0;
    },

    onPanelClearChecks: () => {
      const vs = viewStates.get(infoPanel.activeTab);
      if (!vs || vs.checkedIds.size === 0) return;
      vs.checkedIds.clear();
      scheduleRender();
    },

    onPanelCreateSession: async () => {
      const pc = activePanelContext();
      if (!pc || pc.view.source !== "issues") return;
      const { viewState, rawItems, effectiveView, nodes } = pc;

      // Ticked issues win over the highlighted row. This is the path that has
      // to work on a stage tab, where `groupBy` is ignored and the only headers
      // are statuses — grouping simply cannot name "these four tickets".
      const ticked = checkedItems(nodes, viewState)
        .filter((i) => i.type === "issue")
        .map((i) => i.raw as import("./adapters/types").Issue);
      if (ticked.length > 1) {
        // Pre-fill from the project they share, when they share one. Falling
        // back to "" makes the name prompt derive from the first identifier
        // rather than inventing a label out of unrelated work.
        const projects = new Set(ticked.map((i) => i.project ?? ""));
        const label = projects.size === 1 ? [...projects][0]! : "";
        viewState.checkedIds.clear();
        await startIssueGroup(label, ticked);
        return;
      }
      if (ticked.length === 1) {
        // One ticked issue is a single start, not a group of one: the
        // single-issue path inherits the tracker's own branch name, which the
        // group prompt has no way to know about.
        viewState.checkedIds.clear();
        const state = issueSessionStateFor(ticked[0]!);
        await startWorkOnIssue(ticked[0]!, state?.state ?? "none", state?.sessionName);
        return;
      }

      const selected = nodes[viewState.selectedIndex];
      if (!selected) return;

      // A group header starts everything under it as one session — the same key
      // on the same list, so "start this" means the row you are on whether that
      // row is a ticket or the feature it belongs to.
      if (selected.kind === "group") {
        const members = itemsInGroup(rawItems, effectiveView, selected.key)
          .filter((i) => i.type === "issue")
          .map((i) => i.raw as import("./adapters/types").Issue);
        await startIssueGroup(selected.label, members);
        return;
      }

      if (selected.item.type !== "issue") return;
      await startWorkOnIssue(
        selected.item.raw as import("./adapters/types").Issue,
        selected.item.issueSessionState ?? "none",
        selected.item.linkedSessionName,
      );
    },

    onPanelLinkToSession: () => {
      const pc = activePanelContext();
      if (!pc) return;
      const { viewState, sessionName, rawItems, effectiveView, nodes } = pc;
      const selected = nodes[viewState.selectedIndex];
      if (!sessionName) return;

      const attach = (items: import("./panel-view-renderer").RenderableItem[]) => {
        for (const item of items) {
          if (item.type === "issue") {
            attachIssueTo(sessionName, item.raw as import("./adapters/types").Issue);
          } else {
            const mr = item.raw as import("./adapters/types").MergeRequest;
            sessionState.addLink(sessionName, { type: "mr", id: mr.id });
            pollCoordinator.addLinkedMr(sessionName, mr);
          }
        }
        scheduleRender();
      };

      // A group header attaches everything under it — the same gesture on the
      // same key, so the row you are on is the work you are claiming whether it
      // is one ticket or a whole project.
      //
      // But it asks first, and `n` on a group asking (via its name prompt) is
      // why. A group is any header on any axis, so `l` on a status section is a
      // bulk write of forty links from one keystroke, undone only by forty
      // unlinks. Single-item attach stays instant: it is one link and `L`
      // reverses it.
      //
      // Ticked items take the same confirmed path — a tick is a claim about
      // the set, not about one row, so acting on it silently would be the same
      // surprise at a different scale.
      const ticked = checkedItems(nodes, viewState);
      if (ticked.length === 0 && selected?.kind !== "group") {
        if (selected) attach([selected.item]);
        return;
      }

      const members = ticked.length > 0
        ? ticked
        : itemsInGroup(rawItems, effectiveView, (selected as Extract<ViewNode, { kind: "group" }>).key);
      if (members.length === 0) return;
      const label = ticked.length > 0
        ? `${members.length} selected`
        : (selected as Extract<ViewNode, { kind: "group" }>).label;
      const confirm = new ListModal({
        header: `Add ${members.length} to ${sessionName}?`,
        subheader: label,
        items: [
          { id: "yes", label: `Add all ${members.length}` },
          { id: "no", label: "Leave them" },
        ],
      });
      confirm.open();
      openModal(confirm, (value) => {
        if ((value as ListItem).id !== "yes") return;
        attach(members);
        viewState.checkedIds.clear();
        showToast(`${members.length} → ${sessionName}`);
      });
    },
    onPanelFilterStart: () => {
      const viewState = viewStates.get(infoPanel.activeTab);
      if (viewState) {
        viewState.filterQuery = "";  // "" = bar open, no text yet
        scheduleRender();
      }
    },
    onPanelFilterInput: (char) => {
      const viewState = viewStates.get(infoPanel.activeTab);
      if (viewState) {
        viewState.filterQuery = (viewState.filterQuery ?? "") + char;
        moveSelection(viewState, 0);
        viewState.scrollOffset = 0;
        scheduleRender();
      }
    },
    onPanelFilterBackspace: () => {
      const viewState = viewStates.get(infoPanel.activeTab);
      if (viewState && viewState.filterQuery && viewState.filterQuery.length > 0) {
        viewState.filterQuery = viewState.filterQuery.slice(0, -1);
        moveSelection(viewState, 0);
        viewState.scrollOffset = 0;
        scheduleRender();
      }
    },
    onPanelFilterClear: () => {
      const viewState = viewStates.get(infoPanel.activeTab);
      if (viewState) {
        viewState.filterQuery = null;
        moveSelection(viewState, 0);
        viewState.scrollOffset = 0;
        scheduleRender();
      }
    },
    onPanelRefresh: () => {
      pollCoordinator.pollGlobal();
      scheduleRender();
    },
    onPanelScroll: (delta, row) => {
      const view = panelViews.find((v) => v.id === infoPanel.activeTab);
      if (!view) return;
      const viewState = viewStates.get(view.id);
      if (!viewState) return;

      // The separator is the boundary: everything above it — the filter bar and
      // the list — scrolls the list, the separator and everything below it
      // scrolls the detail. Stated as one band rather than as `row < listRows`, which
      // ignored the filter bar's row and sent the last list row's wheel to the
      // detail pane for as long as a filter was open. With no detail pane
      // `sepRow` is the panel height, so the whole panel scrolls the list.
      const dpRows = layout.ptyRows;
      const { sepRow } = panelViewLayout(dpRows, viewState);

      if (row < sepRow) {
        // Scroll list
        const newOffset = viewState.scrollOffset + delta;
        viewState.scrollOffset = Math.max(0, newOffset);
      } else {
        // Scroll detail
        const newOffset = viewState.detailScrollOffset + delta;
        viewState.detailScrollOffset = Math.max(0, newOffset);
      }
      scheduleRender();
    },
    panelTabBarShown: () => infoPanel.tabBarShown,
    onPanelTabHover: (col) => {
      const ranges = infoPanel.getTabRanges();
      let found: string | null = null;
      for (const { tab, startCol, endCol } of ranges) {
        if (col >= startCol && col <= endCol) { found = tab; break; }
      }
      if (found !== hoveredPanelTabId) {
        hoveredPanelTabId = found;
        scheduleRender();
      }
    },
    onPanelItemClick: (row, col) => {
      const pc = activePanelContext();
      if (!pc) return;
      const { viewState, nodes } = pc;
      const dpRows = layout.ptyRows;

      // The preview strip first: it lives inside the detail pane, which the
      // list-area test below rejects wholesale, so asking after it would never
      // reach here.
      const tabs = previewTabsFor(pc.view, viewState, nodes);
      const stripRow = previewTabRow(dpRows, viewState, tabs, infoPanelSplitRatio);
      if (tabs && stripRow !== null && row === stripRow) {
        const hit = previewTabAtCol(tabs, layout.panel?.w ?? 0, col);
        if (hit) {
          viewState.previewIssueId = hit;
          viewState.detailScrollOffset = 0;
          scheduleRender();
        }
        return;
      }

      // Then the list. `listStartRow` is subtracted rather than assumed zero:
      // with the filter bar open the list starts a row down, and treating a
      // click's row as a list index directly selected the row above the one
      // under the pointer for the whole time a filter was active.
      const { listStartRow, listRows } = computeViewLayout(
        dpRows, viewState.filterQuery !== null, infoPanelSplitRatio,
      );
      const listRow = row - listStartRow;
      if (listRow < 0 || listRow >= listRows) return;
      const nodeIndex = listRow + viewState.scrollOffset;
      if (nodeIndex >= 0 && nodeIndex < nodes.length) {
        moveSelection(viewState, nodeIndex);
        scheduleRender();
      }
    },
    onPanelTabClick: (col) => {
      const ranges = infoPanel.getTabRanges();
      for (const { tab, startCol, endCol } of ranges) {
        if (col >= startCol && col <= endCol) {
          infoPanel.setActiveTab(tab);
          inputRouter.setPanelTabsActive(infoPanel.activeTab !== "diff");
          scheduleRender();
          return;
        }
      }
    },
    onPanelAction: (key) => {
      const view = panelViews.find((v) => v.id === infoPanel.activeTab);
      if (!view) return;

      // Create issue (Shift-C) — doesn't require a selected item
      if (key === "C" && view.source === "issues" && adapters.issueTracker?.authState === "ok") {
        openCreateIssueModal();
        return;
      }

      // Rebuilt through activePanelContext rather than inline: this handler was
      // the sixth copy of those twelve lines, and the copies agreed only by
      // luck — this one had to remember the filterQuery flattening on its own.
      const pc = activePanelContext();
      if (!pc) return;
      const { viewState, nodes } = pc;

      // Ticked issues, for the keys that can act on a set. `n` and `l` already
      // read ticks; `s` and the prompt keys reading only the highlighted row is
      // what made "these three are done" three trips through one modal.
      const tickedIssues = checkedItems(nodes, viewState)
        .filter((i) => i.type === "issue")
        .map((i) => i.raw as import("./adapters/types").Issue);

      const selected = nodes[viewState.selectedIndex];
      // The set a set-capable key acts on: ticks when there are any, else the
      // single issue you are reading — which is the pinned preview when the
      // strip is driving, and the row under the cursor otherwise.
      const singleIssue = previewedOrSelectedIssue(pc);
      const issueSet = tickedIssues.length > 0
        ? tickedIssues
        : singleIssue ? [singleIssue] : [];

      if (adapters.issueTracker && singleIssue && key === "o") {
        // Not a set action, deliberately: `o` on five ticked issues would open
        // five browser tabs from one keystroke, with no confirmation and no way
        // back. It opens what you are reading.
        adapters.issueTracker.openInBrowser(singleIssue.id);
        return;
      }

      if (adapters.issueTracker && issueSet.length > 0) {
        if (key === "s") {
          void pickStatusFor(issueSet, () => {
            viewState.checkedIds.clear();
            scheduleRender();
          });
          return;
        }
        if (key === "c") {
          // The tracker's own prompt, not a string built here. This was the one
          // path that composed its own, so the prompt you copied differed from
          // the one a session start seeded — silently, and only for the key
          // whose whole purpose is to hand that text to an agent.
          copyToClipboard(promptForIssues(issueSet));
          showToast(issueSet.length > 1
            ? `Copied prompt for ${issueSet.length} issues`
            : `Copied prompt for ${issueSet[0]!.identifier}`);
          return;
        }
        if (key === "p") {
          briefAgentAbout(issueSet);
          return;
        }
      }

      // `o` on an issue is handled above, in the set block — it is reached here
      // only for a merge request, which the preview strip never contains.
      if (selected?.kind !== "item") return;
      if (selected.item.type === "mr" && adapters.codeHost) {
        const mr = selected.item.raw as import("./adapters/types").MergeRequest;
        if (key === "o") adapters.codeHost.openInBrowser(mr.id);
        if (key === "a") adapters.codeHost.approve(mr.id).then(() => { pollCoordinator.refreshGlobalItem("mr", mr.id); scheduleRender(); });
      }
    },
  },
  layout,
);

const palette = new CommandPalette();
const helpModal = new HelpModal();
let activeModal: Modal | null = null;
let onModalResult: ((value: unknown) => void) | null = null;

function openModal(modal: Modal, onResult: (value: unknown) => void): void {
  activeModal = modal;
  onModalResult = onResult;
  inputRouter.setModalOpen(true);
  renderFrame();
}

function closeModal(): void {
  activeModal?.close();
  activeModal = null;
  onModalResult = null;
  // Hand routing back to whatever is still claiming input rather than clearing
  // it outright. A full-screen surface can host a modal — the ghost preview
  // opens the status picker over itself — and blindly clearing here left that
  // surface painted but deaf, with the next keystroke leaking to the pty.
  // Modal results call closeModal() before their callback, and SIGWINCH calls
  // it too, so both paths went through this.
  inputRouter.setModalOpen(inputConsumerActive());
  renderFrame();
}

function showNewSessionError(result: NewSessionResult, err: unknown): void {
  const message = err instanceof Error ? err.message : String(err);
  const title = result.type === "new_worktree"
    ? `New worktree '${result.name}' failed`
    : result.type === "existing_worktree"
      ? `Worktree session '${result.branch}' failed`
      : `New session '${result.name}' failed`;
  const hint = result.type === "new_worktree"
    ? "The worktree, branch, or session name may already exist."
    : "The session name may already exist.";
  showNotice({ title, message, hint, tone: "error" });
}

function togglePalette(): void {
  if (activeModal) {
    closeModal();
  } else {
    openPalette();
  }
}

/**
 * Rows for the first-run checklist, derived fresh on every render.
 *
 * Nothing here is persisted: each row asks the machine whether the thing is
 * true right now. That is what lets the checklist open on first run, be
 * reopened from the palette forever after, and never disagree with reality —
 * uninstall an agent's hooks and the row goes back to `todo` by itself.
 */
/**
 * The skill file as shipped, read once. detectSkill compares the installed
 * copy against this byte for byte; the asset is materialized at startup and
 * cannot change under a running process, so re-reading it per check would be
 * pure I/O for a constant.
 */
let shippedSkillCache: string | null = null;
function shippedSkill(): string {
  if (shippedSkillCache !== null) return shippedSkillCache;
  try {
    shippedSkillCache = readFileSync(skillIn(jmuxDir), "utf-8");
  } catch {
    // No asset, no comparison to make. An empty string can never equal an
    // installed file's contents, so the row reads "out of date" rather than
    // falsely claiming the skill is current.
    shippedSkillCache = "";
  }
  return shippedSkillCache;
}

/**
 * Everything the onboarding status is derived from.
 *
 * Gathering touches the filesystem, the adapters and config; deciding what it
 * means is pure and lives in onboarding/status.ts, which is what makes every
 * state reachable in a test. This replaced a builder that produced finished
 * rows, so the same facts now feed the flow and the toolbar dot rather than
 * two derivations that could disagree.
 */
function buildSetupFacts(): SetupFacts {
  const present = AGENT_INTEGRATIONS.filter((a) => a.isPresent());
  const projects = liveProjects(configStore.config.projects ?? []);
  const tracker = adapters.issueTracker;
  const skill = detectSkill(shippedSkill());
  return {
    agentsPresent: present.map((a) => a.label),
    agentsStale: present.filter((a) => a.detect() !== "current").map((a) => a.label),
    // A symlink is someone's deliberate wiring and not ours to replace, so it
    // counts as current rather than as work outstanding.
    skillCurrent: skill === "current" || skill === "symlink",
    namingConfigured: (configStore.config.sessionTitle?.command?.length ?? 0) > 0,
    namingDeclined: configStore.config.setup?.sessionTitle === "never",
    // Only presets whose binary is actually here. Offering a command that
    // cannot run is the "confident wrong answer" the preset table itself
    // refuses to ship.
    namingAvailable: TITLE_PRESETS
      .filter((preset) => preset.command[0] !== undefined && Bun.which(preset.command[0]) !== null)
      .map((preset) => preset.id),
    trackerType: tracker?.type ?? null,
    trackerAuthed: tracker?.authState === "ok",
    trackerDeclined: configStore.config.setup?.tracker === "never",
    projectCount: projects.length,
    attachedTeamCount: projects.filter((p) => p.teamId !== undefined).length,
    workflowTabCount: panelViews.filter(
      (v) => v.source === "issues" && (v.states?.length ?? 0) > 0,
    ).length,
    hunkInstalled: Bun.which(hunkCommand) !== null,
  };
}

/**
 * Adopt the repositories under the configured project directories as Projects.
 *
 * `projectDirs` are scan roots; attaching a team operates on `ProjectConfig`,
 * which a scan root cannot supply. A step that wrote only the root therefore
 * left the next step with nothing to attach to — configured, and still broken.
 *
 * Reuses the scanner the new-session flow already uses rather than adding a
 * second one that could disagree with it. `homedir()` is dropped: the scan
 * prepends it as the "anywhere" option, which is not a repository.
 */
async function adoptProjectsUnder(): Promise<void> {
  const found = await scanProjectDirsAsync();
  const existing = configStore.config.projects ?? [];
  const known = new Set(existing.map((p) => p.dir));
  const taken = new Set(existing.map((p) => p.id));
  const home = homedir();

  const added: ProjectConfig[] = [];
  for (const dir of found) {
    if (dir === home || known.has(dir)) continue;
    const title = basename(dir);
    const id = makeProjectId(title, taken);
    taken.add(id);
    known.add(dir);
    added.push({ id, title, dir });
  }
  if (added.length > 0) configStore.set("projects", [...existing, ...added]);
}

/** `/Users/x/Code` → `~/Code`. The row exists to be read, not to be exact. */
function collapseHome(path: string): string {
  const home = homedir();
  return path.startsWith(home) ? `~${path.slice(home.length)}` : path;
}

/** `a`, `a and b`, `a, b and c` — a join that reads as a sentence. */
function listPhrase(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function buildOnboardingPort(): OnboardingPort {
  return {
    getStatus: () => deriveStatus(buildSetupFacts()),
    getProjectDirs: () =>
      (configStore.config.projectDirs ?? []).map((d) => collapseHome(d)),
    // From installer metadata, never prose: every path resolves from the
    // environment, and consent that names the wrong file is not consent.
    // Collapsed to `~`, because the absolute form is long enough to be
    // truncated on the row that exists to tell you what will be touched.
    agentWriteTargets: () =>
      AGENT_INTEGRATIONS.filter((a) => a.isPresent())
        .flatMap((a) => a.writeTargets())
        .map(collapseHome),

    installAgents: async () => [...installAllAgents(), ...installSkills()],

    // Rejections are returned rather than toasted: a toast lands in the
    // toolbar's status chip, which is the wrong end of the screen from the
    // modal the user is looking at.
    addProjectDir: async (raw) => {
      const typed = raw.trim();
      const dir = typed.replace(/^~(?=\/|$)/, homedir());
      if (!dir) return { ok: false, message: "Type a path to add." };
      if (!existsSync(dir)) {
        return { ok: false, message: `No such directory: ${typed}` };
      }
      const dirs = configStore.config.projectDirs ?? [];
      if (!dirs.includes(dir)) configStore.set("projectDirs", [...dirs, dir]);
      const before = liveProjects(configStore.config.projects ?? []).length;
      await adoptProjectsUnder();
      const after = liveProjects(configStore.config.projects ?? []).length;
      // Added, but empty: without this the row appears and nothing else does,
      // which reads as a half-failure with no explanation.
      if (after === before) {
        return { ok: false, message: `Added ${collapseHome(dir)}, but found no git repositories under it.` };
      }
      return { ok: true };
    },

    /**
     * The first candidate that actually exists, as an editable default.
     *
     * Offered as a real value rather than placeholder text: dim hint text
     * sitting where the value goes reads as a filled field, so Enter looks
     * like it should commit — and an empty commit is refused, so the flow
     * looks hung. `~` always exists, so there is always something to press
     * Enter on.
     */
    suggestedProjectDir: () => {
      for (const name of ["Code", "Projects", "src", "work", "dev"]) {
        const candidate = resolve(homedir(), name);
        if (existsSync(candidate)) return collapseHome(candidate);
      }
      return "~";
    },

    // Named on screen. Linear is the only issue-tracker adapter jmux has, so
    // asking for "your token" tells a GitHub Issues user nothing about why
    // theirs will not work.
    namingOptions: () => {
      const available = TITLE_PRESETS.filter(
        (preset) => preset.command[0] !== undefined && Bun.which(preset.command[0]) !== null,
      );
      const current = configStore.config.sessionTitle?.command;
      // A hand-written command is listed so it can be seen and kept. Without a
      // row for it nothing ticks, and choosing a preset silently replaces a
      // command the user wrote themselves.
      const custom = presetForCommand(current) === TITLE_CUSTOM
        ? [{
            id: TITLE_CUSTOM,
            label: formatTitleCommand(current),
            note: "your own command — keep it",
          }]
        : [];
      if (available.length === 0 && custom.length === 0) return [];
      return [
        ...custom,
        ...available.map((preset) => ({
          id: preset.id,
          label: preset.command[0]!,
          note: preset.note,
        })),
        { id: TITLE_OFF, label: "Leave sessions unnamed", note: "the branch name, as today" },
      ];
    },

    /**
     * Which row is in force, or "" when the step has not been answered.
     *
     * `presetForCommand(undefined)` is `off`, so ticking it directly showed
     * "leave sessions unnamed" as a deliberate choice on a step the map was
     * simultaneously reporting as `not yet` — the same fact, two surfaces, two
     * answers. A tick has to mean somebody chose.
     */
    namingChosen: () => {
      const command = configStore.config.sessionTitle?.command;
      if ((command?.length ?? 0) > 0) return presetForCommand(command);
      return configStore.config.setup?.sessionTitle === "never" ? TITLE_OFF : "";
    },

    setNaming: (id) => {
      // Keeping what is already there, rather than resolving `custom` to
      // nothing and wiping a command the user wrote by hand.
      if (id === TITLE_CUSTOM) {
        configStore.setSetupIntent("sessionTitle", null);
        return;
      }
      // "Leave them unnamed" stores no command, which on its own is
      // indistinguishable from never having answered — so the step would stay
      // outstanding and keep nagging. The declaration is what closes it, and
      // it is reversible from the same picker.
      configStore.setSetupIntent("sessionTitle", id === TITLE_OFF ? "never" : null);
      // Stores full argv, never the preset's name — the row reads back which
      // preset is in force by matching the stored array, so config.json keeps
      // exactly the shape resolveTitleConfig already validates.
      const command = commandForPreset(id);
      const existing = configStore.config.sessionTitle;
      if (command) {
        configStore.set("sessionTitle", { ...existing, command });
        return;
      }
      // Turning it off drops the command and keeps any timeout or budget the
      // user set. If that leaves nothing, the key goes rather than being
      // written as `{}` — config.json is sparse by key presence, and a key
      // asserting nothing is noise in a file people read.
      const { command: _dropped, ...rest } = existing ?? {};
      configStore.set(
        "sessionTitle",
        Object.keys(rest).length > 0 ? rest : undefined,
      );
    },

    trackerName: () =>
      adapters.issueTracker?.type ??
      configStore.config.adapters?.issueTracker?.type ??
      "Linear",

    connectTracker: async (token) => {
      const type =
        adapters.issueTracker?.type ??
        configStore.config.adapters?.issueTracker?.type ??
        "linear";
      const result = await applyAdapterCredential({
        type,
        token: token.trim(),
        readCredential: (t) => readCredentials()[t] ?? null,
        writeCredential: (t, value) => writeCredential(t, value),
        persistType: (t) => {
          configStore.set("adapters", {
            ...configStore.config.adapters,
            issueTracker: { ...configStore.config.adapters?.issueTracker, type: t },
          });
        },
        verify: () => swapAdapters(configStore.config.adapters ?? {}),
      });
      return result;
    },

    seedWorkflow: () => {
      // suggestLayout over an empty status list returns its input untouched,
      // so without this the key would look like it worked and change nothing.
      if (cachedWorkflowStates.length === 0) {
        showToast("No tracker statuses to group yet — connect a tracker first");
        return;
      }
      // Routes to the same seeder the workflow screen offers rather than
      // owning a second copy of it.
      panelViews = suggestLayout(cachedWorkflowStates, panelViews);
      configStore.set("panelViews", panelViews);
    },

    achievements: () => {
      const facts = buildSetupFacts();
      const out: string[] = [];
      if (facts.projectCount > 0) {
        out.push(`${facts.projectCount} project${facts.projectCount === 1 ? "" : "s"} ready`);
      }
      if (facts.agentsPresent.length > 0 && facts.agentsStale.length === 0) {
        out.push(`${listPhrase(facts.agentsPresent)} report their state`);
      }
      if (facts.namingConfigured) out.push("Sessions named by a model");
      if (facts.trackerAuthed) out.push(`${facts.trackerType ?? "Tracker"} connected`);
      if (!facts.hunkInstalled) {
        out.push("Diff viewer not installed — npm i -g hunkdiff, then Ctrl-a g");
      }
      return out;
    },

    // The flow does not provision anything itself: creating a session needs a
    // directory, a worktree choice, a base branch and a name, and that flow
    // already exists and is good at it. Handing off is one keystroke and no
    // second implementation.
    finish: () => {
      closeModal();
      void handlePaletteAction({ commandId: "new-session" });
    },

    onChange: () => { scheduleRender(); },
  };
}

/**
 * Built on open rather than at module scope: every getter on its port touches
 * the filesystem, and most starts never open onboarding at all.
 */
let onboarding: OnboardingModal | null = null;

function openSetup(): void {
  if (activeModal) closeModal();
  onboarding = new OnboardingModal(buildOnboardingPort());
  onboarding.onResize(process.stdout.columns || 80, process.stdout.rows || 24);
  onboarding.open();
  openModal(onboarding, () => {});
}

/**
 * The `Ctrl-a ?` keyboard reference, also reachable from the toolbar's `?`
 * button and the palette.
 *
 * Toggling rather than stacking: a second `Ctrl-a ?` closes it, matching
 * `Ctrl-a p`. Opening over another modal replaces it, since the two are
 * alternatives rather than layers — and it means a user who opened the wrong
 * one is never trapped.
 */
function toggleHelp(): void {
  if (helpModal.isOpen()) {
    closeModal();
    return;
  }
  if (activeModal) closeModal();
  helpModal.setTermRows(process.stdout.rows || 24);
  helpModal.open();
  openModal(helpModal, () => {});
}

function openPalette(): void {
  const commands = buildPaletteCommands();
  palette.open(commands);
  openModal(palette, (value) => {
    handlePaletteAction(value as PaletteResult);
  });
}

function buildPaletteCommands(): PaletteCommand[] {
  const commands: PaletteCommand[] = [];

  const cfg = configStore.config;

  /**
   * Stamp each command with its keybinding, from src/keymap.ts.
   *
   * Applied once at the end over the whole list rather than at each push site:
   * the palette's commands are assembled in a dozen places (some in helpers
   * like buildCcCommands that have no business knowing about keys), and a
   * per-site lookup would be a dozen chances to forget one. Commands with no
   * binding simply keep `keys` undefined and render as they always have.
   */
  const withKeys = (list: PaletteCommand[]): PaletteCommand[] =>
    list.map((cmd) => {
      const bound = keysFor(cmd.id);
      return bound ? { ...cmd, keys: shortKeys(bound) } : cmd;
    });

  // Dynamic: switch to session (excluding the one in front of you)
  const focusedId = focusedSessionId();
  for (const session of currentSessions) {
    if (session.id === focusedId) continue;
    const shown = displaySessionName(session);
    // Both strings go in the label because `refilter` fuzzy-matches the label
    // and nothing else. A human who has typed `tra-123` for two days should not
    // have to learn a new string to reach the same session.
    commands.push({
      id: `switch-session:${session.id}`,
      label: shown === session.name
        ? `Switch to ${session.name}`
        : `Switch to ${shown} (${session.name})`,
      category: "session",
    });
  }

  // Dynamic: switch to window (excluding active)
  for (const win of currentWindows) {
    if (win.active) continue;
    commands.push({
      id: `switch-window:${win.windowId}`,
      label: `Switch to ${win.name}`,
      category: "window",
    });
  }

  // Dynamic: collapse/expand groups. The command id carries the axis-namespaced
  // collapse key; the human label uses the group's display name.
  for (const group of sidebar.getGroups()) {
    commands.push({
      id: `toggle-group:${group.key}`,
      label: group.collapsed ? `Expand: ${group.label}` : `Collapse: ${group.label}`,
      category: "session",
    });
  }

  // Dynamic: pin/unpin the focused session
  {
    const currentName = focusedSessionName();
    if (currentName) {
      if (pinnedSessions.has(currentName)) {
        commands.push({
          id: "unpin-session",
          label: `Unpin session: ${currentName}`,
          category: "session",
        });
      } else {
        commands.push({
          id: "pin-session",
          label: `Pin session: ${currentName}`,
          category: "session",
        });
      }
      if (panelViews.some((v) => v.id === infoPanel.activeTab)) {
        commands.push({
          id: "save-view-as-tab",
          label: "Save current view as tab",
          category: "issue",
        });
      }
      const next = upNextIssue();
      if (next) {
        commands.push({
          id: "start-up-next",
          label: `Up next · ${next.viewLabel}: ${next.issue.identifier} ${next.issue.title}`,
          category: "issue",
        });
      }
      commands.push({
        id: "toggle-park-session",
        label: sidebar.isParked(currentName)
          ? `Unpark session: ${currentName}`
          : `Park session: ${currentName}`,
        category: "session",
      });
    }
  }

  // Command Center commands (context-aware: in-glass vs session).
  {
    const targetPaneId = resolveCcTargetPaneId();
    const activeView = commandCenterViews.find((v) => v.id === activeViewId) ?? commandCenterViews[0];
    const hiddenSessions = currentSessions
      .filter((s) => gridHiddenSessionIds.has(s.id))
      .map((s) => ({ id: s.id, name: displaySessionName(s) }));
    commands.push(...buildCcCommands({
      inGlass,
      views: commandCenterViews,
      activeViewId,
      dirty: axesDiffer(activeView, gridAxes),
      hiddenSessions,
      targetPaneId,
      targetPinned: targetPaneId ? pinnedTracker.has(targetPaneId) : false,
    }));
  }

  // Static commands
  commands.push(
    { id: "new-session", label: "New session", category: "session" },
    { id: "kill-session", label: "Kill session", category: "session" },
    { id: "rename-session", label: "Rename session", category: "session" },
    { id: "retitle-session", label: "Re-name session with the model", category: "session" },
    { id: "new-window", label: "New window", category: "window" },
    { id: "rename-window", label: "Rename window", category: "window" },
    { id: "close-window", label: "Close window", category: "window" },
    { id: "move-window", label: "Move window to session", category: "window" },
    { id: "split-h", label: "Split horizontal", category: "pane" },
    { id: "split-v", label: "Split vertical", category: "pane" },
    { id: "zoom-pane", label: "Zoom pane", category: "pane" },
    { id: "close-pane", label: "Close pane", category: "pane" },
    { id: "browser-pane", label: "Open browser pane", category: "pane" },
    { id: "dev-server", label: "Open dev server in a browser pane", category: "pane" },
    { id: "open-claude", label: "Open Claude", category: "other" },
    { id: "settings-screen", label: "Settings", category: "other" },
    { id: "raises-screen", label: "Raises", category: "other" },
    { id: "help", label: "Keyboard shortcuts", category: "other" },
    { id: "setup", label: "Setup", category: "other" },
  );

  // Diff panel commands
  commands.push(
    { id: "diff-toggle", label: "Toggle diff panel", category: "diff" },
    { id: "diff-zoom", label: "Zoom diff panel", category: "diff" },
    { id: "diff-view-picker", label: "Choose what the Diff tab shows", category: "diff" },
    { id: "diff-send-review", label: "Send review notes to this session's agent", category: "diff" },
  );

  // Settings
  commands.push({
    id: "setting-sidebar-width",
    label: "Sidebar width",
    category: "setting",
  });
  commands.push({
    id: "setting-panel-width",
    label: `Panel width${infoPanelWidth !== null ? `: ${infoPanelWidth}` : " (auto)"}`,
    category: "setting",
  });

  // The palette edits *global defaults*; per-repo overrides are the settings
  // screen's "This repo" category. Label and action therefore both read the
  // default tier, so what you see is what the keypress changes.
  const repoNow = repoDefaultsView();
  commands.push({
    id: "setting-wtm",
    label: `wtm integration: ${repoNow.wtmIntegration ? "on" : "off"}`,
    category: "setting",
  });
  commands.push({
    id: "setting-claude-command",
    label: "Claude command",
    category: "setting",
  });
  commands.push({
    id: "setting-attach-team",
    label: "Attach a team to a project",
    category: "setting",
  });
  commands.push({
    id: "setting-project-dirs",
    label: "Project directories",
    category: "setting",
  });
  // The palette only lists one-shot setting *commands*; anything with a real
  // editor (the stage/parking multiselects) lives in the settings screen, so
  // the palette needs a way through to it rather than being a dead end.
  commands.push({
    id: "setting-edit-workflow",
    label: "Configure workflow (your stages, statuses, parking, tracker writes)…",
    category: "setting",
  });
  commands.push({
    id: "setting-open-screen",
    label: "All settings…",
    category: "setting",
  });
  commands.push({
    id: "setting-cache-timers",
    label: `Cache timers: ${cfg.cacheTimers !== false ? "on" : "off"}`,
    category: "setting",
  });
  commands.push({
    id: "setting-running-color",
    label: `Running state color: ${currentStateColorName("running")}`,
    category: "setting",
  });
  commands.push({
    id: "setting-waiting-color",
    label: `Waiting state color: ${currentStateColorName("waiting")}`,
    category: "setting",
  });
  commands.push({
    id: "setting-complete-color",
    label: `Complete state color: ${currentStateColorName("complete")}`,
    category: "setting",
  });

  // Adapter settings
  const adaptersCfg = cfg.adapters ?? {};
  const codeHostType = adaptersCfg.codeHost?.type ?? "none";
  const issueTrackerType = adaptersCfg.issueTracker?.type ?? "none";
  commands.push({
    id: "setting-code-host",
    label: `Code host: ${codeHostType}`,
    category: "setting",
  });
  commands.push({
    id: "setting-issue-tracker",
    label: `Issue tracker: ${issueTrackerType}`,
    category: "setting",
  });

  // Issue workflow settings
  const wf = cfg.issueWorkflow;
  commands.push({
    id: "setting-default-branch",
    label: `Default base branch: ${repoNow.defaultBaseBranch}`,
    category: "setting",
  });
  commands.push({
    id: "setting-session-template",
    label: `Session name template: ${repoNow.sessionNameTemplate}`,
    category: "setting",
  });
  commands.push({
    id: "setting-auto-agent",
    label: `Auto-launch agent: ${repoNow.autoLaunchAgent ? "on" : "off"}`,
    category: "setting",
  });

  // Create issue
  if (adapters.issueTracker?.authState === "ok" && cachedTeams.length > 0) {
    commands.push(
      { id: "new-issue", label: "New Issue", category: "issue" },
    );
  }

  // Link commands
  if (adapters.issueTracker?.authState === "ok") {
    commands.push(
      { id: "link-issue", label: "Link issue to session", category: "link" },
      { id: "unlink-issue", label: "Unlink issue from session", category: "link" },
    );
  }
  if (adapters.codeHost?.authState === "ok") {
    commands.push(
      { id: "link-mr", label: "Link MR to session", category: "link" },
      { id: "unlink-mr", label: "Unlink MR from session", category: "link" },
    );
  }

  // Sidebar group / sort / filter — submenus mirroring the Ctrl-a G / s / f cycles.
  const activeGroup = sidebar.getGroupMode();
  const activeSort = sidebar.getSortMode();
  const activeFilter = sidebar.getFilterMode();
  commands.push({
    id: "sidebar-group", label: "Group sessions…", category: "session",
    sublist: GROUP_MODES.map((m) => ({ id: m, label: groupModeLabel(m), current: m === activeGroup })),
  });
  commands.push({
    id: "sidebar-sort", label: "Sort sessions…", category: "session",
    sublist: SORT_MODES.map((m) => ({ id: m, label: sortModeLabel(m), current: m === activeSort })),
  });
  commands.push({
    id: "sidebar-filter", label: "Filter sessions…", category: "session",
    sublist: FILTER_MODES.map((f) => ({ id: f, label: filterModeLabel(f), current: f === activeFilter })),
  });

  return withKeys(commands);
}

function currentStateColorName(state: AgentState): string {
  return configStore.config.stateColors?.[state] ?? DEFAULT_STATE_COLORS[state];
}

function persistStateColor(state: AgentState, name: string): void {
  configStore.set("stateColors", { ...configStore.config.stateColors, [state]: name });
}

// The per-repo settings, described once and rendered into two tiers: the
// global-default rows (writing `repoDefaults`) and the override rows under a
// "This repo" category (writing `repos[key]`). Describing them once is what
// keeps the two tiers from drifting, and is why adding a per-repo setting is
// a one-line change here rather than an edit in two places.
type RepoRowKind = "text" | "boolean" | "multiselect" | "state";

interface RepoRow {
  id: string;
  label: string;
  field: keyof ProjectSettings;
  kind: RepoRowKind;
  group: "workflow" | "transitions";
  /** One sentence for the explain line. Described once, shown in both tiers. */
  describe: string;
}

const REPO_SETTING_ROWS: RepoRow[] = [
  { id: "default-branch", label: "Default base branch", field: "defaultBaseBranch", kind: "text", group: "workflow",
    describe: "The branch a new worktree is cut from." },
  { id: "session-template", label: "Session name template", field: "sessionNameTemplate", kind: "text", group: "workflow",
    describe: "Names the session, the branch and the worktree directory. {identifier} is the ticket's id." },
  { id: "agent-command", label: "Agent command", field: "agentCommand", kind: "text", group: "workflow",
    describe: "What runs in a new session's first pane when an agent is launched for you." },
  { id: "wtm", label: "wtm integration", field: "wtmIntegration", kind: "boolean", group: "workflow",
    describe: "On uses `wtm create`, which manages the bare repo. Off uses plain `git worktree add`." },
  { id: "auto-agent", label: "Auto-launch agent", field: "autoLaunchAgent", kind: "boolean", group: "workflow",
    describe: "Whether starting work on an issue also starts the agent, or leaves you a shell." },

  { id: "on-start", label: "On session start", field: "onSessionStartState", kind: "state", group: "transitions",
    describe: "The status to move an issue to when you start work on it. Never writes until you name one." },
  { id: "on-mr-open", label: "On MR opened", field: "onMrOpenState", kind: "state", group: "transitions",
    describe: "The status to move an issue to when its merge request opens." },
  { id: "on-mr-merged", label: "On MR merged", field: "onMrMergedState", kind: "state", group: "transitions",
    describe: "The status to move an issue to when its merge request merges." },
];

/** Sentinel option meaning "leave the tracker alone on this event". */
const NEVER_OPTION = "(never)";

/**
 * Where a tier reads its effective value from and where it writes it back to.
 * The two tiers differ only in these four functions, so every row kind is
 * implemented once.
 */
interface RepoTier {
  idPrefix: string;
  read: (field: keyof ProjectSettings) => unknown;
  write: (field: keyof ProjectSettings, value: unknown) => void;
  scope?: (field: keyof ProjectSettings) => "inherited" | "override";
  clear?: (field: keyof ProjectSettings) => void;
}

function buildRepoRows(group: RepoRow["group"], tier: RepoTier): SettingDef[] {
  return REPO_SETTING_ROWS.filter((r) => r.group === group).map((row) => {
    const shown = (): string => {
      const v = tier.read(row.field);
      if (typeof v === "boolean") return v ? "on" : "off";
      if (Array.isArray(v)) return v.length ? v.join(", ") : "none";
      if (v === null || v === undefined) return NEVER_OPTION;
      return String(v);
    };
    const base: SettingDef = {
      id: `${tier.idPrefix}${row.id}`,
      label: row.label,
      type: row.kind === "state" ? "list" : row.kind,
      getValue: shown,
      describe: () => row.describe,
      ...(tier.scope ? { getScope: () => tier.scope!(row.field) } : {}),
      ...(tier.clear ? { onClearOverride: () => tier.clear!(row.field) } : {}),
    };

    switch (row.kind) {
      case "boolean":
        return { ...base, onToggle: () => tier.write(row.field, shown() !== "on") };
      case "text":
        return { ...base, onTextCommit: (v: string) => tier.write(row.field, v) };
      case "multiselect":
        return {
          ...base,
          getOptions: workflowStateOptions,
          getSelected: () => (tier.read(row.field) as string[] | undefined) ?? [],
          onToggleOption: (id: string) => {
            const cur = ((tier.read(row.field) as string[] | undefined) ?? []).slice();
            const at = cur.findIndex((n) => n.toLowerCase() === id.toLowerCase());
            if (at >= 0) cur.splice(at, 1); else cur.push(id);
            tier.write(row.field, cur);
          },
        };
      case "state":
        return {
          ...base,
          options: [NEVER_OPTION, ...cachedWorkflowStates.map((s) => s.name)],
          onOptionSelect: (v: string) => tier.write(row.field, v === NEVER_OPTION ? null : v),
        };
    }
  });
}

/** Global-default rows — these write to `repoDefaults`. */
function repoDefaultTier(): RepoTier {
  return {
    idPrefix: "",
    read: (field) => configStore.config.projectDefaults?.[field] ?? PROJECT_SETTING_DEFAULTS[field],
    write: (field, value) => configStore.setProjectDefault(field, value as never),
  };
}

function repoDefaultSettings(group: RepoRow["group"] = "workflow"): SettingDef[] {
  return buildRepoRows(group, repoDefaultTier());
}

/**
 * Override rows for the repo the active session lives in. Absent entirely when
 * there is no repo-backed session — an override category with nothing to
 * override would just be a second, confusing copy of the defaults.
 */
/**
 * One category per configured Project.
 *
 * Deliberately categories on the settings screen rather than a fifth full-area
 * surface. The screen already has `/` search, explain lines, provenance markers
 * and the shared row dialect; a separate screen would be a second copy of all
 * of it, and the workflow screen is the precedent for how much that costs.
 *
 * Health is stated on the header row rather than left to be discovered at
 * provisioning time: a Project whose directory has gone says so here, and one
 * whose team never resolved says that too — both are silent failures otherwise.
 */
/** Every route pointing at this Project, as removable entries. */
function routesToProject(projectId: string): Array<{ kind: "issue" | "linearProject"; key: string }> {
  const routes = configStore.config.routes ?? {};
  const out: Array<{ kind: "issue" | "linearProject"; key: string }> = [];
  for (const [key, id] of Object.entries(routes.issue ?? {})) {
    if (id === projectId) out.push({ kind: "issue", key });
  }
  for (const [key, id] of Object.entries(routes.linearProject ?? {})) {
    if (id === projectId) out.push({ kind: "linearProject", key });
  }
  return out;
}

/**
 * Review and remove the routes pointing at a Project.
 *
 * Names each by what a human would recognise — the issue identifier or the
 * Linear project name — rather than the id it is keyed on, which is what the
 * user would actually have to match it against.
 */
function openRouteReview(project: ProjectConfig): void {
  const entries = routesToProject(project.id);
  if (entries.length === 0) {
    showToast(`${project.title}: no remembered routes`);
    return;
  }
  const issues = pollCoordinator.getGlobalIssues();
  const label = (e: { kind: "issue" | "linearProject"; key: string }): string => {
    if (e.kind === "issue") {
      const found = issues.find((i) => i.id === e.key);
      return `Issue ${found?.identifier ?? e.key}`;
    }
    const named = issues.find((i) => i.linearProjectId === e.key)?.project;
    return `Linear project ${named ?? e.key}`;
  };
  const picker = new ListModal({
    header: `Remove a route to ${project.title}?`,
    items: entries.map((e, i) => ({ id: String(i), label: label(e) })),
  });
  picker.open();
  openModal(picker, (value) => {
    const at = Number((value as ListItem | undefined)?.id ?? -1);
    const entry = entries[at];
    if (!entry) return;
    configStore.clearRoute(entry.kind, entry.key);
    showToast(`Forgot ${label(entry)}`);
  });
}

function projectCategories(): SettingsCategory[] {
  const all = configStore.config.projects ?? [];
  const live = all.filter((p) => p.deletedAt === undefined);
  if (live.length === 0) return [];

  return live.map((project) => {
    // Read once per category build, not inside the closures: describe() and
    // getNote() run per frame per visible row, and a stat on the render path is
    // the stall gitOutput exists to avoid.
    const dirExists = existsSync(project.dir);
    const tier: RepoTier = {
      idPrefix: `project-${project.id}-`,
      read: (field) => repoSettingsFor(project.dir, project.id)[field as keyof ResolvedProjectSettings],
      write: (field, value) => configStore.setProjectSetting(project.id, field, value as never),
      scope: (field) => projectSettingScope(project, field, configStore.config.projectDefaults),
      clear: (field) => configStore.clearProjectSetting(project.id, field),
    };
    return {
      // Through projectLabel, not project.title: two Projects on one repo is
      // the intended shape (a monorepo serving two teams), and both migrate
      // titled from the same directory basename — so the bare title rendered
      // two identical headers with nothing to tell them apart.
      label: `Project · ${projectLabel(project, live, (id) => cachedTeams.find((t) => t.id === id)?.name ?? null)}`,
      collapsed: true,
      settings: [
        {
          // Routes are written as a side effect of answering a question at
          // Start, so a rule can exist that the user does not remember making.
          // The spec requires it be inspectable and deletable; without this
          // clearRoute had no callers and a wrong answer was permanent.
          id: `project-${project.id}-routes`,
          label: "Remembered routes",
          type: "action" as const,
          getValue: () => {
            const n = routesToProject(project.id).length;
            return n === 0 ? "none" : `${n}`;
          },
          describe: () => "Answers you gave when an issue could have gone to more than one project. Enter to review and remove.",
          onActivate: () => openRouteReview(project),
        },
        {
          id: `project-${project.id}-status`,
          label: "Repository",
          type: "text" as const,
          getValue: () => project.dir.replace(homedir(), "~"),
          describe: () => dirExists
            ? "Where worktree creation runs for this project."
            : "This directory no longer exists — starting work here will fail.",
          getNote: () => (dirExists ? null : "missing"),
        },
        {
          id: `project-${project.id}-team`,
          label: "Tracker team",
          type: "text" as const,
          getValue: () =>
            project.teamId
              ? (cachedTeams.find((t) => t.id === project.teamId)?.name ?? project.teamId)
              : project.legacyTeamName
                ? `${project.legacyTeamName} (unresolved)`
                : "none",
          describe: () => "Issues from this team route to this project. Without it, starting work from an issue does nothing.",
        },
        ...buildRepoRows("workflow", tier),
        {
          id: `project-${project.id}-delete`,
          label: "Remove this project",
          type: "action" as const,
          getValue: () => "",
          describe: () => "Marks it removed. Sessions still stamped with it report an orphaned project rather than being re-routed.",
          onActivate: () => {
            configStore.deleteProject(project.id);
            settingsScreen.updateCategories(projectCategories());
            showToast(`Removed project ${project.title}`);
          },
        },
      ],
    };
  });
}

function currentRepoCategory(): SettingsCategory[] {
  const name = currentSessions.find((s) => s.id === currentSessionId)?.name;
  const dir = name ? sessionDir(name) : null;
  if (!dir) return [];
  const key = repoFacts.get(dir).key;
  if (!key) return [];

  // The Project, not the repo key. `repos[key]` no longer exists after the
  // migration, so a tier reading it would show and write nothing.
  const project = projectForCurrentSession();
  if (!project) return [];
  const label = project.title;
  const tier: RepoTier = {
    idPrefix: "project-",
    read: (field) => repoSettingsFor(dir, project.id)[field as keyof ResolvedProjectSettings],
    write: (field, value) => configStore.setProjectSetting(project.id, field, value as never),
    scope: (field) => projectSettingScope(project, field, configStore.config.projectDefaults),
    clear: (field) => configStore.clearProjectSetting(project.id, field),
  };

  // Transitions are not here: they moved onto the workflow screen, which shows
  // the effective value for this repo and switches tier with `g`. Listing them
  // in both places is how the chain came to be split across four categories.
  return [{
    label: `This repo · ${label}`,
    collapsed: false,
    settings: buildRepoRows("workflow", tier),
  }];
}

/** What `userTmuxConfig` says right now — re-read per render, so an edit shows. */
function liveUserTmuxConfig() {
  return resolveUserTmuxConfig(
    demoCtx ? false : configStore.config.userTmuxConfig,
    { home: homedir(), xdgConfigHome: process.env.XDG_CONFIG_HOME },
    existsSync,
  );
}

/**
 * The disclosure that keeps that row from being a control that visibly does
 * nothing: tmux reads `-f` only when it *starts* a server, so a change here
 * cannot reach the one already running.
 *
 * Compared against what *this process* resolved at boot rather than against the
 * server's stamp, which this process has already overwritten. The gap that
 * leaves — attaching to a server some other jmux started — is covered by the
 * startup modal, and returns null here rather than being guessed at.
 */
function userTmuxConfigRestartNote(): string | null {
  if (demoCtx) return null;
  return userTmuxConfigPath(liveUserTmuxConfig()) === userTmuxConfPath ? null : "restart to apply";
}

/**
 * What the row says after its value: the organization when connected, the
 * reason when not.
 *
 * Replaces `adapterRestartNote`. That existed because changing an adapter wrote
 * config that did nothing until relaunch; swapAdapters applies it immediately,
 * so the concept is gone. The note now reports something the user cannot
 * otherwise see — "connected" used to be a claim about a string existing.
 */
function adapterConnectionNote(
  adapter: { authState: string; authHint: string; identity: { organization: string | null } | null } | null,
): string | null {
  if (demoCtx || !adapter) return null;
  switch (adapter.authState) {
    case "ok": return adapter.identity?.organization ?? "connected";
    case "unreachable": return "unreachable";
    case "failed": return `not connected — check ${adapter.authHint}`;
    default: return null;
  }
}

/**
 * The environment variables each code host consults, read off the adapters
 * rather than restated here — a second copy is free to name a variable the
 * adapter does not actually look at, which is a settings row confidently
 * sending somebody to export the wrong thing.
 */
const CODE_HOST_ENV_NAMES: Record<string, readonly string[]> = {
  gitlab: GITLAB_ENV_NAMES,
  github: GITHUB_ENV_NAMES,
};

/** What the code-host token row displays, and the disclosure beside it. */
function codeHostCredential(): { value: string; note: string | null } {
  const type = configStore.config.adapters?.codeHost?.type;
  if (!type) return { value: "no code host", note: null };
  return describeCredential(resolveCredential(type, CODE_HOST_ENV_NAMES[type] ?? []));
}

/**
 * Verify a candidate code-host token against the code host alone.
 *
 * Deliberately **not** `swapAdapters`, which the tracker's own credential flow
 * uses: that authenticates both slots and refuses the whole swap if either
 * fails, so a broken tracker would reject a perfectly good GitLab token and
 * blame GitLab for it. The two adapters are independent everywhere else and a
 * credential check is the last place to couple them.
 *
 * The coupling still exists in `swapAdapters` itself, so publishing can be
 * refused for a reason that has nothing to do with this token — see the caller,
 * which says so rather than leaving a saved credential looking inert.
 */
async function verifyCodeHostToken(type: string): Promise<boolean> {
  const candidate = createAdapters({
    codeHost: { ...configStore.config.adapters?.codeHost, type },
  });
  if (!candidate.codeHost) return false;
  await candidate.codeHost.authenticate();
  return candidate.codeHost.authState === "ok";
}

/**
 * Store a code-host token in jmux itself.
 *
 * The code host could previously only read a token out of the ambient
 * environment or scrape one from `glab` / `gh`, so whether the MR tabs appeared
 * depended on which shell happened to launch jmux — and when it didn't, the
 * tabs simply weren't there. The tracker has had the durable answer since the
 * setup wizard shipped; this is the same one function, given the code host's
 * slot to write.
 */
function promptForCodeHostToken(): void {
  const type = configStore.config.adapters?.codeHost?.type;
  if (!type) {
    // Nothing may advertise an action it cannot perform: with no code host
    // chosen there is no adapter type to key a credential on.
    showToast("Choose a code host first — the row above");
    return;
  }
  const modal = new InputModal({
    header: `Paste your ${type} token`,
    subheader: "Checked before it is saved. Stored in ~/.config/jmux/credentials.json, mode 0600.",
    requiredHint: "Paste a token, or press esc to leave it unchanged.",
    secret: true,
  });
  modal.open();
  openModal(modal, async (value) => {
    const token = String(value ?? "").trim();
    if (!token) return;
    const result = await applyAdapterCredential({
      type,
      token,
      readCredential: (t) => readCredentials()[t] ?? null,
      writeCredential: (t, v) => writeCredential(t, v),
      persistType: (t) => configStore.setAdapter("codeHost", { type: t }),
      verify: () => verifyCodeHostToken(type),
    });
    if (!result.ok) {
      showToast(`${type}: that token was rejected — the previous one is unchanged`);
      return;
    }
    // Verified against the code host alone, so publishing it can still be
    // refused over the *other* adapter. Saying so beats a stored token that
    // works and a sidebar that goes on looking exactly as it did.
    if (!(await swapAdapters(configStore.config.adapters ?? {}))) {
      showToast(`${type} token saved — takes effect on restart`);
    }
    scheduleRender();
  });
}

// --- Session title settings ---
//
// The last hand-written naming command, so the ◂ ▸ ladder can step past
// `custom` and come back to it. Without this the rung disappears the moment
// you leave it — the ladder rebuilding itself out from under the key — and a
// command the user typed by hand would be gone with one stray press.
let lastCustomTitleCommand: string[] | undefined =
  presetForCommand(configStore.config.sessionTitle?.command) === TITLE_CUSTOM
    ? configStore.config.sessionTitle?.command
    : undefined;

function titleCommand(): string[] | undefined {
  return configStore.config.sessionTitle?.command;
}

/**
 * Write the naming command and hot-apply it.
 *
 * `command` unset is the entire off state — there is no second boolean that
 * could disagree with it — so turning titling off deletes the key rather than
 * storing a falsy one. The generator is rebuilt and the capture gate follows,
 * exactly as the config watcher would, so the change lands on this keypress
 * instead of the next file event.
 */
function setTitleCommand(command: string[] | undefined): void {
  if (command && presetForCommand(command) === TITLE_CUSTOM) lastCustomTitleCommand = command;
  // The last result belonged to the *old* command. Keeping it would leave the
  // row asserting an answer that command never produced — the stale-caveat
  // failure SettingDef.getNote's own contract exists to prevent.
  titleTestResult = null;
  const rest = { ...configStore.config.sessionTitle };
  if (command) rest.command = command;
  else delete rest.command;
  if (Object.keys(rest).length > 0) configStore.set("sessionTitle", rest);
  else configStore.delete("sessionTitle");
  titleGenerator = makeTitleGenerator();
  control.sendCommand(titleCaptureCommand()).catch(() => {});
}

function titleSettings(): SettingDef[] {
  return [
    {
      // One row does both jobs, because "type the argv" *is* how a custom
      // command is authored — the same thing Enter means on every other row.
      // A separate "custom…" picker entry would have needed a second row to
      // hold the value, and two rows that can disagree about one setting.
      id: "title-command", label: "Naming command", type: "text" as const,
      getValue: () => {
        const command = titleCommand();
        const preset = presetForCommand(command);
        return preset === TITLE_CUSTOM ? formatTitleCommand(command) : preset;
      },
      getEditValue: () => formatTitleCommand(titleCommand()),
      describe: () => {
        const preset = presetForCommand(titleCommand());
        if (preset === TITLE_OFF) {
          return "Sessions keep their own names. ◂ ▸ for a ready-made command, or ↵ to type one.";
        }
        const hit = TITLE_PRESETS.find((p) => p.id === preset);
        return hit
          ? `${hit.note} ↵ to edit the arguments.`
          : "Your own command: the prompt arrives on stdin, the title is read from stdout.";
      },
      onStep: (delta: number) => {
        // The memo, not the current command, so `custom` stays on the ladder
        // after you step off it.
        const options = titlePresetOptions(lastCustomTitleCommand ?? titleCommand());
        const at = options.indexOf(presetForCommand(titleCommand()));
        const from = at >= 0 ? at : 0;
        const next = options[((from + delta) % options.length + options.length) % options.length];
        setTitleCommand(next === TITLE_CUSTOM ? lastCustomTitleCommand : commandForPreset(next));
      },
      onTextCommit: (v: string) => {
        const argv = parseTitleCommand(v);
        // A command that isn't on PATH fails as ENOENT inside the silent-failure
        // rule, so the row would look configured and never name anything. This
        // is the one moment the user is here to be told.
        if (argv && Bun.which(argv[0]) === null) return `${argv[0]} is not on PATH`;
        setTitleCommand(argv);
        return null;
      },
    },
    numberSetting({
      id: "title-max-chars", label: "Title length",
      // The bounds resolveTitleConfig actually clamps to, read from it rather
      // than retyped — a row offering a range the validator then enforced
      // differently would be the same trap as buildTitlePrompt reading raw
      // config instead of the clamped budget.
      spec: { min: MAX_CHARS_MIN, max: MAX_CHARS_MAX, unit: "chars" },
      read: () => configStore.config.sessionTitle?.maxChars ?? MAX_CHARS_DEFAULT,
      write: (v) => {
        if (typeof v !== "number") return;
        // The generator is rebuilt from the staged value, so the budget in the
        // prompt tracks the row on every press rather than on the write.
        stepConfig("sessionTitle", { ...configStore.config.sessionTitle, maxChars: v },
          () => { titleGenerator = makeTitleGenerator(); });
      },
      describe: () => "The budget stated in the prompt and the cap applied to the reply. The sidebar shows about 20.",
    }),
    {
      // The row that makes the other two honest. An *automatic* naming failure
      // is silent by design — requestSessionTitles runs on every poll, and one
      // unreachable command would otherwise report itself forever — so a
      // hand-written command that returns a preamble, ANSI colour or nothing
      // has no other way to announce itself. An explicit test is an explicit
      // request, so it answers.
      id: "title-test", label: "Test naming command", type: "action" as const,
      getValue: () => titleTestResult ?? (titleCommand() ? "↵ to run" : "nothing configured"),
      describe: () => "Runs the command above on a sample session and shows the name it produces.",
      onActivate: () => { void runTitleTest(); },
    },
  ];
}

/** The last test's outcome, shown on the row until another one runs. */
let titleTestResult: string | null = null;

/**
 * Bounded like the generator's own calls, and for the same reason the runner
 * kills its subprocess: a wedged agent CLI must not leave the row saying
 * "running…" for the life of the process.
 */
const TITLE_TEST_TIMEOUT_MS = 60_000;

/** Doubles as the in-flight flag, so the row and the guard cannot disagree. */
const TITLE_TEST_RUNNING = "running…";

const TITLE_TEST_PROMPT = buildTitlePrompt(
  {
    kind: "git",
    repo: "jmux",
    branch: "feat/settings-stepper",
    commits: ["make the settings editor steppable", "one spec for every numeric row"],
  },
  MAX_CHARS_DEFAULT,
);

/**
 * Run the configured naming command once and report what came back.
 *
 * Reports through parseTitle rather than raw stdout, so what the user reads is
 * what would actually be stored — a command whose output survives the escape
 * strip only as an empty string says so, which is the answer the row would
 * have acted on.
 */
async function runTitleTest(): Promise<void> {
  // One at a time. This spawns an agent CLI measured at 6-12s, and nothing
  // else stops a held Enter forking one process per press — the reason
  // TitleGenerator carries a concurrency cap in the first place.
  if (titleTestResult === TITLE_TEST_RUNNING) return;
  const command = titleCommand();
  if (!command) {
    showToast("No naming command configured — set one on the row above");
    return;
  }
  // It spawns an agent CLI, measured at 6-12s. A control that looks inert for
  // ten seconds is the problem this screen exists to fix.
  titleTestResult = TITLE_TEST_RUNNING;
  scheduleRender();
  try {
    const maxChars = titleGenerator?.maxChars() ?? MAX_CHARS_DEFAULT;
    const raw = await spawnTitleRunner(command, TITLE_TEST_PROMPT, TITLE_TEST_TIMEOUT_MS);
    const title = parseTitle(raw, maxChars);
    titleTestResult = title ?? "returned nothing usable";
    showToast(title ? `Naming command returned: ${title}` : "Naming command returned nothing usable");
    if (!title) logError("jmux", `title test produced no usable name from: ${raw.slice(0, 400)}`);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    titleTestResult = "failed";
    showToast(`Naming command failed — ${reason}`);
    logError("jmux", `title test failed: ${reason}`);
  }
  scheduleRender();
}

function buildSettingsCategories(): SettingsCategory[] {
  const wf = () => configStore.config.issueWorkflow;
  const adapterCfg = () => configStore.config.adapters;

  return [
    {
      label: "Display",
      collapsed: false,
      settings: [
        numberSetting({
          id: "sidebar-width", label: "Sidebar width", spec: SIDEBAR_WIDTH_SPEC,
          read: () => sidebarWidth,
          write: applySidebarWidth,
          describe: () => "How many columns the session list occupies. Drag its right edge for the same result.",
        }),
        numberSetting({
          id: "panel-width", label: "Panel width", spec: PANEL_WIDTH_SPEC,
          read: () => infoPanelWidth,
          write: applyPanelWidth,
          describe: () => "How wide the issue panel opens. auto splits the remaining space with the terminal.",
        }),
        {
          id: "cache-timers", label: "Cache timers", type: "boolean" as const,
          describe: () => "Show how long each agent's prompt cache has been warm, beside its state.",
          getValue: () => cacheTimersEnabled ? "on" : "off",
          onToggle: () => {
            cacheTimersEnabled = !cacheTimersEnabled;
            sidebar.cacheTimersEnabled = cacheTimersEnabled;
            configStore.set("cacheTimers", cacheTimersEnabled);
          },
        },
        {
          id: "inline-images", label: "Inline images in issue previews", type: "boolean" as const,
          // The value discloses *why* it reads the way it does. A plain on/off
          // here would let the row claim "on" on a terminal that cannot draw a
          // pixel, which is the same trap as a per-stage toggle under a master
          // switch that's off: a preference reported as in effect when it isn't.
          getValue: () => {
            const forced = configStore.config.images?.enabled;
            if (forced === false) return "off";
            if (forced === true) return imagesSupported === false ? "on (terminal can't draw)" : "on";
            if (imagesSupported === true) return "on";
            if (imagesSupported === false) return "off (terminal can't draw)";
            return "off (detecting…)";
          },
          onToggle: () => {
            configStore.set("images", { ...configStore.config.images, enabled: !imagesOn() });
            applyImageSupport();
          },
        },
        numberSetting({
          id: "image-max-rows", label: "Max image height", spec: { min: 1, max: 60, unit: "rows" },
          read: () => configStore.config.images?.maxRows ?? DEFAULT_IMAGE_MAX_ROWS,
          write: (v) => {
            if (typeof v !== "number") return;
            stepConfig("images", { ...configStore.config.images, maxRows: v }, scheduleRender);
          },
          describe: () => "The tallest an inline image is drawn in an issue preview. Wider images scale to fit.",
        }),
        {
          // Not an auto-pin switch any more: derived membership IS the
          // baseline, so there is nothing to turn on. This pattern decides
          // which panes are worth *electing* as a session's face when no agent
          // integration has declared a kind.
          id: "agent-pane-regex",
          describe: () => "Case-insensitive regex over a pane's command, for agents that declare no kind of their own.",
          label: "Agent command match (regex)",
          type: "text" as const,
          getValue: () => agentPaneRegex,
          onTextCommit: (v) => {
            agentPaneRegex = v;
            configStore.set("agentPaneCommandRegex", v);
            glassView?.setAgentPaneRegex(v);
            invalidateGrid();
          },
        },
        {
          id: "running-color", label: "Running state color", type: "list" as const,
          describe: () => "Indicator colour while an agent is working. \"neutral\" lets the row recede instead.",
          getValue: () => currentStateColorName("running"),
          options: [...STATE_COLOR_NAMES],
          onOptionSelect: (v) => persistStateColor("running", v),
        },
        {
          id: "waiting-color", label: "Waiting state color", type: "list" as const,
          describe: () => "Indicator colour while an agent needs you. \"neutral\" lets the row recede instead.",
          getValue: () => currentStateColorName("waiting"),
          options: [...STATE_COLOR_NAMES],
          onOptionSelect: (v) => persistStateColor("waiting", v),
        },
        {
          id: "complete-color", label: "Complete state color", type: "list" as const,
          describe: () => "Indicator colour once an agent has finished. \"neutral\" lets the row recede instead.",
          getValue: () => currentStateColorName("complete"),
          options: [...STATE_COLOR_NAMES],
          onOptionSelect: (v) => persistStateColor("complete", v),
        },
      ],
    },
    // Its own category rather than a row in Display, because discoverability is
    // the only reason this row exists at all — the setting is a once-per-machine
    // decision that could have lived in config.json alone. A user whose tmux
    // config is bleeding chrome into the jmux UI scans for "tmux"; they do not
    // scan the gap between "Max image height" and "Auto-pin agent panes".
    {
      label: "tmux",
      collapsed: false,
      settings: [
        {
          id: "user-tmux-config",
          label: "Source tmux config",
          type: "text" as const,
          // Modelled on the `panel-width` row's `auto`, not on a boolean: a
          // boolean cannot express a path, and toggling off then on would
          // silently destroy a configured one. The value discloses *why* it
          // reads as it does — the construction the `inline-images` row uses —
          // so the row can never claim a config is in force on a machine that
          // has none.
          getValue: () => formatUserTmuxConfig(liveUserTmuxConfig(), homedir()),
          getEditValue: () => editableUserTmuxConfig(configStore.config.userTmuxConfig),
          getNote: userTmuxConfigRestartNote,
          // The explain line exists now (it did not when this row was written),
          // so the accepted forms are stated where the user is looking rather
          // than only in docs/configuration.md. A bare text box for a setting
          // whose two common answers are words is the wrong control.
          describe: () => "◂ ▸ switches between auto-detect and none. Enter to type a path instead.",
          // ◂ ▸ walks the two answers almost everyone wants; Enter still takes a
          // path, so the escape hatch costs nothing and the common case costs
          // one keypress. Same construction as the ghost-cap row.
          onStep: (delta: number) => {
            const current = configStore.config.userTmuxConfig;
            // Only two rungs: a path is a destination you type, not one you
            // step onto, and cycling through it would be a value nobody chose.
            const next = current === false ? undefined : false;
            void delta;
            if (next === undefined) configStore.delete("userTmuxConfig");
            else configStore.set("userTmuxConfig", next);
          },
          onTextCommit: (v) => {
            const parsed = parseUserTmuxConfig(v);
            if (parsed === undefined) configStore.delete("userTmuxConfig");
            else configStore.set("userTmuxConfig", parsed);
            return null;
          },
        },
      ],
    },
    {
      label: "Integrations",
      collapsed: false,
      settings: [
        {
          id: "agent-screen-detection", label: "Detect agent state from pane text", type: "boolean" as const,
          getValue: () => configStore.config.agentScreenDetection ? "on" : "off",
          describe: () => "Last resort for agents with no hook integration. Off by default: a screen guess can be confidently wrong where a hook cannot.",
          onToggle: () => {
            configStore.set("agentScreenDetection", !configStore.config.agentScreenDetection);
          },
        },
        {
          id: "code-host", label: "Code host", type: "list" as const,
          describe: () => "Where merge requests come from. Drives the MR badge and the MR-open and MR-merged transitions.",
          getValue: () => adapterCfg()?.codeHost?.type ?? "none",
          options: ["gitlab", "github", "none"],
          onOptionSelect: (v) => {
            configStore.setAdapter("codeHost", v === "none" ? null : { type: v });
            void swapAdapters(configStore.config.adapters ?? {});
          },
          getNote: () => adapterConnectionNote(adapters.codeHost),
        },
        {
          id: "code-host-token", label: "Code host token", type: "action" as const,
          describe: () =>
            "Stored in jmux at ~/.config/jmux/credentials.json, mode 0600, and preferred over the environment. Without one the token has to come from the shell jmux was launched from, or from glab / gh.",
          getValue: () => codeHostCredential().value,
          getNote: () => codeHostCredential().note,
          onActivate: () => promptForCodeHostToken(),
        },
        {
          // Only the trackers `createAdapters` can actually build. GitHub is a
          // code host here and nothing more — offering it as a tracker wrote a
          // type into config that resolved to no adapter, so every issue tab
          // silently vanished with no error anywhere the user could see it.
          id: "issue-tracker", label: "Issue tracker", type: "list" as const,
          describe: () => "Where issues come from. With none configured the queues, ghosts and stage bands have nothing to show.",
          getValue: () => adapterCfg()?.issueTracker?.type ?? "none",
          options: ["linear", "none"],
          onOptionSelect: (v) => {
            configStore.setAdapter("issueTracker", v === "none" ? null : { type: v });
            void swapAdapters(configStore.config.adapters ?? {});
          },
          getNote: () => adapterConnectionNote(adapters.issueTracker),
        },
      ],
    },
    {
      // "Repo" and "Project" were two headers for one idea, sitting above N
      // more headers per Project — three overlapping ways to say the same
      // thing. This is the tier every Project inherits from, so it says so,
      // and where the scan for new ones happens lives with it.
      label: "Project defaults",
      collapsed: false,
      settings: [
        {
          // One row rather than N inline categories, the precedent
          // "Configure workflow…" already sets: a screen of settings should not
          // grow a header per Project, and the per-Project rows are the same
          // fields as the defaults above them — read in a different tier.
          id: "open-projects", label: "Projects…", type: "action" as const,
          getValue: () => {
            const live = (configStore.config.projects ?? []).filter((p) => p.deletedAt === undefined);
            if (live.length === 0) return "none yet";
            const unattached = live.filter((p) => p.teamId === undefined).length;
            return unattached > 0
              ? `${live.length} · ${unattached} without a team`
              : `${live.length} configured`;
          },
          describe: () => "One repo and at most one tracker team each. Enter to open.",
          onActivate: () => openProjectsScreen(),
        },
        ...repoDefaultSettings(),
        {
          id: "project-dirs", label: "Project directories", type: "text" as const,
          describe: () => "Comma-separated. Where Ctrl-a n looks for repos, and where adding a project scans.",
          getValue: () => {
            const dirs = configStore.config.projectDirs ?? [];
            return dirs.length > 0 ? dirs.join(", ") : "auto-detect";
          },
          onTextCommit: (v) => {
            const newDirs = v.split(",").map((s: string) => s.trim()).filter(Boolean);
            configStore.set("projectDirs", newDirs);
          },
        },
      ],
    },
    {
      // Not an "Advanced" bucket: these differ in kind — a naming subprocess, a
      // diff viewer, browser resource use — and filing them together by how
      // rarely they are touched is a junk drawer. Collapsed, because most
      // people never need them; findable, because `/` searches every category.
      label: "Session titles",
      collapsed: true,
      settings: titleSettings(),
    },
    {
      label: "Diff panel",
      collapsed: true,
      settings: [
        {
          id: "diff-watch", label: "Follow the working tree", type: "boolean" as const,
          getValue: () => configStore.config.diffPanel?.watch !== false ? "on" : "off",
          describe: () => "Launches hunk with --watch so the panel follows edits instead of being a snapshot from when it opened.",
          onToggle: () => configStore.set("diffPanel", {
            ...configStore.config.diffPanel,
            watch: configStore.config.diffPanel?.watch === false,
          }),
        },
        {
          id: "diff-control-plane", label: "Diff stats and review notes", type: "boolean" as const,
          getValue: () => configStore.config.diffPanel?.controlPlane !== false ? "on" : "off",
          describe: () => "Talks to hunk's session daemon. Off falls back to exactly the behaviour jmux had before the daemon existed.",
          onToggle: () => configStore.set("diffPanel", {
            ...configStore.config.diffPanel,
            controlPlane: configStore.config.diffPanel?.controlPlane === false,
          }),
        },
        {
          id: "diff-clear-notes", label: "Clear notes once sent", type: "boolean" as const,
          getValue: () => configStore.config.diffPanel?.clearNotesOnSend ? "on" : "off",
          describe: () => "Keeps the note badge meaning \"written but not yet sent\". Off keeps them as a record, and every send re-sends everything.",
          onToggle: () => configStore.set("diffPanel", {
            ...configStore.config.diffPanel,
            clearNotesOnSend: !configStore.config.diffPanel?.clearNotesOnSend,
          }),
        },
      ],
    },
    {
      label: "Browser panes",
      collapsed: true,
      settings: [
        {
          id: "browser-isolate", label: "One daemon per pane", type: "boolean" as const,
          getValue: () => configStore.config.browser?.isolate !== false ? "on" : "off",
          describe: () => "Off makes every browser pane share one daemon, which makes them all draw the same page.",
          onToggle: () => configStore.set("browser", {
            ...configStore.config.browser,
            isolate: configStore.config.browser?.isolate === false,
          }),
        },
        {
          id: "browser-pane-size", label: "Pane size", type: "text" as const,
          getValue: () => String(configStore.config.browser?.paneSize ?? DEFAULT_BROWSER_PANE_SIZE),
          describe: () => "Fraction of the current pane a browser pane takes. 0.2–0.95.",
          onTextCommit: (v: string) => {
            const n = parseFloat(v);
            if (isNaN(n) || n < 0.2 || n > 0.95) return "must be between 0.2 and 0.95";
            configStore.set("browser", { ...configStore.config.browser, paneSize: n });
            return null;
          },
        },
        {
          id: "browser-display-scale", label: "Display scale", type: "text" as const,
          getValue: () => String(configStore.config.browser?.displayScale ?? "auto"),
          describe: () => "Chooses which layout a page picks. \"auto\" follows the terminal.",
          onTextCommit: (v: string) => {
            if (v.trim() === "auto" || v.trim() === "") {
              configStore.set("browser", { ...configStore.config.browser, displayScale: "auto" });
              return null;
            }
            const n = parseFloat(v);
            if (isNaN(n) || n <= 0) return "a positive number, or \"auto\"";
            configStore.set("browser", { ...configStore.config.browser, displayScale: n });
            return null;
          },
        },
        {
          id: "browser-fps", label: "Frame rate", type: "text" as const,
          getValue: () => String(configStore.config.browser?.fps ?? "auto"),
          describe: () => "Frames per second a browser pane redraws at. \"auto\" lets jmux choose.",
          onTextCommit: (v: string) => {
            if (v.trim() === "auto" || v.trim() === "") {
              configStore.set("browser", { ...configStore.config.browser, fps: "auto" });
              return null;
            }
            const n = parseInt(v, 10);
            if (isNaN(n) || n < 1 || n > 120) return "1–120, or \"auto\"";
            configStore.set("browser", { ...configStore.config.browser, fps: n });
            return null;
          },
        },
      ],
    },
    {
      // One row, because the whole chain — tabs, which statuses land in each,
      // what they mean, and everything that keys off that (parking, up next,
      // tracker writes) — lives on one screen now. Splitting it across four
      // settings categories and a modal stack is what made it confusing.
      label: "Workflow",
      collapsed: false,
      settings: [
        {
          id: "edit-workflow", label: "Configure workflow…", type: "action" as const,
          getValue: () => {
            const tabs = panelViews.filter((v) => v.source === "issues");
            const mapped = tabs.reduce((n, v) => n + (v.states ?? []).length, 0);
            const free = cachedWorkflowStates.filter(
              (st) => !tabs.some((v) => (v.states ?? []).some(
                (x) => x.trim().toLowerCase() === st.name.trim().toLowerCase()))).length;
            const parks = parkedStates().length;
            const tail = parks > 0 ? `${parks} park` : "nothing parks";
            return free > 0 ? `${free} statuses unmapped · ${tail}` : `${mapped} statuses · ${tail}`;
          },
          // The settings screen consumes every keystroke while it is open, so a
          // surface opened from here has to take routing over rather than
          // layering on top. openWorkflowScreen() closes settings first.
          onActivate: () => openWorkflowScreen(),
        },
      ],
    },
    {
      label: "Diagnostics",
      collapsed: false,
      settings: [
        {
          id: "park-status", label: "Parking status", type: "info" as const,
          describe: () => "Whether any tab is configured to park its sessions, and how many are parked now.",
          getValue: () =>
            parkingSetupWarning(derivedStages().parked.length)
            ?? `active — ${currentSessions.filter((x) => sidebar.isParked(x.name)).length} parked`,
        },
        {
          id: "drift-status", label: "Drift detection", type: "info" as const,
          describe: () => "Whether any transition target is configured, and how many issues sit behind theirs.",
          getValue: () => {
            const inputs = workflowInputs();
            // The issues actually examined, not just whether one had a target:
            // an empty set makes "no target configured" indistinguishable from
            // "nothing to look at", and the row would name a cause the user
            // could act on without it ever changing.
            const checked = currentSessions.flatMap((s) =>
              pollCoordinator.getContext(s.name)?.issues ?? []);
            const configured = checked.some((i) =>
              DRIFT_EVENTS.some((e) => inputs.targetFor(i, e)));
            const drifting = [...sessionWorkflow.values()]
              .filter((w) => w.driftByIssue.size > 0).length;
            return driftSetupWarning(configured, checked.length)
              ?? `active — ${drifting} drifting`;
          },
        },
        {
          id: "stage-source", label: "Tracker states available", type: "info" as const,
          describe: () => "How many workflow statuses the tracker reported. Empty means it is not connected.",
          getValue: () => {
            if (adapters.issueTracker?.authState !== "ok") return "tracker not connected";
            return cachedWorkflowStates.length > 0
              ? `${cachedWorkflowStates.length} states`
              : "none reported";
          },
        },
      ],
    },
  ];
}

/**
 * The Projects surface.
 *
 * Reuses SettingsScreen rather than adding a fifth full-area surface: it is the
 * same list, search, explain line and validation over a different set of
 * categories, and a bespoke screen would be a copy of all four. Replaces the
 * open screen rather than layering, for the reason closeModal() exists — the
 * settings screen consumes every keystroke while it is open.
 */
function openProjectsScreen(): void {
  const categories = projectCategories();
  if (categories.length === 0) {
    showNotice({
      title: "No Projects",
      message: "Nothing has been migrated or added yet.",
      hint: "Open a session in a repo, or add a directory under Project defaults.",
      tone: "plain",
    });
    return;
  }
  surfaceReturn = settingsScreen.isOpen ? () => openSettingsScreen("open-projects") : null;
  settingsScreen.open(categories, "Projects");
  inputRouter.setModalOpen(true);
  applyChromeLayout();
  scheduleRender();
}

/**
 * How to get back when the current full-area surface closes.
 *
 * Projects and the workflow screen are opened *from* the settings screen and
 * **replace** it rather than layering — the settings screen consumes every
 * keystroke, so there is nothing to layer onto (the reason `closeModal()`
 * exists). Without this, Escape out of either one dropped straight to the pty,
 * throwing away the screen the user was reading a moment before and making the
 * one row that opened it a one-way door.
 *
 * Opened directly — `Ctrl-a W`, the command palette — there is nothing to go
 * back to, so this stays null and Escape closes outright. The slot is set from
 * `settingsScreen.isOpen` at the moment of opening rather than from which
 * call site did it, so a new entry point cannot forget to declare itself.
 *
 * One slot, not a stack: every surface here is reachable from at most one
 * other, so a stack would model a nesting that cannot occur.
 */
let surfaceReturn: (() => void) | null = null;

/** Reopen whatever the closing surface was opened from. True if it did. */
function returnFromSurface(): boolean {
  const back = surfaceReturn;
  surfaceReturn = null;
  if (!back) return false;
  back();
  return true;
}

function openSettingsScreen(focusId?: string): void {
  if (ghostPreview.isOpen) closeGhostPreview();
  if (raisesScreen.isOpen) raisesScreen.close();
  settingsScreen.open(buildSettingsCategories());
  if (focusId) settingsScreen.selectSetting(focusId);
  inputRouter.setModalOpen(true);
  // Settings is a frameless full-screen takeover (see fullScreenLayout) —
  // entering/leaving it changes which layout the sidebar/input router
  // should use even though the terminal geometry itself hasn't changed.
  applyChromeLayout();
  scheduleRender();
}

function toggleSettingsScreen(): void {
  // An explicit toggle dismisses the whole stack: Ctrl-a i on a Projects
  // screen means "put this away", not "go up one level" — that is what Escape
  // is for.
  surfaceReturn = null;
  if (settingsScreen.isOpen) {
    settingsScreen.close();
    flushPendingPersists();
    inputRouter.setModalOpen(inputConsumerActive());
    applyChromeLayout();
    scheduleRender();
    return;
  }
  openSettingsScreen();
}

// --- Workflow screen ---
//
// The one surface that configures the issue pipeline: every tracker status,
// grouped under the tab it feeds, with the behaviour that keys off it below.
// See src/workflow-screen.ts for why it is shaped like that.

/** Issues sitting in each status right now, keyed by lowercased status name. */
function issueCountsByStatus(): Map<string, number> {
  const out = new Map<string, number>();
  for (const issue of pollCoordinator.getGlobalIssues()) {
    const key = (issue.status ?? "").trim().toLowerCase();
    if (key) out.set(key, (out.get(key) ?? 0) + 1);
  }
  return out;
}

/**
 * Sessions each status is currently parking. This is what turns "this tab
 * parks" from a claim into an observation — the reported failure was a mapping
 * that looked configured and did nothing.
 */
function parkedCountsByStatus(): Map<string, number> {
  const out = new Map<string, number>();
  for (const session of currentSessions) {
    if (!sidebar.isParked(session.name)) continue;
    const status = drivingIssue(pollCoordinator.getContext(session.name)?.issues ?? [])?.status;
    const key = (status ?? "").trim().toLowerCase();
    if (key) out.set(key, (out.get(key) ?? 0) + 1);
  }
  return out;
}

/** The repo whose overrides the `repo` tier edits, or null when there is none. */
function currentRepoTier(): { label: string; tier: RepoTier } | null {
  const name = currentSessions.find((s) => s.id === currentSessionId)?.name;
  const dir = name ? sessionDir(name) : null;
  if (!dir) return null;
  const key = repoFacts.get(dir).key;
  if (!key) return null;
  const project = projectForCurrentSession();
  if (!project) return null;
  return {
    label: project.title,
    tier: {
      idPrefix: "project-",
      read: (field) => repoSettingsFor(dir, project.id)[field as keyof ResolvedProjectSettings],
      write: (field, value) => configStore.setProjectSetting(project.id, field, value as never),
      scope: (field) => projectSettingScope(project, field, configStore.config.projectDefaults),
      clear: (field) => configStore.clearProjectSetting(project.id, field),
    },
  };
}

function workflowBands(tier: SettingsTier): WorkflowBand[] {
  const repo = currentRepoTier();
  return [
    {
      label: "Parking",
      hint: "Parking is only safe because it reverses itself.",
      settings: [
        {
          id: "unpark-on", label: "Bring a session back when", type: "multiselect" as const,
          getValue: () => {
            const v = configStore.config.pipeline?.unparkOn ?? DEFAULT_PARKING.unparkOn;
            // Name them. "5 signals" told you a count, not what would happen.
            return v.length ? v.map((t) => UNPARK_TRIGGER_SHORT[t]).join(", ") : "never";
          },
          describe: () => {
            const v = configStore.config.pipeline?.unparkOn ?? DEFAULT_PARKING.unparkOn;
            return v.length === 0
              ? "Nothing brings a parked session back on its own — you would have to notice."
              : `Beats every parking rule, even a manual park: ${
                  v.map((t) => UNPARK_TRIGGER_LABELS[t]).join(", ")}.`;
          },
          getOptions: () => UNPARK_TRIGGERS.map((t) => ({ id: t, label: UNPARK_TRIGGER_LABELS[t] })),
          getSelected: () => configStore.config.pipeline?.unparkOn ?? DEFAULT_PARKING.unparkOn,
          onToggleOption: (id: string) => {
            const cur = (configStore.config.pipeline?.unparkOn ?? DEFAULT_PARKING.unparkOn).slice();
            const at = cur.indexOf(id as UnparkTrigger);
            if (at >= 0) cur.splice(at, 1); else cur.push(id as UnparkTrigger);
            configStore.setPipeline("unparkOn", cur);
            recomputeSessionBands();
          },
        },
        // The hand-written getEditValue that used to live here is what the
        // NumberSpec generalises: "never" is prose, not an editable number, and
        // seeding the prompt with it meant typing a day count produced
        // "never3". Now one spec derives the display, edit, parse and step
        // forms, so they cannot fall out of step per row.
        numberSetting({
          id: "auto-park-idle", label: "Park issue-less sessions after",
          spec: { min: 1, max: 365, unit: "days", low: { label: "never", store: null } },
          read: () => configStore.config.pipeline?.autoParkIdleDays ?? null,
          write: (v) => {
            stepPipeline("autoParkIdleDays", (typeof v === "number" ? v : null) as never,
              recomputeSessionBands);
          },
          describe: () => "Sessions with a linked issue are governed by their tab instead. Blank or 0 turns this off.",
        }),
      ],
    },
    {
      label: "Unstarted work",
      hint: "The mirror of parking: work you have not picked up yet, shown in the sidebar.",
      settings: [
        {
          id: "show-unstarted", label: "Show unstarted work in the sidebar", type: "text" as const,
          getValue: () => formatGhostCap(storedGhostCap()),
          // The number on its own, so the prompt opens on something editable —
          // see the note on SettingDef.getEditValue.
          getEditValue: () => editGhostCap(storedGhostCap()),
          onTextCommit: (v: string) => setGhostCap(parseGhostCap(v)),
          // ◂ ▸ walk never → 1 … 99 → all. Enter still takes a typed number, so
          // the ladder covers the nudges and typing covers the jumps.
          onStep: (delta: number) => setGhostCap(stepGhostCap(storedGhostCap(), delta)),
          describe: () => {
            const n = ghostCap();
            // A number prompt gives no hint of what it accepts, and this one
            // takes a word as well — so the accepted forms are spelled out here,
            // on the line the user is reading when they press Enter.
            if (n === 0) {
              return `◂ ▸ to set a count, or "${GHOST_CAP_ALL}" for every one. Off, no stage shows unstarted work.`;
            }
            // The noun rides along with the quantity so it agrees with it —
            // "Top 3 unstarted issue" read as a typo in every case but n=1.
            const each = n === Infinity
              ? "Every unstarted issue"
              : `Top ${n} unstarted ${n === 1 ? "issue" : "issues"}`;
            // Names the per-stage switch, so the master and the exceptions each
            // point at the other rather than looking like the only control.
            const off = panelViews.filter((v) => v.source === "issues" && !stageShowsUnstarted(v)).length;
            const except = off > 0 ? ` ${off} stage${off === 1 ? "" : "s"} opted out (space above).` : "";
            // What the setting does depends on the grouping axis, so it says so
            // rather than describing a placement the user isn't looking at.
            if (sidebar.getGroupMode() === "stage") {
              return `${each} in each stage, under its own band.${except}`;
            }
            // Off the stage axis the rows collect in one band fed by Up next, so
            // an empty rotation is the one way this can look configured and do
            // nothing. Named in workflow order — the order they come out in.
            const stages = (configStore.config.pipeline?.upNext ?? [])
              .map((id) => panelViews.findIndex((v) => v.id === id))
              .filter((i) => i >= 0)
              .sort((a, b) => a - b)
              .map((i) => panelViews[i]!.label);
            if (stages.length === 0) {
              return "Grouped by stage this fills every band; on this axis it needs a stage in Up next — mark one with u above.";
            }
            return `${each} from each of ${stages.join(", ")}, in one band.${except} Group by stage (^a G) for a band each.`;
          },
        },
      ],
    },
    {
      label: TRANSITIONS_BAND,
      hint: "jmux writes nothing to your tracker until one of these names a state.",
      settings: [
        ...buildRepoRows("transitions", tier === "repo" && repo ? repo.tier : repoDefaultTier()),
        {
          id: "transition-confirm", label: "Confirmation", type: "list" as const,
          getValue: () => transitionConfirmMode(),
          describe: () => "undo-toast writes and offers Ctrl-a Z for 20s; always asks first; never writes silently.",
          options: ["undo-toast", "always", "never"],
          onOptionSelect: (v: string) =>
            configStore.setPipeline("transitionConfirm", v as "always" | "undo-toast" | "never"),
        },
      ],
    },
  ];
}

function buildWorkflowPort(): WorkflowPort {
  return {
    getViews: () => panelViews,
    setViews: (next) => persistViews(next),
    getStatuses: () => cachedWorkflowStates,
    getIssueCounts: issueCountsByStatus,
    getParkedCounts: parkedCountsByStatus,
    getParkedStates: parkedStates,
    toggleParked: (state) => {
      configStore.setPipeline("parkedStates", toggleParkedState(parkedStates(), state));
      recomputeSessionBands();
    },
    unstartedCap: ghostCap,
    getUpNext: () => configStore.config.pipeline?.upNext ?? [],
    toggleUpNext: (viewId) => {
      // Append on add, so the order you add them is the order Ctrl-a u checks.
      const cur = (configStore.config.pipeline?.upNext ?? []).slice();
      const at = cur.indexOf(viewId);
      if (at >= 0) cur.splice(at, 1); else cur.push(viewId);
      configStore.setPipeline("upNext", cur);
      // The Up next set is what the sidebar's ghost band draws from, so adding
      // or dropping a stage changes it immediately.
      recomputeGhosts();
      scheduleRender();
    },
    getBands: workflowBands,
    trackerLabel: () => {
      const type = configStore.config.adapters?.issueTracker?.type;
      if (!type || adapters.issueTracker?.authState !== "ok") return null;
      return type.charAt(0).toUpperCase() + type.slice(1);
    },
    repoLabel: () => currentRepoTier()?.label ?? null,
  };
}

/**
 * Open the workflow screen, closing whatever full-screen surface is up first.
 * Settings hands off to it, and a full-screen surface consumes every keystroke
 * while open — two of them at once would leave one painted and deaf.
 */
function openWorkflowScreen(): void {
  surfaceReturn = settingsScreen.isOpen ? () => openSettingsScreen("edit-workflow") : null;
  if (settingsScreen.isOpen) settingsScreen.close();
  if (ghostPreview.isOpen) closeGhostPreview();
  if (raisesScreen.isOpen) raisesScreen.close();
  closeModal();
  workflowScreen.open(buildWorkflowPort());
  inputRouter.setModalOpen(true);
  applyChromeLayout();
  scheduleRender();
}

function toggleWorkflowScreen(): void {
  if (workflowScreen.isOpen) {
    workflowScreen.close();
    surfaceReturn = null;
    inputRouter.setModalOpen(inputConsumerActive());
    applyChromeLayout();
    scheduleRender();
    return;
  }
  openWorkflowScreen();
}

// --- Raises screen ---
//
// The inbox for questions an agent asked instead of guessing. Reads
// raises.json fresh on every render (see RaisesPort.getResult) and answers
// through applyRaiseEvent (src/cli/raise.ts) — the same lifecycle `ctl raise
// answer` goes through, so the screen can never advance a raise the state
// machine would refuse.

function buildRaisesPort(): RaisesPort {
  return {
    getResult: () => readRaises(raisesPathFor(configStore.configPath)),
    getSocket: () => socketName ?? "default",
    answer: (id, optionId) => {
      try {
        applyRaiseEvent(raisesPathFor(configStore.configPath), id, {
          kind: "answer",
          optionId,
          note: null,
          atMs: Date.now(),
        });
      } catch (e) {
        showToast(`Could not record the answer: ${(e as Error).message}`);
      }
      scheduleRender();
    },
    // The socket travels with the scope, and the jump refuses rather than
    // guessing when it doesn't match the socket this jmux process is
    // actually attached to — a name-only jump could otherwise land on the
    // wrong server's session, and jmux itself only ever drives the one
    // socket it was started against.
    jump: (scope) => {
      const here = socketName ?? "default";
      if (scope.socket !== here) {
        showToast(`That raise's session is on socket "${scope.socket}", not this jmux ("${here}")`);
        return;
      }
      raisesScreen.close();
      inputRouter.setModalOpen(inputConsumerActive());
      applyChromeLayout();
      scheduleRender();
      void switchSession(raiseJumpTarget(scope));
    },
  };
}

function openRaisesScreen(): void {
  if (settingsScreen.isOpen) settingsScreen.close();
  if (workflowScreen.isOpen) workflowScreen.close();
  if (ghostPreview.isOpen) closeGhostPreview();
  closeModal();
  raisesScreen.open(buildRaisesPort());
  inputRouter.setModalOpen(true);
  applyChromeLayout();
  scheduleRender();
}

function toggleRaisesScreen(): void {
  if (raisesScreen.isOpen) {
    raisesScreen.close();
    inputRouter.setModalOpen(inputConsumerActive());
    applyChromeLayout();
    scheduleRender();
    return;
  }
  openRaisesScreen();
}

/** The screen can close itself (Escape/q), so this re-syncs chrome and routing the same way handleWorkflowInput does. */
function handleRaisesInput(data: string): void {
  const wasOpen = raisesScreen.isOpen;
  raisesScreen.handleInput(data);
  if (wasOpen && !raisesScreen.isOpen && !inputConsumerActive()) {
    applyChromeLayout();
    inputRouter.setModalOpen(false);
  }
  scheduleRender();
}

function buildGhostPreviewPort(): GhostPreviewPort {
  return {
    getIssue: (issueId) =>
      pollCoordinator.getGlobalIssues().find((i) => i.id === issueId) ?? null,

    getPreflight: (issueId) => {
      const issue = pollCoordinator.getGlobalIssues().find((i) => i.id === issueId);
      if (!issue) return null;
      const state = issueSessionStateFor(issue);
      const repoDir = issueRepoDir(issue);
      return buildPreflight({
        issueState: state?.state ?? "none",
        linkedSessionName: state?.sessionName,
        repoDir,
        sessionName: resolveIssueSessionName(issue),
        team: issue.team ?? null,
        settings: repoSettingsFor(repoDir),
        trackerPresent: !!adapters.issueTracker,
      });
    },

    onStart: (issueId) => startGhost(issueId),

    onOpenInBrowser: (issueId) => {
      adapters.issueTracker?.openInBrowser(issueId);
    },

    onAttachToSession: (issueId) => attachIssueToSession(issueId),

    onChangeStatus: (issueId) => {
      const tracker = adapters.issueTracker;
      const issue = pollCoordinator.getGlobalIssues().find((i) => i.id === issueId);
      if (!tracker || !issue) return;
      tracker.getAvailableStatuses(issue.id).then((statuses) => {
        if (statuses.length === 0) return;
        // The request is async and the user is not frozen while it runs. If
        // they left, or moved to another issue, a picker opening now would
        // land over an unrelated screen and write to the wrong issue.
        if (!ghostPreview.isOpen || ghostPreview.getIssueId() !== issue.id) return;
        const listModal = new ListModal({
          items: statuses.map((s) => ({ id: s, label: s })),
          header: `${issue.identifier} — Update Status`,
        });
        listModal.open();
        openModal(listModal, (selected: unknown) => {
          const sel = selected as { id: string };
          if (!sel?.id) return;
          pollCoordinator.optimisticIssueStatus(issue.id, sel.id);
          tracker.updateStatus(issue.id, sel.id)
            .then(() => { pollCoordinator.refreshGlobalItem("issue", issue.id); })
            .catch((e) => {
              // The optimistic write already moved the row. Say so and pull the
              // true value back, rather than leaving a silent lie on screen.
              logError("jmux", `status update failed for ${issue.identifier}: ${(e as Error).message}`);
              showToast(`${issue.identifier} status update failed`);
              pollCoordinator.refreshGlobalItem("issue", issue.id);
            });
        });
      }).catch(() => { /* tracker unreachable; nothing to open */ });
    },
  };
}

/**
 * The session to unpark onto when a glass-opened preview closes.
 *
 * Non-null only when the preview was opened out of the Command Center. Glass
 * parks the interactive client on an internal session and `exitGlass()`
 * deliberately does not switch back — its contract puts that on the caller. A
 * ghost is not a session target, so the preview cannot hand off to
 * `leaveGlass()`; it takes ownership of the unpark instead and defers it until
 * the user actually leaves.
 */
let previewUnparkTarget: string | null = null;

/**
 * Open the preview on a ghost, taking over the main area.
 *
 * The identifier travels with the id because the preview caches it: once an
 * issue drops out of the global list there is no way to recover a human-
 * readable name for the "no longer available" state.
 */
function openGhostPreview(issue: { id: string; identifier: string }): void {
  // One full-screen surface at a time — two would leave one painted and deaf.
  if (settingsScreen.isOpen) settingsScreen.close();
  if (workflowScreen.isOpen) workflowScreen.close();
  if (raisesScreen.isOpen) raisesScreen.close();
  closeModal();

  if (inGlass) {
    // Leave the client parked: the preview paints the whole main area, so the
    // parked session is invisible and unparking now would only make the tiles
    // flash. The debt is settled in closeGhostPreview.
    previewUnparkTarget = preGlassSessionId ?? currentSessionId;
    exitGlass();
  }

  // The rail marks the row whose content fills the main area.
  sidebar.setActiveSession("");
  sidebar.setOverviewActive(false);
  sidebar.setFocusedGhost(issue.id);
  sidebar.scrollToActive();

  ghostPreview.open(buildGhostPreviewPort(), issue);
  inputRouter.setModalOpen(true);
  applyChromeLayout();
  scheduleRender();
}

function closeGhostPreview(): void {
  if (!ghostPreview.isOpen) return;
  ghostPreview.close();
  sidebar.setFocusedGhost(null);

  const unpark = previewUnparkTarget;
  previewUnparkTarget = null;
  if (unpark) {
    // Opened out of glass, so the client is still parked on the internal
    // session and something has to put it back on real work.
    void switchSession(unpark);
  } else {
    applySessionRail();
  }

  inputRouter.setModalOpen(inputConsumerActive());
  applyChromeLayout();
  scheduleRender();
}

function handleGhostPreviewInput(data: string): void {
  const wasOpen = ghostPreview.isOpen;
  ghostPreview.handleInput(data);
  // Escape/q closes the screen directly, and a successful start closes it from
  // its own async continuation; both bypass closeGhostPreview, so the chrome
  // and routing are re-synced here the way handleWorkflowInput does it.
  if (wasOpen && !ghostPreview.isOpen) {
    sidebar.setFocusedGhost(null);
    const unpark = previewUnparkTarget;
    previewUnparkTarget = null;
    if (unpark) void switchSession(unpark);
    else applySessionRail();
    applyChromeLayout();
    inputRouter.setModalOpen(inputConsumerActive());
  }
  scheduleRender();
}

function handleWorkflowInput(data: string): void {
  const wasOpen = workflowScreen.isOpen;
  workflowScreen.handleInput(data);
  // The screen closes itself on Escape/q without going through the toggle, so
  // the chrome layout and input routing are re-synced here the same way
  // handleSettingsInput does it.
  // Same guard as handleSettingsInput: a surface opened *from* this one closes
  // it on the way, and that is not a dismissal.
  if (wasOpen && !workflowScreen.isOpen && !inputConsumerActive()) {
    if (!returnFromSurface()) {
      applyChromeLayout();
      inputRouter.setModalOpen(false);
    }
  }
  scheduleRender();
}

/**
 * Whether *something* is currently claiming keyboard input from the pty.
 *
 * Every surface that takes input over has to be counted here. This has been
 * got wrong twice, both times the same way: a settings row closes settings in
 * order to hand off to another surface, and the close path then clears input
 * routing on the way out — leaving the new surface painted and deaf. Asking
 * one question with one answer is what stops the next surface repeating it.
 */
function inputConsumerActive(): boolean {
  return settingsScreen.isOpen || workflowScreen.isOpen || ghostPreview.isOpen || raisesScreen.isOpen
    || activeModal?.isOpen() === true;
}

function handleSettingsInput(data: string): void {
  const wasOpen = settingsScreen.isOpen;
  settingsScreen.handleInput(data);

  if (wasOpen && !settingsScreen.isOpen) {
    // A value stepped and immediately dismissed is written rather than
    // dropped: it was applied on screen the moment the key was pressed, so
    // forgetting it here would be worse than never applying it.
    flushPendingPersists();

    // Settings can close itself (Escape/q in navigation mode) without going
    // through toggleSettingsScreen(). Re-sync the chrome layout the same way
    // that path does, or the input router keeps classifying clicks against
    // the stale frameless layout until the next resize.
    //
    // Guarded on `inputConsumerActive()` rather than on `isOpen` alone,
    // because a row that *replaces* this screen closes it too: Enter on
    // "Configure workflow…" runs openWorkflowScreen(), which closes settings
    // before opening the workflow screen. Read as a dismissal, that fired the
    // return slot and reopened settings straight over the surface the user had
    // just asked for. A surface that took over owns routing and the slot.
    if (!inputConsumerActive() && !returnFromSurface()) {
      applyChromeLayout();
      inputRouter.setModalOpen(false);
    }
  }

  scheduleRender();
}

/**
 * The repo an issue routes to, or null when routing cannot answer.
 *
 * Through Projects, not `teamRepoMap` — the migration deletes that map, so this
 * returned null for every issue afterwards, and it feeds
 * `resolveIssueSessionName` and therefore the whole ghost and start flow.
 */
function issueRepoDir(
  issue: Pick<import("./adapters/types").Issue, "id" | "team" | "teamId" | "linearProjectId">,
): string | null {
  const outcome = resolveIssueProjectFor(issue);
  return outcome.kind === "resolved" ? outcome.project.dir : null;
}

function resolveIssueSessionName(issue: import("./adapters/types").Issue): string | null {
  const repoDir = issueRepoDir(issue);
  if (!repoDir) return null;
  return sharedIssueSessionName(issue, repoSettingsFor(repoDir).sessionNameTemplate);
}

/**
 * Create the tmux session for one or more issues and link them to it.
 *
 * Extracted so a single issue and a whole group take the *same* path: the two
 * differ only in what names the session and what seeds the agent, and letting
 * them diverge is how `ctl issue start` and the `n` key ended up with different
 * failure modes before `issue-provision.ts` existed.
 *
 * Every linked issue gets its own `session-start` transition. That is the point
 * of the fan-out rather than an accident of the loop: five tickets moved into
 * one session are five tickets somebody started.
 */
async function provisionIssueSession(o: {
  session: string;
  issues: import("./adapters/types").Issue[];
  /** Home-expanded. */
  repoDir: string;
  settings: ResolvedProjectSettings;
  baseBranch: string;
  worktreeExists: boolean;
  prompt: (tracker: NonNullable<typeof adapters.issueTracker>) => string;
  /** What the error modal names when creation fails. */
  failureSubject: string;
  /** The Project this work belongs to, stamped on the session. */
  projectId?: string;
}): Promise<StartOutcome> {
  try {
    // Seed the first user message for Claude by writing the prompt to a temp
    // file — the main pane reads it via $(cat ...) and claude takes its content
    // as a positional argument (the documented interactive-seed form). Without
    // this the pane falls back to `exec $SHELL` so the session is usable even
    // if the agent is off.
    const shouldLaunchAgent = o.settings.autoLaunchAgent && !!adapters.issueTracker;
    let promptTmp: string | null = null;
    if (shouldLaunchAgent) {
      // Random suffix as well as the timestamp: the main pane `cat`s this file
      // and then deletes it, so two starts landing in the same millisecond
      // would have one seeding the other's agent. Matches `ctl issue start`.
      const rand = Math.random().toString(36).slice(2);
      promptTmp = `/tmp/jmux-prompt-${Date.now()}-${rand}.md`;
      writeFileSync(promptTmp, o.prompt(adapters.issueTracker!));
    }

    // Every session gets a worktree; `wtmIntegration` picks the mechanism only,
    // so both paths land the same `<repo>/<session>` directory and the session
    // name doubles as the branch name (the one-name rule). A worktree that
    // already exists and one that does not differ only in whether a setup pane
    // is needed, which is what `buildProvisionPlan` decides.
    const plan = buildProvisionPlan({
      session: o.session,
      repoDir: o.repoDir,
      worktreePath: issueWorktreePath(o.repoDir, o.session),
      baseBranch: o.baseBranch,
      wtm: o.settings.wtmIntegration,
      worktreeExists: o.worktreeExists,
      agentCommand: shouldLaunchAgent ? o.settings.agentCommand : null,
      promptFile: promptTmp,
    });

    await control.sendCommand(
      `new-session -d -e ${tq(`OTEL_RESOURCE_ATTRIBUTES=tmux_session_name=${o.session}`)} -s ${tq(o.session)} -c ${tq(plan.sessionCwd)} ${tq(plan.mainCommand)}`,
    );
    if (plan.setupCommand) {
      // Setup (right) pane creates the worktree and exits on success — no
      // trailing `exec $SHELL` so the pane auto-closes. `-d` keeps focus
      // on claude; `-l 30%` makes setup narrow and leaves claude ~70%.
      await control.sendCommand(
        `split-window -h -d -l ${SETUP_PANE_SIZE} -t ${tq(o.session)} -c ${tq(o.repoDir)} ${tq(plan.setupCommand)}`,
      );
      // The new worktree changes what git reports for these paths.
      repoFacts.clear();
    }

    // Stamp the Project before anything reads the session. Path containment
    // cannot substitute: two Projects may share a directory, so a session in
    // one is indistinguishable from a session in the other without this.
    if (o.projectId && isWritableProjectId(o.projectId)) {
      await control
        .sendCommand(`set-option -t ${tq(o.session)} ${PROJECT_OPTION} ${tq(o.projectId)}`)
        .catch(() => {});
    }

    await control.sendCommand(`switch-client -c ${ptyClientName} -t ${tq(o.session)}`);
    for (const issue of o.issues) {
      sessionState.addLink(o.session, { type: "issue", id: issue.id });
    }
    // One request for the whole group. Per-issue calls would stack a modal per
    // issue under the "always" confirm policy — five tickets, five prompts.
    void requestTransitions(o.issues, "session-start");
    return "created";
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    showNotice({
      title: "Session Creation Failed",
      message: `Failed to create session for ${o.failureSubject}`,
      hint: message,
      tone: "error",
    });
  }
  // The catch swallowed the error into a modal, so the promise resolves
  // normally — callers can only tell this apart from success by the
  // outcome, which is why one is returned at all.
  return "failed";
}

/**
 * Provision (or return to) the session for an issue. Shared by the panel's `n`
 * key and the capture composer's "capture & start", so both go through exactly
 * one implementation of the three-state flow.
 */
/**
 * Ask which Project an ambiguous issue belongs to, and remember the answer.
 *
 * This is the write half of `routes`. Without it `setRoute` had no callers at
 * all: the resolver read a table nothing ever filled, so a team claimed by two
 * Projects stayed `ambiguous` forever and every start fell through to the
 * manual picker having learned nothing — the "asked forever" outcome routes
 * exist to prevent.
 *
 * The correction writes the *rule*, not an exception — but only when a rule is
 * honest. "Always" is withheld when the Linear project has already resolved to
 * two different Projects (`mayOfferLinearProjectRoute`), and when the issue has
 * no Linear project there is no durable key for one, so only the exact
 * issue-level answer is offered.
 */
function pickProjectForIssue(
  issue: import("./adapters/types").Issue,
  candidates: readonly ProjectConfig[],
  then: (project: ProjectConfig) => void,
): void {
  const picker = new ListModal({
    header: `Which project for ${issue.identifier}?`,
    items: candidates.map((c) => ({ id: c.id, label: c.title })),
  });
  picker.open();
  openModal(picker, (value) => {
    const chosen = candidates.find((c) => c.id === (value as ListItem | undefined)?.id);
    if (!chosen) return;

    // What the sidebar has actually seen, so "always" is only offered when the
    // Linear project has behaved like a 1:1 so far.
    const observed = currentSessions
      .flatMap((sess) => (pollCoordinator.getContext(sess.name)?.issues ?? [])
        .map((i) => ({ linearProjectId: i.linearProjectId, projectId: sess.projectId })))
      .flatMap((o) => (o.projectId ? [{ linearProjectId: o.linearProjectId, projectId: o.projectId }] : []));

    const lp = issue.linearProjectId;
    const lpName = issue.project;
    if (lp && mayOfferLinearProjectRoute(observed, lp)) {
      const scope = new ListModal({
        header: "Remember this choice?",
        items: [
          { id: "issue", label: `Just ${issue.identifier}` },
          { id: "always", label: `Always for "${lpName ?? lp}"` },
        ],
      });
      scope.open();
      openModal(scope, (scopeValue) => {
        const how = (scopeValue as ListItem | undefined)?.id;
        if (how === "always") configStore.setRoute("linearProject", lp, chosen.id);
        else if (how === "issue") configStore.setRoute("issue", issue.id, chosen.id);
        if (how) then(chosen);
      });
      return;
    }
    // No durable key for a rule, so the exact answer is the only honest one.
    configStore.setRoute("issue", issue.id, chosen.id);
    then(chosen);
  });
}

async function startWorkOnIssue(
  issue: import("./adapters/types").Issue,
  issueState: "none" | "worktree" | "session",
  linkedSessionName: string | undefined,
): Promise<StartOutcome> {
      // STATE 3: a live session already exists for this issue (either via an
      // explicit L-key link or a workflow-derived name match). Switch to it.
      // Done before the routing check so explicit links work even when the
      // issue's team routes to no project.
      if (issueState === "session" && linkedSessionName) {
        if (!ptyClientName) await resolveClientName();
        if (!ptyClientName) return "failed";
        await control.sendCommand(`switch-client -c ${ptyClientName} -t ${tq(linkedSessionName)}`);
        return "switched";
      }

      // Through Projects. The migration deletes teamRepoMap, so this read was
      // undefined for every issue afterwards and every start fell through to
      // the manual picker.
      const startOutcome = resolveIssueProjectFor(issue);
      // Ambiguity is answerable, so ask rather than falling through to the
      // manual picker having learned nothing. The answer is written as a route,
      // which is what stops the same question being asked again.
      if (startOutcome.kind === "ambiguous") {
        pickProjectForIssue(issue, startOutcome.candidates, () => {
          // Re-entered with the same state: the route is written, so the
          // resolver now answers and this pass takes the automated path.
          void startWorkOnIssue(issue, issueState, linkedSessionName);
        });
        return "failed";
      }
      const repoDir = startOutcome.kind === "resolved" ? startOutcome.project.dir : undefined;

      // Automated path: routing resolved this issue to a project
      if (repoDir) {
        if (!ptyClientName) await resolveClientName();
        if (!ptyClientName) return "failed";

        const session = resolveIssueSessionName(issue);
        if (!session) return "failed";

        const expandedDir = repoDir.replace("~", homedir());
        // Settings resolve against the *issue's* repo, not the session the user
        // happens to be sitting in — the issue panel is a cross-repo union.
        const settings = repoSettingsFor(expandedDir);
        const baseBranch = settings.defaultBaseBranch;

        return provisionIssueSession({
          session,
          issues: [issue],
          repoDir: expandedDir,
          settings,
          baseBranch,
          worktreeExists: issueState === "worktree",
          prompt: (tracker) => tracker.buildPrompt(issue),
          failureSubject: issue.identifier,
        });
      }

      // Fallback: no config mapping — open manual modal
      const modal = new NewSessionModal(getNewSessionProviders(newSessionDirs()));
      modal.open();
      refreshProjectDirsInBackground(() => {
        // Re-derived, not passed through: the scan yields bare paths, and
        // handing those straight to the modal would replace the named Project
        // rows with anonymous ones the moment it finished.
        modal.updateProjectDirs(newSessionDirs());
        scheduleRender();
      });
      openModal(modal, async (value) => {
        const result = value as NewSessionResult;
        const parentClient = ptyClientName;
        if (!parentClient) return;
        try {
          switch (result.type) {
            case "standard": {
              const s = sanitizeTmuxSessionName(result.name);
              await control.sendCommand(`new-session -d -e ${tq(`OTEL_RESOURCE_ATTRIBUTES=tmux_session_name=${s}`)} -s ${tq(s)} -c ${tq(result.dir)}`);
              await control.sendCommand(`switch-client -c ${parentClient} -t ${tq(s)}`);
              sessionState.addLink(s, { type: "issue", id: issue.id });
              break;
            }
            case "existing_worktree": {
              const s = sanitizeTmuxSessionName(result.branch);
              await control.sendCommand(`new-session -d -e ${tq(`OTEL_RESOURCE_ATTRIBUTES=tmux_session_name=${s}`)} -s ${tq(s)} -c ${tq(result.path)}`);
              await control.sendCommand(`switch-client -c ${parentClient} -t ${tq(s)}`);
              sessionState.addLink(s, { type: "issue", id: issue.id });
              break;
            }
          }
        } catch (err) {
          showNewSessionError(result, err);
        }
      });
      // The picker is now up and the user drives from here — neither a success
      // nor a failure, and specifically not something to close a surface over.
      return "handed-off";
}

/**
 * Say so when grouping cannot apply, instead of storing a preference that does
 * nothing. Returns true when the caller should stop.
 *
 * A view with `states` is sectioned by those statuses and `buildViewNodes`
 * never consults `groupBy` at all — so `g` on a stage tab used to write a value
 * to config.json, save it, and change nothing on screen. That is the same
 * failure the workflow screen exists to prevent (a setting that looks
 * configured and is inert), and it is worse here because the key gives no
 * feedback at all: the only evidence was in the JSON.
 *
 * Existing stored values are left alone. They are already inert, and rewriting
 * somebody's config as a side effect of pressing a key that now refuses to act
 * would be its own surprise.
 */
function sectionedViewNotice(view: PanelView): boolean {
  if (view.states === undefined) return false;
  showToast(`${view.label}: sections come from its statuses — grouping doesn't apply (Ctrl-a W)`);
  return true;
}

interface PanelContext {
  view: PanelView;
  viewState: ViewState;
  /** "" when no session is focused — callers that need one check for it. */
  sessionName: string;
  rawItems: import("./panel-view-renderer").RenderableItem[];
  /** The view as *drawn*: grouping is flattened while a fuzzy filter is on. */
  effectiveView: PanelView;
  nodes: ViewNode[];
}

/**
 * The preview strip's tab set for a view, or undefined for no strip.
 *
 * Two sources, and ticks win. A tick is an explicit act performed just now; the
 * focused session's links are ambient and true all day. When the user has said
 * "these ones", that is the set.
 *
 * The session source is deliberately *contextual*: it only produces a strip
 * while the cursor is on one of that session's issues. Otherwise anyone holding
 * a multi-issue session would carry a permanent strip through every unrelated
 * queue, spending a row of detail on tabs whose active one is usually blank.
 *
 * Items for session issues are built here rather than looked up in `rawItems`,
 * because the whole reason the preview has its own cursor is that they are
 * routinely *not* there — a finished ticket on an "In Progress" tab, or one
 * assigned to a teammate and so absent from `getMyIssues()` altogether.
 */
function previewTabsFor(
  view: PanelView,
  viewState: ViewState,
  nodes: ViewNode[],
  /**
   * The caller's own `getIssueSessionStates()` / `mrsByUrl()`, when it has
   * already built them. The render path has: it builds both a dozen lines
   * earlier for `rawItems`, and recomputing here put a *second* walk of the
   * whole backlog — with an `existsSync` per issue — on every frame, which is
   * exactly what the note on `getIssueSessionStates` warns against. Optional
   * because the key and click paths fire once per event and have neither.
   */
  sessionStates?: Map<string, IssueSessionInfo>,
  mrs?: Map<string, import("./adapters/types").MergeRequest>,
): import("./panel-view-renderer").PreviewTabs | undefined {
  if (view.source !== "issues") return undefined;

  const ticked = checkedItems(nodes, viewState).filter((i) => i.type === "issue");
  let items = ticked;

  if (items.length < 2) {
    const sessionName = focusedSessionName() ?? "";
    const issues = pollCoordinator.getContext(sessionName)?.issues ?? [];
    if (issues.length < 2) return undefined;

    // Contextual: the cursor has to be on one of them. The pin counts too, or
    // the strip would vanish the moment you used it to move off the row that
    // summoned it.
    const selected = nodes[viewState.selectedIndex];
    const onOne = selected?.kind === "item" && selected.item.type === "issue"
      && issues.some((i) => i.id === selected.item.id);
    const pinnedHere = viewState.previewIssueId !== null
      && issues.some((i) => i.id === viewState.previewIssueId);
    if (!onOne && !pinnedHere) return undefined;

    // orderedSessionIssues, so the strip reads in the same order as the
    // sidebar's disclosure for the same session — two views of one set that
    // disagreed on order would make the `+N` badge hard to trust.
    items = transformIssues(
      orderedSessionIssues(issues),
      new Set(issues.map((i) => i.id)),
      sessionStates ?? getIssueSessionStates(),
      mrs ?? mrsByUrl(),
    );
  }

  if (items.length < 2) return undefined;

  const cursor = nodes[viewState.selectedIndex];
  return {
    items,
    activeId: resolveActiveTab(
      items,
      viewState.previewIssueId,
      cursor?.kind === "item" ? cursor.item.id : null,
    ),
  };
}

/**
 * Step the preview strip by `delta`.
 *
 * Anchored on the pinned tab when there is one, else the cursor's own issue —
 * so the first `}` moves to the *next* issue rather than jumping to the front
 * of the strip. The index arithmetic lives in `stepPreviewIndex`, where its
 * wrap and its absent-anchor case can be tested.
 */
function stepPreviewTab(delta: number): void {
  const pc = activePanelContext();
  if (!pc) return;
  const tabs = previewTabsFor(pc.view, pc.viewState, pc.nodes);
  if (!tabs || tabs.items.length < 2) return;

  // `activeId` already resolves the cursor when nothing is pinned, so it is the
  // whole anchor — a second fallback to the cursor here would only ever produce
  // an id `resolveActiveTab` had just rejected for not being in the set, which
  // `stepPreviewIndex` handles identically to none at all.
  const next = stepPreviewIndex(
    tabs.items.length,
    tabs.items.findIndex((i) => i.id === tabs.activeId),
    delta,
  );
  if (next < 0) return;

  pc.viewState.previewIssueId = tabs.items[next]!.id;
  // The pane is about to show a different document; the old offset means
  // nothing in it. Same reason `moveSelection` resets it.
  pc.viewState.detailScrollOffset = 0;
  scheduleRender();
}

/**
 * The issue a single-item panel action targets.
 *
 * The pinned preview outranks the cursor because the action bar sits under the
 * detail pane and describes what is in it: reading TRA-743 and having `o` open
 * the row you last arrowed past would be the surprise. Ticks are handled before
 * this is ever consulted — when a set exists, actions act on the set.
 */
function previewedOrSelectedIssue(
  pc: PanelContext,
): import("./adapters/types").Issue | null {
  const tabs = previewTabsFor(pc.view, pc.viewState, pc.nodes);
  const pinned = tabs?.items.find((i) => i.id === tabs.activeId);
  if (pinned) return pinned.raw as import("./adapters/types").Issue;
  const selected = pc.nodes[pc.viewState.selectedIndex];
  return selected?.kind === "item" && selected.item.type === "issue"
    ? (selected.item.raw as import("./adapters/types").Issue)
    : null;
}

/**
 * Everything a panel key needs about what is currently on screen.
 *
 * Every action handler used to rebuild this inline — the same twelve lines,
 * five times over. They agreed, but only by copy: a sixth handler is a sixth
 * chance to forget the `filterQuery` flattening and act on a grouping the user
 * cannot see. Rebuilt per keypress rather than cached, because the poll can
 * change the item set between one and the next.
 */
function activePanelContext(): PanelContext | null {
  const view = panelViews.find((v) => v.id === infoPanel.activeTab);
  if (!view) return null;
  const viewState = viewStates.get(view.id);
  if (!viewState) return null;

  const sessionName = focusedSessionName() ?? "";
  const ctx = pollCoordinator.getContext(sessionName);
  const linkedIssueIds = new Set(ctx?.issues.map((i) => i.id) ?? []);
  const linkedMrIds = new Set(ctx?.mrs.map((m) => m.id) ?? []);

  let rawItems = view.source === "issues"
    ? transformIssues(issuesForView(view), linkedIssueIds, getIssueSessionStates(), mrsByUrl())
    : view.filter.scope === "reviewing"
      ? transformMrs(pollCoordinator.getGlobalReviewMrs(), linkedMrIds)
      : transformMrs(pollCoordinator.getGlobalMrs(), linkedMrIds);
  if (viewState.filterQuery) rawItems = filterItems(rawItems, viewState.filterQuery);

  const effectiveView = viewState.filterQuery ? { ...view, groupBy: "none" as const } : view;
  return {
    view, viewState, sessionName, rawItems, effectiveView,
    nodes: buildViewNodes(rawItems, effectiveView, viewState.collapsedGroups),
  };
}

/**
 * The global issue list narrowed by a view's filter. Every panel read goes
 * through here so a named queue ("QA Failed") means the same thing whether it
 * is being rendered, navigated, or acted on.
 */
/** MR web URL → MR, the join an issue needs to show its own pipeline state. */
function mrsByUrl(): Map<string, import("./adapters/types").MergeRequest> {
  const map = new Map<string, import("./adapters/types").MergeRequest>();
  for (const mr of pollCoordinator.getGlobalMrs()) map.set(mr.webUrl, mr);
  return map;
}

function issuesForView(view: PanelView | undefined): import("./adapters/types").Issue[] {
  const all = pollCoordinator.getGlobalIssues();
  if (!view || view.source !== "issues") return all;
  const stages = derivedStages();
  const stageOf = (issue: { status: string }) =>
    stageForIssue(issue as import("./adapters/types").Issue, stages);
  // effectiveFilter drops `filter.states` for a sectioned view: sections are
  // the unit of classification, and ANDing the two silently hid issues a
  // section had claimed.
  return all.filter((issue) => matchesIssueFilter(issue, effectiveFilter(view), stageOf));
}

/**
 * Every issues queue's contents, in the order its own tab renders them.
 *
 * Ordering reuses buildViewNodes so "the top of the list" means exactly what the
 * panel shows — no second sort implementation to drift. Shared by `Ctrl-a u` and
 * the sidebar's ghost band so both agree on what "next" is.
 */
function orderedIssuesByView(): Map<string, import("./adapters/types").Issue[]> {
  const byView = new Map<string, import("./adapters/types").Issue[]>();
  const states = getIssueSessionStates();
  const mrs = mrsByUrl();
  for (const view of panelViews) {
    if (view.source !== "issues") continue;
    const items = transformIssues(issuesForView(view), new Set(), states, mrs);
    const issues = buildViewNodes(items, view, new Set())
      .filter((n) => n.kind === "item" && n.item.type === "issue")
      .map((n) => (n as Extract<ViewNode, { kind: "item" }>).item.raw as import("./adapters/types").Issue);
    byView.set(view.id, issues);
  }
  return byView;
}

/**
 * The next issue to pull, honouring the configured queue order.
 */
function upNextIssue(): { viewLabel: string; issue: import("./adapters/types").Issue } | null {
  const order = configStore.config.pipeline?.upNext ?? [];
  if (order.length === 0) return null;

  const picked = pickUpNext(order, orderedIssuesByView());
  if (!picked) return null;
  const view = panelViews.find((v) => v.id === picked.viewId);
  return { viewLabel: view?.label ?? picked.viewId, issue: picked.item };
}

/**
 * Turn a ghost row into a real session — the same three-state flow as `n` in the
 * issues panel, deliberately reusing `startWorkOnIssue` rather than duplicating
 * a "create a session for this issue" path that could drift from it.
 *
 * The state has to be looked up rather than assumed. A ghost is by construction
 * an issue with no live *session*, but it may well have a worktree already (an
 * abandoned attempt, or one made outside jmux); passing a hardcoded "none" would
 * send `startWorkOnIssue` down the create-a-worktree path on top of one that
 * exists.
 */
async function startGhost(issueId: string): Promise<StartOutcome> {
  const issue = pollCoordinator.getGlobalIssues().find((i) => i.id === issueId);
  if (!issue) return "gone";
  const state = issueSessionStateFor(issue);
  return startWorkOnIssue(issue, state?.state ?? "none", state?.sessionName);
}

/**
 * Start every issue under a group header as one session.
 *
 * This is the native shape of the problem it solves: product files a feature as
 * five tickets, and five tickets is one branch and one merge request, not five
 * worktrees. The group is the tracker's own — whatever `groupBy` axis the panel
 * is showing — so there is no new concept to learn and nothing to configure.
 *
 * Four rules, and each is a refusal to guess:
 *
 * **Issues already living in a session are dropped, not moved.** An issue
 * belongs to one session (`resolveIssueSession`), so pulling one out of
 * somebody's running work to satisfy a group start would silently detach it.
 * They are reported, not swallowed.
 *
 * **All the remaining issues must route to one repo.** A session has one
 * worktree, so a group spanning two `teamRepoMap` entries has no single answer
 * and gets an error naming the repos rather than a session in the wrong one.
 * This is also what catches two same-named projects in different teams being
 * merged into one group by the grouping axis.
 *
 * **The name is confirmed, never derived silently.** The session name is also
 * the branch name and the worktree directory, and unlike a single issue there
 * is no tracker-supplied `branchName` to inherit — so the group label is a
 * starting point the user edits, on screen, before anything is created.
 *
 * **The count is in the header.** Pressing `n` on a group is otherwise
 * indistinguishable from pressing it on an issue, and a 40-issue team header is
 * a group too.
 */
async function startIssueGroup(
  label: string,
  issues: import("./adapters/types").Issue[],
): Promise<void> {
  if (issues.length === 0) return;
  if (!ptyClientName) await resolveClientName();
  if (!ptyClientName) return;

  const states = getIssueSessionStates();
  const taken = issues.filter((i) => states.get(i.id)?.state === "session");
  const fresh = issues.filter((i) => states.get(i.id)?.state !== "session");

  if (fresh.length === 0) {
    showNotice({
      title: "Already Started",
      message: `Every issue in ${label || "this group"} already has a session.`,
      tone: "plain",
    });
    return;
  }

  // Grouped by **Project**, not by directory. Two Projects can share a
  // directory, so a path-keyed check would happily merge a set that belongs to
  // two different teams' work — and the session it created would carry one
  // stamp for issues routed to both.
  const byProject = new Map<string, { title: string; ids: string[] }>();
  // Built once: the loop below is per issue, and rebuilding this inside it is
  // sessions x contexts x issues to answer one question per issue.
  const sessionIndex = sessionByIssueId();
  for (const issue of fresh) {
    const outcome = resolveIssueProjectFor(issue, sessionIndex);
    if (outcome.kind !== "resolved") {
      showNotice({
        title: outcome.kind === "unclaimed" ? "No Project For This Team" : "Project Not Resolved",
        message: describeRoutingOutcome(issue, outcome),
        hint: outcome.kind === "unclaimed"
          ? "Create a project for the team in Settings, then try again."
          : "Start one of these on its own first, and jmux will remember the choice.",
        tone: "error",
      });
      return;
    }
    const seen = byProject.get(outcome.project.id);
    if (seen) seen.ids.push(issue.identifier);
    else byProject.set(outcome.project.id, { title: outcome.project.title, ids: [issue.identifier] });
  }
  if (byProject.size > 1) {
    showNotice({
      title: "Group Spans Several Projects",
      message: `${label || "This group"} covers ${byProject.size} projects, and a session has one worktree.`,
      hint: [...byProject.values()].map((p) => `${p.title}: ${p.ids.join(", ")}`).join("  ·  "),
      tone: "error",
    });
    return;
  }

  const groupProjectId = [...byProject.keys()][0]!;
  const groupProject = (configStore.config.projects ?? []).find((p) => p.id === groupProjectId)!;
  const repoDir = groupProject.dir;
  const settings = repoSettingsFor(repoDir, groupProjectId);
  const skipped = taken.length > 0 ? `  (${taken.length} already started)` : "";

  const nameModal = new InputModal({
    header: `Start ${fresh.length} issues in one session${skipped}`,
    subheader: `${fresh.map((i) => i.identifier).join(", ")} — names the session, branch and worktree`,
    // Slugified, not merely tmux-sanitized. The label is a tracker project
    // name — arbitrary human text with spaces and punctuation — and this string
    // becomes the branch and the worktree directory as well as the session.
    value: slugifyName(label) || slugifyName(fresh[0]!.identifier),
  });
  nameModal.open();
  openModal(nameModal, async (value) => {
    // The typed value gets the same treatment. Pre-filling a safe name is not
    // enough: the field is editable, and a space typed into it splits the
    // worktree command into separate arguments — which is how a start once
    // produced a worktree called `Bulk` and an agent waiting forever for a
    // directory that was never going to exist.
    const typed = String(value);
    const session = sanitizeBranchName(typed);
    if (!session) return;
    if (session !== typed.trim()) showToast(`session named ${session}`);

    // A live session on the name is somewhere to go, not something to create;
    // a worktree without one is a resumable attempt. Same three states the
    // single-issue flow resolves, decided here because the name is the user's
    // rather than derived from an issue.
    if (currentSessions.some((s) => s.name === session)) {
      for (const issue of fresh) attachIssueTo(session, issue);
      await control.sendCommand(`switch-client -c ${ptyClientName} -t ${tq(session)}`);
      return;
    }

    await provisionIssueSession({
      session,
      issues: fresh,
      repoDir,
      settings,
      baseBranch: settings.defaultBaseBranch,
      worktreeExists: existsSync(issueWorktreePath(repoDir, session)),
      prompt: (tracker) => tracker.buildGroupPrompt(fresh, label),
      failureSubject: label || `${fresh.length} issues`,
    });
  });
}

/**
 * Attach an issue to a session that already exists, moving it off any session
 * that already claimed it.
 *
 * The move is the point. A session carries many issues, but an issue belongs to
 * *one* session — `resolveIssueSession` returns a single answer and everything
 * downstream depends on that. Two explicit claims don't corrupt anything, but
 * `explicitIssueLinks()` breaks the tie with "the current session wins", so the
 * answer changes as you switch sessions: the sidebar shows the issue started
 * here, then there. The CLI refuses this outright (`decideIssueLink`); the TUI
 * has the user in front of it and an unambiguous instruction, so it honours the
 * instruction and reports what it did.
 *
 * Only *explicit* links are moved. A claim by name derivation is not a link and
 * needs no removal — an explicit link already outranks it. But both explicit
 * *stores* are cleared: stealing only the `state.json` claim left a session
 * whose `@jmux-linear-issue` still named the issue, which is the two-claim state
 * this exists to prevent — arrived at by the very key meant to resolve it.
 *
 * Provisioning does not go through here: it links a session that does not exist
 * yet, and reaches that path only when nothing else claims the issue.
 */
function attachIssueTo(
  sessionName: string,
  issue: import("./adapters/types").Issue,
): { movedFrom: string | null } {
  let movedFrom: string | null = null;
  for (const session of currentSessions) {
    if (session.name === sessionName) continue;
    if (removeIssueLinkFrom(session.name, issue)) movedFrom = session.name;
  }
  sessionState.addLink(sessionName, { type: "issue", id: issue.id });
  pollCoordinator.addLinkedIssue(sessionName, issue);
  invalidateSessionIssueIndex();

  // Crossing a Project boundary is reported, not refused and not acted on. The
  // user linked *this issue* to *this session*, which is a statement about one
  // issue — writing a route from it would be inventing a rule they did not
  // make, and refusing would reject the ordinary case of a feature filed under
  // two teams.
  const target = currentSessions.find((x) => x.name === sessionName);
  // Resolved with an *empty* session index, deliberately. The question is where
  // this issue routes by configuration — not where it sits now. Consulting
  // sessions would find the link made two lines above, return `via: "existing
  // session"` naming this very session's Project, and make the comparison below
  // always equal: a disclosure that could never fire.
  const drift = attachProjectDrift(
    target?.projectId ?? null,
    resolveIssueProjectFor(issue, new Map()),
  );
  if (drift) {
    const mine = projectById(configStore.config.projects ?? [], drift.sessionProjectId);
    showToast(
      `${issue.identifier} routes to ${drift.issueProject.title}, not ${mine?.title ?? drift.sessionProjectId}`,
    );
  }
  return { movedFrom };
}

/**
 * Add an issue to a session that already exists, instead of provisioning one.
 *
 * The write is the same `state.json` link the L key makes, which is what makes
 * this cheap: everything downstream — the sidebar badge, the stage band, ghost
 * suppression, `workflow board` — already reads a *list* of links per session,
 * so there is nothing to teach about the second issue.
 *
 * Deliberately does not switch to the session. Claiming work is not the same as
 * going to do it, and a picker that teleported you would make "which session is
 * this?" an expensive question to ask.
 */
/**
 * How a session is named in a `ListModal` picker.
 *
 * Both strings, for the same reason the command palette carries both: a
 * `ListModal` fuzzy-matches the label and nothing else, so a human who has
 * typed `tra-123` for two days must not have to learn a new string to reach
 * the same session. Listing only the raw name is the slug-mapping this feature
 * exists to remove; listing only the title takes the old address away.
 */
function sessionPickerLabel(session: SessionInfo): string {
  const shown = displaySessionName(session);
  return shown === session.name ? session.name : `${shown} (${session.name})`;
}

function attachIssueToSession(issueId: string): void {
  const issue = pollCoordinator.getGlobalIssues().find((i) => i.id === issueId);
  if (!issue) return;

  // Current session first: it is the overwhelmingly likely target, and the
  // annotation shows what each one already carries so the choice is made
  // against the work, not against a list of names.
  const currentName = focusedSessionName();
  const ordered = [...currentSessions].sort((a, b) =>
    (a.name === currentName ? 0 : 1) - (b.name === currentName ? 0 : 1),
  );
  const items = ordered.map((s) => ({
    id: s.name,
    label: sessionPickerLabel(s),
    annotation: formatIssueBadge(pollCoordinator.getContext(s.name)?.issues ?? []) ?? "",
  }));
  if (items.length === 0) return;

  const picker = new ListModal({
    items,
    header: `Add ${issue.identifier} to session`,
    subheader: issue.title,
  });
  picker.open();
  openModal(picker, (selected) => {
    const sel = selected as { id: string };
    if (!sel?.id) return;
    const { movedFrom } = attachIssueTo(sel.id, issue);
    showToast(
      movedFrom
        ? `${issue.identifier} → ${sel.id} (moved from ${movedFrom})`
        : `${issue.identifier} → ${sel.id}`,
    );
  });
}

/** Start (or switch to) whatever is at the top of the queue rotation. */
async function startUpNext(): Promise<void> {
  const next = upNextIssue();
  if (!next) return;
  const state = getIssueSessionStates().get(next.issue.id);
  await startWorkOnIssue(next.issue, state?.state ?? "none", state?.sessionName);
}

/**
 * Explicit issue→session links, from both stores that hold them.
 *
 * `state.json` is the TUI's own store, keyed by the tracker's issue id; the
 * `@jmux-linear-issue` tmux option is what `jmux ctl` writes, keyed by whatever
 * identifier the agent passed. Both are indexed here through `linkKey` and
 * `resolveIssueSession` looks up both forms, which is what lets the sidebar see
 * work an agent started without either store adopting the other's key.
 *
 * An explicit link (set with the L key) wins over the workflow-derived name so
 * re-linking an issue to a different session is honoured. If several live
 * sessions claim the same issue, the current one wins.
 */
function explicitIssueLinks(): Map<string, string> {
  const currentName = focusedSessionName() ?? "";
  const links = new Map<string, string>();
  const add = (rawKey: string, sessionName: string) => {
    const key = linkKey(rawKey);
    if (!key) return;
    const existing = links.get(key);
    if (!existing || sessionName === currentName) links.set(key, sessionName);
  };
  for (const session of currentSessions) {
    for (const id of sessionState.getLinkedIssueIds(session.name)) add(id, session.name);
    for (const id of session.issueLinks ?? []) add(id, session.name);
  }
  return links;
}

/**
 * The ids in a session's `@jmux-linear-issue` option, as of the last
 * session-list refresh.
 *
 * Read off `SessionInfo` rather than by asking tmux, because `fetchSessions`
 * already selects the option in its `list-sessions` format — a second query
 * would be a slower way to get an answer that can only be staler.
 */
function optionIssueLinks(sessionName: string): string[] {
  return currentSessions.find((s) => s.name === sessionName)?.issueLinks ?? [];
}

/**
 * Rewrite a session's `@jmux-linear-issue` option, unsetting it when empty.
 *
 * Unset rather than set-to-"" so `parseIssueLinkOption` and tmux's own
 * `#{@jmux-linear-issue}` agree about a session with no links, and so the
 * option does not linger as an empty string that reads as "configured".
 *
 * `SessionInfo.issueLinks` is patched in the same breath: the next
 * `fetchSessions` would fix it anyway, but every caller here goes on to consult
 * the link set, and one of them (`attachIssueTo`) writes several sessions in a
 * loop.
 *
 * Returns whether tmux accepted the write. Callers must not treat a refusal as
 * a removal: the link survives in the option, the next `fetchSessions` reads it
 * straight back, and reporting success would be the same silent no-op that
 * matching on one id form used to produce.
 */
function writeOptionIssueLinks(sessionName: string, ids: readonly string[]): boolean {
  const ok = ids.length > 0
    ? runTmux(["set-option", "-t", sessionName, ISSUE_LINK_OPTION, formatIssueLinkOption(ids)]).ok
    : runTmux(["set-option", "-t", sessionName, "-u", ISSUE_LINK_OPTION]).ok;
  if (!ok) return false;
  const session = currentSessions.find((s) => s.name === sessionName);
  if (session) {
    if (ids.length > 0) session.issueLinks = [...ids];
    else delete session.issueLinks;
  }
  return true;
}

/**
 * Every issue explicitly linked to a session, across both stores.
 *
 * "Explicit" is the load-bearing word: a session's context also carries issues
 * discovered from its branch and from its merge requests, and those are not
 * links — there is nothing to remove, so offering them to an unlink prompt
 * would be offering an action that cannot work.
 */
function explicitIssueLinkIds(sessionName: string): string[] {
  return mergeIssueLinkIds(
    sessionState.getLinkedIssueIds(sessionName),
    optionIssueLinks(sessionName),
  );
}

/**
 * Drop an issue's explicit link from a session, in whichever store holds it.
 *
 * Both are checked every time rather than the caller choosing: the TUI's `L`
 * key writes `state.json` and `ctl issue link` writes the tmux option, and by
 * the time something is being unlinked nobody remembers which made it.
 *
 * Both of the issue's names are checked too, and that is not belt-and-braces:
 * the stores key on *different* things — `state.json` on the tracker's id, the
 * option on whatever identifier was typed at `ctl issue link` — so matching a
 * UUID alone silently leaves a `TRA-123` link in place, and the issue comes
 * straight back on the next poll.
 *
 * Returns whether anything was actually removed.
 */
function removeIssueLinkFrom(
  sessionName: string,
  issue: Pick<import("./adapters/types").Issue, "id" | "identifier">,
): boolean {
  let removed = false;

  for (const stored of sessionState.getLinkedIssueIds(sessionName)) {
    if (!isIssueLinkFor(stored, issue)) continue;
    // The stored spelling, not the caller's: removeLink matches ids exactly.
    sessionState.removeLink(sessionName, { type: "issue", id: stored });
    removed = true;
  }

  const option = optionIssueLinks(sessionName);
  const remaining = withoutIssueLink(option, issue);
  if (remaining.length !== option.length) {
    // Only a write tmux accepted counts. A refused one leaves the link in the
    // option for the next poll to read back, so claiming removal here would
    // report a success the user can watch undo itself.
    removed = writeOptionIssueLinks(sessionName, remaining) || removed;
  }

  if (removed) {
    pollCoordinator.removeLinkedIssue(sessionName, issue.id);
    invalidateSessionIssueIndex();
  }
  return removed;
}

/**
 * Session state for a single issue.
 *
 * Split out of `getIssueSessionStates` because the ghost preview needs the
 * answer for exactly one issue, on every repaint. The map form walks every
 * global issue and `existsSync`es each candidate worktree path — fine once per
 * poll, a synchronous scan of the whole backlog per frame when pty output is
 * driving repaints.
 *
 * `links` and `liveSessions` are optional so the batch caller builds each index
 * once instead of once per issue.
 */
function issueSessionStateFor(
  issue: import("./adapters/types").Issue,
  links?: Map<string, string>,
  liveSessions?: Set<string>,
): IssueSessionInfo | undefined {
  const repoDir = issueRepoDir(issue);
  return resolveIssueSession({
    issue,
    links: links ?? explicitIssueLinks(),
    liveSessions: liveSessions ?? new Set(currentSessions.map((s) => s.name)),
    repoDir,
    sessionNameTemplate: repoDir ? repoSettingsFor(repoDir).sessionNameTemplate : "",
    worktreeExists: existsSync,
  });
}

function getIssueSessionStates(): Map<string, IssueSessionInfo> {
  const states = new Map<string, IssueSessionInfo>();
  const links = explicitIssueLinks();
  const liveSessions = new Set(currentSessions.map((s) => s.name));
  for (const issue of pollCoordinator.getGlobalIssues()) {
    const info = issueSessionStateFor(issue, links, liveSessions);
    if (info) states.set(issue.id, info);
  }
  return states;
}

/**
 * Select an issue in the panel *if the panel is already showing an issues tab*.
 *
 * Deliberately passive: it never opens the panel, never switches tabs and never
 * takes keyboard focus. Capture exists so you don't lose your place, so it must
 * not yank you somewhere — but if the list is already on screen, leaving the
 * new issue unhighlighted would be its own small lie.
 */
function selectIssueInOpenPanel(issueId: string): void {
  if (!diffPanel.isActive()) return;
  const view = panelViews.find((v) => v.id === infoPanel.activeTab);
  if (!view || view.source !== "issues") return;
  const viewState = viewStates.get(view.id);
  if (!viewState) return;

  const rawItems = transformIssues(issuesForView(view), new Set(), getIssueSessionStates(), mrsByUrl());
  const nodes = buildViewNodes(rawItems, view, viewState.collapsedGroups);
  const index = nodes.findIndex(
    (n) => n.kind === "item" && n.item.type === "issue" && n.item.id === issueId,
  );
  if (index < 0) return;

  moveSelection(viewState, index);
  const { listRows } = panelViewLayout(layout.ptyRows, viewState);
  if (index >= viewState.scrollOffset + listRows) {
    viewState.scrollOffset = index - listRows + 1;
  } else if (index < viewState.scrollOffset) {
    viewState.scrollOffset = index;
  }
}

/**
 * Highlight the issue that represents `sessionName`, in whichever tab holds it.
 *
 * "Represents" is `drivingIssue` — the same rule the sidebar badge, the stage
 * band and parking all use. This used to take the first linked issue in *view
 * order*, which for a session carrying several meant the sidebar named one
 * ticket and the panel highlighted a different one, with the pairing changing
 * as you re-sorted a tab.
 *
 * The driving issue can legitimately be absent from every tab — a queue's
 * filter may exclude it — so any other linked issue is still better than
 * nothing, and that fallback is the old behaviour, kept.
 */
function focusPanelOnSessionIssue(sessionName: string): void {
  // Both link stores, and read synchronously: this has to reflect a link
  // `onPanelCreateSession` just made, before pollCoordinator has resolved a
  // context for the new session.
  const linkIds = explicitIssueLinkIds(sessionName);
  if (linkIds.length === 0) {
    // No linked issues — clear selection in any issues view so the previous
    // session's issue doesn't stay highlighted.
    for (const view of panelViews) {
      if (view.source !== "issues") continue;
      const viewState = viewStates.get(view.id);
      if (viewState) moveSelection(viewState, -1);
    }
    return;
  }

  const ctx = pollCoordinator.getContext(sessionName);
  const driving = drivingIssue(ctx?.issues ?? []);
  // The `sessionLinked` flag feeds sorting and the row dot, so it wants every
  // spelling of every link: resolved ids from the context, raw ids from the
  // stores for links too fresh to have resolved.
  const linkedIssueIds = new Set([...linkIds, ...(ctx?.issues ?? []).map((i) => i.id)]);

  const isLinked = (item: import("./panel-view-renderer").RenderableItem) =>
    item.type === "issue"
    && linkIds.some((id) => isIssueLinkFor(id, item.raw as import("./adapters/types").Issue));

  // Two sweeps of the tabs, not one: the driving issue has to beat a
  // merely-linked issue sitting in an *earlier* tab, so every tab must be asked
  // the narrow question before any is asked the broad one.
  if (driving && focusPanelWhere(byIssueId(driving.id), linkedIssueIds)) return;
  focusPanelWhere(isLinked, linkedIssueIds);
}

const byIssueId = (issueId: string) =>
  (item: import("./panel-view-renderer").RenderableItem) =>
    item.type === "issue" && item.id === issueId;

/**
 * Select, reveal and switch to the first item any issues tab holds matching
 * `wanted`. Returns whether anything matched.
 *
 * `linkedIds` only feeds `transformIssues`' session-linked flag, which decides
 * the row dot and (under `sessionLinkedFirst`) the ordering — so it has to be
 * the same set the panel would draw with, or the index found here addresses a
 * different row than the one on screen.
 */
function focusPanelWhere(
  wanted: (item: import("./panel-view-renderer").RenderableItem) => boolean,
  linkedIds: Set<string>,
): boolean {
  for (const view of panelViews) {
    if (view.source !== "issues") continue;
    const viewState = viewStates.get(view.id);
    if (!viewState) continue;

    const rawItems = transformIssues(issuesForView(view), linkedIds, getIssueSessionStates(), mrsByUrl());
    const nodes = buildViewNodes(rawItems, view, viewState.collapsedGroups);

    const index = nodes.findIndex((n) => n.kind === "item" && wanted(n.item));
    if (index < 0) continue;

    moveSelection(viewState, index);
    const { listRows } = panelViewLayout(layout.ptyRows, viewState);
    if (index >= viewState.scrollOffset + listRows) {
      viewState.scrollOffset = index - listRows + 1;
    } else if (index < viewState.scrollOffset) {
      viewState.scrollOffset = index;
    }
    infoPanel.setActiveTab(view.id);
    inputRouter.setPanelTabsActive(true);
    return true;
  }
  return false;
}

/**
 * Put one specific issue in the panel — what clicking a disclosed sidebar row
 * means, as against `focusPanelOnSessionIssue`'s "whichever issue represents
 * this session".
 */
function focusPanelOnIssue(issueId: string): void {
  const sessionName = focusedSessionName() ?? "";
  const ctx = pollCoordinator.getContext(sessionName);
  const linkedIds = new Set([
    ...explicitIssueLinkIds(sessionName),
    ...(ctx?.issues ?? []).map((i) => i.id),
  ]);
  focusPanelWhere(byIssueId(issueId), linkedIds);
}

/**
 * Directories `Ctrl-a n` offers, Projects first.
 *
 * A configured Project is a repo the user has already adopted, so it leads —
 * and this is what stops `projectDirs` being load-bearing for making a session
 * at all, which was one of the three reported failures. A repo that belongs to
 * no Project still appears, from the scan cache, so Projects never become
 * mandatory before jmux is usable.
 *
 * Deduplicated by path: several Projects may share a directory, and offering it
 * twice would ask the user to choose between two identical rows.
 */
function newSessionDirs(): Array<{ dir: string; label?: string }> {
  const live = (configStore.config.projects ?? []).filter((p) => p.deletedAt === undefined);
  const out: Array<{ dir: string; label?: string }> = [];
  // Projects first, and each is its own row even when two share a directory:
  // that is the monorepo-serving-two-teams shape, and collapsing them to one
  // path makes them indistinguishable at the moment the user has to choose.
  // projectLabel is what stops the two rows reading identically.
  for (const p of live) {
    out.push({
      dir: p.dir,
      label: projectLabel(p, live, (id) => cachedTeams.find((t) => t.id === id)?.name ?? null),
    });
  }
  // Then whatever the scan found, minus anything a Project already offered —
  // a bare path below a named row is the same destination said twice.
  const claimed = new Set(live.map((p) => p.dir));
  const scanned = cachedProjectDirs.length > 0 ? cachedProjectDirs : [homedir()];
  for (const d of scanned) {
    if (claimed.has(d)) continue;
    claimed.add(d);
    out.push({ dir: d });
  }
  return out;
}


let viewSaveTimer: ReturnType<typeof setTimeout> | null = null;
function debouncedViewSave(view: PanelView): void {
  if (viewSaveTimer) clearTimeout(viewSaveTimer);
  viewSaveTimer = setTimeout(() => {
    viewSaveTimer = null;
    configStore.saveView(view);
  }, 500);
}

const projectDirsCachePath = resolve(homedir(), ".config", "jmux", "cache", "project-dirs.json");

// In-memory cache — populated from disk at startup, refreshed in background
let cachedProjectDirs: string[] = loadProjectDirsCache(projectDirsCachePath);
let projectDirsScanInFlight: Promise<string[]> | null = null;

async function scanProjectDirsAsync(): Promise<string[]> {
  let searchDirs: string[] = (configStore.config.projectDirs ?? []).map((d: string) => d.replace("~", homedir()));
  if (searchDirs.length === 0) {
    searchDirs = ["Code", "Projects", "src", "work", "dev"].map(d => resolve(homedir(), d));
  }
  searchDirs = searchDirs.filter(d => existsSync(d));
  if (searchDirs.length === 0) return [homedir()];
  const proc = Bun.spawn([
    "find", ...searchDirs, "-maxdepth", "4",
    "(", "-name", "node_modules", "-o", "-name", ".git", "-o", "-name", "vendor",
          "-o", "-name", ".cache", "-o", "-name", "target", ")",
    "-prune", "-name", ".git", "-print",
  ], {
    stdout: "pipe", stderr: "ignore",
  });
  const stdout = (await new Response(proc.stdout).text()).trim();
  if (!stdout) return [homedir()];
  const dirs = stdout.split("\n").map(p => p.replace(/\/\.git$/, "")).sort();
  return [homedir(), ...new Set(dirs)];
}

// Kick off a background scan, updating cache + disk + optionally the active modal.
// Returns immediately; the scan runs async. Multiple concurrent calls dedupe.
function refreshProjectDirsInBackground(onUpdate?: (dirs: string[]) => void): void {
  if (projectDirsScanInFlight) {
    // Already scanning — attach to existing scan
    if (onUpdate) {
      projectDirsScanInFlight.then((dirs) => onUpdate(dirs)).catch(() => {});
    }
    return;
  }
  projectDirsScanInFlight = scanProjectDirsAsync();
  projectDirsScanInFlight
    .then((dirs) => {
      cachedProjectDirs = dirs;
      saveProjectDirsCache(projectDirsCachePath, dirs);
      if (onUpdate) onUpdate(dirs);
    })
    .catch(() => {})
    .finally(() => {
      projectDirsScanInFlight = null;
    });
}

function getNewSessionProviders(preScannedDirs: Array<{ dir: string; label?: string }>): NewSessionProviders {
  return {
    scanProjectDirs: () => preScannedDirs,
    isBareRepo: (dir) => {
      try {
        const result = Bun.spawnSync(["git", "--git-dir", `${dir}/.git`, "config", "--get", "core.bare"], {
          stdout: "pipe", stderr: "ignore",
        });
        return result.stdout.toString().trim() === "true";
      } catch { return false; }
    },
    getWorktrees: (dir) => {
      const result = Bun.spawnSync(["git", "--git-dir", `${dir}/.git`, "worktree", "list", "--porcelain"], {
        stdout: "pipe", stderr: "ignore",
      });
      const lines = result.stdout.toString().split("\n");
      const worktrees: Array<{ name: string; path: string }> = [];
      let currentPath = "";
      for (const line of lines) {
        if (line.startsWith("worktree ")) currentPath = line.slice(9);
        if (line.startsWith("branch refs/heads/")) {
          worktrees.push({ name: line.slice(18), path: currentPath });
        }
      }
      return worktrees;
    },
    getRemoteBranches: (dir) => {
      const result = Bun.spawnSync(["git", "--git-dir", `${dir}/.git`, "for-each-ref",
        "--format=%(refname:short)", "refs/remotes/origin/"], {
        stdout: "pipe", stderr: "ignore",
      });
      return result.stdout.toString().trim().split("\n")
        .map(b => b.replace("origin/", ""))
        .filter(b => b && b !== "HEAD")
        .sort();
    },
    getDefaultBranch: (dir) => {
      for (const b of ["main", "master", "develop"]) {
        const result = Bun.spawnSync(["git", "--git-dir", `${dir}/.git`, "rev-parse", "--verify", `refs/remotes/origin/${b}`], {
          stdout: "ignore", stderr: "ignore",
        });
        if (result.exitCode === 0) return b;
      }
      return "";
    },
  };
}

async function handlePaletteAction(result: PaletteResult): Promise<void> {
  const { commandId, sublistOptionId } = result;

  // Dynamic: switch to session. Route through leaveGlass so selecting a session
  // from the palette while the Command Center is up tears down the glass first —
  // otherwise the client switches but the render stays on the overview.
  if (commandId.startsWith("switch-session:")) {
    const sessionId = commandId.slice("switch-session:".length);
    await leaveGlass(sessionId);
    return;
  }

  // Dynamic: switch to window
  if (commandId.startsWith("switch-window:")) {
    const windowId = commandId.slice("switch-window:".length);
    await handleTabClick(windowId);
    return;
  }

  // Dynamic: toggle sidebar group (the suffix is the axis-namespaced collapse key)
  if (commandId.startsWith("toggle-group:")) {
    const key = commandId.slice("toggle-group:".length);
    sidebar.toggleGroup(key);
    scheduleRender();
    return;
  }

  // Pin/unpin session
  if (commandId === "pin-session" || commandId === "unpin-session") {
    const currentName = focusedSessionName();
    if (currentName) {
      if (commandId === "pin-session") {
        pinnedSessions.add(currentName);
      } else {
        pinnedSessions.delete(currentName);
      }
      sidebar.setPinnedSessions(pinnedSessions);
      configStore.set("pinnedSessions", [...pinnedSessions]);
      scheduleRender();
    }
    return;
  }

  if (commandId === "toggle-park-session") {
    const currentName = focusedSessionName();
    if (currentName) toggleParked(currentName);
    return;
  }

  if (commandId === "start-up-next") {
    await startUpNext();
    return;
  }

  if (commandId === "save-view-as-tab") {
    const view = panelViews.find((v) => v.id === infoPanel.activeTab);
    if (!view) return;
    const modal = new InputModal({
      header: "Save view as tab",
      subheader: "Name this queue",
      value: view.label,
    });
    modal.open();
    openModal(modal, async (value) => {
      const label = (value as string).trim();
      if (!label) return;
      // Configure-by-demonstration: the panel's own g/G//? cycling has already
      // shaped this view against real data, so saving is a rename + clone
      // rather than a form the user has to fill in blind.
      const id = `${label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${Date.now().toString(36)}`;
      configStore.saveView({ ...view, id, label });
      panelViews = parseViews(configStore.config.panelViews, warnConfig);
      viewStates.set(id, createViewState());
      refreshPanelViews();
      // A saved view is a new stage as far as the sidebar is concerned, so the
      // stage band has to be re-derived against it.
      recomputeSessionBands();
      scheduleRender();
    });
    return;
  }

  // Pin/unpin the pane a Command Center command acts on — the glass tile's
  // displayed pane in the grid, the current session's active pane otherwise
  // (`resolveCcTargetPaneId`, shared with buildPaletteCommands so the row
  // offered and the pane acted on can't disagree). Pin no longer takes a tab:
  // it keeps this pane's session on the grid and prefers this pane as its
  // face; unpin drops that preference.
  if (commandId === "pin-pane") {
    const paneId = resolveCcTargetPaneId();
    if (!paneId) return;
    for (const cmd of buildPinCommands("pin", paneId)) glassRunner.run(cmd.args);
    invalidateGrid();
    return;
  }

  if (commandId === "unpin-pane") {
    const paneId = resolveCcTargetPaneId();
    if (!paneId) return;
    for (const cmd of buildPinCommands("unpin", paneId)) glassRunner.run(cmd.args);
    invalidateGrid();
    return;
  }

  if (commandId === "sidebar-group" && sublistOptionId) {
    applySidebarGroup(sublistOptionId as GroupMode);
    scheduleRender();
    return;
  }
  if (commandId === "sidebar-sort" && sublistOptionId) {
    applySidebarSort(sublistOptionId as SortMode);
    scheduleRender();
    return;
  }
  if (commandId === "sidebar-filter" && sublistOptionId) {
    applySidebarFilter(sublistOptionId as FilterMode);
    scheduleRender();
    return;
  }

  if (commandId === "switch-cc-view" && sublistOptionId) {
    if (!inGlass) { await enterGlass(); }
    switchGlassView(sublistOptionId);
    return;
  }

  if (commandId === "save-cc-view") { openInputModalForSaveView(); return; }
  if (commandId === "rename-cc-view") { openInputModalForRenameView(); return; }
  if (commandId === "delete-cc-view") { deleteCcView(); return; }

  if (commandId === "show-hidden-sessions" && sublistOptionId) {
    for (const cmd of buildGridHiddenCommands("unhide", sublistOptionId)) glassRunner.run(cmd.args);
    invalidateGrid();
    // Clearing the hide is not the same as the session appearing: the active
    // view's filter still has to select it, and a session hidden while idle
    // usually still is. Without this the row simply leaves the palette — which
    // reads as "done" while the grid is unchanged, the same silent-no-op the
    // hide list exists to prevent.
    const name = currentSessions.find((s) => s.id === sublistOptionId)?.name ?? sublistOptionId;
    showNotice({
      title: "Command Center",
      message: `${name} is no longer hidden. It joins the grid when the current view selects it — ⌃a f widens the filter.`,
    });
    return;
  }

  // Static commands — many reuse existing handlers
  if (!ptyClientName) await resolveClientName();
  if (!ptyClientName) return;

  switch (commandId) {
    case "new-issue": {
      openCreateIssueModal();
      return;
    }
    case "new-session": {
      // Open modal immediately with whatever is in the cache (could be empty
      // on a cold first start). Kick off a background rescan and update the
      // modal live when it completes.
      const modal = new NewSessionModal(getNewSessionProviders(newSessionDirs()));
      modal.open();
      refreshProjectDirsInBackground(() => {
        // Re-derived, not passed through: the scan yields bare paths, and
        // handing those straight to the modal would replace the named Project
        // rows with anonymous ones the moment it finished.
        modal.updateProjectDirs(newSessionDirs());
        scheduleRender();
      });
      openModal(modal, async (value) => {
        const result = value as NewSessionResult;
        const parentClient = ptyClientName;
        if (!parentClient) return;
        try {
          switch (result.type) {
            case "standard": {
              const session = sanitizeTmuxSessionName(result.name);
              await control.sendCommand(`new-session -d -e ${tq(`OTEL_RESOURCE_ATTRIBUTES=tmux_session_name=${session}`)} -s ${tq(session)} -c ${tq(result.dir)}`);
              await control.sendCommand(`switch-client -c ${parentClient} -t ${tq(session)}`);
              break;
            }
            case "existing_worktree": {
              const session = sanitizeTmuxSessionName(result.branch);
              await control.sendCommand(`new-session -d -e ${tq(`OTEL_RESOURCE_ATTRIBUTES=tmux_session_name=${session}`)} -s ${tq(session)} -c ${tq(result.path)}`);
              await control.sendCommand(`switch-client -c ${parentClient} -t ${tq(session)}`);
              break;
            }
            case "new_worktree": {
              // Use one sanitized name everywhere so the worktree directory,
              // the `wtm create` argument, and the tmux session all agree —
              // otherwise a user-typed name like `foo.bar` creates a `foo.bar`
              // directory but a `foo_bar` session, drifting the two apart.
              const session = sanitizeTmuxSessionName(result.name);
              const wtPath = `${result.dir}/${session}`;
              const createCmd = buildWorktreeCommand({
                wtm: repoSettingsFor(result.dir).wtmIntegration,
                session,
                baseBranch: result.baseBranch,
                noShell: true,
              });
              const cmd = `${createCmd}; cd ${session}; exec $SHELL`;
              await control.sendCommand(`new-session -d -e ${tq(`OTEL_RESOURCE_ATTRIBUTES=tmux_session_name=${session}`)} -s ${tq(session)} -c ${tq(result.dir)} ${tq(cmd)}`);
              const waitCmd = `while [ ! -d ${tq(wtPath)} ]; do sleep 0.2; done; cd ${tq(wtPath)} && exec $SHELL`;
              await control.sendCommand(`split-window -h -d -t ${tq(session)} -c ${tq(result.dir)} ${tq(waitCmd)}`);
              await control.sendCommand(`switch-client -c ${parentClient} -t ${tq(session)}`);
              break;
            }
          }
          // When launched from the Command Center, drop the overview chrome now
          // that the client has switched onto the freshly created session.
          exitGlass();
        } catch (err) {
          showNewSessionError(result, err);
        }
      });
      return;
    }
    case "kill-session": {
      // The focused session, never `currentSessionId`: in the Command Center
      // that is the internal park session, and killing it takes the grid's
      // parking spot with it.
      const target = focusedSessionId();
      if (target) await control.sendCommand(`kill-session -t ${tq(target)}`);
      return;
    }
    case "rename-session": {
      const target = focusedSessionId();
      if (!target) return;
      const currentName = focusedSessionName() ?? "";
      const modal = new InputModal({
        header: "Rename Session",
        subheader: `Current: ${currentName}`,
        value: currentName,
      });
      modal.open();
      openModal(modal, async (name) => {
        // Forget the PRE-rename name: the generator's cache and any in-flight
        // request are keyed on it, and this rename changes what tmux calls the
        // session out from under that key. Forgetting bumps the generation, so
        // a request already dispatched still finishes but its result is
        // discarded on arrival instead of landing under a name that may by
        // then belong to a different session — the MANUAL_SIGNATURE stamp
        // below stops *future* requests, this stops one already in flight.
        titleGenerator?.forget(currentName);
        // The title is unset rather than replaced, so the row falls back to the
        // name the human just typed — the same fallback as every other absence.
        // The `manual` sentinel lives in a tmux option so a restart cannot
        // forget it and generate a title over the top of their name.
        await control.sendCommand(
          `rename-session -t ${tq(target)} ${tq(name as string)} ; ` +
            // `-u` is spelled separately, never packed onto `-t`: `-t` takes an
            // argument, so tmux reads `-tu` as `-t u` and fails with
            // "ambiguous option".
            `set-option -t ${tq(target)} -u ${SESSION_TITLE_OPTION} ; ` +
            `set-option -t ${tq(target)} ${TITLE_SIGNATURE_OPTION} ${tq(MANUAL_SIGNATURE)}`,
        );
      });
      return;
    }
    case "retitle-session": {
      void retitleCurrentSession();
      return;
    }
    case "new-window":
      await handleToolbarAction("new-window");
      return;
    case "rename-window": {
      const currentName = currentWindows.find(w => w.active)?.name ?? "";
      const modal = new InputModal({
        header: "Rename Window",
        subheader: `Current: ${currentName}`,
        value: currentName,
      });
      modal.open();
      openModal(modal, async (name) => {
        await control.sendCommand(`rename-window ${tq(name as string)}`);
        fetchWindows();
      });
      return;
    }
    case "close-window":
      await control.sendCommand("kill-window");
      fetchWindows();
      return;
    case "move-window": {
      const currentWindowName = currentWindows.find(w => w.active)?.name ?? "";
      // The *target* now comes from the session id, not the label: taking a
      // tmux target off a label was only ever safe while the label happened to
      // be the raw session name, which it no longer is.
      const byId = new Map(currentSessions.map((s) => [s.id, s]));
      const sessions = currentSessions
        .filter(s => s.id !== currentSessionId)
        .map(s => ({ id: s.id, label: sessionPickerLabel(s) }));
      if (sessions.length === 0) return;
      const modal = new ListModal({
        header: "Move Window",
        subheader: `Moving: ${currentWindowName} \u2192 ?`,
        items: sessions,
      });
      modal.open();
      openModal(modal, async (value) => {
        const selected = value as ListItem;
        const target = byId.get(selected.id);
        if (!target) return;
        await control.sendCommand(`move-window -t ${tq(target.name + ":")}`);
        fetchWindows();
      });
      return;
    }
    case "split-h":
      await handleToolbarAction("split-h");
      return;
    case "split-v":
      await handleToolbarAction("split-v");
      return;
    case "zoom-pane":
      await control.sendCommand("resize-pane -Z");
      fetchWindows();
      return;
    case "close-pane":
      await control.sendCommand("kill-pane");
      return;
    case "browser-pane":
      await openBrowserPane();
      return;
    case "dev-server":
      await openDevServer();
      return;
    case "open-claude":
      await handleToolbarAction("claude");
      return;
    case "settings-screen":
      toggleSettingsScreen();
      return;
    case "raises-screen":
      toggleRaisesScreen();
      return;
    case "help":
      toggleHelp();
      return;
    case "setup":
      openSetup();
      return;
    // Both modals read the same NumberSpec the settings rows do — the seed,
    // the bounds in the subheader and the parse all come off it. The panel one
    // used to seed its field with the word "auto" and then parseInt it, so it
    // carried the same unsettable-from-its-own-prompt bug as the row.
    case "setting-sidebar-width": {
      const modal = new InputModal({
        header: "Sidebar Width",
        subheader: `Current: ${sidebarWidth} ${rangeHint(SIDEBAR_WIDTH_SPEC)}`,
        value: editNumber(SIDEBAR_WIDTH_SPEC, sidebarWidth),
      });
      modal.open();
      openModal(modal, async (value) => {
        applySidebarWidth(parseNumber(SIDEBAR_WIDTH_SPEC, value as string, sidebarWidth));
      });
      return;
    }
    case "setting-panel-width": {
      const modal = new InputModal({
        header: "Panel Width",
        subheader: `Current: ${infoPanelWidth ?? "auto"} ${rangeHint(PANEL_WIDTH_SPEC)}`,
        value: editNumber(PANEL_WIDTH_SPEC, infoPanelWidth),
      });
      modal.open();
      openModal(modal, async (value) => {
        applyPanelWidth(parseNumber(PANEL_WIDTH_SPEC, value as string, infoPanelWidth));
      });
      return;
    }
    case "setting-wtm": {
      configStore.setRepoDefault("wtmIntegration", !repoDefaultsView().wtmIntegration);
      return;
    }
    case "setting-claude-command": {
      const modal = new InputModal({
        header: "Claude Command",
        subheader: "Command to launch Claude Code from toolbar (global default)",
        value: repoDefaultsView().agentCommand,
      });
      modal.open();
      openModal(modal, async (value) => {
        configStore.setRepoDefault("claudeCommand", value as string);
      });
      return;
    }
    case "setting-edit-workflow": {
      openWorkflowScreen();
      return;
    }
    case "setting-open-screen": {
      toggleSettingsScreen();
      return;
    }
    case "setting-project-dirs": {
      let dirs = configStore.config.projectDirs ?? [];
      if (dirs.length === 0) dirs = ["~/Code", "~/Projects", "~/src", "~/work", "~/dev"];
      const modal = new InputModal({
        header: "Project Directories",
        subheader: "Comma-separated list of directories to search",
        value: dirs.join(", "),
      });
      modal.open();
      openModal(modal, async (value) => {
        const newDirs = (value as string).split(",").map(s => s.trim()).filter(Boolean);
        configStore.set("projectDirs", newDirs);
      });
      return;
    }
    case "setting-cache-timers": {
      const current = configStore.config.cacheTimers !== false;
      configStore.set("cacheTimers", !current);
      return;
    }
    case "setting-running-color":
    case "setting-waiting-color":
    case "setting-complete-color": {
      const state: AgentState =
        commandId === "setting-running-color" ? "running"
        : commandId === "setting-waiting-color" ? "waiting"
        : "complete";
      const modal = new ListModal({
        header: `${state.charAt(0).toUpperCase()}${state.slice(1)} State Color`,
        subheader: `Current: ${currentStateColorName(state)}`,
        items: STATE_COLOR_NAMES.map((name) => ({ id: name, label: name })),
      });
      modal.open();
      openModal(modal, async (value) => {
        persistStateColor(state, (value as ListItem).id);
      });
      return;
    }
    case "setting-code-host": {
      const options = [
        { id: "gitlab", label: "GitLab" },
        { id: "github", label: "GitHub" },
        { id: "none", label: "None (disable)" },
      ];
      const current = configStore.config.adapters?.codeHost?.type ?? "none";
      const modal = new ListModal({
        header: "Code Host",
        subheader: `Current: ${current}`,
        items: options,
      });
      modal.open();
      openModal(modal, async (value) => {
        const selected = value as ListItem;
        configStore.setAdapter("codeHost", selected.id === "none" ? null : { type: selected.id });
      });
      return;
    }
    case "setting-issue-tracker": {
      const options = [
        { id: "linear", label: "Linear" },
        { id: "github", label: "GitHub Issues" },
        { id: "none", label: "None (disable)" },
      ];
      const current = configStore.config.adapters?.issueTracker?.type ?? "none";
      const modal = new ListModal({
        header: "Issue Tracker",
        subheader: `Current: ${current}`,
        items: options,
      });
      modal.open();
      openModal(modal, async (value) => {
        const selected = value as ListItem;
        configStore.setAdapter("issueTracker", selected.id === "none" ? null : { type: selected.id });
      });
      return;
    }
    case "setting-default-branch": {
      const modal = new InputModal({
        header: "Default Base Branch",
        subheader: "Branch to create worktrees from (global default)",
        value: repoDefaultsView().defaultBaseBranch,
      });
      modal.open();
      openModal(modal, async (value) => {
        configStore.setRepoDefault("defaultBaseBranch", value as string);
      });
      return;
    }
    // Replaces the old team → repo map, which the Projects migration deleted
    // the readers of — leaving a command that wrote into a void.
    case "setting-attach-team": {
      const live = (configStore.config.projects ?? []).filter((p) => p.deletedAt === undefined);
      if (live.length === 0) {
        showNotice({
          title: "No Projects",
          message: "There is no project to attach a team to yet.",
          hint: "Open a session in a repo, or add one in Settings.",
          tone: "plain",
        });
        return;
      }
      if (cachedTeams.length === 0) {
        showNotice({
          title: "No Teams",
          message: "The tracker has not reported any teams.",
          hint: adapters.issueTracker?.authState === "ok"
            ? "Wait for the next poll, or check the tracker has teams you can see."
            : `Connect the tracker first — check ${adapters.issueTracker?.authHint ?? "its settings"}.`,
          tone: "plain",
        });
        return;
      }
      const projectPicker = new ListModal({
        header: "Attach a team to which project?",
        items: live.map((p) => ({ id: p.id, label: p.title })),
      });
      projectPicker.open();
      openModal(projectPicker, (projectValue) => {
        const chosen = (projectValue as ListItem | undefined)?.id;
        if (!chosen) return;
        const teamPicker = new ListModal({
          header: "Which team?",
          items: cachedTeams.map((t) => ({ id: t.id, label: t.name })),
        });
        teamPicker.open();
        openModal(teamPicker, (teamValue) => {
          const teamId = (teamValue as ListItem | undefined)?.id;
          if (!teamId) return;
          const project = (configStore.config.projects ?? []).find((p) => p.id === chosen);
          if (!project) return;
          // legacyTeamName is dropped here and only here: an explicit choice
          // supersedes the migrated name, and keeping both would leave two
          // answers to one question.
          const { legacyTeamName: _dropped, ...rest } = project;
          configStore.upsertProject({ ...rest, teamId });
          showToast(`${cachedTeams.find((t) => t.id === teamId)?.name ?? teamId} → ${project.title}`);
        });
      });
      return;
    }
    case "setting-session-template": {
      const modal = new InputModal({
        header: "Session Name Template",
        subheader: "Variables: {identifier}, {title} (global default)",
        value: repoDefaultsView().sessionNameTemplate,
      });
      modal.open();
      openModal(modal, async (value) => {
        configStore.setRepoDefault("sessionNameTemplate", value as string);
      });
      return;
    }
    case "setting-auto-agent": {
      configStore.setRepoDefault("autoLaunchAgent", !repoDefaultsView().autoLaunchAgent);
      return;
    }
    case "link-issue": {
      if (!adapters.issueTracker) return;
      const modal = new InputModal({
        header: "Link Issue",
        subheader: "Search by identifier or title",
        value: "",
      });
      modal.open();
      openModal(modal, async (query) => {
        const results = await adapters.issueTracker!.searchIssues(query as string);
        if (results.length === 0) return;
        const items = results.map((i) => ({ id: i.id, label: `${i.identifier} ${i.title}` }));
        const picker = new ListModal({ items, header: "Select Issue" });
        picker.open();
        openModal(picker, (selected) => {
          const sel = selected as { id: string };
          const issue = results.find((i) => i.id === sel.id);
          if (issue) {
            const sName = focusedSessionName();
            if (sName) attachIssueTo(sName, issue);
          }
        });
      });
      return;
    }
    case "unlink-issue": {
      const sName = focusedSessionName() ?? "";
      // Both stores. Listing only `state.json` meant an issue an agent linked
      // with `ctl issue link` showed in the badge and could not be removed from
      // the TUI at all — the human could see the link but not undo it.
      const linkIds = explicitIssueLinkIds(sName);
      if (linkIds.length === 0) return;
      const ctx = pollCoordinator.getContext(sName);
      // Each store keys on a different thing, so a stored id is matched against
      // both of the resolved issue's names before falling back to showing the
      // raw id — which is what an unresolvable link looks like, and still worth
      // offering: an id nothing resolves is exactly the one worth unlinking.
      const resolve = (stored: string) => ctx?.issues.find((i) => isIssueLinkFor(stored, i));
      const items = linkIds.map((stored) => {
        const issue = resolve(stored);
        return { id: stored, label: issue ? `${issue.identifier} ${issue.title}` : stored };
      });
      const modal = new ListModal({ items, header: "Unlink Issue" });
      modal.open();
      openModal(modal, (selected) => {
        const sel = selected as { id: string };
        const issue = resolve(sel.id);
        // An unresolved link has no issue to name both its forms, so the stored
        // id stands in for both — which is the only spelling that store holds.
        removeIssueLinkFrom(sName, issue ?? { id: sel.id, identifier: sel.id });
        scheduleRender();
      });
      return;
    }
    case "link-mr": {
      if (!adapters.codeHost) return;
      const modal = new InputModal({
        header: "Link MR",
        subheader: "Search by title",
        value: "",
      });
      modal.open();
      openModal(modal, async (query) => {
        const results = await adapters.codeHost!.searchMergeRequests(query as string);
        if (results.length === 0) return;
        const items = results.map((mr) => ({ id: mr.id, label: `!${mr.id.split(":")[1]} ${mr.title}` }));
        const picker = new ListModal({ items, header: "Select MR" });
        picker.open();
        openModal(picker, (selected) => {
          const sel = selected as { id: string };
          const sName = focusedSessionName();
          if (sName) {
            const mr = results.find((m) => m.id === sel.id);
            if (!mr) return;
            sessionState.addLink(sName, { type: "mr", id: mr.id });
            pollCoordinator.addLinkedMr(sName, mr);
          }
        });
      });
      return;
    }
    case "unlink-mr": {
      const sName = focusedSessionName() ?? "";
      const manualMrs = sessionState.getLinks(sName).filter((l) => l.type === "mr");
      if (manualMrs.length === 0) return;
      const ctx = pollCoordinator.getContext(sName);
      const items = manualMrs.map((l) => {
        const mr = ctx?.mrs.find((m) => m.id === l.id);
        return { id: l.id, label: mr ? `!${l.id.split(":")[1]} ${mr.title}` : l.id };
      });
      const modal = new ListModal({ items, header: "Unlink MR" });
      modal.open();
      openModal(modal, (selected) => {
        const sel = selected as { id: string };
        sessionState.removeLink(sName, { type: "mr", id: sel.id });
        pollCoordinator.removeLinkedMr(sName, sel.id);
      });
      return;
    }
    case "diff-toggle":
      await toggleDiffPanel();
      return;
    case "diff-zoom":
      await zoomDiffPanel();
      return;
    case "diff-view-picker":
      await openDiffViewPicker();
      return;
    case "diff-send-review":
      await sendReviewToAgent();
      return;
  }
}

// --- Toolbar actions ---

/**
 * Open terminal-browser beside the current pane.
 *
 * Both refusals below explain themselves rather than doing nothing, for the
 * reason showNotice exists: a key that silently no-ops is indistinguishable
 * from a broken one. They are also genuinely different problems — one is a
 * missing program, the other a terminal that cannot draw — and collapsing them
 * into one message would send the user to install something that was never
 * going to help.
 */
async function openBrowserPane(url?: string): Promise<void> {
  forgetBrowserInstalled();
  if (!isBrowserInstalled()) {
    showNotice({
      title: "No browser installed",
      message: `Browser panes are powered by ${BROWSER_BINARY}, a separate program.`,
      hint: "Install it with: curl -fsSl https://terminal-browser.sh/install | bash",
      tone: "warn",
    });
    return;
  }
  // The browser is drawn with terminal graphics, so a terminal that can't show
  // a picture would get a running browser it cannot see. Same switch the rest
  // of the image layer hangs off — see applyImageSupport().
  if (!imagesOn()) {
    showNotice({
      title: "This terminal can't show a browser",
      message: "Browser panes need a terminal that supports the kitty graphics protocol.",
      hint: "Ghostty, kitty and WezTerm all do. Setting images.enabled forces this either way.",
      tone: "warn",
    });
    return;
  }

  // The split targets the pty client by name outside the Command Center — an
  // untargeted split lands in whichever session tmux last touched, reliably
  // the parking session — and the focused tile's pane inside it, where the
  // client *is* parked and a client-targeted split would put the browser in
  // `__jmux_park`, in no tile, invisibly.
  let target: string | null;
  if (inGlass) {
    target = glassView?.focusedPaneId() ?? null;
  } else {
    if (!ptyClientName) await resolveClientName();
    target = ptyClientName;
  }
  if (!target) return;
  const cfg = configStore.config.browser;
  const runtimeDir = (cfg?.isolate ?? true) ? allocBrowserRuntimeDir() || undefined : undefined;
  // `-P -F` so the split reports the pane it made. The pane options below are
  // the only record that this pane is a browser and where its browser lives —
  // `ctl` has no IPC to reach in here and ask.
  const lines = await control.sendCommand(browserSplitCommand(target, {
    size: cfg?.paneSize ?? DEFAULT_BROWSER_PANE_SIZE,
    displayScale: cfg?.displayScale ?? DEFAULT_BROWSER_DISPLAY_SCALE,
    fps: cfg?.fps ?? DEFAULT_BROWSER_FPS,
    runtimeDir,
    printPaneId: true,
    url,
  }));
  await markBrowserPane(lines[0]?.trim(), runtimeDir);
}

/**
 * Tag a freshly created pane as a browser pane.
 *
 * Best-effort: a pane that misses its tag still shows a working browser, it is
 * just invisible to `ctl browser`. That is worth a log line and not worth
 * failing the split the user asked for.
 */
async function markBrowserPane(paneId: string | undefined, runtimeDir?: string): Promise<void> {
  if (!paneId?.startsWith("%")) return;
  try {
    await control.sendCommand(`set-option -p -t ${paneId} ${BROWSER_PANE_OPTION} 1`);
    if (runtimeDir) {
      await control.sendCommand(
        `set-option -p -t ${paneId} ${BROWSER_RUNTIME_OPTION} ${tq(runtimeDir)}`,
      );
    }
  } catch (err) {
    logError("mark browser pane", String(err));
  }
}

/**
 * How the TUI runs the dev-server scan.
 *
 * Through the control connection it already holds rather than shelling out to
 * tmux, and `Bun.spawn` rather than `spawnSync` for the rest: `lsof` alone is
 * ~120ms, and doing that synchronously would stop rendering, input and pty
 * drain for longer than the render loop's whole latency budget.
 */
function devServerDeps(): DevServerDeps {
  return {
    listPanes: (format) => control.sendCommand(`list-panes -a -F '${format}'`),
    run: async (cmd) => {
      try {
        const p = Bun.spawn(cmd, { stdout: "pipe", stderr: "ignore" });
        return await new Response(p.stdout).text();
      } catch {
        return "";
      }
    },
  };
}

/**
 * Offer whatever this session is serving, and open it in a browser pane.
 *
 * Scoped to the current session by default: a list of every port on the machine
 * is a list the user has to search, and the one they want is nearly always
 * something they started in the session they are looking at. `lsof` costs about
 * 120ms, which is why this is a command and not a live indicator.
 */
async function openDevServer(): Promise<void> {
  const sessionName = focusedSessionName() ?? undefined;
  const servers = await scanDevServers({ session: sessionName }, devServerDeps());

  if (servers.length === 0) {
    showNotice({
      title: "Nothing is listening",
      // Names what was actually searched. Without a resolvable session the scan
      // covers every one of them, and saying "this session" there is a claim
      // about a search that did not happen.
      message: sessionName
        ? `No process in "${sessionName}" is listening on a local port.`
        : "No process in any session is listening on a local port.",
      hint: "Start your dev server first, then try again.",
      tone: "warn",
    });
    return;
  }

  if (servers.length === 1) {
    await openBrowserPane(devServerUrl(servers[0]));
    return;
  }

  const modal = new ListModal({
    header: "Open a dev server",
    subheader: sessionName ? `Listening in ${sessionName}` : undefined,
    items: servers.map((s, i) => ({
      id: String(i),
      label: `${devServerUrl(s)}${s.command ? `  ${s.command}` : ""}`,
    })),
  });
  modal.open();
  openModal(modal, (value) => {
    const picked = value as ListItem | undefined;
    if (!picked) return;
    const server = servers[Number(picked.id)];
    if (server) void openBrowserPane(devServerUrl(server));
  });
  scheduleRender();
}

/**
 * Send a clicked link wherever the user asked for it.
 *
 * Falls back to the system browser on every route jmux can't complete — no
 * browser installed, a terminal that can't draw one, isolation refusing a
 * runtime dir. A click that opens nothing is indistinguishable from a click
 * that missed, and the system browser always works.
 */
async function openLink(url: string): Promise<void> {
  if ((configStore.config.browser?.openLinks ?? "system") !== "pane") {
    openUrl(url);
    return;
  }
  if (!isBrowserInstalled() || !imagesOn()) {
    openUrl(url);
    return;
  }
  const pane = await findBrowserPaneHere();
  if (pane) {
    // An open browser is navigated rather than joined by a second one: the
    // point of routing links into a pane is one browser beside you, not a new
    // pane per link.
    // Spawned, not spawnSync: this runs from a mouse click, and a synchronous
    // process spawn plus a CDP round trip freezes the frame for as long as
    // terminal-browser takes to answer.
    const proc = Bun.spawn(browserActionArgv(pane, ["navigate", url]), {
      env: { ...process.env, ...browserActionEnv(pane) },
      stdout: "ignore",
      stderr: "ignore",
    });
    if ((await proc.exited) === 0) return;
  }
  await openBrowserPane(url);
}

/** The browser pane in the current window, if there is one. */
async function findBrowserPaneHere(): Promise<BrowserPane | null> {
  try {
    const lines = await control.sendCommand(`list-panes -a -F '${BROWSER_PANE_FORMAT}'`);
    const panes = parseBrowserPanes(lines);
    const session = focusedSessionName() ?? undefined;
    return pickBrowserPane(panes, { session });
  } catch {
    return null;
  }
}

async function handleToolbarAction(id: string): Promise<void> {
  if (!ptyClientName) await resolveClientName();
  if (!ptyClientName) return;

  // Window/pane operations go through the control connection so events fire reliably
  switch (id) {
    case "new-window":
      await control.sendCommand(`new-window -t ${ptyClientName} -c '#{pane_current_path}'`);
      fetchWindows();
      return;
    case "split-v":
      await control.sendCommand(`split-window -t ${ptyClientName} -h -c '#{pane_current_path}'`);
      return;
    case "split-h":
      await control.sendCommand(`split-window -t ${ptyClientName} -v -c '#{pane_current_path}'`);
      return;
    case "browser-pane":
      await openBrowserPane();
      return;
    case "diff":
    case "panel":
      await toggleDiffPanel();
      return;
    case "help":
      toggleHelp();
      return;
    case "claude":
      await control.sendCommand(`split-window -t ${ptyClientName} -h -c '#{pane_current_path}' ${currentRepoSettings().agentCommand}`);
      return;
    case "settings": {
      const settingsCommands = buildPaletteCommands().filter(c => c.category === "setting");
      palette.open(settingsCommands);
      openModal(palette, (value) => {
        handlePaletteAction(value as PaletteResult);
      });
      return;
    }
  }

}

// --- PTY output pipeline ---

let writesPending = 0;

// OSC 52 clipboard passthrough — buffers across split chunks
const OSC52_START = "\x1b]52;";
let osc52Pending = "";

function forwardOsc52(data: string): void {
  let search = osc52Pending ? osc52Pending + data : data;
  osc52Pending = "";

  let pos = 0;
  while (pos < search.length) {
    const start = search.indexOf(OSC52_START, pos);
    if (start < 0) break;

    // Find terminator: BEL (\x07) or ST (\x1b\\)
    let end = -1;
    let endLen = 0;
    for (let i = start + OSC52_START.length; i < search.length; i++) {
      if (search[i] === "\x07") {
        end = i;
        endLen = 1;
        break;
      }
      if (search[i] === "\x1b" && i + 1 < search.length && search[i + 1] === "\\") {
        end = i;
        endLen = 2;
        break;
      }
    }

    if (end >= 0) {
      process.stdout.write(search.slice(start, end + endLen));
      pos = end + endLen;
    } else {
      // Incomplete — buffer for next chunk (cap at 512KB to avoid leaks)
      const remainder = search.slice(start);
      if (remainder.length < 512 * 1024) {
        osc52Pending = remainder;
      }
      return;
    }
  }
}

// Graphics drawn by a program inside a pane — terminal-browser, an image
// previewer, anything speaking the kitty protocol. tmux unwraps the passthrough
// DCS these arrive in and hands jmux the bare APC, which the screen model has no
// way to represent, so jmux lifts it out here and relays it to the real
// terminal. The *placement* needs none of this: it rides in U+10EEEE
// placeholder cells that travel the ordinary path and get composited like any
// other text. See src/images/passthrough.ts.
let graphicsPending = "";
/**
 * Geometry of every virtual placement being relayed, so a re-transmit that
 * changes shape is preceded by the delete that makes the terminal adopt it.
 * See PlacementTracker.
 */
const placementTracker = new PlacementTracker();

pty.onData(guarded("pty", (data: string) => {
  forwardOsc52(data);

  let feed = data;
  if (imagesOn()) {
    const scan = scanForGraphics(graphicsPending, data);
    graphicsPending = scan.pending;
    feed = scan.rest;
    // Straight to stdout rather than through the renderer's frame buffer, which
    // is where jmux's *own* graphics go. Two reasons it does not belong there.
    // These sequences are inert with respect to the frame — `U=1` moves no
    // cursor and `q=2` suppresses the reply — so there is nothing for the
    // compositor to reconcile. And the payload is usually a shared-memory name
    // whose slot the sender recycles within a few frames, so holding it for the
    // next repaint risks relaying a pointer to pixels that have already been
    // overwritten.
    if (scan.relay) process.stdout.write(placementTracker.normalise(scan.relay));
  } else if (graphicsPending) {
    // Capability went away mid-sequence (config toggle, or a probe that came
    // back negative). Release what was held rather than dropping it: these
    // bytes are unreadable to the terminal but losing them silently would take
    // the pane's real output with them.
    feed = graphicsPending + data;
    graphicsPending = "";
  }

  if (!feed) return;

  // Only text that survived the graphics strip can change the grid, and the
  // render cadence is about whether the grid is changing. A pane streaming
  // pictures at 60fps is repainting the *terminal*, through a channel the
  // compositor never sees — marking that as activity would hold jmux at the
  // active interval forever, diffing identical frames for as long as the pane
  // is open. Still before the write, so the burst that triggers this render is
  // itself the activity.
  markOutputActivity();
  writesPending++;
  // `finally`, not `then`. `paintFrame` bails while `writesPending > 0`, and
  // `ScreenBridge.write` wraps xterm's write in a Promise executor — so a throw
  // in there arrives as a *rejection*, which a bare `.then` never sees. The
  // counter then stayed above zero for the life of the process and jmux stopped
  // painting, silently: the only other channel is `unhandledRejection`, which
  // is deliberately log-only so a survivable background rejection cannot kill
  // the TUI. A frame of pane output is lost either way; the renderer is not.
  bridge.write(feed).catch((err) => {
    reportHandlerError("bridge", err);
  }).finally(() => {
    writesPending--;
    if (writesPending === 0) {
      scheduleRender();
    }
  });
}));

// --- Stdin ---

// stdin was wired to `stdinGate` right after the OSC 11 query was sent (near the
// top of startup), so the terminal-background reply couldn't be dropped during
// boot. The input pipeline (InputRouter, scheduleRender) is now live, so open the
// gate: any keystrokes buffered during boot flush to the router, further input
// flows straight through, and a themed frame is painted.
stdinReady = true;
stdinGate.markReady();
scheduleRender();

// Re-query the terminal background periodically so a live theme switch (e.g.
// toggling the terminal's light/dark theme without restarting jmux) is picked
// up. The reply is peeled off by the gate and only re-themes when the color
// actually changes (see onBackground's dedupe), so a steady theme costs a tiny
// query every few seconds and nothing more. Torn down in cleanupSync().
const THEME_REQUERY_INTERVAL_MS = 2000;
themeRequeryInterval = setInterval(() => {
  stdinGate.rearm();
  process.stdout.write(OSC11_QUERY);
}, THEME_REQUERY_INTERVAL_MS);

// --- Resize ---

process.on("SIGWINCH", guarded("sigwinch", () => {
  // A modal that can re-lay out keeps its state; one that cannot is closed,
  // exactly as it always was. `closeModal()` rather than the bare `close()`
  // resizeOrClose already performed, because it also clears the result
  // callback and hands input routing back to whatever still claims it.
  if (resizeOrClose(activeModal, process.stdout.columns || 80, process.stdout.rows || 24) === "closed") {
    closeModal();
  }
  // A terminal resize invalidates the geometry the drag was hit-tested
  // against — the handle may not exist at the new size — so drop the drag
  // and any live resize it had queued.
  clearPendingDragResize();
  inputRouter.cancelDrag();
  relayout(); // resizes the grid's tiles too — see the note in relayout()
  maybeReprobeCellSize();
}));

// --- Config file watcher ---

let configWatcher: ReturnType<typeof import("fs").watch> | null = null;
try {
  const { watch } = await import("fs");
  const { dirname: dirOf, basename: baseOf } = await import("path");
  // Watch the *directory*, not the file. persist() replaces the config with an
  // atomic rename (src/atomic-write.ts), which swaps the inode — and fs.watch
  // on a path follows the inode, so a file watcher goes deaf after the first
  // write jmux itself makes, and every later external edit is missed. The
  // rename surfaces here as an event naming the basename.
  const configDir = dirOf(configStore.configPath);
  const configBase = baseOf(configStore.configPath);
  // raises.json lives beside config.json (see raisesPathFor), so the same
  // directory watcher — not a second one — covers it. Same reasoning as the
  // comment above: an atomic replace of raises.json swaps its inode too.
  const raisesBase = baseOf(raisesPathFor(configStore.configPath));
  configWatcher = watch(configDir, (_event, filename) => {
    // A null filename means the OS reported a change without saying what, so
    // both listeners below have to run rather than either being filtered out.
    if (raisesFileTouched(filename, raisesBase) && raisesScreen.isOpen) scheduleRender();
    if (filename !== null && filename !== configBase) return;
    const updated = configStore.reload();
    const newWidth = updated.sidebarWidth || 26;
    // No claudeCommand to refresh here: it is resolved per repo at each use
    // site, so an external config edit takes effect on the next resolution.
    const newCacheTimers = updated.cacheTimers !== false;
    if (newCacheTimers !== cacheTimersEnabled) {
      cacheTimersEnabled = newCacheTimers;
      sidebar.cacheTimersEnabled = newCacheTimers;
      if (newCacheTimers && otelReceiver.getActiveSessionIds().length > 0) {
        startCacheTimerTick();
      } else if (!newCacheTimers) {
        stopCacheTimerTick();
      }
      scheduleRender();
    }

    // An open onboarding flow reads a snapshot, and a reload can add projects,
    // change workflow views or flip declared intent underneath it. Without
    // this the flow would keep asserting what was true when it opened —
    // the failure the snapshot is owned outside the modal to prevent.
    if (onboarding?.isOpen()) {
      onboarding.refresh();
      scheduleRender();
    }

    const newPinned = new Set<string>(updated.pinnedSessions ?? []);
    if (newPinned.size !== pinnedSessions.size || [...newPinned].some(n => !pinnedSessions.has(n))) {
      pinnedSessions = newPinned;
      sidebar.setPinnedSessions(pinnedSessions);
      scheduleRender();
    }

    // Hot-apply screen-signature detection: both the table and the on/off
    // switch, so adding a signature takes effect without a restart.
    screenSignatures = [
      ...compileSignatures(updated.agentScreenSignatures),
      ...compileSignatures(BUILTIN_SIGNATURES),
    ];
    if (updated.agentScreenDetection === true) startScreenScan();
    else stopScreenScan();

    // Hot-apply the inline-image switch. `maxRows` needs nothing here — the
    // port reads it live — but turning the feature off has to take the plane
    // down, which is the one thing a live read can't do.
    applyImageSupport();

    // Hot-apply agent-state indicator colors to sidebar + Command Center.
    const newStateColors = resolveStateColors(updated.stateColors);
    sidebar.setStateColors(newStateColors);
    glassView?.setStateColors(newStateColors);
    scheduleRender();

    // Reload the view registry. A hand-edit to the file is the one thing that
    // can move the active view under a dirty set of axes, which is why this
    // goes through `reloadViews` rather than re-reading the three fields: the
    // in-flight narrowing survives if the view it belongs to did.
    {
      const next = reloadViews(updated.commandCenterViews, activeViewId, gridAxes);
      commandCenterViews = next.views;
      activeViewId = next.activeViewId;
      gridAxes = next.axes;
      // The election's command pattern is a grid input the file can change
      // under us. `commandCenter.maxTiles` deliberately is not hot-applied:
      // `GlassView` reads it once, and lowering it live would tear down
      // clients mid-session.
      agentPaneRegex = updated.agentPaneCommandRegex ?? "codex";
      glassView?.setAgentPaneRegex(agentPaneRegex);
      invalidateGrid();
    }

    // Hot-apply the tile-size floor, unlike maxTiles above: setDensity only
    // resizes existing clients, so a hand-edit takes effect immediately
    // rather than on next restart.
    {
      const newDensity = normalizeDensity(updated.commandCenter?.density);
      if (newDensity !== commandCenterDensity) {
        commandCenterDensity = newDensity;
        glassView?.setDensity(commandCenterDensity);
      }
    }

    const needsResize = newWidth !== sidebarWidth;

    if (needsResize) {
      sidebarWidth = newWidth;
      relayout();
    }

    infoPanelSplitRatio = updated.infoPanelSplitRatio ?? DEFAULT_PANEL_SPLIT_RATIO;

    // Hot-apply diff panel config changes
    const prevPanelWidth = infoPanelWidth;
    infoPanelWidth = updated.infoPanelWidth ?? null;
    diffPanelSplitRatio = updated.diffPanel?.splitRatio ?? 0.4;
    hunkCommand = updated.diffPanel?.hunkCommand ?? "hunk";

    // Hot-apply the titling switch. `sessionTitle.command` unset is the whole
    // off state, so the generator is simply rebuilt. Dropping the running one's
    // in-memory signature cache costs nothing: the durable cache is
    // `@jmux-title-signature` on each session, which this cannot touch, so a
    // rebuild re-asks only for sessions whose input actually changed. The
    // capture gate follows, so turning titling off stops the hook storing
    // prompts without reinstalling anything.
    titleGenerator = makeTitleGenerator();
    control.sendCommand(titleCaptureCommand()).catch(() => {});

    // A theme edit takes effect on the running panel, since hunk reads its
    // theme only at startup. Same no-op guard as the background handler.
    if (diffPty && resolveHunkTheme() !== spawnedHunkTheme) {
      void spawnHunk(getDiffPanelCols(), layout.ptyRows);
    }

    if (prevPanelWidth !== infoPanelWidth && diffPanel.state === "split") {
      relayout();
    }
  });
} catch {
  // Config file may not exist yet — watcher will fail silently
}

// --- Update check ---

async function checkForUpdates(): Promise<void> {
  try {
    const resp = await fetch(
      "https://api.github.com/repos/jarredkenny/jmux/releases/latest",
      { headers: { "Accept": "application/vnd.github.v3+json" } },
    );
    if (!resp.ok) return;
    const data = await resp.json() as { tag_name?: string };
    const latest = data.tag_name?.replace(/^v/, "");
    if (latest && latest !== VERSION) {
      sidebar.setVersion(VERSION, latest);
      scheduleRender();
    }
  } catch {
    // Offline or rate-limited — no problem
  }
}

async function showVersionInfo(): Promise<void> {
  try {
    const resp = await fetch(
      `https://api.github.com/repos/jarredkenny/jmux/releases?per_page=10`,
      { headers: { Accept: "application/vnd.github.v3+json" } },
    );
    if (!resp.ok) return;
    const releases = await resp.json() as Array<{
      tag_name: string; name?: string; published_at?: string; body?: string;
    }>;

    const currentTag = `v${VERSION}`;
    const lines: StyledLine[] = [[]];

    // An update indicator with no way to act on it is a dead end, and the right
    // command differs per channel — brew, the installer, and npm each want
    // something different. Detection is channel.ts's job; this only renders it.
    const latestTag = releases[0]?.tag_name;
    if (latestTag && latestTag !== currentTag) {
      lines.push([
        { text: "Update available — run ", attrs: { ...neutralFg(8), bg: theme.surface, bgMode: 2 } },
        { text: upgradeCommand(currentChannel()), attrs: { fg: 2, fgMode: 1, bold: true, bg: theme.surface, bgMode: 2 } },
      ]);
      lines.push([]);
    }

    // Match ContentModal.preferredWidth() then subtract its 2-col padding each side.
    const termCols = process.stdout.columns || 80;
    const modalWidth = Math.min(Math.max(50, Math.round(termCols * 0.7)), 90);
    const contentWidth = Math.max(20, modalWidth - 4);

    for (const r of releases) {
      const tag = r.tag_name;
      const date = (r.published_at || "").split("T")[0];
      const name = r.name || tag;
      const isCurrent = tag === currentTag;

      if (isCurrent) {
        lines.push([
          { text: name, attrs: { fg: 2, fgMode: 1, bold: true, bg: theme.surface, bgMode: 2 } },
          { text: "  \u2190 current", attrs: { fg: 2, fgMode: 1, bg: theme.surface, bgMode: 2 } },
        ]);
      } else {
        lines.push([{ text: name, attrs: { bold: true, bg: theme.surface, bgMode: 2 } }]);
      }
      lines.push([{ text: date, attrs: { ...neutralFg(8), dim: true, bg: theme.surface, bgMode: 2 } }]);
      lines.push([]);

      const body = (r.body || "").trim();
      if (body) {
        const rendered = renderMarkdownToStyledLines(body, contentWidth, {
          baseAttrs: { bg: theme.surface, bgMode: 2 },
        });
        for (const line of rendered) {
          lines.push(line);
        }
        lines.push([]);
      }
      lines.push([{ text: "\u2500".repeat(40), attrs: { ...neutralFg(8), dim: true, bg: theme.surface, bgMode: 2 } }]);
      lines.push([]);
    }
    lines.push([{ text: "github.com/jarredkenny/jmux/releases", attrs: { ...neutralFg(8), dim: true, bg: theme.surface, bgMode: 2 } }]);

    const modal = new ContentModal({ lines, title: "jmux changelog" });
    modal.setTermRows(process.stdout.rows || 24);
    modal.open();
    openModal(modal, () => {});
  } catch {
    // Network error — silently fail
  }
}

// Check for updates in the background (non-blocking)
checkForUpdates();

// Warm the project-dirs cache in the background so Ctrl-a+n is instant
refreshProjectDirsInBackground();

// --- Control mode events ---

control.onEvent((event: ControlEvent) => {
  switch (event.type) {
    case "sessions-changed":
      if (!startupComplete) return;
      fetchSessions();
      fetchWindows();
      break;
    case "session-renamed": {
      if (!startupComplete) return;
      // tmux sends: %session-renamed $session_id new_name
      const parts = event.args.split(" ");
      if (parts.length >= 2) {
        const sessionId = parts[0];
        const newName = parts.slice(1).join(" ");
        const oldName = currentSessions.find((s) => s.id === sessionId)?.name;
        if (oldName && oldName !== newName) {
          sessionState.renameSession(oldName, newName);
          if (pinnedSessions.has(oldName)) {
            pinnedSessions.delete(oldName);
            pinnedSessions.add(newName);
            sidebar.setPinnedSessions(pinnedSessions);
            configStore.set("pinnedSessions", [...pinnedSessions]);
          }
        }
      }
      fetchSessions();
      fetchWindows();
      break;
    }
    case "session-changed":
      // This fires for the CONTROL client — ignore during startup since
      // the control client may be on a different session than the PTY client
      if (!startupComplete) break;
      break;
    case "client-session-changed":
      // This fires when the PTY client switches sessions — authoritative
      resolveClientName().then(async () => {
        applySessionRail();
        if (startupComplete) {
          await syncControlClient();
          fetchWindows();
          const sessionName = currentSessions.find((s) => s.id === currentSessionId)?.name;
          if (sessionName) snapshotter?.onFocused(sessionName);
          // The panel follows the client outside the grid; inside it the
          // subject is the focused tile and this is a no-op.
          syncPanelSubject();
        }
        renderFrame();
      });
      break;
    case "window-close":
      if (startupComplete) {
        fetchWindows();
        // A closed window took its panes with it: a session that had only that
        // window loses its tile, and one that kept a sibling re-elects a face.
        invalidateGrid();
      }
      break;
    case "window-add":
    case "window-renamed":
    case "session-window-changed":
      if (startupComplete) fetchWindows();
      break;
    // Pane inventory and active pane. Nothing else on this channel reports a
    // split or a kill, so without these a new agent pane is invisible to the
    // grid until an unrelated event happens to move.
    //
    // Both, because they cover different halves. Measured against tmux 3.7b:
    // `%layout-change` fires only for windows in the *control client's own
    // session*, so a split in any other session produces none — but a split or
    // a kill always changes that window's active pane, and
    // `%window-pane-changed` goes to every control client regardless of
    // session. The first is the precise signal where it applies; the second is
    // what makes the rest of the server visible at all.
    case "layout-change":
    case "window-pane-changed":
      if (startupComplete) invalidateGrid();
      break;
    case "subscription-changed":
      if (!startupComplete) break;
      if (event.name === "agent-state" || event.name === "agent-state-since") {
        void fetchAgentState();
      } else if (event.name === "windows") {
        fetchWindows();
      } else if (event.name === "session-titles") {
        fetchSessions();
      } else if (event.name === "grid-exceptions" || event.name === "grid-hidden") {
        // `@jmux-pinned` (pane) and `@jmux-grid-hidden` (session) — the two
        // exceptions. Both are triggers only; the reconciler re-reads them.
        invalidateGrid();
      }
      break;
  }
});

// --- Git branch lookup ---

async function lookupSessionDetails(sessions: SessionInfo[]): Promise<void> {
  const home = process.env.HOME || "";
  for (const session of sessions) {
    try {
      const lines = await control.sendCommand(
        `display-message -t '${session.id}' -p '#{pane_current_path}'`,
      );
      const cwd = (lines[0] || "").trim();
      if (!cwd) continue;
      const directory = cwd.startsWith(home)
        ? "~" + cwd.slice(home.length)
        : cwd;
      const branch = await $`git -C ${cwd} branch --show-current`
        .text()
        .catch(() => "");
      const gitBranch = branch.trim() || undefined;

      // Detect wtm worktree — .git is a file pointing to a bare repo
      let project: string | undefined;
      try {
        const commonDir = await $`git -C ${cwd} rev-parse --git-common-dir`
          .text()
          .catch(() => "");
        const gitDir = await $`git -C ${cwd} rev-parse --git-dir`
          .text()
          .catch(() => "");
        if (commonDir.trim() && gitDir.trim() && commonDir.trim() !== gitDir.trim()) {
          // In a worktree — commonDir points to the bare repo's .git
          // Bare repo structure: /path/to/project/.git → project name is parent dir basename
          const resolved = resolve(cwd, commonDir.trim());
          const bareRoot = dirname(resolved);
          project = bareRoot.split("/").pop();
        }
      } catch {
        // Not a worktree
      }

      // Write to persistent cache
      sessionDetailsCache.set(session.id, { directory, path: cwd, gitBranch, project });
      session.directory = directory;
      session.gitBranch = gitBranch;
      session.repoName = project;
    } catch {
      // Session may not exist or no git repo
    }
  }
  // Rebuild currentSessions with cached data
  currentSessions = currentSessions.map((s) => {
    const cached = sessionDetailsCache.get(s.id);
    return cached ? { ...s, ...cached } : s;
  });
  sidebar.updateSessions(currentSessions);
  // Project resolution is async and lands well after the session list did, so
  // the grid has to be told: `groupBy: "project"` buckets on exactly the field
  // this loop just filled in, and until now it only repainted the sidebar.
  invalidateGrid();
  // Paths are known only now, so this is where sessions that existed at
  // startup first become resolvable.
  registerSessionsWithPoller(currentSessions);
  // Third and last of the naming inputs: the git tier needs a path and a
  // branch, and neither exists during the `fetchSessions` that started this.
  void requestSessionTitles(currentSessions);
  renderFrame();
}

// --- Window tabs ---

async function fetchWindows(): Promise<void> {
  try {
    const target = currentSessionId ? `-t '${currentSessionId}'` : "";
    const lines = await control.sendCommand(
      `list-windows ${target} -F '#{window_id}:#{window_index}:#{window_name}:#{window_active}:#{window_bell_flag}:#{window_zoomed_flag}'`,
    );
    const windows: import("./types").WindowTab[] = lines
      .filter((l) => l.length > 0)
      .map((line) => {
        const [windowId, index, name, active, bell, zoomed] = line.split(":");
        return {
          windowId,
          index: parseInt(index, 10),
          name,
          active: active === "1",
          bell: bell === "1",
          zoomed: zoomed === "1",
        };
      });

    if (windowBranchesEnabled) {
      // Resolve each window's cwd serially — concurrent control-mode commands
      // can interleave replies — then resolve branches concurrently, since the
      // git lookups are independent and run as non-blocking async subprocesses.
      const cwdByWindow = new Map<string, string>();
      for (const win of windows) {
        try {
          const cwdLines = await control.sendCommand(
            `display-message -t ${win.windowId} -p '#{pane_current_path}'`,
          );
          const cwd = cwdLines.find((l) => l.length > 0);
          if (cwd) cwdByWindow.set(win.windowId, cwd);
        } catch {
          // pane gone / session shutting down
        }
      }
      await Promise.all(
        windows.map(async (win) => {
          const cwd = cwdByWindow.get(win.windowId);
          if (!cwd) return;
          const branch = await gitBranchForPath(cwd);
          if (branch) win.branch = branch;
        }),
      );
    }

    currentWindows = windows;
    scheduleRender();
  } catch {
    // Session may be shutting down
  }
}

/**
 * Resolve the current git branch for a directory via a non-blocking subprocess.
 * Returns null when the path isn't a git work tree (or git isn't available).
 */
async function gitBranchForPath(cwd: string): Promise<string | null> {
  try {
    const proc = Bun.spawn(["git", "-C", cwd, "branch", "--show-current"], {
      stdout: "pipe",
      stderr: "ignore",
    });
    const out = await new Response(proc.stdout).text();
    await proc.exited;
    if (proc.exitCode !== 0) return null;
    const branch = out.trim();
    return branch.length > 0 ? branch : null;
  } catch {
    return null;
  }
}

/**
 * Agent state is read per *pane*, not per session, so two agents split into one
 * session don't clobber each other. A pane-context read of `@jmux-agent-state`
 * falls back to the session option when the pane has none of its own, which is
 * what keeps session-scoped writers (an un-migrated agent integration, or the
 * snapshot restore path) working unchanged — see AgentStateTracker's note.
 */
const AGENT_STATE_FORMAT = [
  "#{pane_id}",
  "#{session_id}",
  "#{@jmux-agent-state}",
  "#{@jmux-agent-state-since}",
  `#{${PROMPT_OPTION}}`,
].join(US);

async function fetchAgentState(): Promise<void> {
  const result = await control.sendCommand(
    `list-panes -a -f "${INTERNAL_SESSION_FILTER}" -F '${AGENT_STATE_FORMAT}'`,
  );
  const activePaneIds: string[] = [];
  const liveSessionIds = new Set<string>();
  for (const line of result) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const [paneId, sessionId, rawState, rawSince, rawPrompt] = splitFields(trimmed);
    if (!paneId || !sessionId) continue;
    activePaneIds.push(paneId);
    liveSessionIds.add(sessionId);
    // Parsed here rather than at use: the map then holds a phrase instead of up
    // to 4KB of hook document, and the parse runs once per pane rather than
    // once per session on every refresh. A pane whose document is unparseable
    // stores nothing and so does not block a sibling's — first *usable* prompt
    // wins, which is the same rule with the unusable case spelled out.
    if (rawPrompt && !firstPromptBySession.has(sessionId)) {
      const text = promptTextFromHook(rawPrompt);
      if (text) firstPromptBySession.set(sessionId, text);
    }
    agentStateTracker.apply(paneId, sessionId, rawState || null, rawSince || null);
  }
  agentStateTracker.pruneExcept(activePaneIds);
  // Kept in step with the pane sweep for the same reason the tracker is: a
  // session that has gone away will never be asked about again.
  for (const sessionId of firstPromptBySession.keys()) {
    if (!liveSessionIds.has(sessionId)) firstPromptBySession.delete(sessionId);
  }
  // The first prompt is one of the three things a session can be named from,
  // and this is where it arrives. `fetchSessions` fires only on session
  // add/remove/rename, so nothing else would re-run the tiers and a session
  // named from its prompt would wait for one of those to happen by chance.
  void requestSessionTitles(currentSessions);
}

/**
 * Screen-signature tier. Panes running an agent jmux has no integration for
 * report nothing at all; this reads their visible text and writes the same tmux
 * options a hook would, so everything downstream — tracker, rollup, sidebar,
 * Command Center — is unchanged and unaware.
 *
 * `@jmux-agent-source screen` records the provenance so a derived state is
 * distinguishable from one an agent actually reported.
 */
const SCREEN_SCAN_FORMAT = [
  "#{pane_id}",
  "#{pane_current_command}",
  "#{@jmux-agent-kind}",
  "#{@jmux-agent-state}",
  "#{@jmux-agent-source}",
].join(US);

// Compiled separately rather than spread into one literal: the config value is
// hand-edited JSON, and spreading a non-iterable like `{}` throws before
// compileSignatures could sanitise it — at module scope, that is a boot failure.
// User entries come first so they win for the same command.
let screenSignatures = [
  ...compileSignatures(configStore.config.agentScreenSignatures),
  ...compileSignatures(BUILTIN_SIGNATURES),
];
let screenScanInterval: ReturnType<typeof setInterval> | null = null;
let screenScanInFlight = false;

/**
 * Retract a screen-derived state. Only ever called for panes whose
 * `@jmux-agent-source` is `screen`, so this can never erase a state an agent
 * reported about itself.
 */
async function clearScreenState(paneId: string): Promise<void> {
  await control
    .sendCommand(
      `set-option -pu -t ${tq(paneId)} @jmux-agent-state ; ` +
        `set-option -pu -t ${tq(paneId)} @jmux-agent-state-since ; ` +
        `set-option -pu -t ${tq(paneId)} @jmux-agent-source`,
    )
    .catch(() => {});
}

async function scanAgentScreens(): Promise<void> {
  if (screenScanInFlight || screenSignatures.length === 0) return;
  screenScanInFlight = true;
  try {
    const rows = await control.sendCommand(
      `list-panes -a -f "${INTERNAL_SESSION_FILTER}" -F '${SCREEN_SCAN_FORMAT}'`,
    );
    for (const line of rows) {
      if (!line.trim()) continue;
      const [paneId, command, kind, currentState, source] = splitFields(line.trim());
      if (!paneId) continue;

      // Capturing is the expensive part — a whole screen buffer per pane per
      // tick over the control channel. The command is already in hand, so skip
      // every pane no signature could match rather than reading them all.
      if (!hasSignatureFor(command ?? "", screenSignatures)) {
        // A pane we previously classified has stopped running its agent (the
        // command is now a shell). Nothing else will ever clear our write, so a
        // stale badge would sit in the sidebar forever.
        if (source === "screen") await clearScreenState(paneId);
        continue;
      }

      const screen = await control
        .sendCommand(`capture-pane -p -t ${tq(paneId)}`)
        .catch(() => [] as string[]);
      const derived = classifyPaneScreen(command ?? "", screen.join("\n"), screenSignatures);
      if (derived === null) {
        // Still an agent pane, but its screen no longer matches any state we
        // know. Drop our stale guess rather than leaving it to rot.
        if (source === "screen") await clearScreenState(paneId);
        continue;
      }
      if (!screenTierMayWrite(kind ?? "", derived)) continue;

      // Only rewrite on an actual transition. Re-asserting the same state every
      // tick would reset @jmux-agent-state-since and destroy the elapsed timer,
      // which is the same trap the PreToolUse hook guards against.
      if (currentState === derived && source === "screen") continue;

      const since = Math.floor(Date.now() / 1000);
      await control
        .sendCommand(
          `set-option -p -t ${tq(paneId)} @jmux-agent-state ${derived} ; ` +
            `set-option -p -t ${tq(paneId)} @jmux-agent-state-since ${since} ; ` +
            `set-option -p -t ${tq(paneId)} @jmux-agent-source screen`,
        )
        .catch(() => {});
    }
  } catch {
    // A failed scan is a missed tick, not an error worth surfacing.
  } finally {
    screenScanInFlight = false;
  }
}

function startScreenScan(): void {
  if (screenScanInterval || configStore.config.agentScreenDetection !== true) return;
  screenScanInterval = setInterval(() => void scanAgentScreens(), 2000);
}

function stopScreenScan(): void {
  if (!screenScanInterval) return;
  clearInterval(screenScanInterval);
  screenScanInterval = null;
  // Retract everything the tier ever wrote. Without this, turning detection off
  // freezes its last guesses on screen permanently — the scanner that would
  // have corrected them is gone, and tmux outlives jmux, so the ghosts survive
  // a restart too.
  void purgeScreenStates();
}

/** Clear screen-derived state from every pane still carrying it. */
async function purgeScreenStates(): Promise<void> {
  try {
    const rows = await control.sendCommand(
      `list-panes -a -F '#{pane_id}${US}#{@jmux-agent-source}'`,
    );
    for (const line of rows) {
      if (!line.trim()) continue;
      const [paneId, source] = splitFields(line.trim());
      if (paneId && source === "screen") await clearScreenState(paneId);
    }
  } catch {
    // Best-effort cleanup; a failure here is not worth surfacing.
  }
}

async function ensureParkSession(): Promise<void> {
  // Scratch session the main client parks on while the glass is up. Created up
  // front (hidden via the internal-session filter) so it's ready when needed.
  await control.sendCommand(`new-session -d -s ${PARK_SESSION}`).catch(() => {});
}

// ─── The reconciler ──────────────────────────────────────────────────────────
//
// One entry point for "what is on the grid": `orderSessions` on the grid's own
// axes, the two tmux-option exceptions on top, one tile per surviving session,
// a face elected per tile. Nothing is hand-placed and nothing is written back —
// panes are never moved, broken or joined; the grid mirrors them.
//
// It reads exactly two things: one `list-panes -a` pass (the pin flag, the
// location, and everything the election needs — the old AGENT_DETECT_FORMAT
// folded into it) and one `list-sessions -F` for the session-scoped hide.

/**
 * `PANE_ROW_FORMAT` plus the location fields. `parsePaneRowLines` reads its
 * own leading fields and ignores the rest, so one format serves both parses
 * and the election can never be fed a different pass from the placement.
 */

const GRID_SESSION_FORMAT = `#{session_id}${US}#{@jmux-grid-hidden}`;

interface GridSnapshot {
  /** Election input for every pane on the server, in tmux's order. */
  paneRows: PaneRow[];
  /** paneId → where it lives. Same keys as `paneRows`. */
  locationByPane: Map<string, PaneLocation>;
  /** paneId → raw non-empty `@jmux-pinned`. */
  pinByPane: Map<string, string>;
  /** Sessions carrying `@jmux-grid-hidden`. */
  hiddenSessionIds: Set<string>;
}

async function readGridState(): Promise<GridSnapshot> {
  // Sequential, not concurrent: control-mode replies are matched FIFO, and two
  // in-flight commands would be two ways to read the same instant.
  const paneLines = await control.sendCommand(`list-panes -a -F '${GRID_PANE_FORMAT}'`);
  const sessionLines = await control.sendCommand(`list-sessions -F '${GRID_SESSION_FORMAT}'`);

  const paneRows = parsePaneRowLines(paneLines);
  const locationByPane = new Map<string, PaneLocation>();
  const pinByPane = new Map<string, string>();
  for (const line of paneLines) {
    if (!line.trim()) continue;
    const fields = splitFields(line);
    const paneId = fields[0];
    if (!paneId) continue;
    const pin = fields[3];
    if (pin) pinByPane.set(paneId, pin);
    // Indices 9 and 10 are PANE_ROW_FORMAT's own trailing pane_title /
    // pane_current_path fields (the tile label's pane suffix); the location
    // fields GRID_PANE_FORMAT appends come after those, at 11 and 12.
    locationByPane.set(paneId, {
      sessionId: fields[11] ?? "",
      windowId: fields[12] ?? "",
    });
  }

  const hiddenSessionIds = new Set<string>();
  for (const line of sessionLines) {
    if (!line.trim()) continue;
    const [sessionId, hidden] = splitFields(line);
    if (sessionId && isGridHiddenValue(hidden)) hiddenSessionIds.add(sessionId);
  }

  return { paneRows, locationByPane, pinByPane, hiddenSessionIds };
}

function applyGridSnapshot(snap: GridSnapshot): void {
  const livePaneIds = [...snap.locationByPane.keys()];
  // The pin mirror stays: `@jmux-pinned` is still what the palette and the CLI
  // write, and pruning it here is what retires a pin whose pane has died.
  for (const paneId of livePaneIds) {
    pinnedTracker.apply(paneId, snap.pinByPane.get(paneId) ?? null);
  }
  pinnedTracker.pruneExcept(livePaneIds);
  gridHiddenSessionIds = snap.hiddenSessionIds;

  // Membership: the sidebar's own ordering on the grid's axes, then the two
  // exceptions. Read back off the sidebar rather than re-derived, so the grid
  // and the list can differ only in the axes the user chose.
  const shared = sidebar.getOrderInputs();
  const bands = orderSessions({
    ...shared,
    filterMode: gridAxes.filter,
    groupMode: gridAxes.groupBy,
    sortMode: gridAxes.sortBy,
    includeParked: false,
  });
  const members = applyGridExceptions({
    sessions: shared.sessions,
    bands,
    hiddenSessionIds: snap.hiddenSessionIds,
    panes: livePaneIds.map((paneId) => ({
      sessionId: snap.locationByPane.get(paneId)!.sessionId,
      pinnedRaw: snap.pinByPane.get(paneId) ?? null,
    })),
  });

  const panesBySession = new Map<string, PaneRow[]>();
  for (const row of snap.paneRows) {
    const sessionId = snap.locationByPane.get(row.paneId)?.sessionId;
    if (!sessionId) continue;
    const list = panesBySession.get(sessionId);
    if (list) list.push(row);
    else panesBySession.set(sessionId, [row]);
  }

  const specs: GlassTileSpec[] = [];
  const tally: Record<AgentState, number> = { running: 0, waiting: 0, complete: 0 };
  for (const member of members) {
    const session = shared.sessions[member.index]!;
    const panes = panesBySession.get(session.id) ?? [];
    if (panes.length === 0) continue; // a session with no pane has nothing to mirror
    // The election is run again inside GlassView against the same rows — this
    // one only supplies the spawn-time hint for which window to select, so the
    // first frame lands on the pane the tile is about to settle on.
    // `@jmux-agent-pane` is the hooks' own answer to "which pane is the agent",
    // and it is the election's first tier. Passing null here made that tier
    // unreachable from the grid, so a session whose agent had declared itself
    // was still resolved by heuristics — which is how a plain shell came to be
    // a session's face. Every row carries the same value (it is session-scoped).
    const explicitPane = panes.find((row) => row.agentPane)?.agentPane ?? null;
    const elected = electRepresentative(panes, explicitPane, agentPaneRegex) ?? panes[0]!.paneId;
    // The session rollup, not the elected pane's own state: a tile is a session
    // now, so its border says what the sidebar's row for that session says.
    // `outranks` picks the most urgent pane and so does the election, which is
    // what keeps the two answers together in the ordinary case.
    const agentState = agentStateTracker.getRecord(session.id)?.state ?? null;
    if (agentState) tally[agentState]++;
    // The sidebar row's own identity: displaySessionName plus the issue
    // badge (`TRA-412 +2`), the same two facts row 1 and the badge column
    // show, folded into one string because the tile label is a single chip.
    // The pane suffix — which pane this is, when it isn't the session's
    // natural choice — is appended at draw time (`tileLabel`), not here: it
    // can change (a live `Ctrl-a x` cycle) without a new spec arriving.
    const identity = displaySessionName(session);
    const badge = formatIssueBadge(pollCoordinator.getContext(session.name)?.issues ?? []);
    specs.push({
      sessionId: session.id,
      paneId: elected,
      windowId: snap.locationByPane.get(elected)?.windowId ?? "",
      label: badge ? `${identity} ${badge}` : identity,
      agentState,
      // Force-on survives the client cap ahead of a derived member. Same
      // predicate `applyGridExceptions` used to put an `added` member here in
      // the first place, so the two can't disagree about what is forced.
      forced: panes.some((p) => p.forcedOn),
      panes,
    });
  }

  sidebar.setGridSummary({ count: specs.length, tally });

  if (inGlass) {
    const activeView = commandCenterViews.find((v) => v.id === activeViewId) ?? commandCenterViews[0];
    glassView?.setTiles(specs, {
      viewName: activeView.name,
      // Two numbers, disjoint, because they have two remedies. `excludedCount`
      // is every session that exists but is not tiled for a reason other than
      // an explicit hide — filtered, parked or paneless. (`⌃a f` reaches only
      // the filtered part of that: parking is undone by unparking, and a
      // paneless session has nothing to mirror at any filter.)
      // `hiddenCount` is the `@jmux-grid-hidden`
      // exception, which no filter recovers; only the palette's "Show hidden
      // sessions" undoes it. Hidden sessions are subtracted out of the first so
      // each session is reported once, under the clause whose key actually
      // works on it: counting them in both rendered "3 not shown  3 hidden" for
      // the same three sessions and sent the user to `⌃a f` for nothing.
      excludedCount: Math.max(
        0,
        shared.sessions.length - specs.length - gridHiddenSessionIds.size,
      ),
      hiddenCount: gridHiddenSessionIds.size,
    });
    // A reconcile can move focus — the focused tile left, or the first tile
    // arrived — and the panel follows the focused tile.
    syncPanelSubject();
  }
  scheduleRender();
}


function ensureGlassView(): GlassView {
  if (!glassView) {
    glassView = new GlassView({
      socketName,
      configFile,
      jmuxDir,
      runner: (args) => glassRunner.run(args),
      minTileWidth: DENSITIES[commandCenterDensity].minTileWidth,
      minTileHeight: DENSITIES[commandCenterDensity].minTileHeight,
      onFrame: scheduleRender,
      stateColors: resolveStateColors(configStore.config.stateColors),
      // The grid's own cap, and the pattern that decides which panes are worth
      // electing as a session's face. Both are read here rather than at each
      // reconcile: the view owns the election now that it is handed whole pane
      // sets, and `planTiles` floors the cap at 1 whatever is stored.
      maxClients: configStore.config.commandCenter?.maxTiles,
      agentPaneRegex,
    });
  }
  return glassView;
}

function resizeGlass(): void {
  if (!glassView) return;
  // The tiles (and the real mirrored PTYs behind them) fill `layout.main` —
  // in the grid that is the band under the view strip and beside the panel
  // when it is docked, so a docked panel narrows the tiles exactly as it
  // narrows the pty outside the grid.
  glassView.resize(layout.main.w, layout.contentRows);
}

async function enterGlass(): Promise<void> {
  // Captured before anything else: parking the client below fires
  // %client-session-changed, which rewrites currentSessionId to the internal
  // park session. Anything that later needs "the real session we came from" —
  // the ghost preview's unpark — has to read it from here.
  preGlassSessionId = currentSessionId;
  if (ghostPreview.isOpen) closeGhostPreview();
  ensureGlassView();
  // Crossing into or out of the grid puts keys back in the content: the focus
  // cue is different on each side (a dimmed tmux pane here, a withdrawn tile
  // border there) and carrying focus across would leave the old cue painted
  // on a surface that no longer owns the keys.
  setDiffFocus(false);
  inGlass = true;
  // The grid has its own row bands (strip, no toolbar rule), so this is a
  // geometry change, not just a mode change: `layout` is recomputed, the tiles
  // sized against it, and — if the panel is open — its pty resized to the
  // grid's content rows.
  relayout();
  sidebar.setActiveSession(""); // clear the session highlight while in the glass
  sidebar.setOverviewActive(true);
  // Park the main client so it doesn't constrain the pinned sessions' sizes.
  if (!ptyClientName) await resolveClientName();
  if (ptyClientName) {
    await control
      .sendCommand(`switch-client -c ${ptyClientName} -t ${PARK_SESSION}`)
      .catch(() => {});
  }
  // Awaited, not merely queued: the first read is what spawns the tiles, and
  // rendering ahead of it would flash the empty state on every open.
  await gridReconciler.flush();
  // The panel now describes the focused tile, which the flush above elected.
  syncPanelSubject();
  scheduleRender();
}

/**
 * Switch the Command Center's active view — what the strip's chips, `Ctrl-a
 * 1…9` and `Ctrl-a [ / ]` now drive. The incoming view's axes win over any
 * dirty (unsaved) live axes: selecting a view means adopting it (transition 1
 * of `views.ts`'s three), not carrying an in-flight narrowing across.
 */
function switchGlassView(id: string): void {
  const result = switchView(commandCenterViews, activeViewId, id);
  activeViewId = result.activeViewId;
  gridAxes = result.axes;
  configStore.set("commandCenterActiveViewId", activeViewId);
  configStore.set("commandCenterAxes", gridAxes);
  invalidateGrid();
}

/** Switch to the prev/next view relative to the active one, wrapping around. */
function switchGlassViewRelative(delta: number): void {
  const n = commandCenterViews.length;
  if (n === 0) return;
  const cur = commandCenterViews.findIndex((v) => v.id === activeViewId);
  const base = cur < 0 ? 0 : cur;
  const next = ((base + delta) % n + n) % n; // wrap in both directions
  switchGlassView(commandCenterViews[next].id);
}

/**
 * Surface a Command-Center validation error (empty/duplicate/too-long view
 * name) using the same short-lived ContentModal pattern as session-creation
 * failures — jmux has no toast system.
 */
function showCcError(message: string): void {
  showNotice({ title: "Command Center", message, tone: "error" });
}

/**
 * The pane a Command Center pin/unpin command acts on: the glass tile's
 * currently displayed pane while in the grid, the current session's active
 * pane otherwise. Shared by `buildPaletteCommands` and its handler so the row
 * offered and the pane it acts on can never disagree.
 */
function resolveCcTargetPaneId(): string | null {
  if (inGlass) return glassView?.focusedPaneId() ?? null;
  if (!currentSessionId) return null;
  return glassRunner.run(["display-message", "-p", "-t", currentSessionId, "#{pane_id}"]).lines[0] ?? null;
}

/** "Save current axes as view…" — clones the live (possibly dirty) axes into
 *  a newly named view and adopts it as active. Adopting is what clears the
 *  dirty marker: the new view's axes are the live axes by construction, so
 *  leaving a different view active would still read as unsaved the moment
 *  after saving. */
function openInputModalForSaveView(): void {
  const modal = new InputModal({ header: "Save view", placeholder: "e.g. Backend" });
  modal.open();
  openModal(modal, (value) => {
    const result = addView(commandCenterViews, String(value), gridAxes);
    if (!result.ok) { showCcError(result.error); return; }
    commandCenterViews = result.views;
    activeViewId = result.views[result.views.length - 1]!.id;
    configStore.set("commandCenterViews", commandCenterViews);
    configStore.set("commandCenterActiveViewId", activeViewId);
    scheduleRender();
  });
}

/** "Rename view…" — renames the active view in place. */
function openInputModalForRenameView(): void {
  const current = commandCenterViews.find((v) => v.id === activeViewId);
  if (!current) return;
  const modal = new InputModal({ header: "Rename view", value: current.name });
  modal.open();
  openModal(modal, (value) => {
    const result = renameView(commandCenterViews, activeViewId, String(value));
    if (!result.ok) { showCcError(result.error); return; }
    commandCenterViews = result.views;
    configStore.set("commandCenterViews", commandCenterViews);
    scheduleRender();
  });
}

/** "Delete view" — never fails (no protected default, no member count to
 *  strand); `deleteView` picks the next active view and its axes for us. */
function deleteCcView(): void {
  const result = deleteView(commandCenterViews, activeViewId, activeViewId);
  commandCenterViews = result.views;
  activeViewId = result.activeViewId;
  gridAxes = result.axes;
  configStore.set("commandCenterViews", commandCenterViews);
  configStore.set("commandCenterActiveViewId", activeViewId);
  configStore.set("commandCenterAxes", gridAxes);
  invalidateGrid();
}

/**
 * Tear down the Command Center chrome (tiles + overview highlight) without
 * switching sessions. The caller is responsible for moving the PTY client onto
 * a real session — otherwise the main view renders the parked session. No-op
 * when the glass isn't up.
 */
function exitGlass(): void {
  if (!inGlass) return;
  setDiffFocus(false); // while still in glass, so the tile cue is restored
  inGlass = false;
  relayout(); // back to the toolbar-ful row bands
  glassView?.teardown();
  sidebar.setOverviewActive(false);
  syncPanelSubject();
}

/**
 * Leave the grid for `sessionId`, or just switch if it wasn't up. Returns
 * whether the client actually landed on a real session — `false` means
 * nothing changed: the grid (if it was up) is still up, exactly as it was.
 *
 * Delegates the switch-then-teardown ordering to `commitLeaveGlass`
 * (`glass/leave-glass.ts`) rather than doing it inline: `exitGlass` used to
 * run unconditionally *before* the switch was attempted, so a target that
 * died between the caller's liveness check and the `switch-client` command
 * actually landing left `inGlass = false` with the client still parked on
 * `__jmux_park` — the grid's chrome gone and nothing useful in its place.
 * Switching first means a failed switch leaves the grid untouched.
 */
async function leaveGlass(sessionId: string): Promise<boolean> {
  if (!inGlass) return switchSession(sessionId);
  return commitLeaveGlass(sessionId, { switchTo: switchSession, teardown: exitGlass });
}

/**
 * Ctrl-a C. Enters the grid exactly like clicking the Overview row; leaving is
 * the harder half, because `exitGlass` deliberately does not choose a session
 * (see its doc comment) and a switch can fail. So this picks a target itself
 * — `preGlassSessionId` if it's still alive, else the first session in the
 * sidebar's own current order — and retries against the *live* outcome via
 * `leaveGlassWithFallback`: a single liveness check picks a candidate off a
 * cached list, but that list can already be stale, so if the preferred target
 * has died since, the fallback candidate still gets a real attempt instead of
 * the whole action just giving up. Only once every candidate has failed does
 * the grid stay open and say so.
 */
async function toggleCommandCenter(): Promise<void> {
  if (!inGlass) {
    await enterGlass();
    return;
  }
  const live = new Set(currentSessions.map((s) => s.id));
  const candidates = [
    preGlassSessionId && live.has(preGlassSessionId) ? preGlassSessionId : null,
    sidebar.getDisplayOrderIds()[0] ?? null,
  ];
  const landed = await leaveGlassWithFallback(candidates, {
    switchTo: switchSession,
    teardown: exitGlass,
  });
  if (!landed) {
    showNotice({
      title: "Command Center",
      message: "No session to switch to — every session is gone.",
      tone: "warn",
    });
  }
}

/**
 * Ctrl-a Enter. Re-resolves the tile's pane at press time (via GlassView's own
 * live face, not a cached one) so a face cycled a moment ago is honored.
 *
 * Session gone: notice, stay in the grid — `leaveGlass` must never run against
 * a session tmux no longer has. Pane gone: still leave, landing on the
 * session's own active pane, the closest honest answer to "its displayed
 * pane" once that specific pane no longer exists. The pre-check is a liveness
 * snapshot, not a guarantee: the session can still die in the window before
 * `leaveGlass` actually lands, which is why its result is checked too rather
 * than assumed — the same race `toggleCommandCenter` guards against.
 */
async function openFocusedGlassTile(): Promise<void> {
  const sessionId = glassView?.focusedSessionId() ?? null;
  if (!sessionId) return;
  if (!currentSessions.some((s) => s.id === sessionId)) {
    showNotice({ title: "Command Center", message: "That session is gone.", tone: "warn" });
    return;
  }
  const paneId = glassView?.focusedPaneId() ?? null;
  const landed = await leaveGlass(sessionId);
  if (!landed) {
    showNotice({ title: "Command Center", message: "That session is gone.", tone: "warn" });
    return;
  }
  if (!paneId) return;
  const info = glassRunner.run(["display-message", "-p", "-t", paneId, "#{window_id}"]);
  const windowId = info.ok ? info.lines[0] : undefined;
  if (!windowId) return; // the pane died between the press and now
  await control.sendCommand(`select-window -t ${tq(`${sessionId}:${windowId}`)}`).catch(() => {});
  await control.sendCommand(`select-pane -t ${tq(paneId)}`).catch(() => {});
}

/**
 * Ctrl-a P. In the grid it removes the focused session — hide the session AND
 * clear every one of its panes' force-on pins, as one action, so unhiding it
 * later doesn't silently readmit it through a pin that was never cleared.
 * Outside the grid it's the opposite: force-on the pane you're looking at and
 * clear the session's own hide, so pinning a pane in a session you'd
 * previously removed actually shows it.
 */
async function toggleGridMembership(): Promise<void> {
  if (inGlass) {
    const sessionId = glassView?.focusedSessionId();
    if (!sessionId) return;
    glassRunner.run(["set-option", "-t", sessionId, "@jmux-grid-hidden", "1"]);
    // -s: every pane in the session, not just its current window's — a pin in
    // a background window must not survive the hide.
    const panes = glassRunner.run(["list-panes", "-s", "-t", sessionId, "-F", "#{pane_id}"]);
    for (const paneId of panes.lines) {
      if (!paneId.trim()) continue;
      for (const cmd of buildPinCommands("unpin", paneId.trim())) glassRunner.run(cmd.args);
    }
    invalidateGrid();
    return;
  }
  if (!currentSessionId) return;
  const paneId = glassRunner.run(["display-message", "-p", "-t", currentSessionId, "#{pane_id}"]).lines[0];
  if (paneId) {
    for (const cmd of buildPinCommands("pin", paneId)) glassRunner.run(cmd.args);
  }
  glassRunner.run(["set-option", "-t", currentSessionId, "-u", "@jmux-grid-hidden"]);
  invalidateGrid();
}

/** Cycle the Command Center's own grouping axis — independent of the sidebar's. */
function cycleGridGroup(): void {
  gridAxes = { ...gridAxes, groupBy: cycleGroup(gridAxes.groupBy) };
  configStore.set("commandCenterAxes", gridAxes);
  invalidateGrid();
}
/** Cycle the Command Center's own member-sort axis. */
function cycleGridSort(): void {
  gridAxes = { ...gridAxes, sortBy: cycleSort(gridAxes.sortBy) };
  configStore.set("commandCenterAxes", gridAxes);
  invalidateGrid();
}
/** Cycle the Command Center's own filter axis. */
function cycleGridFilter(): void {
  gridAxes = { ...gridAxes, filter: cycleFilter(gridAxes.filter) };
  configStore.set("commandCenterAxes", gridAxes);
  invalidateGrid();
}

/**
 * Cycle the Command Center's tile-size floor. Unlike the axes above, this
 * doesn't touch membership — it re-lays out the same tiles at a new size
 * (`GlassView.setDensity`), so there's no `invalidateGrid()` here.
 */
function cycleGridDensity(): void {
  commandCenterDensity = cycleDensity(commandCenterDensity);
  configStore.set("commandCenter", { ...configStore.config.commandCenter, density: commandCenterDensity });
  glassView?.setDensity(commandCenterDensity);
}

/**
 * What a click on each of the strip's axis chips does — the same four
 * functions `Ctrl-a G/s/f/D` run in glass, so the mouse and the keyboard
 * cannot cycle an axis two different ways.
 */
const STRIP_AXIS_ACTIONS: Record<StripAxisId, () => void> = {
  group: cycleGridGroup,
  sort: cycleGridSort,
  filter: cycleGridFilter,
  density: cycleGridDensity,
};

/**
 * Detach the interactive client — the Command Center equivalent of a normal
 * Ctrl-a d. In glass, keystrokes are routed to the focused tile's mirror client,
 * so prefix+d would detach that tile, not jmux. We replay prefix+d straight to
 * the main PTY instead: that detaches cleanly even while the client is parked on
 * the internal session (verified), whereas `detach-client -c` over the control
 * channel does NOT reliably detach the interactive client. The PTY then closes,
 * firing pty.onExit → cleanup(), which tears down the glass tiles.
 */
function detachClient(): void {
  pty.write("\x01d");
}

async function handleTabClick(windowId: string): Promise<void> {
  try {
    await control.sendCommand(`select-window -t ${windowId}`);
    await fetchWindows();
  } catch {
    // Window may have been closed
  }
}

// --- Startup sequence ---

async function start(): Promise<void> {
  // Wait for first PTY data (tmux is ready) using a one-shot flag
  await new Promise<void>((resolve) => {
    let resolved = false;
    pty.onData(function firstData() {
      if (!resolved) {
        resolved = true;
        resolve();
      }
    });
  });

  // Start control mode
  await control.start({ socketName, configFile });
  // Apply theme-derived pane fade colors now that the control channel is up
  // (a theme detected during boot is already in `theme`).
  controlStarted = true;
  applyPaneStyles();

  // Resolve the pty client now rather than waiting for the first action that
  // happens to need it. tmux learns its cell geometry only through a resize of
  // this client's tty (see pty-pixels.ts), and a pane opened before that has
  // already been told a character is 16×32.
  await resolveClientName();

  // The tmux server has already loaded config at startup (TmuxPty and the
  // Restorer both pass `-f <configFile>`), and JMUX_DIR is exported in
  // process.env so tmux subprocesses inherit it. We do NOT source-file
  // here — doing so via control mode causes its nested commands to emit
  // many %begin/%end blocks asynchronously, which scrambles the FIFO
  // pending-queue matching and corrupts subsequent command responses.
  await control.sendCommand("set-environment -g JMUX 1");

  // A server jmux did not start never ran `core.conf`, and one of its settings
  // is what keeps closing a pane from quitting jmux outright — so that one is
  // written again here instead of being reported as stale below. See
  // DETACH_ON_DESTROY_COMMAND for why it alone gets that treatment.
  await control.sendCommand(DETACH_ON_DESTROY_COMMAND).catch((err) => {
    logError("core-options", `detach-on-destroy: ${(err as Error).message}`);
  });

  // Config generation. `-f` is honored only when tmux *starts* a server, so
  // attaching to a server left running by an older jmux silently keeps that
  // version's bindings — and one started under a different `userTmuxConfig`
  // silently keeps sourcing what it sourced then. Read the stamp before writing
  // ours, or every server looks current.
  try {
    const running = await control.sendCommand(`show-option -gqv ${GENERATION_OPTION}`);
    const verdict = compareGeneration(
      Array.isArray(running) ? running.join("") : String(running ?? ""),
      jmuxDir,
      userTmuxConfPath,
    );
    if (verdict.kind === "stale") {
      const notice = staleGenerationNotice(verdict);
      logError("config-generation", `server ${verdict.running} != ${verdict.expected} (${verdict.cause})`);
      // Shown once, on the surface the user is already looking at. Silently
      // logging it would reproduce the original bug: the upgrade appears to
      // have worked and none of the new bindings do anything.
      const lines: StyledLine[] = notice.map((text) => [
        { text, attrs: { bg: theme.surface, bgMode: 2 } },
      ]);
      const modal = new ContentModal({ lines, title: staleGenerationTitle(verdict) });
      modal.setTermRows(process.stdout.rows || 24);
      modal.open();
      openModal(modal, () => {});
    }
    await control.sendCommand(stampCommand(jmuxDir, userTmuxConfPath));
  } catch (err) {
    // A server that won't answer about its generation is not a reason to fail
    // startup — the check is a courtesy, not a dependency. But swallowing the
    // reason silently means the check can stop working and never say so, which
    // is how this shipped not working the first time.
    logError("config-generation", `check skipped: ${(err as Error).message}`);
  }

  // Start OTLP receiver and inject OTel env vars
  const otelPort = await otelReceiver.start();
  await control.sendCommand("set-environment -g CLAUDE_CODE_ENABLE_TELEMETRY 1");
  await control.sendCommand("set-environment -g OTEL_LOGS_EXPORTER otlp");
  await control.sendCommand("set-environment -g OTEL_EXPORTER_OTLP_PROTOCOL http/json");
  await control.sendCommand(`set-environment -g OTEL_EXPORTER_OTLP_ENDPOINT http://127.0.0.1:${otelPort}`);

  // Resolve client and session — retry until the PTY client registers.
  //
  // The session list is retried too, and it has to be. This is the *only* call
  // that ever populates `currentSessions` during startup: the `%sessions-changed`
  // and `%session-renamed` handlers both return early while `startupComplete` is
  // false, so nothing refills it afterwards. One empty answer here and the
  // sidebar has no sessions until the user creates, renames or kills one —
  // silently, because an empty reply is not an error and nothing throws.
  //
  // Empty is definitionally wrong at this point: jmux attached with
  // `new-session -A`, so the server has at least one non-internal session. The
  // reply can still come back empty when the control client has not finished
  // attaching — `TmuxControl` only accepts blocks with `flags=1`, and a command
  // sent too early is answered by a block that doesn't carry it.
  //
  // Bounded, and waits on pty data between tries rather than a fixed delay —
  // the same signal the client-name loop below uses, for the same reason: the
  // bytes are the evidence that tmux is doing something. Giving up after the
  // bound leaves exactly today's behaviour rather than blocking startup.
  for (let i = 0; i < 10; i++) {
    await fetchSessions();
    if (currentSessions.length > 0) break;
    // Whichever comes first: the next pty byte, or a short timer. Waiting on
    // pty data *alone* would hang startup outright on a server that happens to
    // be quiet — trading a sidebar with no sessions for a jmux that never
    // draws, which is a far worse failure. The client-name loop below gets away
    // with an unbounded wait because tmux is mid-draw when it runs.
    await new Promise<void>((r) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        pty.offData(handler);
        clearTimeout(timer);
        r();
      };
      const handler = () => finish();
      const timer = setTimeout(finish, 100);
      pty.onData(handler);
    });
  }
  if (currentSessions.length === 0) {
    logError("jmux", "startup: session list still empty after retries");
  }

  // Set per-session resource attributes for all existing sessions.
  // Note: set-environment only affects new panes/windows in these sessions —
  // already-running shells won't pick up the change until they restart.
  for (const session of currentSessions) {
    await control.sendCommand(
      `set-environment -t ${tq(session.name)} OTEL_RESOURCE_ATTRIBUTES ${tq(`tmux_session_name=${session.name}`)}`,
    );
  }

  for (let i = 0; i < 20 && !currentSessionId; i++) {
    await resolveClientName();
    if (!currentSessionId) {
      await new Promise<void>((r) => {
        // Wait for next PTY data rather than fixed delay — that's the signal tmux is ready
        const handler = () => { pty.offData(handler); r(); };
        pty.onData(handler);
      });
    }
  }
  await syncControlClient();
  await fetchWindows();
  await fetchAgentState();
  await ensureParkSession();
  invalidateGrid();

  // One-time legacy migration: previous jmux versions wrote @jmux-attention=1
  // via a Stop hook. That option is now an orchestrator/human-gate signal owned
  // by `jmux ctl session attention`, so we must NOT clear it on every launch —
  // that would clobber a flag Sonny set. Instead clear stale legacy flags
  // exactly once per tmux server, guarded by a server-global marker, then leave
  // orchestrator-set flags untouched across subsequent restarts.
  const legacyClearedMarker = await control
    .sendCommand("show-option -gqv @jmux-attention-legacy-cleared")
    .catch(() => [] as string[]);
  const alreadyCleared = legacyClearedMarker.some((l) => l.trim() === "1");
  if (!alreadyCleared) {
    for (const session of currentSessions) {
      void control
        .sendCommand(`set-option -t ${tq(session.id)} -u @jmux-attention`)
        .catch(() => {});
    }
    void control
      .sendCommand("set-option -g @jmux-attention-legacy-cleared 1")
      .catch(() => {});
  }

  startupComplete = true;

  // Screen-signature tier for agents with no hook or extension integration.
  //
  // Purge first, unconditionally: tmux outlives jmux, so any derived state on
  // disk is from a previous run and is stale by definition — the screen it was
  // read from is long gone. Without this, state written before a quit or crash
  // is permanent whenever detection is subsequently off, since the scanner that
  // would retract it never starts. When detection *is* on, the scanner
  // re-derives within one tick.
  void purgeScreenStates();
  // Opt-in, so this is a no-op unless the user turned it on.
  startScreenScan();

  // --- Snapshotter wiring ---
  if (configStore.config.snapshot?.enabled !== false) {
    const {
      Snapshotter,
      SnapshotModel,
      ProductionFileSystem: SnapFs,
      ProductionTmuxRunner: SnapRunner,
      ProductionClock: SnapClock,
      LockRetrier,
    } = await import("./snapshot");

    const snapFs = new SnapFs();
    const snapClock = new SnapClock();
    const lockPath = `${boot.snapshotDir}/.lock`;

    // Construct + wire the Snapshotter around an already-acquired lock. Called
    // immediately when boot holds the lock, or later by the LockRetrier once a
    // locked-out boot reclaims it.
    const startSnapshotter = async (
      lock: import("./snapshot/deps").Lock,
    ): Promise<void> => {
      const snapshotModel = new SnapshotModel(process.env.JMUX_VERSION ?? "dev");
      snapshotModel.setSocket(socketName ?? "default");

      snapshotter = new Snapshotter({
        dir: boot.snapshotDir,
        model: snapshotModel,
        fs: snapFs,
        runner: new SnapRunner(socketName ?? null),
        clock: snapClock,
        debounceMs: 200,
        scrollbackIntervalMs: configStore.config.snapshot?.scrollbackIntervalMs ?? 5000,
        scrollbackMaxBytes: configStore.config.snapshot?.scrollbackMaxBytes ?? 2 * 1024 * 1024,
        lock,
        staleMs: 60_000,
        captureIntervalMs: 15_000,
        healthPersistPath: `${boot.snapshotDir}/health.json`,
        onHealthChange: () => scheduleRender(),
      });

      await snapshotter.start();

      // Seed the model with current live tmux state
      await snapshotter.onSessionsChanged();

      // Seed the snapshot model with current agent-state records. fetchAgentState()
      // ran before snapshotter existed, so its updates went through the optional
      // chain (`snapshotter?.onAgentState(...)`) and were no-ops. Replay them now
      // so a capture-then-restart-then-restore cycle preserves agent state.
      for (const session of currentSessions) {
        const record = agentStateTracker.getRecord(session.id);
        if (!record) continue;
        snapshotter.onAgentState(session.name, {
          state: record.state,
          since: new Date(record.since).toISOString(),
        });
      }

      // Subscribe to TmuxControl events that affect the model
      control.onEvent((e: ControlEvent) => {
        switch (e.type) {
          case "sessions-changed":
            void snapshotter!.onSessionsChanged();
            break;
          case "session-renamed":
            // Model rename + re-derive in one pass
            if (e.args) {
              const parts = e.args.split(" ");
              if (parts.length >= 2) {
                const sessionId = parts[0];
                const newName = parts.slice(1).join(" ");
                const oldName = currentSessions.find((s) => s.id === sessionId)?.name;
                if (oldName && oldName !== newName) {
                  void snapshotter!.onSessionRenamed(oldName, newName);
                }
              }
            }
            void snapshotter!.onSessionsChanged();
            break;
          case "window-add":
          case "window-close":
          case "window-renamed":
            void snapshotter!.onSessionsChanged();
            break;
        }
      });

      // On control reconnect, do a full re-derivation
      control.onReconnected(() => {
        void snapshotter!.onSessionsChanged();
      });

      // On permanent control channel loss, surface the degraded chip and stop captures
      control.onLost(() => {
        controlChannelLost = true;
        void snapshotter?.stop();
        scheduleRender();
      });

      // SessionState link changes
      sessionState.onChange((name) => {
        snapshotter!.onLinks(name, sessionState.getLinks(name));
      });

      // OtelReceiver updates
      otelReceiver.onSessionUpdate((name) => {
        const snap = otelReceiver.getSessionSnapshot(name);
        snapshotter!.onOtel(name, snap);
      });

      // Seed focus with the initial session
      const initialFocusName = currentSessions.find((s) => s.id === currentSessionId)?.name ?? null;
      snapshotter.onFocused(initialFocusName);
      scheduleRender(); // reflect the now-healthy snapshot chip
    };

    if (!boot.lockedOut && boot.snapshotLock) {
      const lock = boot.snapshotLock;
      // Ownership transfers to the Snapshotter; clear the boot copy so cleanup()
      // releases via snapshotter.stop() and never double-releases.
      boot.snapshotLock = null;
      await startSnapshotter(lock);
    } else if (boot.lockedOut) {
      // Locked out at boot. A held lock is not necessarily a LIVE holder — an
      // orphaned lock left by a crashed instance looks live until it ages past
      // the stale window, and boot decides lockedOut only once. Retry in the
      // background so snapshotting starts as soon as the lock is reclaimable
      // (stale orphan) or freed (a genuine other jmux exits), instead of staying
      // disabled for this whole process lifetime.
      lockRetrier = new LockRetrier({
        fs: snapFs,
        path: lockPath,
        clock: snapClock,
        intervalMs: 10_000,
        onAcquired: (lock) => {
          void startSnapshotter(lock);
        },
        onCompromised: (e) => snapshotter?.handleCompromised(e),
      });
      lockRetrier.start();
    }
  }

  // Point the panel at the initial session. The panel is off at boot, so this
  // is the poll's active session and the issue under the cursor; it also seeds
  // the subject, so the first `%client-session-changed` after startup is the
  // no-op it should be rather than a second sync of the same session.
  syncPanelSubject();

  renderFrame();

  // The Projects migration, deliberately here and not beside the config store.
  // It reaches `gitOutput`, which closes over a `const` declared thousands of
  // lines below the store — running it at module scope hit that binding's
  // temporal dead zone, and `gitOutput`'s own catch swallowed the error into a
  // null, so the migration silently failed to match any per-repo override and
  // doubled every repo. Exactly the hazard boot-smoke exists for, except it
  // produced wrong data instead of a crash, so nothing caught it but a
  // end-to-end run.
  //
  // A failure is logged and left: the legacy keys are still in place, so jmux
  // keeps working exactly as it did.
  try {
    if (await configStore.migrateProjects(commonDirForMigration)) {
      logError("jmux", `migrated ${configStore.config.projects?.length ?? 0} project(s) from legacy config`);
      // Teams may already be cached by now — resolve straight away rather than
      // waiting for the next fetch.
      resolveLegacyTeamNames();
      scheduleRender();
    }
  } catch (e) {
    logError("jmux", `project migration failed, legacy config left in place: ${(e as Error).message}`);
  }

  // First run opens the setup checklist rather than a wall of keybindings.
  // The chords it used to list now live in `Ctrl-a ?` (and the `?` button),
  // where they can be re-read at any point instead of only in the thirty
  // seconds before the modal was dismissed for good.
  if (configStore.ensureExists()) {
    openSetup();
  }

  // The prompt-capture hook reads this before storing anything. Written from
  // config so a user who has not configured titling never has their prompts
  // stored, and so turning titling off stops the capture without reinstalling
  // hooks.
  await control.sendCommand(titleCaptureCommand()).catch(() => {});

  // Subscribe to per-pane agent-state user options. These only ever act as a
  // *trigger* — the payload is discarded and fetchAgentState() re-queries — so
  // the format just has to change whenever any pane's value does.
  //
  // The nesting is required: `#{S:}` loops every session but `#{P:}` alone only
  // covers panes of the *current window*, so a bare pane loop would silently
  // miss every unfocused window. `#{S:#{W:#{P:}}}` enumerates the whole server.
  await control.registerSubscription(
    "agent-state",
    1,
    "#{S:#{W:#{P:#{pane_id}=#{@jmux-agent-state} }}}",
  );
  await control.registerSubscription(
    "agent-state-since",
    1,
    "#{S:#{W:#{P:#{pane_id}=#{@jmux-agent-state-since} }}}",
  );

  // Subscribe to the session-title option, for the same reason as agent-state:
  // the payload is a trigger and nothing more. `fetchSessions` otherwise runs
  // only when a session is added, killed or renamed, and writing a title is
  // none of those — so without this a generated title would sit in tmux unread
  // until the user happened to create or destroy a session. Reading it back off
  // the option keeps one path from a title to the screen.
  await control.registerSubscription(
    "session-titles",
    1,
    "#{S:#{session_id}=#{@jmux-session-title} }",
  );

  // Subscribe to window count + active window + name — fires on add/remove/switch/rename
  await control.registerSubscription(
    "windows",
    1,
    "#{session_windows} #{window_index} #{window_name} #{window_zoomed_flag}",
  );

  // The grid's two exceptions. Nested for the same reason as agent-state
  // above: `#{P:}` alone walks only the *current window's* panes, so the flat
  // form this replaces never fired for a `ctl pane pin` issued from an
  // unfocused window — the pin sat in tmux unread until something unrelated
  // triggered a refresh. `#{S:#{W:#{P:}}}` enumerates the whole server.
  await control.registerSubscription(
    "grid-exceptions",
    1,
    "#{S:#{W:#{P:#{pane_id}=#{@jmux-pinned} }}}",
  );
  // Force-off is session-scoped — its subject is a whole session tile — so it
  // needs no nesting, only its own session loop.
  await control.registerSubscription(
    "grid-hidden",
    1,
    "#{S:#{session_id}=#{@jmux-grid-hidden} }",
  );
}

// --- Cleanup ---

/**
 * Write to the terminal during teardown, tolerating a terminal that is already
 * gone.
 *
 * Every `EIO` in crash.log is one of these. Teardown runs *because* the session
 * is ending, so the tty being closed under it is ordinary rather than
 * exceptional — and a throw here escaped to the `uncaughtException` handler,
 * which skipped the rest of teardown and exited 1, abandoning the snapshot
 * lock. Restoring the terminal is best-effort by nature: there is no recovery
 * from "the terminal is gone" other than carrying on with the rest.
 */
function restoreTerminal(seq: string): void {
  try {
    process.stdout.write(seq);
  } catch {}
}

function cleanupSync(): void {
  killDiffProcess();
  glassView?.teardown(); // detach any Command Center mirror clients explicitly
  pollCoordinator.stop();
  otelReceiver.stop();
  stopCacheTimerTick();
  if (themeRequeryInterval !== null) { clearInterval(themeRequeryInterval); themeRequeryInterval = null; }
  if (renderTimer !== null) { clearTimeout(renderTimer); renderTimer = null; }
  if (viewSaveTimer !== null) { clearTimeout(viewSaveTimer); viewSaveTimer = null; }
  configWatcher?.close();
  control.close().catch(() => {});
  restoreTerminal("\x1b[?2004l"); // disable bracketed paste mode
  restoreTerminal("\x1b[?1000l"); // disable mouse button tracking
  restoreTerminal("\x1b[?1003l"); // disable mouse motion tracking
  restoreTerminal("\x1b[?1006l"); // disable SGR mouse mode
  restoreTerminal("\x1b[?1004l"); // disable focus reporting
  ptyPixels?.stop();
  // Our per-pane browser runtime directories. The browsers themselves are
  // gone with the tmux server or will idle out; what is left is empty
  // directories that would otherwise accumulate one subtree per jmux run.
  try { rmSync(browserRuntimeRoot(), { recursive: true, force: true }); } catch {}
  // Free every image the terminal is holding for us. Leaving the alternate
  // screen clears the placements, but the transmitted data outlives it — the
  // terminal keeps it until told otherwise, and jmux exiting is the last chance
  // to tell it.
  restoreTerminal(renderer.teardownImages());
  restoreTerminal("\x1b[?25h");
  restoreTerminal("\x1b[?1049l");
  // The frame is gone, so stderr is the user's terminal again and a notice
  // raised from here on has somewhere real to go. The boot-failure report below
  // depends on this.
  setTuiActive(false);
  setNoticeSink(null);
  if (process.stdin.setRawMode) {
    process.stdin.setRawMode(false);
  }
  if (demoCtx && demoCleanup) {
    demoCleanup(demoCtx);
  }
}

/**
 * Tear the TUI down and exit.
 *
 * `final` is written to stderr immediately before the exit, and it has to be
 * here rather than at the call site: `process.exit` terminates synchronously,
 * so a `.finally` chained onto this promise never runs. The boot-failure
 * report below was written that way and had therefore never once printed —
 * exactly the silence its own comment was added to fix. It also exited 0, so
 * nothing scripting jmux could tell a failed start from a normal quit.
 */
function cleanup(final?: { message: string; code: number }): Promise<void> {
  // One teardown, however many callers. There are five — the pty exit, three
  // signals, and a terminal-gone error out of `reportHandlerError` — and the
  // last one arrives in bursts: when a tty dies the render write and the pty
  // read fail in the same tick, so without this `cleanupSync` ran twice and
  // released the snapshot lock, tore down the browser runtime tree and stopped
  // the snapshotter concurrently with itself.
  //
  // The first caller's `final` wins. A second reason arriving mid-teardown is
  // not lost — `logCrash` already has it — and there is one terminal to print
  // on.
  return (cleanupRunning ??= runCleanup(final));
}

async function runCleanup(final?: { message: string; code: number }): Promise<void> {
  // Stop retrying to acquire the lock (a locked-out boot may still be polling).
  lockRetrier?.stop();
  if (snapshotter) {
    await snapshotter.stop().catch(() => undefined);
  } else if (boot?.snapshotLock) {
    // The Snapshotter never took ownership (startup failed or was aborted before
    // its construction). Release the boot lock ourselves so a partial startup
    // can't leak it — the exact class of orphan that deadlocked this feature.
    await boot.snapshotLock.release().catch(() => undefined);
  }
  cleanupSync();
  // After cleanupSync, which restored the terminal and cleared the TUI flag —
  // so stderr is the user's terminal again and this cannot corrupt a frame.
  if (final) {
    try { process.stderr.write(final.message); } catch {}
  }
  process.exit(final?.code ?? 0);
}

pty.onExit(() => void cleanup());
process.on("SIGINT", () => void cleanup());
process.on("SIGTERM", () => void cleanup());
process.on("SIGHUP", () => void cleanup());

// --- Go ---

start().catch((e) => {
  logCrash("boot", e);
  // Say *something*. logCrash deliberately keeps stderr clear while the alt
  // screen is up, which is right — but a boot failure then restored the
  // terminal and said nothing, so jmux "just didn't run" with no output
  // anywhere the user would look. `cleanup` writes this after teardown, where
  // stderr is safe and is the only channel left.
  const reason = e instanceof Error ? e.message : String(e);
  void cleanup({
    message:
      `\njmux failed to start: ${reason}\n` +
      `Full stack: ${homedir()}/.config/jmux/crash.log\n`,
    code: 1,
  });
});
