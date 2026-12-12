// One test per bug found by the adversarial review of phases 1–2 (2026-09-25), so none returns.

import { afterAll, describe, expect, test } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runCli } from "../src/cli/cli.ts";
import { parseRef } from "../src/core/workspace/mutations/capture.ts";
import { DEFAULT_CONFIG, loadConfig, type Config } from "../src/core/application/config/config.ts";
import { glyphsFor } from "../src/core/rendering/theme/glyphs.ts";
import { openGraph } from "../src/core/workspace/graph/graph.ts";
import { renderMarkdown } from "../src/core/rendering/layout/markdown/render.ts";
import { LinkIndex } from "../src/core/workspace/links/links.ts";
import { loadSession, rowForSource, saveSession } from "../src/core/workspace/session/position.ts";
import { listThemes } from "../src/core/rendering/theme/index.ts";
import { elsewhereAt, locateVault } from "../src/core/workspace/vaults/vault.ts";
import { WalkFilter, walkVault } from "../src/core/workspace/walk/walk.ts";
import { stringWidth } from "../src/core/foundation/text/width.ts";
import { App } from "../src/tui/app/runtime/app.ts";
import { TextCanvas } from "../src/tui/shell/terminal/canvas.ts";
import { importsOf } from "../scripts/check-boundary.ts";
import { computeFind } from "../src/tui/workspace/search/search.ts";
import { quitAtTestEnd } from "./tui-harness.ts";
import { watcherState } from "./support/watcher-access.ts";
import { untimed } from "./support/scratch-entries.ts";
import { selectedText } from "../src/tui/documents/views/views.ts";

const sandbox = mkdtempSync(join(tmpdir(), "slipbox-reg-"));
process.env.XDG_STATE_HOME = join(sandbox, "state");
process.env.XDG_CACHE_HOME = join(sandbox, "cache");
process.env.XDG_CONFIG_HOME = join(sandbox, "config");
process.env.XDG_DATA_HOME = join(sandbox, "data"); // the home vault (17.2)
delete process.env.SLIPBOX_CONFIG; // it would win over XDG_CONFIG_HOME: never the developer's own config
process.env.SLIPBOX_CLIPBOARD = "file"; // copies never reach the developer's clipboard
afterAll(() => rmSync(sandbox, { recursive: true, force: true }));

function vault(files: Record<string, string>): string {
  const dir = mkdtempSync(join(sandbox, "v-"));
  mkdirSync(join(dir, ".slipbox"));
  for (const [p, c] of Object.entries(files)) {
    mkdirSync(join(dir, p, ".."), { recursive: true });
    writeFileSync(join(dir, p), c);
  }
  return dir;
}

async function cli(argv: string[], cwd: string, stdin = "") {
  let out = "";
  let err = "";
  const code = await runCli(argv, {
    out: (s) => (out += s),
    err: (s) => (err += s),
    stdin: async () => stdin,
    isTTY: false,
    columns: undefined,
    cwd,
    env: { ...process.env, NO_COLOR: "1" },
  });
  return { code, out, err };
}

const unicode = glyphsFor("unicode");

/** Wait until `pred` holds (watcher tests: events arrive asynchronously, slower under load). */
async function until(pred: () => boolean, ms = 25_000): Promise<void> {
  const end = Date.now() + ms;
  while (!pred() && Date.now() < end) await new Promise((r) => setTimeout(r, 20));
}
const rows = (md: string, width = 60) =>
  renderMarkdown(md, { width, glyphs: unicode, showUrls: false }).lines.map((l) => l.spans.map((s) => s.text).join(""));

/** Run the colour-preview scenario independently of the invoking shell's colour preference. */
async function emptyThemePreview(): Promise<void> {
  const noColor = process.env.NO_COLOR;
  delete process.env.NO_COLOR;
  try {
    const dir = vault({ "a.md": "# a\n" });
    const config = structuredClone(DEFAULT_CONFIG);
    config.ui.restore_session = false;
    const loc = locateVault({ root: dir });
    const app = quitAtTestEnd(
      new App({
        loc,
        config,
        graph: openGraph(loc, config, false),
        host: { requestRender() {}, osc52: () => true, quit() {} },
        open: "a.md",
        watch: false,
      }),
    );
    for (const k of ["space", "u", "t", "s", "o", "l", "z", "z", "z", "enter"]) await app.input.handleKey(k);
    expect(app.messages.some((m) => m.text.includes("not bound"))).toBe(false);
    expect(app.theme.name).toBe("tokyo-night");
    expect(app.overlay).toBeNull();
  } finally {
    if (noColor === undefined) delete process.env.NO_COLOR;
    else process.env.NO_COLOR = noColor;
  }
}

describe("high", () => {
  test("a global flag before the subcommand still routes to the CLI", async () => {
    const proc = Bun.spawnSync(["bun", join(import.meta.dir, "..", "src", "main.ts"), "--root", ".", "ls"], {
      cwd: join(import.meta.dir, "fixtures", "vault"),
      env: { ...process.env, NO_COLOR: "1" },
    });
    expect(proc.exitCode).toBe(0);
    expect(proc.stdout.toString()).toContain("notes/alpha.md");
  });
  test("an invalid enum in config is a warning, not a crash", async () => {
    const dir = vault({
      "a.md": "# a\n",
      ".slipbox/config.toml": '[render]\nglyphs = "bogus"\nshow_urls = "sometimes"\ninset = 999\n',
    });
    const r = await cli(["render", "a.md"], dir);
    expect(r.code).toBe(0);
    expect(r.err).toContain('"render.glyphs" must be one of');
    expect(r.err).toContain('"render.inset" must be between');
    expect(loadConfig({ vaultRoot: dir }).config.render.glyphs).toBe("auto");
    expect((await cli(["render", "a.md", "--glyphs", "bogus"], dir)).code).toBe(2);
    expect(glyphsFor("toString" as never).mode).toBeDefined();
  });
});

describe("medium", () => {
  test("tabs never reach the IR: prose, cells, inline code", () => {
    const out = rows("Tab\tstart and `a\tb`\n\n| t\tab | x |\n|---|---|\n| a\tb | c |\n");
    expect(out.join("\n")).not.toContain("\t");
    expect(out[0]).toContain("Tab start");
    expect(out.some((r) => r.includes("t ab"))).toBe(true);
  });
  test("a note deleted on disk stays reachable through history and the buffer list", async () => {
    const dir = vault({ "a.md": "[[b]]\n", "b.md": "# B\n" });
    const config = structuredClone(DEFAULT_CONFIG);
    config.ui.restore_session = false;
    const loc = locateVault({ root: dir });
    const app = quitAtTestEnd(
      new App({
        loc,
        config,
        graph: openGraph(loc, config, false),
        host: { requestRender() {}, osc52: () => true, quit() {} },
        open: "b.md",
        watch: false,
      }),
    );
    app.draw(new TextCanvas(80, 20));
    await app.run("file.open a.md");
    rmSync(join(dir, "b.md"));
    app.watch.applyChanges({ changes: [{ rel: "b.md", kind: "deleted", isNote: true }], rescan: false });
    await app.run("history.back");
    expect(app.view!.buf.key).toBe("b.md");
    expect(app.view!.buf.source).toBe("# B\n");
    await app.run("history.forward");
    expect(app.view!.buf.key).toBe("a.md");
    expect(app.view!.fwd).toHaveLength(0);
  });
  test("history drops a location that cannot be opened, without moving anything", async () => {
    const dir = vault({ "a.md": "# A\n", "b.md": "# B\n" });
    const config = structuredClone(DEFAULT_CONFIG);
    config.ui.restore_session = false;
    const loc = locateVault({ root: dir });
    const app = quitAtTestEnd(
      new App({
        loc,
        config,
        graph: openGraph(loc, config, false),
        host: { requestRender() {}, osc52: () => true, quit() {} },
        open: "a.md",
        watch: false,
      }),
    );
    app.view!.back.push({ key: "gone.md", anchor: { heading: null, headingIndex: 0, offset: 0, line: 1 } });
    await app.run("history.back");
    expect(app.view!.buf.key).toBe("a.md");
    expect(app.view!.fwd).toHaveLength(0);
  });
  test("watcher: directories moved out and in (nested), mkdir -p, and .gitignore edits", async () => {
    const dir = vault({ "a.md": "[p](proj/p.md)\n", "proj/p.md": "# P\n" });
    const elsewhere = mkdtempSync(join(sandbox, "out-"));
    const config: Config = structuredClone(DEFAULT_CONFIG);
    config.ui.restore_session = false;
    config.watch.debounce_ms = 30;
    config.watch.poll_ms = 80;
    const loc = locateVault({ root: dir });
    const app = new App({
      loc,
      config,
      graph: openGraph(loc, config, false),
      host: { requestRender() {}, osc52: () => true, quit() {} },
      open: "a.md",
    });
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    try {
      app.draw(new TextCanvas(80, 20));
      renameSync(join(dir, "proj"), join(elsewhere, "proj"));
      await until(() => !app.graph.notes.has("proj/p.md"));
      expect(app.graph.notes.has("proj/p.md")).toBe(false);
      const role = () =>
        app
          .currentLayout(app.view!)
          .lines.flatMap((l) => l.spans)
          .find((s) => s.text === "p")!.role;
      expect(role()).toBe("link_unresolved");
      mkdirSync(join(elsewhere, "incoming", "sub"), { recursive: true });
      writeFileSync(join(elsewhere, "incoming", "sub", "q.md"), "# Q\n");
      renameSync(join(elsewhere, "incoming"), join(dir, "incoming"));
      await until(() => app.graph.notes.has("incoming/sub/q.md"));
      expect(app.graph.notes.has("incoming/sub/q.md")).toBe(true);
      await wait(50);
      writeFileSync(join(dir, "incoming", "sub", "q.md"), "# Q\n\n[a](../../a.md)\n");
      await until(() => app.graph.linksOf("incoming/sub/q.md").length === 1);
      expect(app.graph.linksOf("incoming/sub/q.md")).toHaveLength(1);
      mkdirSync(join(dir, "x", "y", "z"), { recursive: true });
      await wait(150);
      writeFileSync(join(dir, "x", "y", "z", "deep.md"), "# deep\n");
      await until(() => app.graph.notes.has("x/y/z/deep.md"));
      expect(app.graph.notes.has("x/y/z/deep.md")).toBe(true);
      writeFileSync(join(dir, ".gitignore"), "x/\n");
      await until(() => !app.graph.notes.has("x/y/z/deep.md"));
      expect(app.graph.notes.has("x/y/z/deep.md")).toBe(false);
    } finally {
      // Quit, not only its watcher closed: its background index's tick would run on into later files' tests.
      app.quit();
    }
  });
  test("watcher: renames leave no ghost notes (Bun reports only the new name)", async () => {
    const dir = vault({ "g.md": "# g\n", "a/x.md": "# x\n", "b/keep.md": "# k\n" });
    const config: Config = structuredClone(DEFAULT_CONFIG);
    config.ui.restore_session = false;
    config.watch.debounce_ms = 30;
    config.watch.poll_ms = 80;
    const loc = locateVault({ root: dir });
    const app = new App({
      loc,
      config,
      graph: openGraph(loc, config, false),
      host: { requestRender() {}, osc52: () => true, quit() {} },
      open: "b/keep.md",
    });
    try {
      renameSync(join(dir, "g.md"), join(dir, "h.md"));
      renameSync(join(dir, "a", "x.md"), join(dir, "b", "x.md"));
      await until(() => [...app.graph.notes.keys()].sort().join() === "b/keep.md,b/x.md,h.md");
      const notes = [...app.graph.notes.keys()].sort();
      expect(notes).toEqual(["b/keep.md", "b/x.md", "h.md"]);
    } finally {
      app.quit();
    }
  });
  test("watcher: files that come and go before the watch reports anything still reach the graph (#56)", async () => {
    // On macOS the watch starts a moment after it's asked for, and nothing before then is reported: the same
    // renames failed so on CI. Here every watch is closed as the app starts, so no event ever comes.
    const dir = vault({ "g.md": "# g\n", "a/x.md": "# x\n", "b/keep.md": "# k\n", "old.png": "png" });
    const config: Config = structuredClone(DEFAULT_CONFIG);
    config.ui.restore_session = false;
    config.watch.debounce_ms = 30;
    config.watch.poll_ms = 80;
    const loc = locateVault({ root: dir });
    const app = new App({
      loc,
      config,
      graph: openGraph(loc, config, false),
      host: { requestRender() {}, osc52: () => true, quit() {} },
      open: "b/keep.md",
    });
    try {
      for (const w of watcherState(app.watcher!).watchers.values()) w.close();
      renameSync(join(dir, "g.md"), join(dir, "h.md"));
      renameSync(join(dir, "a", "x.md"), join(dir, "b", "x.md"));
      mkdirSync(join(dir, "c"));
      writeFileSync(join(dir, "c", "new.md"), "# new\n");
      writeFileSync(join(dir, "new.png"), "png");
      rmSync(join(dir, "old.png"));
      const notes = () => [...app.graph.notes.keys()].sort().join();
      const files = () => app.graph.filePaths().sort().join();
      await until(() => notes() === "b/keep.md,b/x.md,c/new.md,h.md" && files() === "new.png");
      expect(notes()).toBe("b/keep.md,b/x.md,c/new.md,h.md");
      expect(files()).toBe("new.png");
    } finally {
      app.quit();
    }
  });
  test("a rescan reloads open buffers whose files changed", async () => {
    const dir = vault({ "a.md": "# one\n" });
    const config = structuredClone(DEFAULT_CONFIG);
    config.ui.restore_session = false;
    const loc = locateVault({ root: dir });
    const app = quitAtTestEnd(
      new App({
        loc,
        config,
        graph: openGraph(loc, config, false),
        host: { requestRender() {}, osc52: () => true, quit() {} },
        open: "a.md",
        watch: false,
      }),
    );
    writeFileSync(join(dir, "a.md"), "# two, longer\n");
    app.watch.applyChanges({ changes: [], rescan: true });
    expect(app.view!.buf.source).toBe("# two, longer\n");
  });
  test("an unreadable note is never cached as empty", async () => {
    if (process.getuid?.() === 0) return; // root reads everything
    const dir = vault({ "keep.md": "# keep\n", "unread.md": "[keep](keep.md)\n" });
    chmodSync(join(dir, "unread.md"), 0o000);
    const first = await cli(["ls", "--json"], dir);
    expect(JSON.parse(first.out).warnings.join("\n")).toContain("unread.md");
    chmodSync(join(dir, "unread.md"), 0o644);
    const links = await cli(["links", "unread.md", "--json"], dir);
    expect(JSON.parse(links.out).data).toHaveLength(1);
  });
  test("the CLI reads an existing file the walk excludes, as the TUI does", async () => {
    const fx = join(import.meta.dir, "fixtures", "vault");
    const r = await cli(["render", "ignored/secret.md"], fx);
    expect(r.code).toBe(0);
    expect(r.out).toContain("Secret");
    expect((await cli(["render", "no-such-thing"], fx)).code).toBe(3);
  });
  test("resolve agrees with links about attachments", async () => {
    const fx = join(import.meta.dir, "fixtures", "vault");
    for (const argv of [
      ["resolve", "attachments/diagram.png", "--from", "index"],
      ["resolve", "![d](attachments/diagram.png)", "--from", "index"],
    ]) {
      const r = await cli([...argv, "--json"], fx);
      expect(r.code).toBe(0);
      expect(JSON.parse(r.out).data.path).toBe("attachments/diagram.png");
    }
    // Without --from: a path from the vault's root, a file as well as a note.
    expect(JSON.parse((await cli(["resolve", "attachments/diagram.png", "--json"], fx)).out).data.path).toBe(
      "attachments/diagram.png",
    );
    // By its name alone, a wikilink finds it, as Obsidian does (21.3); a path names it by its path.
    expect(JSON.parse((await cli(["resolve", "![[diagram.png]]", "--json"], fx)).out).data.path).toBe(
      "attachments/diagram.png",
    );
    expect((await cli(["resolve", "diagram.png", "--from", "index", "--json"], fx)).code).toBe(3);
  });
  test(".gitignore: deeper negation re-includes; case follows git on this platform", () => {
    const dir = vault({
      ".gitignore": "*.md\n",
      "sub/.gitignore": "!inner-keep.md\n",
      "sub/inner-keep.md": "#\n",
      "sub/other.md": "#\n",
      "UPPER.MD": "#\n",
    });
    const files = walkVault(dir, new WalkFilter(dir, DEFAULT_CONFIG.walk)).files.map((f) => f.rel);
    expect(files).toContain("sub/inner-keep.md");
    expect(files).not.toContain("sub/other.md");
    if (process.platform === "linux") expect(files).toContain("UPPER.MD");
  });
});

describe("low", () => {
  test("Enter on an empty theme list reverts the live preview", emptyThemePreview);
  test("the theme preview fixture restores inherited NO_COLOR, including empty and absent values", async () => {
    const noColor = process.env.NO_COLOR;
    try {
      for (const inherited of ["1", "", undefined]) {
        if (inherited === undefined) delete process.env.NO_COLOR;
        else process.env.NO_COLOR = inherited;
        await emptyThemePreview();
        expect(process.env.NO_COLOR).toBe(inherited);
      }
    } finally {
      if (noColor === undefined) delete process.env.NO_COLOR;
      else process.env.NO_COLOR = noColor;
    }
  });
  test("find columns are exact when case folding changes length", () => {
    const layout = renderMarkdown("İİİ foo\n", { width: 40, glyphs: unicode, showUrls: false });
    expect(computeFind(layout, "foo").matches[0]).toMatchObject({ row: 0, col: 4, len: 3 });
    expect(computeFind(layout, "a.b(").matches).toHaveLength(0);
  });
  test("--width is bounded and whole; unknown long flags are usage errors", async () => {
    const fx = join(import.meta.dir, "fixtures", "vault");
    expect((await cli(["render", "index", "--width", "1e7"], fx)).code).toBe(2);
    expect((await cli(["render", "index", "--width", "20.5"], fx)).code).toBe(2);
    expect((await cli(["render", "index", "--plian"], fx)).code).toBe(2); // typos: ignore-line
  });
  test("no row exceeds the width even at 10 columns, frontmatter and deep nesting included", () => {
    const md =
      "---\ntitle: T\n---\n\n999999999. item\n\n- > - > - > nested quote in list\n\n> [!warning] a long callout title here\n";
    for (let w = 8; w <= 20; w++) for (const r of rows(md, w)) expect(stringWidth(r)).toBeLessThanOrEqual(w);
  });
  test("case-variant file names are distinct notes; explicit extensions pick the file", () => {
    const idx = new LinkIndex(["d/Note.md", "d/note.md", "x.md", "x.markdown"]);
    expect(idx.resolveWiki("d/Note", null).path).toBe("d/Note.md");
    expect(idx.resolveWiki("d/note", null).path).toBe("d/note.md");
    idx.remove("d/Note.md");
    expect(idx.resolveWiki("d/note", null).path).toBe("d/note.md");
    expect(idx.resolveWiki("x.markdown", null).path).toBe("x.markdown");
  });
  test("a corrupt session or positions file never stops the TUI", () => {
    const dir = vault({ "a.md": "# a\n" });
    const place = locateVault({ root: dir });
    saveSession(place, {
      version: 1,
      tabs: [
        {
          panes: [
            { path: null as never, anchor: null as never },
            { path: "a.md", anchor: "x" as never },
          ],
          active: 9,
        },
      ],
      activeTab: 5,
      sidebar: true,
    });
    const s = loadSession(place)!;
    expect(s.tabs[0]!.panes).toHaveLength(1);
    const config = structuredClone(DEFAULT_CONFIG);
    const loc = locateVault({ root: dir });
    const app = quitAtTestEnd(
      new App({
        loc,
        config,
        graph: openGraph(loc, config, false),
        host: { requestRender() {}, osc52: () => true, quit() {} },
        watch: false,
      }),
    );
    expect(app.view!.buf.key).toBe("a.md");
    app.draw(new TextCanvas(80, 20));
  });
  test("capture rejects nonsense references and lines past the end", async () => {
    for (const bad of ["f:0", "f:5-2", "f:3:9-3:2"]) expect(parseRef(bad)).toBeNull();
    const dir = vault({ "f.md": "one\ntwo\n" });
    expect((await cli(["capture", "--ref", "f.md:0"], dir)).code).toBe(2);
    expect((await cli(["capture", "--ref", "f.md:999", "--snippet"], dir)).code).toBe(3);
    const r = await cli(["capture", "--stdin", "--lang", "ts", "--json"], dir, "const x = 1");
    expect(untimed(JSON.parse(r.out).data.entry)).toBe("```ts\nconst x = 1\n```");
  });
  test("selection starting on the right half of a wide character includes it", () => {
    const layout = renderMarkdown("日本語\n", { width: 40, glyphs: unicode, showUrls: false });
    expect(selectedText(layout, { anchor: { row: 0, col: 1 }, line: false }, { row: 0, col: 3 })).toBe("日本");
  });
  test("a loose folder (the home vault) applies the size cap and .gitignore", () => {
    const dir = mkdtempSync(join(sandbox, "single-"));
    writeFileSync(join(dir, ".gitignore"), "hidden.md\n");
    writeFileSync(join(dir, "hidden.md"), "#\n");
    writeFileSync(join(dir, "big.md"), "x".repeat(2000));
    writeFileSync(join(dir, "ok.md"), "#\n");
    const cfg = structuredClone(DEFAULT_CONFIG);
    cfg.walk.max_file_size = 1000;
    const g = openGraph(elsewhereAt(dir, join(dir, "ok.md")), cfg, false);
    expect([...g.notes.keys()]).toEqual(["ok.md"]);
  });
  test("a user theme shadowing a built-in is listed once", () => {
    const dir = mkdtempSync(join(sandbox, "themes-"));
    const slots = Array.from({ length: 16 }, (_, i) => `base0${i.toString(16).toUpperCase()}: "${"123456"}"`).join(
      "\n",
    );
    writeFileSync(join(dir, "nord.yaml"), `scheme: mine\n${slots}\n`);
    const nord = listThemes(dir).filter((t) => t.name === "nord");
    expect(nord).toEqual([{ name: "nord", source: "user", path: join(dir, "nord.yaml") }]);
  });
  test("init honours --root", async () => {
    const target = mkdtempSync(join(sandbox, "init-"));
    const r = await cli(["init", "--root", target, "--json"], sandbox);
    expect(JSON.parse(r.out).data.root).toBe(target);
  });
  test("the boundary check sees a side-effect import, not only from / import() / require", () => {
    const text = [
      'import "../tui/app/runtime/app.ts";',
      "import { App } from '../tui/app/runtime/app.ts';",
      'export * from "@opentui/core";',
      'await import("../tui/shell/terminal/run.ts");',
      'require("../tui/x.ts");',
    ].join("\n");
    expect(importsOf(text).sort()).toEqual([
      "../tui/app/runtime/app.ts",
      "../tui/app/runtime/app.ts",
      "../tui/shell/terminal/run.ts",
      "../tui/x.ts",
      "@opentui/core",
    ]);
  });
});

describe("found in hands-on review", () => {
  test("anchor fallback line tracks insertions before the heading is removed", async () => {
    const body = Array.from({ length: 40 }, (_, i) => `## H${i}\n\ntext ${i}\n`).join("\n");
    const dir = vault({ "n.md": `# N\n\n${body}` });
    const config = structuredClone(DEFAULT_CONFIG);
    config.ui.restore_session = false;
    const loc = locateVault({ root: dir });
    const app = quitAtTestEnd(
      new App({
        loc,
        config,
        graph: openGraph(loc, config, false),
        host: { requestRender() {}, osc52: () => true, quit() {} },
        open: "n.md",
        watch: false,
      }),
    );
    const canvas = () => app.draw(new TextCanvas(100, 20));
    canvas();
    await app.input.handleKey("ctrl+f");
    await app.input.handleKey("g");
    for (let i = 0; i < 20; i++) await app.input.handleKey("h");
    await app.input.handleKey("escape");
    canvas();
    const topText = () =>
      app
        .currentLayout(app.view!)
        .lines[app.view!.cur.row]!.spans.map((s) => s.text)
        .join("");
    expect(topText()).toContain("H19");
    const change = (src: string) => {
      writeFileSync(join(dir, "n.md"), src);
      app.watch.applyChanges({ changes: [{ rel: "n.md", kind: "changed", isNote: true }], rescan: false });
      canvas();
    };
    const orig = `# N\n\n${body}`;
    const inserted = orig.replace("## H0", `${"inserted paragraph\n\n".repeat(30)}## H0`);
    change(inserted);
    expect(topText()).toContain("H19");
    change(inserted.replace("## H19", "was a heading"));
    expect(topText()).toMatch(/was a heading|text 18|H18/);
  });
});

test("prettyKey names keys whole: backspace is not back␣", async () => {
  const { prettyKey } = await import("../src/tui/shell/input/keys.ts");
  expect(prettyKey("backspace")).toBe("backspace");
  expect(prettyKey("space f")).toBe("␣ f");
  expect(prettyKey("shift+space")).toBe("S-␣");
  expect(prettyKey("ctrl+w v")).toBe("C-w v");
});

test("the scratch, open in the TUI, follows appends from the CLI", async () => {
  const dir = vault({ "a.md": "# a\n" });
  const config = structuredClone(DEFAULT_CONFIG);
  config.ui.restore_session = false;
  config.watch.poll_ms = 100;
  const loc = locateVault({ root: dir });
  const app = new App({
    loc,
    config,
    graph: openGraph(loc, config, false),
    host: { requestRender() {}, osc52: () => true, quit() {} },
    open: "a.md",
  });
  try {
    await cli(["capture", "first"], dir);
    await app.run("scratch.open");
    expect(app.displayName(app.view!.buf)).toBe("scratch");
    await cli(["capture", "second, from an agent"], dir);
    await until(() => app.view!.buf.source.includes("second, from an agent"));
    expect(app.view!.buf.source).toContain("second, from an agent");
  } finally {
    app.quit();
  }
});

test("a line inside a block that wraps lands on that block, not the next (a converted [[note#^id]] at a paragraph's last line)", () => {
  // Rows by the source line their first text is on: a heading (1), a paragraph of lines 3–5 wrapped
  // into rows starting on lines 3, 3 and 4, then a heading (7).
  const layout = { lines: [1, 3, 3, 4, 7].map((src) => ({ spans: [], src })) } as unknown as Parameters<
    typeof rowForSource
  >[0];
  expect(rowForSource(layout, 3)).toBe(1); // a row's own line: its first row
  expect(rowForSource(layout, 5)).toBe(3); // inside the paragraph: its row, not the heading after
  expect(rowForSource(layout, 7)).toBe(4);
  expect(rowForSource(layout, 9)).toBe(4); // past the end: the last row
  expect(rowForSource({ lines: [{ spans: [], src: 4 }] } as unknown as Parameters<typeof rowForSource>[0], 2)).toBe(0); // before the first: the first
});
