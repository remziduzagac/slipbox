// One check's slipbox: a fresh copy of the demo vault (or the reference set built, halden beside it), its own config,
// state, cache, home and temporary folder, slipbox started in a headless terminal of its own (terminal.ts), and ways
// to drive and check it. Every check waits for the screen to agree (up to a timeout) rather than sleeping a fixed time.

import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { buildHome } from "../../scripts/build-home.ts";
import { type Traced, traced } from "../../src/tui/shell/terminal/trace.ts";
import type { Keyboard } from "./keys.ts";
import { markFirstStepsSeen } from "./first-steps-seen.ts";
import { releasesBuilt } from "./releases.ts";
import { HeadlessTerminal, type StyledRun } from "./terminal.ts";

export type { StyledRun } from "./terminal.ts";

export const REPO = join(import.meta.dir, "..", "..");
export const DEMO = join(REPO, "examples", "vault");

/**
 * Where a check's folder goes, by its real path: a home reached through a symlink isn't a person's (slipbox resolves
 * paths, and `~` would never match it). On macOS, /tmp (/private/tmp) rather than the per-user temporary folder
 * (/private/var/folders/…/T/), a path long enough that messages and lists naming files in it wrap and cut differently
 * from Linux's.
 */
const BASE = realpathSync(process.platform === "darwin" ? "/tmp" : tmpdir());

/** The size a check's terminal has unless it asks for another: the size today's scenarios were written at. */
export const SIZE = { cols: 236, rows: 85 };

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The least a check's wait for the screen gets (`SLIPBOX_TERMINAL_WAIT`, ms). */
export const WAIT = Number(process.env.SLIPBOX_TERMINAL_WAIT ?? 10_000);

export interface SessionOptions {
  /** The note opened, relative to the vault (default: home.md). */
  open?: string;
  /** Extra user config, as TOML; `{vault}` is the check's copy of the vault, `{home}` and `{dir}` likewise. */
  config?: string;
  /** Run before slipbox starts, with the CLI at hand (`s.cli`): `init` another vault, say. */
  setup?: (s: Session) => void;
  /**
   * Start here instead (a path relative to the check's folder: `home/notes` is the reference set's notes). `null`: no
   * path at all, as `slipbox` alone.
   */
  startAt?: string | null;
  /**
   * The reference set (examples/home), built into the check's folder: `home/`, with its repositories' histories, is
   * $HOME for slipbox, the CLI and git; halden is `vault/` beside it. Without it, the demo vault is `vault/`.
   */
  home?: boolean;
  /** The folder slipbox starts in, relative to the check's folder (default: the repository). */
  cwd?: string;
  /** More arguments, before the path (`--theme`, `nord`). */
  args?: string[];
  /** More environment (`SLIPBOX_GLYPHS: "ascii"`); `{dir}` is the check's folder, `{releases}` the run's release
   *  builds' releases folder (releases.ts). */
  env?: Record<string, string>;
  /** A binary started in place of `bun src/main.ts` (a release build, UPG); `{dir}` is the check's folder. */
  bin?: string;
  /** A script of the tests' that Bun preloads into slipbox (`--preload`; slipbox's own process, not the CLI's): to hold
   *  it mid-work, say. A path from the repository, or absolute; `{dir}` is the check's folder. */
  preload?: string;
  /** Don't wait for the first frame: a start meant to fail, or one the check waits for itself. */
  noWait?: boolean;
  /** Leave the first steps' hint unseen, so it shows at the start (FR1). By default the check's state already has it seen,
   *  so no check or screenshot meets it. */
  firstSteps?: boolean;
  /** The terminal's size (default SIZE). */
  size?: { cols: number; rows: number };
  /** Keys as Kitty's protocol has them (the default), or as a terminal without it. */
  keyboard?: Keyboard;
  /** A terminal that draws Kitty's graphics: slipbox's pictures as placeholder cells (the docs' screenshots). */
  graphics?: boolean;
  /** The longest a frame is waited for (ms; a second unless said): the harness's own tests hold one open at will. */
  frameMax?: number;
  /** What slipbox writes, read this many bytes at a time: its characters cut across reads (terminal.ts). */
  readSize?: number;
}

/** What a session is made with, once: its folders and config, and its terminal. A restart can't change them. */
const MADE_ONCE = ["home", "config", "firstSteps", "size", "keyboard", "graphics", "frameMax", "readSize"] as const;

/** Read the actual zoom, workspace and git items of the grouped location block. */
export function locationOnBar(bar: string): { zoom: string; workspace: string; git: string } {
  const chip = bar.indexOf("slipbox");
  if (chip < 0) return { zoom: "", workspace: "", git: "" };
  const group =
    bar
      .slice(chip + 7)
      .trim()
      .split(/ {3,}/)[0] ?? "";
  const items = group
    .replace(/[\ue0b6\ue0b4]/g, "")
    .split(/[│|]/)
    .map((item) => item.trim());
  const text = (i: number) => (items[i] ?? "").replace(/^\S+\s*/, "");
  return { zoom: text(0), workspace: text(1), git: /^(?:⎇|\ue725|git:)/u.test(items[2] ?? "") ? text(2) : "" };
}

/** The workspace and git items, as displayed; zoom is separately available from locationOnBar. */
export function whereOnBar(bar: string): string {
  const at = locationOnBar(bar);
  return [at.workspace, at.git].filter(Boolean).join(" │ ");
}

export class CheckFailed extends Error {}

/** What the check needs isn't there (said why): skipped, named — never a silent pass. */
export class Skipped extends Error {}

export class Session {
  readonly dir: string;
  readonly vault: string;
  /** The check's home folder: the reference set's, with `home`; an empty one otherwise. */
  readonly home: string;
  readonly trace: string;
  readonly term: HeadlessTerminal;
  /** More environment a check's `setup` knows only then (a server's address): slipbox starts with it. */
  readonly extraEnv: Record<string, string> = {};

  constructor(readonly opts: SessionOptions = {}) {
    // The terminal first: an option it refuses leaves no folder behind.
    const size = opts.size ?? SIZE;
    this.term = new HeadlessTerminal({
      cols: size.cols,
      rows: size.rows,
      keyboard: opts.keyboard,
      graphics: opts.graphics,
      frameMax: opts.frameMax,
      readSize: opts.readSize,
    });
    this.dir = realpathSync(mkdtempSync(join(BASE, "slipbox-terminal-")));
    this.vault = join(this.dir, "vault");
    this.home = join(this.dir, "home");
    // The reference set puts halden beside it as vault/ itself.
    if (opts.home) buildHome(this.dir);
    else cpSync(DEMO, this.vault, { recursive: true });
    for (const d of ["config/slipbox", "state", "cache", "data", "home", "tmp"])
      mkdirSync(join(this.dir, d), { recursive: true });
    const given = (opts.config ?? "")
      .replaceAll("{vault}", this.vault)
      .replaceAll("{home}", this.home)
      .replaceAll("{dir}", this.dir);
    // A PC's keyboard on every system unless a check names one: "auto" is a Mac's on macOS, where `alt+right` stops at
    // a word's end (PNL-D15) and `ctrl+a` is the line's start.
    const config = /^keyboard\s*=/m.test(given)
      ? given
      : /^\[input\]$/m.test(given)
        ? given.replace(/^\[input\]$/m, '[input]\nkeyboard = "pc"')
        : `${given}\n[input]\nkeyboard = "pc"\n`;
    // Lint and language servers off unless a check asks: they'd run npx, start servers, install them. The
    // background auto-index too (20.9): it would walk the whole home folder.
    const off = `${/^\[lint\]/m.test(config) ? "" : '\n[lint]\nenabled = "off"\n'}${/^\[lsp\]/m.test(config) ? "" : "\n[lsp]\nenabled = false\n"}${/^\[index\]/m.test(config) ? "" : "\n[index]\nbackground = false\n"}`;
    writeFileSync(join(this.dir, "config", "slipbox", "config.toml"), `${config}${off}`);
    // The first steps' hint is a first start's alone: the folders are new each time, so mark it seen unless asked.
    if (!opts.firstSteps) {
      markFirstStepsSeen(this.dir);
    }
    this.trace = join(this.dir, "trace");
    writeFileSync(this.trace, "");
  }

  get cols(): number {
    return this.term.opts.cols;
  }

  get rows(): number {
    return this.term.opts.rows;
  }

  /** What slipbox and the CLI run with: this check's own folders, never yours. */
  env(): Record<string, string> {
    return {
      XDG_CONFIG_HOME: `${this.dir}/config`,
      XDG_STATE_HOME: `${this.dir}/state`,
      XDG_CACHE_HOME: `${this.dir}/cache`,
      XDG_DATA_HOME: `${this.dir}/data`,
      HOME: this.home,
      TMPDIR: `${this.dir}/tmp`,
      SLIPBOX_TRACE: this.trace,
      // Its own config, whatever the shell exports (SLIPBOX_CONFIG would win over XDG_CONFIG_HOME).
      SLIPBOX_CONFIG: `${this.dir}/config/slipbox/config.toml`,
      SLIPBOX_CLIPBOARD: "file", // copies land in the state dir, not on your clipboard
      ...Object.fromEntries(
        Object.entries(this.opts.env ?? {}).map(([k, v]) => [
          k,
          v.replaceAll("{dir}", this.dir).replaceAll("{releases}", releasesBuilt()?.releases ?? "{releases}"),
        ]),
      ),
      ...this.extraEnv,
    };
  }

  /** The environment slipbox starts with: a terminal's, the check's folders, and nothing of yours but PATH. */
  private processEnv(): Record<string, string> {
    return {
      PATH: process.env.PATH ?? "/usr/bin:/bin",
      LANG: "C.UTF-8",
      TERM: "xterm-256color",
      COLORTERM: "truecolor",
      ...this.env(),
    };
  }

  /** Start slipbox and wait for its first frame (unless the check waits itself: `noWait`). */
  async start(): Promise<void> {
    this.opts.setup?.(this);
    const at = this.opts.startAt;
    const file =
      at === null
        ? []
        : [
            at !== undefined
              ? isAbsolute(at)
                ? at
                : join(this.dir, at)
              : join(this.vault, this.opts.open ?? "home.md"),
          ];
    const cwd = this.opts.cwd !== undefined ? join(this.dir, this.opts.cwd) : REPO;
    // Bun by its own path: with $HOME the check's, nothing may depend on finding it.
    const script = this.opts.preload?.replaceAll("{dir}", this.dir);
    const preload = script ? ["--preload", isAbsolute(script) ? script : join(REPO, script)] : [];
    const bin = this.opts.bin?.replaceAll("{dir}", this.dir);
    const argv = bin
      ? [bin, ...(this.opts.args ?? []), ...file]
      : [process.execPath, ...preload, join(REPO, "src", "main.ts"), ...(this.opts.args ?? []), ...file];
    // What the slipbox before wrote is drawn first: its queries' answers, and its keyboard flags, are its own.
    await this.until(() => this.term.drawn, undefined, "the terminal to draw what the slipbox before wrote");
    const readied = this.readies().length;
    this.term.spawn(argv, { cwd, env: this.processEnv() });
    if (this.opts.noWait) return;
    await this.until(() => /\b(READ|EDIT|FILES)\b/.test(this.statusLine()), 15000, "slipbox to start");
    // Its keys Kitty's way, as it asks once the terminal has answered its questions — on a slow machine after its first
    // frame. A key sent before goes the old way: an escape, the start of alt+ the key after it.
    if (this.opts.keyboard !== "legacy")
      await this.until(() => this.term.kittyKeys, 15000, "slipbox to ask for Kitty's keys");
    // Its first frame isn't its last at start: what it reads after drawing (the index, git) redraws it.
    await this.settle();
    // The vault, and what the start opens, read after the screen is taken (SD-T10): until they're in, the keys wait, a
    // click is dropped, `esc` gives up the note, and its window is empty or says `reading the vault…`. Its `ready` on
    // the screen (trace.ts); a release's slipbox (`bin`) says none. A check that looks at the start while it's read
    // waits itself (`noWait`). One held past the wait goes on as it is.
    if (bin) return;
    const end = Date.now() + 30_000;
    const shown = () => {
      const ready = this.readies()[readied];
      return !!ready && (this.term.framesShown.get(ready.run) ?? 0) >= ready.n;
    };
    while (!shown() && !this.exited() && Date.now() < end) await sleep(5);
  }

  /** The trace's `ready` lines: each slipbox's start in, a restart's too. */
  private readies(): Traced[] {
    return this.traced().filter((l) => l.kind === "ready");
  }

  /**
   * Quit, then start again with these options changed (the same folders: its state carries over). Not what the session
   * is made with (`MADE_ONCE`: its folders, config and terminal): asked to, it refuses rather than ignore them.
   */
  async restart(changes: Partial<Omit<SessionOptions, (typeof MADE_ONCE)[number]>> = {}): Promise<void> {
    const fixed = MADE_ONCE.filter((k) => (changes as SessionOptions)[k] !== undefined);
    if (fixed.length) throw new Error(`restart can't change ${fixed.join(", ")}: the session is made with it once`);
    await this.quit();
    Object.assign(this.opts as SessionOptions, changes);
    await this.start();
  }

  /** Quit (discarding changes); true if it exited cleanly. One that won't quit is killed. */
  async quit(): Promise<boolean> {
    if (!this.exited()) {
      await this.keys("escape", "escape");
      this.term.write(":q!");
      await this.keys("enter");
      await this.until(() => this.exited(), 5000, "slipbox to quit").catch(() => undefined);
    }
    if (!this.exited()) {
      const pid = this.term.pid;
      if (pid) process.kill(pid, "SIGKILL");
      await this.until(() => this.exited(), 5000, "slipbox to be killed").catch(() => undefined);
      return false;
    }
    return this.exitCode() === 0;
  }

  /** Kill what's left, close the terminal, and remove the check's folder. */
  cleanup(): void {
    const pid = this.term.pid;
    if (pid) process.kill(pid, "SIGKILL");
    this.term.dispose();
    rmSync(this.dir, { recursive: true, force: true });
  }

  /** The pid of slipbox while it runs, or null. */
  pid(): number | null {
    return this.term.pid;
  }

  /** Send slipbox a signal (SIGTERM, SIGHUP…), as a closing terminal or `kill` would. */
  signal(sig: NodeJS.Signals): void {
    const pid = this.pid();
    if (!pid) throw new CheckFailed(`no slipbox running to send ${sig} to\n${this.dump()}`);
    process.kill(pid, sig);
  }

  /** The terminal's title, as slipbox last set it. */
  title(): string {
    return this.term.title;
  }

  /** Resize the terminal, as dragging a split or the window does (SIGWINCH); waits for the redraw. */
  async resize(cols: number, rows: number): Promise<void> {
    this.term.resize(cols, rows);
    await this.settle();
  }

  /** The commands run so far (SLIPBOX_TRACE: its other lines are keys handled and frames written). */
  commands(): string[] {
    return readFileSync(this.trace, "utf8")
      .split("\n")
      .filter((l) => l && !traced(l));
  }

  /** The trace's keys handled and frames written (trace.ts), in order, a restart's too: the trace is the session's. */
  private traced(): Traced[] {
    return readFileSync(this.trace, "utf8")
      .split("\n")
      .map(traced)
      .filter((l) => l !== null);
  }

  /** How many frames slipbox has written so far with something newly painted: none while it has nothing new to draw. */
  framesPainted(): number {
    return this.traced().filter((l) => l.kind === "frame").length;
  }

  /** How many keys and pastes slipbox has handled so far. */
  private handled(): number {
    return this.traced().filter((l) => l.kind === "key").length;
  }

  /**
   * Wait until slipbox has handled `n` more keys than `before`, written a frame painted after the last of them, and
   * this terminal has read it — slipbox's mark after it (trace.ts) — or WAIT has gone by, or it has exited. On a loaded
   * machine slipbox reads keys late, draws late, and the terminal reads what it wrote later still: a frame written
   * isn't on the screen yet, and what a check reads next must show the keys. No keys sent (`keys()`, `type("")`): none
   * to wait for.
   */
  private async taken(before: number, n: number): Promise<void> {
    if (n === 0) return;
    const shown = () => {
      let keys = 0;
      let key: Traced | null = null;
      for (const line of this.traced()) {
        if (!key) {
          if (line.kind === "key" && ++keys === before + n) key = line;
          continue;
        }
        // A frame painted after the key: its slipbox's with a greater number, or a later slipbox's (a restart in
        // place). Any one read will do: what's on the screen is that, or later.
        if (line.kind !== "frame" || (line.run === key.run && line.n <= key.n)) continue;
        if ((this.term.framesShown.get(line.run) ?? 0) >= line.n) return true;
      }
      return false;
    };
    const end = Date.now() + WAIT;
    while (!shown() && !this.exited() && Date.now() < end) await sleep(5);
  }

  // -------------------------------------------------------------------------------------------
  // Driving.

  async keys(...keys: string[]): Promise<void> {
    const before = this.handled();
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i]!;
      this.term.key(k);
      // A terminal without Kitty's keys sends escape as the start of alt+key: the escape is seen taking effect (the
      // screen changing, within a second) before the next key goes. With Kitty's, nothing waits.
      if ((k === "escape" || k === "esc") && i < keys.length - 1 && !this.term.kittyKeys) {
        const before = this.text();
        const end = Date.now() + 1000;
        while (Date.now() < end && this.text() === before) await sleep(10);
      } else await sleep(2);
    }
    await this.taken(before, keys.length);
    await this.settle();
  }

  /** Text, as typed: a key for each character (each code point, as slipbox reads them). */
  async type(text: string): Promise<void> {
    const before = this.handled();
    this.term.write(text);
    await this.taken(before, [...text].length);
    await this.settle();
  }

  /** Text pasted, as a terminal sends a paste: bracketed (one event, not keys). */
  async paste(text: string): Promise<void> {
    const before = this.handled();
    this.term.write(`\x1b[200~${text}\x1b[201~`);
    await this.taken(before, 1);
    await this.settle();
  }

  /** Raw bytes, as a terminal would send them (a key no name covers, a query's answer). */
  async send(bytes: string): Promise<void> {
    const sent = performance.now();
    this.term.write(bytes);
    await this.settle(sent);
  }

  /** A command line at `:`: typed and entered. */
  async ex(command: string): Promise<void> {
    await this.keys(":");
    await this.type(command);
    await this.keys("enter");
  }

  /**
   * Wait until slipbox has been quiet a while (nothing written for `quiet` ms, all of it drawn, no frame half drawn),
   * or `max` ms. After input `sent` at a time, first for it to answer — anything written since, up to a second: on a
   * loaded machine slipbox reads a key late, and quiet before it has is no sign of anything. Its work after a key (a
   * search, a parse) can take longer still: a check waits for what it expects with `until`.
   */
  async settle(sent?: number, max = 1500, quiet = 40): Promise<void> {
    if (sent !== undefined) {
      const answer = sent + 1000;
      while (this.term.lastOutput <= sent && performance.now() < answer) await sleep(5);
    }
    const end = performance.now() + max;
    await sleep(quiet);
    while (performance.now() < end) {
      if (this.term.drawn && !this.term.midFrame && performance.now() - this.term.lastOutput >= quiet) return;
      await sleep(10);
    }
  }

  // -------------------------------------------------------------------------------------------
  // Reading.

  screen(): string[] {
    return this.term.screen();
  }

  text(): string {
    return this.screen().join("\n");
  }

  /** The last non-empty row: the status line (or a prompt over it). */
  statusLine(): string {
    const rows = this.screen();
    for (let i = rows.length - 1; i >= 0; i--) if (rows[i]!.trim()) return rows[i]!;
    return "";
  }

  topBar(): string {
    return this.screen()[0] ?? "";
  }

  /** The screen with its colours: each row as runs of one style. */
  runs(): StyledRun[][] {
    return this.term.runs();
  }

  /** The style of the first place `needle` shows on screen: the run its first character is in. */
  styleOf(needle: string): StyledRun | null {
    for (const row of this.runs()) {
      const plain = row.map((r) => r.text).join("");
      const at = plain.indexOf(needle);
      if (at < 0) continue;
      let n = 0;
      for (const r of row) {
        if (at < n + r.text.length) return r;
        n += r.text.length;
      }
    }
    return null;
  }

  /** The first row containing `needle`, or -1. */
  rowOf(needle: string | RegExp): number {
    return this.screen().findIndex((r) => (typeof needle === "string" ? r.includes(needle) : needle.test(r)));
  }

  /** The terminal's main screen after slipbox has left it: what it printed on its way out, the last `lines` rows. */
  after(lines = 30): string {
    const b = this.term.xterm.buffer.normal;
    const rows: string[] = [];
    for (let i = 0; i < b.length; i++) rows.push(b.getLine(i)?.translateToString(true) ?? "");
    while (rows.length && !rows.at(-1)!.trim()) rows.pop();
    return rows.slice(-lines).join("\n");
  }

  /** Every OSC 52 copy slipbox sent the terminal, in order. */
  osc52(): string[] {
    return this.term.copies;
  }

  /** A path a check names: `~/…` in the check's home, an absolute one as it is, else in the vault's copy. */
  path(rel: string): string {
    if (rel.startsWith("~/")) return join(this.home, rel.slice(2));
    return isAbsolute(rel) ? rel : join(this.vault, rel);
  }

  read(rel: string): string {
    return readFileSync(this.path(rel), "utf8");
  }

  exists(rel: string): boolean {
    return existsSync(this.path(rel));
  }

  /** The slipbox CLI, as an agent runs it beside the TUI: the same vault, config and state. */
  cli(...args: string[]): { code: number; out: string; err: string } {
    return this.cliIn(this.vault, ...args);
  }

  /** The CLI run from a folder (`~/…` in the reference set). */
  cliIn(cwd: string, ...args: string[]): { code: number; out: string; err: string } {
    const { SLIPBOX_TRACE: _, ...env } = this.processEnv();
    const r = spawnSync(process.execPath, [join(REPO, "src", "main.ts"), ...args], {
      cwd: this.path(cwd),
      encoding: "utf8",
      env: { ...env, NO_COLOR: "1" },
    });
    return { code: r.status ?? -1, out: r.stdout, err: r.stderr };
  }

  /** What was copied last (SLIPBOX_CLIPBOARD=file puts copies in clipboard.txt in the state dir). */
  clipboard(): string {
    for (const f of readdirSync(join(this.dir, "state"), { recursive: true }) as string[]) {
      if (f.endsWith("clipboard.txt")) return readFileSync(join(this.dir, "state", f), "utf8");
    }
    return "";
  }

  /** Write a file from outside the app (an agent's edit): in the vault, or `~/…`. */
  write(rel: string, text: string): void {
    const p = this.path(rel);
    mkdirSync(join(p, ".."), { recursive: true });
    writeFileSync(p, text);
  }

  /** slipbox has exited, and everything it wrote is on the screen (its last words come after its exit is known). */
  exited(): boolean {
    return this.exitCode() !== null && this.term.drawn && performance.now() - this.term.lastOutput >= 30;
  }

  exitCode(): number | null {
    return this.term.exitCode;
  }

  // -------------------------------------------------------------------------------------------
  // Checks: each waits up to `timeout` for the screen to agree.

  async until(ok: () => boolean, timeout = WAIT, what = "the condition"): Promise<void> {
    // At least WAIT, whatever the check asked: a machine with a check on every core (CI's too) is slower than the one
    // a check was written on, and a wait that passes returns at once — only a failure takes longer to say so.
    const end = Date.now() + Math.max(timeout, WAIT);
    for (;;) {
      // Only between frames: in one, the screen is part the last frame, part the next.
      if (!this.term.midFrame && ok()) return;
      if (Date.now() > end) throw new CheckFailed(`timed out waiting for ${what}\n${this.dump()}`);
      // Exited: what was awaited may have come with it (an exit itself, its last words) — looked at once more.
      if (this.exited() && !ok()) throw new CheckFailed(`slipbox exited while waiting for ${what}\n${this.after(40)}`);
      await sleep(20);
    }
  }

  /**
   * Do `act`, then wait up to `every` ms for `ok`; again, until it holds or `within` ms (at least WAIT) have gone by.
   * For what lands only once slipbox is ready (the dictionaries loaded): a key pressed early does nothing.
   */
  async retry(act: () => Promise<void>, ok: () => boolean, what: string, every = 1000, within = WAIT): Promise<void> {
    const end = Date.now() + Math.max(within, WAIT);
    for (;;) {
      await act();
      const by = Date.now() + every;
      while (Date.now() < by && !ok()) await sleep(20);
      if (ok()) return;
      if (Date.now() > end) throw new CheckFailed(`timed out waiting for ${what}\n${this.dump()}`);
      if (this.exited()) throw new CheckFailed(`slipbox exited while waiting for ${what}\n${this.after(40)}`);
    }
  }

  async see(needle: string | RegExp, timeout = WAIT): Promise<void> {
    await this.until(() => this.rowOf(needle) >= 0, timeout, `the screen to show ${needle}`);
  }

  async notSee(needle: string | RegExp, timeout = WAIT): Promise<void> {
    await this.until(() => this.rowOf(needle) < 0, timeout, `the screen to stop showing ${needle}`);
  }

  async status(needle: string | RegExp, timeout = WAIT): Promise<void> {
    const has = () =>
      typeof needle === "string" ? this.statusLine().includes(needle) : needle.test(this.statusLine());
    await this.until(has, timeout, `the status line to show ${needle}`);
  }

  /** Workspace and git items, as displayed on the permanent bar. */
  whereText(): string {
    return whereOnBar(this.topBar());
  }

  /**
   * Wait for the top bar to say where you are (`whereText`): a string is the whole of it, a RegExp is tested against
   * it. With `status`, the status line shows that at the same time (the file there, say).
   */
  async where(needle: string | RegExp, status?: string | RegExp | null, timeout = WAIT): Promise<void> {
    const test = (n: string | RegExp, s: string, whole: boolean) =>
      typeof n === "string" ? (whole ? s === n : s.includes(n)) : n.test(s);
    const has = () => test(needle, this.whereText(), true) && (!status || test(status, this.statusLine(), false));
    await this.until(has, timeout, `the top bar to say where: ${needle}${status ? `, the status line ${status}` : ""}`);
  }

  /** A message showing: in its floating box (a long one wraps, so the needle is kept short). */
  async message(needle: string | RegExp, timeout = WAIT): Promise<void> {
    await this.see(needle, timeout);
  }

  async file(rel: string, check: (text: string) => boolean, what = `${rel} to change`, timeout = WAIT): Promise<void> {
    await this.until(() => this.exists(rel) && check(this.read(rel)), timeout, what);
  }

  expect(ok: boolean, what: string): void {
    if (!ok) throw new CheckFailed(`${what}\n${this.dump()}`);
  }

  /** The screen, for a failure message. */
  dump(): string {
    return this.screen()
      .map((r, i) => `${String(i).padStart(3)}│${r.trimEnd()}`)
      .join("\n");
  }
}
