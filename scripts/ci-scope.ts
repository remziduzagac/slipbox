// What a change reaches, and what CI runs for it. A pull request of the docs alone — docs/, the blueprint, the site's
// pages, a Markdown file at the top — runs only the docs' own tests, in the lint job (D230). Any other runs the tests
// and the terminal checks its files reach (D239): a test that uses a changed file — imports it, at any depth, or names
// it by its path — and, of the terminal checks, a changed check file's, or those `CHECKS_FOR` names for a changed
// file of the app's; all of them for a file of the app's it doesn't list, or for the checks' harness and samples (but
// a file of the harness `HARNESS_FOR` names, which only some checks use: theirs). The packages, the toolchain, the
// workflows, and a file nothing names run everything; so do a merge group, a run by hand (the `full` run `main`
// requires, D251) and a diff that can't be read; the lint's own configs, only the lint. A push to `dev` or `test` is
// scoped over its range since the nearest complete push pass (CIW-D1, D266, `scripts/ci-range.ts`); a PR without terminal coverage
// cannot cover those checks after merge. A range with nothing in it runs nothing. A pull request runs its macOS jobs
// only when it changes what differs there (`MACOS`) or carries the `macos` label; every other run, always (D273).
//
// `bun run ci:scope` writes what CI's jobs need to $GITHUB_OUTPUT (`code`, `checks`, `macos`; a push's `range`, which
// the jobs after it read as `SCOPE_RANGE`), and says it either way. `bun run test:changed` and `bun run
// test:terminal:changed [runner's flags…]` run what a change reaches: a pull request's merge commit against its base in
// CI, a push's range; here, your branch, committed or not, against where it left `origin/dev` (or `--base <ref>`). With
// `SCOPE_SHARD` (`i/n`, a Linux job's part in CI), only that part of it (D275, `scripts/ci-shard.ts`); with
// `SCOPE_REPORT`, the tests' JUnit report written there, an empty one when none runs (D276, `scripts/test-times.ts`).

import { appendFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { commit, githubApi, pushRange } from "./ci-range.ts";
import { allTests, parseShard, type Shard, shardTests } from "./ci-shard.ts";
import { reportFlags } from "./test-times.ts";

const ROOT = join(import.meta.dir, "..");

/**
 * What a run's pass means, for the runs after it: a push's range starts at a commit whose run passed only when that
 * commit's scope is this version (CIW-D1), and a pull request's record names it (CIW-D2). Raised when a change alters
 * what a pass or a record covers — a pull request's run without terminal checks, say — so those made before stop counting.
 * `scripts/ci-range.ts` reads it from each commit as written here, on one line.
 */
export const SCOPE_VERSION = 3;

/** A file only the docs' checks read: the docs, the blueprint, the site's pages (not its packages), a top-level `.md`. */
export const isDocs = (path: string): boolean =>
  /^(?:docs|blueprint|site\/src)\//.test(path) || /^[^/]+\.md$/.test(path);

/** Why everything runs: the first of `files` that isn't the docs', or none changed; null when all are the docs'. */
export function codeChanged(files: string[]): string | null {
  if (files.length === 0) return "no file changed";
  return files.find((f) => !isDocs(f)) ?? null;
}

// The former vaults.ts collection: source mappings keep every check after its feature split.
const VAULT_CHECKS = [
  "vaults",
  "home",
  "home-watching",
  "elsewhere",
  "explorer-marks",
  "symlinks",
  "vault-peek",
  "repositories",
];

// What the TUI's look each second reaches (SD-T4): an open file changed elsewhere, the config reloaded, the branch and
// the operation drawn, a link not followed on a file's way, the links' convention.
const LOOK_CHECKS = ["watching", "configuration", "git", "source-control", "symlinks", "links"];

// A vault nested in another, its index built on a thread: its row in the explorer marked once its folder's listing
// reads it (VV-D9, SD-T7).
const NESTED_INDEX_CHECKS = "peek backlinks: a vault nested";

/**
 * The terminal checks a changed file of the app's runs, by check file or a piece of their names
 * (`bun run test:terminal <piece>…`): a feature's own files, which only its checks drive. A file of the app's none
 * of these matches runs every check — the shared ones (the app, drawing, the parser, the index, the config) and those
 * not sorted yet. An empty list: no check runs it (the command line's commands, which the TUI never calls).
 */
export const CHECKS_FOR: [RegExp, string[]][] = [
  [/^src\/core\/foundation\/text\/blockdiff\.ts$/, ["git"]],
  [/^src\/core\/foundation\/workers\/worker-context\.ts$/, ["slow disk", "home", "view"]],
  // Source control: the panel and its views, the diff, the merge screen, the review, the rebase (GIT). Not git.ts,
  // gitbase.ts nor gitsigns.ts: every vault's checkout and every note's gutter read them.
  [
    /^src\/core\/workspace\/git\/(?:branches\/(?:gitbranches|gitops|gitrebase|gitremote|operation)|history\/gitlog|gitrepos|review\/(?:gitreview|mergereview)|staging\/gitstage|merge\/conflicts)\.ts$/,
    ["git"],
  ],
  [/^src\/core\/rendering\/layout\/diff\/(diff|splitdiff|blockdiff|diff-styles)\.ts$/, ["git", "conflict"]],
  // Markdown's inline styles in SOURCE view (SIS): its check, and what draws them besides — the lens, a diff.
  [
    /^src\/core\/rendering\/layout\/code\/source-styles\.ts$/,
    ["markdown-inline", "editing", "git-diff", "git", "conflict"],
  ],
  [
    /^src\/tui\/workspace\/git\/(?:views\/(?:panel\/(?:gitview|gitpanel|gitmouse)|changes\/gitchanges|history\/githistory|branches\/(?:gitreposview|gitbranchview|worktrees))|gitremote|gitquery)\.ts$/,
    ["git"],
  ],
  [
    /^src\/tui\/workspace\/git\/(?:views\/(?:panel\/draw-git|review\/(?:mergescreen|rebase|review))|gitsteady)\.ts$/,
    ["git"],
  ],
  [/^src\/tui\/workspace\/git\/views\/changes\/diffview\.ts$/, ["git", "conflict"]],
  // `space g`'s own (EG-D15): the change and the file from a note, a branch's commits, a line's web link.
  [
    /^src\/(?:core\/workspace\/git\/forge|tui\/workspace\/git\/(?:weblink|views\/(?:changes\/here|log\/(?:log|list|reads))))\.ts$/,
    ["git"],
  ],
  // Export.
  [/^src\/core\/rendering\/export\/(?!export-worker\.ts$)/, ["export"]],
  [/^src\/tui\/documents\/export\/exporter\.ts$/, ["export"]],
  // Language servers, the linter, the Problems panel.
  [/^src\/core\/documents\/servers\//, ["language servers", "lint", "problems"]],
  [/^src\/core\/documents\/diagnostics\/lint\.ts$/, ["lint", "problems"]],
  [
    /^src\/tui\/(?:actions\/documents\/actions-(?:lsp|problems)|documents\/diagnostics\/(?:problems(?:\/(?:contracts|rows|at-cursor))?|draw-problems))\.ts$/,
    ["language servers", "lint", "problems"],
  ],
  // Spelling, off unless asked for.
  [/^src\/core\/documents\/diagnostics\/(spell|spell-thread|spell-worker|hunspell)\.ts$/, ["spelling"]],
  [/^src\/tui\/documents\/diagnostics\/spelling\.ts$/, ["spelling"]],
  // A slow disk read off the main thread (T12): the walk's and the listings' threads, the explorer's listings. The seam
  // every read of the disk goes through (SD-D10, core/foundation/platform/disk.ts) is left out on purpose: every feature
  // reads through it, so a change to it alone runs every check, never the slow disk's alone. So are the disk threads
  // (walk-thread.ts's `DiskThreads`, disk-jobs.ts, key-jobs.ts) since every note opened is read on them (SD-T5).
  [
    /^src\/core\/(?:workspace\/walk\/(?:walk-jobs|walk-worker|walkers)|workspace\/graph\/index-job)\.ts$/,
    ["slow disk", "home", "view"],
  ],
  // Every folder listed a level at a time (Elsewhere's among them), and the vault and permission facts every row's
  // marks read; and the thread that lists them (SD-D2). The disk threads themselves left this entry once every note
  // opened was read on them (SD-T5): a change to them runs every check, as the seam's does. The vault open's own folders
  // are listed there too, each entry judged by the walk's filter (SD-T7): what it leaves out and why, the nested vaults'
  // names and whether their index is built, the links in it.
  [
    /^src\/core\/workspace\/walk\/(listing|list-worker)\.ts$/,
    [
      "slow disk",
      "home",
      "view",
      "Elsewhere",
      "marks",
      "home-watching",
      "explorer-marks",
      "roots",
      "symlinks",
      NESTED_INDEX_CHECKS,
    ],
  ],
  // The TUI's look each second (SD-T4), asked of those threads: the open files no watcher sees and their ways, the
  // config, git's state and what's drawn of it, the root's tool's settings for the links' convention.
  [/^src\/(?:core\/workspace\/walk\/look-jobs|tui\/app\/runtime\/look)\.ts$/, ["slow disk", ...LOOK_CHECKS]],
  // A note's text read on those threads (SD-T6): a changed note's, an open one reloaded, the background parse's; and
  // what waits for every note (the tags, the backlinks, a rename) or counts those parsed so far (the Problems panel).
  [
    /^src\/(?:core\/workspace\/(?:walk\/io\/notes|graph\/texts)|tui\/app\/runtime\/texts)\.ts$/,
    ["slow disk", "watching", "tags", "backlinks", "rename", "problems"],
  ],
  // The explorer's listings, of the folders outside the vault open and of its own (SD-T7), and the rows the walk didn't
  // give built from them: what the walk leaves out (busy, ignored, hidden, `walk.exclude`), a file made since, home's
  // folders before its walk, a link's folder, a nested vault's name, and its row's mark once its index is built.
  [
    /^src\/tui\/workspace\/explorer\/(?:listings|explorer-disk)\.ts$/,
    [
      "slow disk",
      "view",
      "Elsewhere",
      "marks",
      "explorer-marks",
      "roots",
      "symlinks",
      "home",
      "files",
      "new-file",
      NESTED_INDEX_CHECKS,
    ],
  ],
  // slipbox's own folders read on those threads (SD-T9): a vault's workspace as it's gone into, the Vaults window's
  // list, other vaults' notes for a link's completion.
  [/^src\/core\/workspace\/walk\/own-jobs\.ts$/, ["slow disk", ...VAULT_CHECKS, "roots", "where", "links"]],
  [/^src\/tui\/documents\/editing\/completion\/items\.ts$/, ["slow disk", "links"]],
  // What drawing asks of the disk, kept and asked of those threads (SD-T11): a picture's file, a link's path, an embedded
  // note's text, the scratch's places', the Problems panel's notes, the named folders. Not path-probe.ts: every link
  // resolved, the command line's too, asks it.
  [
    /^src\/(?:core\/workspace\/walk\/draw-jobs|tui\/app\/runtime\/drawn)\.ts$/,
    ["slow disk", "pictures", "embed", "links", "scratch", "problems", "named folders"],
  ],
  // The vault open built again on a disk thread (SD-T8): a reindex, a setting of the walk, a vault or a folder of home
  // gone into, a branch's tabs, a rename's and a folder operation's build. Its walk and index read through the disk
  // threads, which run every check: this entry for a change to it alone.
  [
    /^src\/tui\/app\/runtime\/builds\.ts$/,
    [
      "slow disk",
      "reindex",
      "space v r",
      "vaults",
      "rename",
      "files",
      "Elsewhere",
      "home",
      "settings: a [walk]",
      "git: a branch",
    ],
  ],
  // Vaults, home and Elsewhere; a link followed out; the peek (VV).
  [/^src\/core\/workspace\/vaults\/(home|mounts)\.ts$/, ["home", "Elsewhere"]],
  [
    /^src\/tui\/workspace\/vaults\/(?:vaults|vault-prompts)\.ts$/,
    [...VAULT_CHECKS, "roots", "named folders", "slow disk"],
  ],
  [/^src\/core\/workspace\/vaults\/symlinks\.ts$/, ["links", "rename", "symlinks", "slow disk"]],
  [
    /^src\/tui\/documents\/navigation\/peek(?:\/(?:contracts|state|paths|presentation|probe|synchronization|opening|history))?\.ts$/,
    ["peek"],
  ],
  // Replace, and renames with the links they rewrite.
  [/^src\/core\/(documents\/editing\/replace|workspace\/mutations\/replace-files)\.ts$/, ["replace", "find"]],
  [/^src\/tui\/documents\/search\/replacing\.ts$/, ["replace"]],
  [/^src\/core\/workspace\/mutations\/rename\/rename[\w-]*\.ts$/, ["rename", "naming", ...VAULT_CHECKS]],
  // A rename's or move's folders listed again before the keys after it act, what it moved selected then (SD-T7).
  [/^src\/tui\/workspace\/explorer\/renaming\.ts$/, ["rename", "naming", "files"]],
  // Features of a window or a command of their own.
  [/^src\/tui\/shell\/overlays\/palette\.ts$/, ["palette", "help", "which-key"]],
  // The which-key panels (PNL-T1): their layer, their trees, their popup.
  [
    /^src\/(core\/application\/commands\/panels|tui\/shell\/(input\/key-panel|overlays\/drawing\/which-key))\.ts$/,
    ["key-panels", "which-key"],
  ],
  // CONTENT (PNL-T5): its own work on the window, the switch keeping the selection and folding here.
  [/^src\/tui\/documents\/editing\/content\.ts$/, ["content"]],
  // Text objects, syntax jumps and growing the selection by the structure (EG-D6, EG-D7).
  [
    /^src\/(core\/documents\/(editing\/structure|syntax\/(tree\/structure|grammar\/textobjects))|tui\/documents\/editing\/structure)\.ts$/,
    ["syntax-structure"],
  ],
  // The lists of places: their preview, its hit marked, where a pick opens, the last list again (EG-D2).
  [
    /^src\/tui\/(shell\/overlays\/(places|preview|drawing\/lists\/preview)|actions\/documents\/links\/places|documents\/views\/drawing\/marks\/hit)\.ts$/,
    ["lists-of-places"],
  ],
  // Upgrading and restarting (UPG): the update offer, its dialog, the restart's note and hand-over.
  [
    /^src\/(core\/application\/distribution\/(update|updates\/discovery|restart|skill-lifecycle)|tui\/(app\/distribution\/updates|shell\/overlays\/dialog))\.ts$/,
    ["updates"],
  ],
  [/^src\/tui\/documents\/tools\/outline\/outline\.ts$/, ["outline"]],
  [/^src\/tui\/app\/scratch\/scratch\.ts$/, ["scratch"]],
  [/^src\/tui\/documents\/tools\/info\/info\.ts$/, ["info"]],
  [/^src\/tui\/documents\/tools\/info\/properties\.ts$/, ["properties"]],
  [/^src\/tui\/documents\/saving\/handoff\.ts$/, ["hand-off"]],
  [/^src\/(core\/foundation\/platform\/shell|tui\/documents\/editing\/shellrun)\.ts$/, ["shell"]],
  [/^src\/core\/documents\/editing\/tasks\.ts$/, ["tasks"]],
  [/^src\/core\/documents\/editing\/comments\.ts$/, ["comments"]],
  [/^src\/(core\/documents\/editing\/reflow(-width)?|tui\/documents\/editing\/reflow)\.ts$/, ["reflow"]],
  [/^src\/(core|tui)\/documents\/editing\/surround\.ts$/, ["surround"]],
  [/^src\/core\/documents\/model\/data\.ts$/, ["data"]],
  // The command line's commands, and the agents' skill it installs: main.ts loads them with the TUI, which never calls
  // them — but `upgrade` (install.ts), which Upgrade, restart later runs beside it (UPG).
  [/^src\/cli\/(agents|files|git|info|links|reading|render|search|servers|vaults|writing)\.ts$/, []],
  [/^src\/cli\/install\.ts$/, ["updates"]],
  [/^(src\/core\/application\/distribution\/skill\.ts|skills\/slipbox\/SKILL\.md)$/, []],
];

/**
 * What differs on macOS (D273): a pull request runs its macOS jobs when it changes a file one of these matches, or a
 * test of one (a test file that imports a file of `src/` they match), or carries the `macos` label; a push, a merge
 * group and a run by hand run them whatever changed. Each group is a part of slipbox whose behaviour on macOS is the
 * system's own, with the tests that sit beside it. A file that only uses them (most of the app) waits for the push after
 * the merge, whose run tests macOS on all it brought.
 */
export const MACOS: RegExp[] = [
  // The terminal's input and output: OpenTUI's renderer, its native library a build of each system's, and the start
  // that hands it the terminal; the terminal handed to an editor and taken back (raw mode, the input flushed: TCIFLUSH
  // is 1 there, 0 on Linux); the pseudo-terminal the terminal checks drive, which Bun opens with each system's calls.
  /^src\/tui\/shell\/terminal\/(?:opentui|run)\.ts$/,
  /^(?:src|tests)\/tui\/documents\/saving\/handoff(?:\.test)?\.ts$/,
  /^(?:src|tests)\/core\/documents\/external-editors\//,
  /^tests\/(?:terminal\/(?:terminal|session)\.ts|terminal-(?:harness|runner)\.test\.ts)$/,
  // Spawning processes, and the system's tools: the platform's layer — the folders and real paths, atomic writes, a
  // tool started and its process group stopped, the shell, the clipboard (pbcopy and pbpaste), the browser (`open`),
  // libc through FFI (libSystem there) — but its lazy loading and WSL's, and the language servers, each installed as its
  // platform's build and run as a process.
  /^(?:src|tests)\/core\/foundation\/platform\/(?!(?:lazy|wsl)\.)/,
  /^tests\/(?:tool-process|image-clipboard)\.test\.ts$/,
  /^src\/core\/documents\/servers\/(?:client|find|install|locks)\.ts$/,
  /^tests\/core\/documents\/servers\/(?:client|discovery|manager)\.test\.ts$/,
  // SQLite, Apple's there, older (14.13): every file that opens a database — the search index (its FTS5 tables and the
  // queries put to them, ranked by bm25), the parse cache, the diagrams' cache, all in WAL with a busy timeout, whose
  // locks have failed on macOS alone — and their tests. A test holds every user of `sqlite.ts` to this list.
  /^src\/core\/(?:foundation\/platform\/sqlite|workspace\/search\/(?:search-index|query\/parsing)|documents\/markdown\/parsecache|rendering\/media\/diagrams\/diagram-cache)\.ts$/,
  /^tests\/(?:core\/workspace\/search\/index|core\/documents\/markdown\/content-cache|diagram-cache)\.test\.ts$/,
  // The file system's paths, times and watchers: names that differ only in case are one file (APFS), `/var` and
  // `/tmp` are links into `/private`, `~/Library` is a system folder, the mounts come from `mount`, a folder's time
  // has its file system's grain, and the watcher is kqueue's there, inotify's on Linux. The tests' preload makes each
  // temporary folder its real path.
  /^(?:src|tests)\/core\/workspace\/graph\/watch/,
  /^src\/core\/workspace\/walk\/(?:io\/|filtering\/(?:filter|policy)\.ts$|traversal\/symlinks\.ts$)/,
  /^tests\/core\/workspace\/walk\/(?:walk|mechanisms|hostile)\.test\.ts$/,
  /^(?:src\/core\/workspace\/vaults\/(?:mounts|symlinks)\.ts|tests\/core\/workspace\/vaults\/home\/mounts\.test\.ts)$/,
  /^tests\/core\/workspace\/vaults\/symlinks\//,
  /^src\/core\/workspace\/links\/links\.ts$/,
  /^tests\/setup\.ts$/,
  // Fonts and pictures: the fonts found on the machine, in macOS's own folders there, for a PDF and for a diagram's
  // words; a picture drawn for the terminal, and copied.
  /^(?:src|tests)\/core\/rendering\/export\/(?:assets\/fonts\.ts$|(?:formats\/)?pdf\/fonts)/,
  /^(?:src|tests)\/core\/rendering\/media\/images\//,
  /^(?:src|tests)\/tui\/documents\/media\//,
  // The installer: install.sh and its bootstrap, Homebrew's formula, the builds for each platform (a Mac's signed again
  // and checked), what installs, upgrades and restarts slipbox in place, and the release builds the checks of
  // upgrading run.
  /^scripts\/(?:(?:install|bootstrap|homebrew)\.template\.(?:sh|rb)|bootstrap\.ts|install-local\.sh|release\.ts)$/,
  /^src\/(?:core\/application\/distribution\/(?!skill)|tui\/app\/distribution\/|cli\/install\.ts$)/,
  /^tests\/(?:distribution\/|terminal\/release(?:-builds|s)\.ts$|(?:release|upgrade-restart)\.test\.ts$)/,
  // The workflows, and what decides what they run: a change to them can move a job onto macOS, or off it.
  /^(?:\.github\/|scripts\/ci-(?:scope|range)\.ts$)/,
  // The packages and the toolchain: Bun is a build of each system's, and so are the native packages (OpenTUI's).
  /^(?:package\.json|bun\.lock|bunfig\.toml|mise\.toml|mise\.lock)$/,
];

/** The label that runs a pull request's macOS jobs whatever it changed (D273). */
export const MACOS_LABEL = "macos";

/**
 * Why a pull request runs its macOS jobs: the first of `files` that differs there, else the first test file that
 * imports one of `src/` that does (`graph`, the import graph), else the label; or a diff or labels that can't be read
 * (`null`), which run them. Null when none of these.
 */
export function macosFor(
  files: string[] | null,
  labels: string[] | null,
  graph: Map<string, string[]> = new Map(),
): string | null {
  if (files === null) return "the diff can't be read";
  const differs = (f: string) => MACOS.some((re) => re.test(f));
  const file = files.find(differs);
  if (file) return `${file} differs there`;
  for (const f of files) {
    if (!/^tests\/.*\.test\.tsx?$/.test(f)) continue;
    const tested = graph.get(f)?.find((u) => u.startsWith("src/") && differs(u));
    if (tested) return `${f} tests ${tested}, which differs there`;
  }
  if (labels === null) return "its labels can't be read";
  return labels.includes(MACOS_LABEL) ? `the \`${MACOS_LABEL}\` label` : null;
}

/**
 * A pull request's labels, from the event GitHub gives the run (`GITHUB_EVENT_PATH`): their names, as data, never run;
 * null when it can't be read.
 */
export function eventLabels(path = process.env.GITHUB_EVENT_PATH): string[] | null {
  try {
    if (!path) return null;
    const labels = (JSON.parse(readFileSync(path, "utf8")) as { pull_request?: { labels?: unknown } }).pull_request
      ?.labels;
    if (!Array.isArray(labels)) return null;
    return labels.flatMap((l) => (typeof l?.name === "string" ? [l.name] : []));
  } catch {
    return null;
  }
}

/**
 * The samples changed most often, and what reads them; any other sample runs what names it, through the import
 * graph (the home the checks run in is built from `examples/home`: all of them). Also a script a check preloads,
 * which the import graph would count as the checks' harness.
 */
export const SAMPLES_FOR: Record<string, { tests: string[]; checks: string[] }> = {
  // The reference set's cases: every command's and every area's, held to the checks and the home. Its words could
  // turn up in a check's search of the home: main's run would say.
  "examples/home/CASES.md": { tests: ["tests/terminal-coverage.test.ts", "tests/home.test.ts"], checks: [] },
  // The kitchen-sink config: every key once, every command bound.
  "examples/home/work/infra/dotfiles/slipbox/config.toml": { tests: ["tests/home.test.ts"], checks: ["kitchen-sink"] },
  // A script the spelling checks preload into slipbox, to hold its spell checker's thread: named by a check, it would
  // count as the checks' harness; theirs, not every check's.
  "tests/terminal/spell-hold.ts": { tests: [], checks: ["spelling"] },
  // Likewise the script an export check preloads, to hold an export's staging before it's cleared, or its publication.
  "tests/terminal/index-hold.ts": { tests: [], checks: ["work controls:"] },
  "tests/terminal/export-hold.ts": { tests: [], checks: ["export"] },
};

/** The terminal checks' files, by name: `bun run test:terminal <name>` runs one's checks. */
const CHECK_FILE = /^tests\/terminal\/checks\/(?!index\.ts$)([\w-]+)\.ts$/;
/** Where the terminal checks start: the runner and its workers. */
const HARNESS = ["tests/terminal/run.ts", "tests/terminal/worker.ts"];
/**
 * Files of the checks' harness that only some checks use, and those checks: a change that reaches the harness only
 * through one runs them, not every check. The checkout's release builds, which the checks of upgrading drive (UPG).
 */
const HARNESS_FOR: Record<string, string[]> = { "tests/terminal/release-builds.ts": ["updates"] };
/** What every test and check depends on: the packages, the toolchain, the workflows. */
const EVERYTHING = /^(package\.json|bun\.lock|bunfig\.toml|tsconfig\.json|mise\.toml|mise\.lock|\.github\/)/;
/** What only the lint job reads, which runs on every change. */
const LINT = ["_typos.toml", ".markdownlint-cli2.jsonc", "biome.jsonc", ".editorconfig", ".git-blame-ignore-revs"];
/** What `bun test` loads before every test file (bunfig.toml). */
const PRELOAD = "tests/setup.ts";
/** The tests that read every file of the tests' (less their fixtures) and name none: the file-local timeouts' map. */
const EVERY_TEST_FILE = ["tests/organization/timeouts.test.ts"];

/**
 * Each TypeScript file of src/, scripts/ and tests/ (less the tests' fixtures), and what it uses: the files it imports,
 * statically or not, code or not (a dictionary, the skill's text); a worker it starts (`workerUrl("…")`); a file or
 * folder it names by its path from the top (`join(ROOT, "examples", "home")`, `"..", "src", "main.ts"`).
 */
export function importGraph(root = ROOT): Map<string, string[]> {
  const code: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
      const rel = `${dir}/${e.name}`;
      if (e.isDirectory()) {
        if (e.name !== "node_modules" && rel !== "tests/fixtures") walk(rel);
      } else if (/\.tsx?$/.test(e.name) && !e.name.endsWith(".d.ts")) code.push(rel);
    }
  };
  for (const dir of ["src", "scripts", "tests"]) if (existsSync(join(root, dir))) walk(dir);
  const known = new Set(code);
  const exists = (rel: string) => rel !== "" && rel !== "." && !rel.startsWith("..") && existsSync(join(root, rel));
  /** A relative import, as Bun resolves it: the file, or with `.ts`, or a folder's index. */
  const resolve = (from: string, spec: string, directory = false): string | null => {
    const p = normalize(join(directory ? from : dirname(from), spec));
    for (const c of [p, `${p}.ts`, `${p}.tsx`, `${p}/index.ts`]) if (known.has(c) || (c === p && exists(c))) return c;
    return null;
  };
  const ts = new Bun.Transpiler({ loader: "ts" });
  const tsx = new Bun.Transpiler({ loader: "tsx" });
  const graph = new Map<string, string[]>();
  for (const file of code) {
    const text = readFileSync(join(root, file), "utf8").replace(/^#!.*/, "");
    const uses = new Set<string>();
    for (const i of (file.endsWith(".tsx") ? tsx : ts).scanImports(text)) {
      const r = i.path.startsWith(".") ? resolve(file, i.path) : null;
      if (r) uses.add(r);
    }
    for (const m of text.matchAll(/workerUrl\("([^"]+)"/g)) {
      const r = resolve("src/core", `./${m[1]}`, true);
      if (r) uses.add(r);
    }
    // A path in the repository: `join` or `resolve` from the file's folder (`import.meta.dir`) or a name for one —
    // `ROOT`, `TOP` and `REPO` the top, or one the file sets from these — and the strings that follow it. A temporary
    // folder's paths start elsewhere.
    const strings = (args: string) => [...args.matchAll(/"([^"]*)"/g)].map((p) => p[1] ?? "");
    const bases = new Map([...["ROOT", "TOP", "REPO"].map((n): [string, string] => [n, "."])]);
    for (const m of text.matchAll(
      /\bconst ([A-Z_]+) = (?:join|resolve)\((import\.meta\.dir|[A-Z_]+)((?:\s*,\s*"[^"]*")*)\)/g,
    )) {
      const from = m[2] === "import.meta.dir" ? dirname(file) : bases.get(m[2] ?? "");
      if (from !== undefined) bases.set(m[1] ?? "", normalize(join(from, ...strings(m[3] ?? ""))));
    }
    for (const m of text.matchAll(/\b(?:join|resolve)\((import\.meta\.dir|[A-Z_]+)((?:\s*,\s*"[^"]*")+)/g)) {
      const base = m[1] === "import.meta.dir" ? dirname(file) : bases.get(m[1] ?? "");
      const rel = base === undefined ? "" : normalize(join(base, ...strings(m[2] ?? "")));
      if (exists(rel)) uses.add(rel);
    }
    uses.delete(file);
    graph.set(file, [...uses]);
  }
  return graph;
}

/** Everything `from` uses, itself included, at any depth; nothing past a file of `stop`. */
export function reach(
  graph: Map<string, string[]>,
  from: string[],
  stop: ReadonlySet<string> = new Set(),
): Set<string> {
  const seen = new Set<string>();
  const todo = [...from];
  for (let f = todo.pop(); f !== undefined; f = todo.pop()) {
    if (seen.has(f)) continue;
    seen.add(f);
    if (!stop.has(f)) todo.push(...(graph.get(f) ?? []));
  }
  return seen;
}

/** What a change runs: every test and check (`all`, and why), or the test files and the checks' filters it reaches. */
export type Scope = { all: string } | { all: null; tests: string[]; checks: string[] | "all"; why: string[] };

/** The tests `bun run test:docs` runs, which the lint job runs on every change: never among a change's. */
function docsTests(root: string): string[] {
  const file = join(root, "package.json");
  if (!existsSync(file)) return [];
  const { scripts } = JSON.parse(readFileSync(file, "utf8")) as { scripts?: Record<string, string> };
  return [...(scripts?.["test:docs"] ?? "").matchAll(/\.\/(tests\/\S+\.test\.ts)/g)].map((m) => m[1] ?? "");
}

/** What `files` (a change's, from the top) reach; `null` (a diff unread, a run of everything) runs everything. */
export function scope(files: string[] | null, graph = importGraph(), root = ROOT): Scope {
  if (files === null) return { all: "a push, a merge group, a run by hand, or a diff unread" };
  if (files.length === 0) return { all: "no file changed" };
  // Who uses each file: the graph turned round.
  const users = new Map<string, string[]>();
  for (const [f, uses] of graph) for (const u of uses) users.set(u, [...(users.get(u) ?? []), f]);
  const usedBy = (from: string[]) => reach(users, from);
  const app = reach(graph, ["src/main.ts"]);
  const helpers = new Set(Object.keys(HARNESS_FOR));
  const harness = [...reach(graph, HARNESS, helpers)].filter(
    (f) => !f.startsWith("src/") && !CHECK_FILE.test(f) && !helpers.has(f),
  );
  const skipped = new Set(docsTests(root));

  const tests = new Set<string>();
  const checks = new Set<string>();
  let allChecks = false;
  const why: string[] = [];
  for (const f of files) {
    if (isDocs(f)) continue;
    if (EVERYTHING.test(f)) return { all: `${f}: the packages, the toolchain or the workflows` };
    if (LINT.includes(f)) continue;
    if (f === PRELOAD) return { all: `${f}: loaded before every test` };
    if (/^tests\/.*\.ts$/.test(f) && !f.includes("/fixtures/")) for (const t of EVERY_TEST_FILE) tests.add(t);
    const sample = SAMPLES_FOR[f];
    if (sample) {
      for (const t of sample.tests) tests.add(t);
      for (const c of sample.checks) checks.add(c);
      why.push(`${f}: ${[...sample.tests, ...sample.checks].join(", ") || "nothing"}`);
      continue;
    }
    const snapshot = /^(tests(?:\/[^/]+)*)\/__snapshots__\/(.+)\.snap$/.exec(f);
    if (snapshot) {
      tests.add(`${snapshot[1]}/${snapshot[2]}`);
      continue;
    }
    // The file, or a folder holding it, as something uses it.
    const nodes = [f, ...f.split("/").map((_, i, s) => s.slice(0, i).join("/"))].filter(
      (n) => n && (graph.has(n) || users.has(n)),
    );
    if (nodes.length === 0) {
      if (/\.tsx?$/.test(f) && !existsSync(join(root, f))) continue; // gone: whatever used it changed too
      return { all: `${f}: nothing names it` };
    }
    const reached = usedBy(nodes);
    for (const t of reached) if (t.endsWith(".test.ts") && !skipped.has(t)) tests.add(t);
    // The terminal checks: a check file's own; a file of the app's, its features'; the harness's, or a sample's, all.
    const own = CHECK_FILE.exec(f);
    if (own) {
      checks.add(own[1] ?? "");
      continue;
    }
    if (app.has(f)) {
      const named = CHECKS_FOR.filter(([re]) => re.test(f));
      if (named.length === 0) {
        allChecks = true;
        why.push(`${f}: every check (no feature of its own)`);
      } else for (const [, pieces] of named) for (const p of pieces) checks.add(p);
      continue;
    }
    // Through a file of the harness only some checks use, those checks.
    const near = reach(users, nodes, helpers);
    for (const h of helpers) if (near.has(h)) for (const c of HARNESS_FOR[h] ?? []) checks.add(c);
    if (harness.some((h) => near.has(h))) {
      allChecks = true;
      why.push(`${f}: every check (the checks' harness, or their samples)`);
    }
  }
  return {
    all: null,
    tests: [...tests].filter((t) => existsSync(join(root, t))).sort(),
    checks: allChecks ? "all" : [...checks].sort(),
    why,
  };
}

/**
 * The package.json script, and its arguments, that runs a scope's tests or terminal checks: everything's, the change's
 * own, or none. The tests always through `bun run test`, which bounds each at 30 s. A part (`shard`, D275) runs its
 * share: of the tests, its files of the change's or of every one; of the checks, the runner's `--shard`, which takes its
 * part of those its filters chose.
 */
export function scriptFor(
  what: "test" | "terminal",
  s: Scope,
  shard: Shard | null = null,
  root = ROOT,
): string[] | null {
  if (what === "test") {
    if (shard) {
      const part = shardTests(s.all !== null ? allTests(root) : s.tests, shard);
      return part.length ? ["test", ...part.map((t) => `./${t}`)] : null;
    }
    if (s.all !== null) return ["test"];
    return s.tests.length ? ["test", ...s.tests.map((t) => `./${t}`)] : null;
  }
  const part = shard ? ["--shard", `${shard.index}/${shard.count}`] : [];
  if (s.all !== null || s.checks === "all") return ["test:terminal", ...part];
  return s.checks.length ? ["test:terminal", ...s.checks, ...part] : null;
}

/**
 * A change's files. In CI: a pull request's merge commit against its base; a push's range (`SCOPE_RANGE`, `<from>..<to>`
 * as `changes` worked it out; `all`, or anything else, and it's everything). Here: the branch against `base`'s fork
 * point. A file moved is both its paths (`--no-renames`): one moved out of a path that runs something still runs it.
 */
export function changedFiles(root = ROOT, base = "origin/dev"): string[] | null {
  const git = (...args: string[]) => {
    const r = Bun.spawnSync(["git", "-C", root, ...args]);
    return r.exitCode === 0 ? r.stdout.toString().split("\n").filter(Boolean) : null;
  };
  const event = process.env.GITHUB_EVENT_NAME;
  if (event === "pull_request") return git("diff", "--name-only", "--no-renames", "HEAD^1", "HEAD");
  if (event === "push") {
    const range = /^([0-9a-f]{40})\.\.([0-9a-f]{40})$/.exec(process.env.SCOPE_RANGE ?? "");
    return range ? git("diff", "--name-only", "--no-renames", range[1] ?? "", range[2] ?? "") : null;
  }
  if (event !== undefined) return null;
  const fork = git("merge-base", base, "HEAD")?.[0];
  if (!fork) return null;
  const changed = git("diff", "--name-only", "--no-renames", fork);
  const added = git("ls-files", "--others", "--exclude-standard");
  return changed && added ? [...new Set([...changed, ...added])] : null;
}

/** What a scope runs, said in a line or two. */
function say(s: Scope, files: string[] | null): string {
  if (s.all !== null) return `everything runs: ${s.all}`;
  const checks = s.checks === "all" ? "every check" : s.checks.length ? s.checks.join(", ") : "none";
  return [
    `${files?.length} files changed`,
    `tests: ${s.tests.length ? s.tests.join(" ") : "none"}`,
    `terminal checks: ${checks}`,
    ...s.why.map((w) => `  ${w}`),
  ].join("\n");
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const at = args.indexOf("--base");
  const base = at >= 0 ? args.splice(at, 2)[1] : undefined;
  const [what, ...rest] = args;
  const here = process.cwd();
  const event = process.env.GITHUB_EVENT_NAME;
  const out = process.env.GITHUB_OUTPUT;
  // `changes`, for a push: its range, worked out once and handed to the jobs after it (CIW-D1). `test`'s head before
  // the push: for one to `test`, the event's `before`; for one to `dev`, `test` as fetched.
  if (event === "push" && what === undefined) {
    const testHead =
      process.env.GITHUB_REF_NAME === "test"
        ? (process.env.SCOPE_BEFORE ?? null)
        : commit(here, "refs/remotes/origin/test");
    const r = await pushRange(here, githubApi(), testHead);
    for (const w of r.why) console.log(w);
    if ("all" in r) console.log(`everything runs: ${r.all}`);
    process.env.SCOPE_RANGE = "all" in r ? "all" : `${r.from}..${r.to}`;
    if (out) appendFileSync(out, `range=${process.env.SCOPE_RANGE}\n`);
  }
  // D266: PRs omit terminal checks; no complete-check record may shorten their squash push's range.
  const files = changedFiles(here, base);
  // A push's range with nothing in it — the commit itself, or a tree a run passed already — runs nothing.
  const nothing = event === "push" && files?.length === 0;
  const docsOnly = files !== null && !nothing && codeChanged(files) === null;
  const graph = docsOnly || nothing ? new Map<string, string[]>() : importGraph(here);
  const s: Scope = docsOnly || nothing ? { all: null, tests: [], checks: [], why: [] } : scope(files, graph, here);
  const said = nothing
    ? "nothing changed since the tree a run passed: no test runs"
    : docsOnly
      ? `the docs only (${files?.length} files): the tests are skipped`
      : say(s, files);
  console.log(said);
  if (what === "test" || what === "terminal") {
    const shard = parseShard(process.env.SCOPE_SHARD);
    const cmd = scriptFor(what, s, shard, here);
    const of = shard ? ` in part ${shard.index}/${shard.count}` : "";
    const report = what === "test" ? reportFlags(process.env.SCOPE_REPORT, !cmd) : [];
    if (!cmd) console.log(`no ${what === "test" ? "test" : "terminal check"} reaches this change${of}`);
    else {
      if (shard && what === "test") console.log(`part ${shard.index}/${shard.count}: ${cmd.length - 1} test files`);
      const args = [process.execPath, "run", ...cmd, ...report, ...rest];
      process.exit(Bun.spawnSync(args, { stdio: ["inherit", "inherit", "inherit"] }).exitCode);
    }
  } else {
    const code = !docsOnly && !nothing;
    const checks = s.all !== null || s.checks === "all" || s.checks.length > 0;
    // D273: a pull request's macOS jobs for what differs there, or the label; any other run's whatever changed. Here,
    // with no event, what a pull request of the branch would run, unlabelled.
    const macos =
      event === "pull_request" || event === undefined
        ? macosFor(files, event === undefined ? [] : eventLabels(), graph)
        : `a ${event} run always does`;
    if (code)
      console.log(
        macos === null
          ? `macOS: skipped, nothing that differs there changed (the \`${MACOS_LABEL}\` label runs it)`
          : `macOS: runs, ${macos}`,
      );
    if (out) appendFileSync(out, `code=${code}\nchecks=${checks}\nmacos=${macos !== null}\n`);
  }
}
