// The harness shared by tests/tui/ feature owners: a sandbox of each file's own, a vault
// copied into it, the TUI model driven headlessly (keys in, TextCanvas out), and the helpers that read its rows.
//
// `bun test` evaluates this module once in a run, however many files import it: its top-level code runs for the first
// of them alone, and an `afterAll` there would be that file's, removing the sandbox before the next file's tests. So
// each file calls `makeSandbox()` at its top: a folder of its own, the environment pointed into it, removed when that
// file ends. The files run one after another, so a vault goes in the sandbox of the file running.

import { onTestFinished } from "bun:test";
import { box, makeSandbox } from "./support/tui/sandbox.ts";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { canonKey } from "../src/core/application/commands/registry.ts";
import { type Config, DEFAULT_CONFIG } from "../src/core/application/config/config.ts";
import { openGraph } from "../src/core/workspace/graph/graph.ts";
import { locateVault } from "../src/core/workspace/vaults/vault.ts";
import { App, type Host } from "../src/tui/app/runtime/app.ts";
import { TextCanvas } from "../src/tui/shell/terminal/canvas.ts";
import { whereSegments } from "../src/tui/shell/screen/topbar/location.ts";
import type { Line } from "../src/core/rendering/layout/ir.ts";

export { onlyRootsUnder } from "./support/vault-roots.ts";
export { makeSandbox };

const DEMO = join(import.meta.dir, "..", "examples", "vault");

export function makeVault(): string {
  const dir = mkdtempSync(join(box(), "vault-"));
  cpSync(join(import.meta.dir, "fixtures", "vault"), dir, { recursive: true, verbatimSymlinks: true });
  // The demo vault's notes, as a folder of this one (without its marker, which would make it a
  // nested vault: a boundary, not walked).
  cpSync(DEMO, join(dir, "samples"), { recursive: true, filter: (src) => !src.endsWith(".slipbox") });
  // Each copy a vault of its own (20.4): a shared id would make every copy the same collection, and
  // one moved by an earlier test a question for every later one (20.5).
  for (const cfg of [join(dir, ".slipbox", "config.toml"), join(dir, "nested-vault", ".slipbox", "config.toml")]) {
    writeFileSync(
      cfg,
      readFileSync(cfg, "utf8").replace(/^id = "[0-9a-f]+"$/m, `id = "${randomBytes(8).toString("hex")}"`),
    );
  }
  return dir;
}

/** `app`, quit as its test ends: every App a test makes, the harness's and one made by hand. Left running, it ticks on
 *  into later tests, watching or not — the session's save a second after what's open changes, an unsaved note's
 *  autosave; watching, its watcher, its polls, the background index's look each quarter second at whether anyone's
 *  working — and reads, and writes, what isn't its own: the state folder their environment names, on their thread,
 *  where a held test holds it (`look.test.ts`, `opening-read.test.ts`). Made in a test alone: outside one this throws,
 *  and in `beforeAll` the App would be quit as the hook ends. */
export function quitAtTestEnd(app: App): App {
  onTestFinished(() => app.quit());
  return app;
}

export interface Harness {
  app: App;
  copied: string[];
  quit: { called: boolean };
  keys: (...ks: string[]) => Promise<string>;
  /** The find-and-go panel's keys (`ctrl+f`, PNL-D8): `ctrl+f`, an entry's path, then out of the panel if the entry
   *  left it open with its keys, as the `space` chords it took over left nothing open. */
  find: (...ks: string[]) => Promise<string>;
  frame: () => string;
  canvas: () => TextCanvas;
  root: string;
}

export interface Opts {
  width?: number;
  height?: number;
  open?: string | null;
  root?: string;
  config?: (c: Config) => void;
  watch?: boolean;
  configFile?: string;
  themeName?: string;
  /** Start here instead of at `root` as a vault (a loose folder: the home vault). */
  loc?: import("../src/core/workspace/vaults/vault.ts").VaultLocation;
  /** The folder slipbox was opened on, inside the root: the explorer's view starts there. */
  folder?: string;
  /** The terminal's pictures (12.x), as a stand-in: none unless given. */
  images?: Host["images"];
  /** The network (12.12), as a stand-in: none unless given — a test never reaches the real one. */
  fetch?: Host["fetch"];
  /** The app's clock: `Date.now` unless given. */
  now?: () => number;
  /** Started by a restart (UPG): the session its note kept, and what's said. */
  restarted?: import("../src/tui/app/runtime/app.ts").AppOptions["restarted"];
  /** The disk read off the main thread, as the TUI reads it (`AppOptions.listOffThread`): the explorer's listings, the
   *  watcher's looks. */
  listOffThread?: boolean;
}

export async function harness(opts: Opts = {}): Promise<Harness> {
  const root = opts.loc?.root ?? opts.root ?? makeVault();
  const config: Config = structuredClone(DEFAULT_CONFIG);
  config.ui.restore_session = false;
  config.lint.enabled = "off"; // the machine's own linter never runs in a test (the lint tests bring theirs)
  config.search.engine = "scan"; // no index built behind every test (the search tests ask for one)
  // Never the background auto-index (20.9): a live test app, idle long enough, would walk your home folder.
  config.index.background = false;
  config.render.glyphs = "unicode";
  // The frame tests read heavy lines; the light set has its own test.
  config.ui.lines = "heavy";
  // Laid out without the gutter (on by default): the tests of line numbers, and what's drawn in it, turn it on.
  config.ui.line_numbers = false;
  // The editing keys type in source mode at once (the lens by default): the editing tests are about what's typed, and
  // the lens's tests, the default's own among them, turn it back on.
  config.editor.edit_in = "source";
  config.walk.exclude = ["drafts/"];
  // A PC's keyboard on every system, as on Linux: "auto" is a Mac's on macOS, where `alt+right` stops at a word's end
  // (PNL-D15) and `ctrl+a` is the line's start. The keyboards' own tests set theirs.
  config.input.keyboard = "pc";
  opts.config?.(config);
  const loc = opts.loc ?? locateVault({ root });
  const graph = openGraph(loc, config, false);
  const copied: string[] = [];
  const quit = { called: false };
  const host: Host = {
    requestRender() {},
    osc52: (t) => (copied.push(t), true),
    quit: () => (quit.called = true),
    ...(opts.images ? { images: opts.images } : {}),
    fetch: opts.fetch ?? (async (url) => Promise.reject(new Error(`no network in a test (${url})`))),
  };
  const app = quitAtTestEnd(
    new App({
      loc,
      config,
      graph,
      host,
      open: opts.open === undefined ? "index.md" : opts.open,
      watch: opts.watch ?? false,
      configFile: opts.configFile,
      themeName: opts.themeName,
      folder: opts.folder,
      now: opts.now,
      restarted: opts.restarted,
      listOffThread: opts.listOffThread,
    }),
  );
  // Never the machine's own nvims.
  app.handoff.nvimDiscovery = () => [];
  app.handoff.nvimProbe = () => null;
  // Nor its home: an export's places (Downloads…) are a test's own, where one makes them.
  app.home = join(box(), "no-home");
  const W = opts.width ?? 120;
  const H = opts.height ?? 30;
  const canvas = () => {
    const c = new TextCanvas(W, H);
    app.draw(c);
    // The app survives a drawing bug in use; tests must not.
    const failed = app.messages.find((m) => m.text.startsWith("drawing failed"));
    if (failed) throw new Error(failed.text);
    return c;
  };
  const frame = () => canvas().toString();
  frame();
  const keys = async (...ks: string[]) => {
    for (const k of ks) {
      await app.input.handleKey(canonKey(k));
      frame();
    }
    return frame();
  };
  const find = async (...ks: string[]) => {
    await keys("ctrl+f", ...ks);
    if (app.input.panel.active) await keys("escape"); // not when it waits under a list it opened (PNL-D6)
    return frame();
  };
  return { app, copied, quit, keys, find, frame, canvas, root };
}

/** An idle job stepped to its end as the TUI steps it, the answers of its walks awaited (made on their own thread). */
export async function stepToEnd(job: { step(budgetMs: number): boolean }, budgetMs = 50): Promise<void> {
  while (job.step(budgetMs)) await Bun.sleep(1);
}

export const rowText = (h: Harness, row = h.app.view!.cur.row) =>
  h.app
    .currentLayout(h.app.view!)
    .lines[row]!.spans.map((s) => s.text)
    .join("");
/** A layout row's own text: from where it starts (a code cell's border and padding before it). */
export const lineText = (l: Line) => {
  const all = l.spans.map((s) => s.text).join("");
  return l.text ? [...all].slice(l.text[0]).join("") : all;
};
export const statusRow = (frame: string) => frame.split("\n").at(-1)!;
export const topRow = (frame: string) => frame.split("\n")[0]!;
/** Uncut workspace/git items from the permanent bar; zoom has a separate target (VB-D3). */
export const whereNow = (h: Harness) =>
  whereSegments(h.app)
    .filter((item) => item.id === "top:vault" || item.id === "top:branch")
    .map((item) => item.text.slice(item.text.indexOf(" ") + 1))
    .join(" │ ");

export const rowStarting = (h: Harness, prefix: string) =>
  h.app.currentLayout(h.app.view!).lines.findIndex((l) =>
    l.spans
      .map((s) => s.text)
      .join("")
      .startsWith(prefix),
  );

/** A switch into another vault asks first (D270): the question open, answered — `g` goes, `p` peeks, `c` stays. */
export async function answerSwitch(
  h: { app: App; keys: (...ks: string[]) => Promise<unknown> },
  key: "g" | "p" | "c" = "g",
): Promise<void> {
  const o = h.app.overlay;
  if (o?.kind !== "list" || !o.title.startsWith("Go into "))
    throw new Error(`no switch question open: ${o?.kind === "list" ? o.title : (o?.kind ?? "nothing")}`);
  await h.keys(key);
}
