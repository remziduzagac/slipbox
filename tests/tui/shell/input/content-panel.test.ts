// `ctrl+k`, CONTENT (PNL-T5, design.md § `ctrl+k`: CONTENT): its tree reaching its commands, from the data, in both
// views and modes; `k` keeping the mode and the selection; `r` saving first; `f` folding by source lines; `h` finding a
// link from the text; `v` on the picture whose rows hold the cursor; a list or popup in a subgroup that stays coming
// back to it; counts for stepping only; the first cursor; the keys it frees.

import { describe, expect, test } from "bun:test";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { CONTENT_PANEL } from "../../../../src/core/application/commands/panels.ts";
import type { Config } from "../../../../src/core/application/config/config.ts";
import type { ListOverlay, PromptOverlay } from "../../../../src/tui/app/runtime/app.ts";
import { cursorCount } from "../../../../src/tui/documents/editing/cursors.ts";
import { type Harness, harness, makeSandbox, makeVault } from "../../../tui-harness.ts";

makeSandbox();

const NOTE = "# N\n\nfirst two three\nsecond line [[other]] here\n\n- [ ] a task\n- [ ] another\n- [ ] third\n";

/** `file` open with `text`, READ: in SOURCE view, or rendered, where typing opens the lens; typing when asked. */
async function open(
  text = NOTE,
  {
    source = true,
    typing = false,
    file = "n.md",
    files = {} as Record<string, string>,
    config = (_c: Config) => {},
  } = {},
): Promise<Harness> {
  const root = makeVault();
  for (const [rel, body] of Object.entries({ [file]: text, "other.md": "# Other\n\nIts text.\n", ...files })) {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), body);
  }
  const h = await harness({
    root,
    open: file,
    width: 120,
    height: 30,
    config: (c) => {
      c.render.notes = !source;
      if (!source) c.editor.edit_in = "live";
      config(c);
    },
  });
  if (typing) await h.keys("i");
  return h;
}

/** The commands `app.run` is asked for, none of them run: the panels' own aside, which open them. */
function recording(h: Harness): string[] {
  const ran: string[] = [];
  const run = h.app.run.bind(h.app);
  h.app.run = async (spec: string) => {
    if (spec.startsWith("panel.")) return run(spec);
    ran.push(spec);
  };
  return ran;
}

/** The cursor onto `text`'s first character, on the row showing it. */
function onText(h: Harness, text: string, nth = 0): void {
  const v = h.app.view!;
  const rows = h.app.currentLayout(v).lines;
  let seen = 0;
  for (let row = 0; row < rows.length; row++) {
    const line = rows[row]!.spans.map((s) => s.text).join("");
    for (let at = line.indexOf(text); at >= 0; at = line.indexOf(text, at + 1))
      if (seen++ === nth) return h.app.moveCursor(v, { row, col: at });
  }
  throw new Error(`no ${text} on the screen`);
}

const panel = (h: Harness) => h.app.input.panel;
const panelId = (h: Harness) => panel(h).def?.id ?? null;
const said = (h: Harness) => h.app.messages.at(-1)?.text;
const text = (h: Harness) => h.app.view!.buf.source;

/** design.md § `ctrl+k`'s tree written out, each entry's path and its command. */
const TREE: [string, string][] = `
  k = view.source · t = task.toggle · r = lsp.rename · f = fold.here · h = lsp.hover · a = lsp.code_action
  shift+f = lsp.format · i = link.insert · n = footnote.add · p = note.properties
  e e = problem.next · e shift+e = problem.prev · e d = problem.show · e y = problem.copy · e s = problem.scratch
  s s = spell.next · s shift+s = spell.prev · s c = spell.suggest · s a = spell.add · s o = ui.spell
  c y = cell.copy · c u = cell.references · c p = cell.problems · c s = cell.scratch · c d = cell.fold_unchanged
  c b = ui.code_cells
  v s = picture.size · v left = picture.scroll_left · v right = picture.scroll_right · v p = picture.copy_path
  v c = picture.copy_caption · v i = picture.copy_image
`
  .split(/·|\n/)
  .map((e) => e.trim())
  .filter(Boolean)
  .map((e) => e.split(" = ") as [string, string]);

describe("its tree, from the data", () => {
  test("the data is the design's tree: each entry, its command, none more", () => {
    const entries = CONTENT_PANEL.rows.filter((r) => r.run).map((r) => [r.path, r.run!]);
    expect(entries.sort()).toEqual([...TREE].sort());
  });

  test("only stepping takes a count: e e, e shift+e, s s, s shift+s, v left, v right", () => {
    const counted = CONTENT_PANEL.rows.filter((r) => r.count).map((r) => `${r.path}:${r.count}`);
    expect(counted.sort()).toEqual(
      ["e e", "e shift+e", "s s", "s shift+s", "v left", "v right"].map((p) => `${p}:repeat`).sort(),
    );
  });

  for (const [what, source, typing] of [
    ["SOURCE, READ", true, false],
    ["RENDER, READ", false, false],
    ["SOURCE, EDIT", true, true],
    ["RENDER, EDIT (the lens)", false, true],
  ] as const)
    test(`every entry runs its command: ${what}`, async () => {
      const h = await open(NOTE, { source, typing });
      const v = h.app.view!;
      expect([!!v.source, !!v.live, !!v.insert]).toEqual([source, !source && typing, typing]);
      const ran = recording(h);
      const entries = CONTENT_PANEL.rows.filter((r) => r.run);
      expect(entries.length).toBe(TREE.length);
      for (const row of entries) {
        ran.length = 0;
        await h.keys("ctrl+k", ...row.path.split(" "));
        expect([row.path, ran]).toEqual([row.path, [row.run!]]);
        // It stays, but after an entry that leaves (the switch, a task, folding, formatting, the copies).
        expect([row.path, panelId(h)]).toEqual([row.path, row.leaves ? null : "content"]);
        if (panelId(h)) await h.keys("escape");
        expect([row.path, !!v.insert]).toEqual([row.path, typing]);
      }
    });

  test("ctrl+k opens it; the space chords whose work it holds are free (PNL-D19)", async () => {
    const h = await open();
    await h.keys("ctrl+k");
    expect(panelId(h)).toBe("content");
    await h.keys("escape");
    for (const key of [
      "space n t",
      "space n v",
      "space n h",
      "space n shift+f",
      "space n shift+p",
      "space c r",
      "space c a",
      "space c f",
      "space c d",
      "space u s",
      "space u c",
      "space k f",
      "space k e",
      "space k y",
      "space k r",
      "space k p",
      "space k s",
      "space k d",
    ])
      expect([key, h.app.keymap.lookup(key)]).toEqual([key, undefined]);
    // Its direct keys stay beside it (PNL-D10).
    for (const [key, spec] of [
      ["f2", "lsp.rename"],
      ["alt+.", "lsp.code_action"],
      ["alt+shift+f", "lsp.format"],
      ["f8", "problem.next"],
      ["shift+f8", "problem.prev"],
    ] as const)
      expect([key, h.app.keymap.lookup(key)]).toEqual([key, spec]);
  });

  test("a list's ctrl+k is the list's: up a row, the panel not opened", async () => {
    const h = await open();
    await h.keys("ctrl+p");
    const o = h.app.overlay as ListOverlay;
    expect(o.kind).toBe("list");
    await h.keys("down", "ctrl+k");
    expect([o.selected, panelId(h)]).toEqual([0, null]);
  });
});

describe("k: the views' switch", () => {
  test("ctrl+k k, or ctrl+k twice, switches the view, the mode kept", async () => {
    for (const keys of [
      ["ctrl+k", "k"],
      ["ctrl+k", "ctrl+k"],
    ]) {
      const h = await open();
      const v = h.app.view!;
      await h.keys(...keys);
      expect([!!v.source, !!v.insert, panelId(h)]).toEqual([false, false, null]);
      await h.keys(...keys);
      expect([!!v.source, !!v.insert]).toEqual([true, false]);
      await h.keys("i", ...keys);
      expect([!!v.source, !!v.live, !!v.insert]).toEqual([false, true, true]);
      await h.keys(...keys);
      expect([!!v.source, !!v.insert]).toEqual([true, true]);
    }
  });

  test("the selection is kept, by its place in the file: SOURCE to RENDER and back, in READ and while typing", async () => {
    const h = await open();
    const v = h.app.view!;
    onText(h, "two");
    await h.keys("ctrl+l", "i", "w", "escape");
    expect(h.app.views.selectionText(v)).toBe("two");
    await h.keys("ctrl+k", "k");
    expect([!!v.source, h.app.views.selectionText(v)]).toEqual([false, "two"]);
    await h.keys("ctrl+k", "k");
    expect([!!v.source, h.app.views.selectionText(v)]).toEqual([true, "two"]);
    // Typing: from SOURCE · EDIT to the lens and back.
    await h.keys("escape", "i", "shift+right", "shift+right");
    const typed = h.app.views.selectionText(v);
    expect(typed.length).toBe(2);
    await h.keys("ctrl+k", "k");
    expect([!!v.live, h.app.views.selectionText(v)]).toEqual([true, typed]);
    await h.keys("ctrl+k", "k");
    expect([!!v.source, !!v.insert, h.app.views.selectionText(v)]).toEqual([true, true, typed]);
  });

  test("a row selected keeps the cursor where it is on it, there and back (regression)", async () => {
    const h = await open("# N\n\n- abc def\n- other\n");
    const v = h.app.view!;
    onText(h, "abc");
    const col = v.cur.col;
    await h.keys("ctrl+l", "l", "escape");
    await h.keys("ctrl+k", "k");
    expect([!!v.source, !!v.sel?.line, h.app.cursorLine(v)]).toEqual([false, true, 3]);
    await h.keys("ctrl+k", "k");
    expect([!!v.source, !!v.sel?.line, v.cur.col]).toEqual([true, true, col]);
  });
});

describe("r: renaming", () => {
  test("with unsaved changes it saves the note first, then asks the name and shows the preview", async () => {
    const h = await open("# Old\n\nText.\n", { typing: true, files: { "b.md": "# B\n\n[[n#Old]]\n" } });
    await h.keys("down", "down", "end", "X", "escape");
    expect(h.app.view!.buf.dirty).toBe(true);
    await h.keys("up", "up", "ctrl+k", "r");
    expect(h.app.view!.buf.dirty).toBe(false);
    const p = h.app.overlay as PromptOverlay;
    expect([p.kind, p.text]).toEqual(["prompt", "Old"]);
    p.text = "New";
    await h.keys("enter");
    await h.app.reads.settled();
    const list = h.app.overlay as ListOverlay;
    expect(list?.kind).toBe("list");
    expect(list.title).toStartWith("n.md#Old → n.md#New: 2 changes in 2 files");
  });
});

describe("f: folding here", () => {
  const DETAILS =
    "# D\n\nabove\n\n<details open>\n<summary>More</summary>\n\nthe body text\n\nmore body\n\n</details>\n\nafter\n";

  test("on a details body, by its source lines: it folds, the cursor to its summary; again, it opens", async () => {
    const h = await open(DETAILS, { source: false });
    const v = h.app.view!;
    onText(h, "more body");
    await h.keys("ctrl+k", "f");
    const rows = h.app.currentLayout(v).lines;
    expect(rows.some((l) => l.spans.some((s) => s.text.includes("more body")))).toBe(false);
    expect(rows[v.cur.row]!.details?.open).toBe(false);
    expect(panelId(h)).toBe(null);
    await h.keys("ctrl+k", "f");
    expect(h.app.currentLayout(v).lines.some((l) => l.spans.some((s) => s.text.includes("more body")))).toBe(true);
  });

  test("from SOURCE view it switches to RENDER first; nothing here says so", async () => {
    const h = await open(DETAILS);
    const v = h.app.view!;
    onText(h, "the body");
    await h.keys("ctrl+k", "f");
    expect([!!v.source, h.app.currentLayout(v).lines[v.cur.row]!.details?.open]).toEqual([false, false]);
    onText(h, "after");
    await h.keys("ctrl+k", "f");
    expect(said(h)).toBe("nothing to fold here");
  });

  test("on a file with no rendered view (CSS): nothing to fold, said as anywhere, no switch asked; data that won't parse says why", async () => {
    const h = await open("body {\n  color: red;\n}\n", { file: "style.css" });
    await h.keys("ctrl+k", "f");
    expect([said(h), !!h.app.view!.source]).toEqual(["nothing to fold here", true]);
    const j = await open('{ "a": ', { file: "bad.json" });
    await j.keys("ctrl+k", "f");
    expect([said(j), !!j.app.view!.source]).toEqual([expect.stringContaining("bad.json doesn't parse"), true]);
  });

  test("details stay open or closed across edits, the lines above them changed", async () => {
    const h = await open(DETAILS, { source: false });
    const v = h.app.view!;
    onText(h, "More");
    await h.keys("ctrl+k", "f");
    v.buf.edit(v.buf.source.indexOf("above"), 0, "new line\n\n");
    v.layoutKey = "";
    const rows = h.app.currentLayout(v).lines;
    expect(rows.find((l) => l.details)?.details?.open).toBe(false);
    expect(rows.some((l) => l.spans.some((s) => s.text.includes("the body")))).toBe(false);
  });

  test("in the lens, twice: closed, then open again, as it began (regression)", async () => {
    const h = await open(DETAILS, { source: false });
    const v = h.app.view!;
    onText(h, "more body");
    await h.keys("i");
    expect(v.live).toBe(true);
    await h.keys("ctrl+k", "f");
    expect(h.app.html.openedByHand(v.buf, 5)).toBe(false);
    await h.keys("ctrl+k", "f");
    expect(h.app.html.openedByHand(v.buf, 5)).toBe(true);
    await h.keys("escape");
    expect(h.app.currentLayout(v).lines.some((l) => l.spans.some((s) => s.text.includes("more body")))).toBe(true);
  });

  test("details whose start is deleted take their state with them: the next ones keep theirs (regression)", async () => {
    const two =
      "<details open>\n<summary>One</summary>\n\nfirst body\n\n</details>\n\n<details open>\n<summary>Two</summary>\n\nsecond body\n\n</details>\n";
    const h = await open(two, { source: false });
    const v = h.app.view!;
    onText(h, "One");
    await h.keys("ctrl+k", "f");
    expect(h.app.html.openedByHand(v.buf, 1)).toBe(false);
    v.buf.edit(0, v.buf.source.indexOf("<details open>\n<summary>Two"), "");
    v.layoutKey = "";
    expect(h.app.html.openedByHand(v.buf, 1)).toBe(undefined);
    expect(h.app.currentLayout(v).lines.some((l) => l.spans.some((s) => s.text.includes("second body")))).toBe(true);
  });

  test("on a cell from the lens: what the lens holds, the cell folded", async () => {
    const code = "export function one(): number {\n  return 1;\n}\n\nexport function two(): number {\n  return 2;\n}\n";
    const h = await open(code, { source: false, file: "c.ts" });
    const v = h.app.view!;
    if (!h.app.isCodeDocument(v.buf)) throw new Error("c.ts isn't shown as the code view");
    onText(h, "return 2");
    await h.keys("i");
    expect(v.live).toBe(true);
    await h.keys("ctrl+k", "f");
    expect([...v.buf.codeFolded]).toEqual([5]);
    await h.keys("escape");
    expect(h.app.currentLayout(v).lines.some((l) => l.spans.some((s) => s.text.includes("return 2")))).toBe(false);
  });
});

describe("h: what's under the cursor", () => {
  test("in SOURCE view and while typing it finds the link from the text, as following one does", async () => {
    for (const typing of [false, true]) {
      const h = await open(NOTE, { typing });
      onText(h, "other");
      await h.keys("ctrl+k", "h");
      expect([typing, h.app.floating?.kind, panelId(h)]).toEqual([typing, "hover", null]);
    }
  });
});

describe("e and s: a list or popup comes back to the subgroup", () => {
  test("ctrl+k e e a: the next problem, its code actions, a pick, and back at e", async () => {
    const h = await open("# Home\n\nfiller\n\nSee [[Pie]] now.\n", {
      file: "Home.md",
      files: { "Recipes/Baking/Pie.md": "# P\n", "Archive/Old/Older/Pie.md": "# P2\n", ".obsidian/app.json": "{}" },
      // A fragile link's problem is said as information: shown so.
      config: (c) => void (c.diagnostics.severity = "info"),
    });
    h.app.graph.removeFile("Pie.md");
    await h.keys("ctrl+k", "e", "e");
    expect(h.app.cursorLine(h.app.view!)).toBe(5);
    await h.keys("a");
    const o = h.app.overlay as ListOverlay;
    expect(o.items.map((i) => i.label)).toEqual(["Name it for sure: [[Recipes/Baking/Pie]]"]);
    await h.keys("enter");
    expect(text(h)).toContain("See [[Recipes/Baking/Pie]] now.");
    expect([panelId(h), panel(h).level, panel(h).active]).toEqual(["content", ["e"], true]);
  });

  test("e d's popup keeps the panel at e, the next key closing it; h from the top leaves", async () => {
    const h = await open("# Home\n\nfiller\n\nSee [[Pie]] now.\n\n[[other]]\n", {
      file: "Home.md",
      files: { "Recipes/Baking/Pie.md": "# P\n", "Archive/Old/Older/Pie.md": "# P2\n", ".obsidian/app.json": "{}" },
      config: (c) => void (c.diagnostics.severity = "info"),
    });
    h.app.graph.removeFile("Pie.md");
    await h.keys("ctrl+k", "e", "e", "d");
    expect([h.app.floating?.kind, panelId(h), panel(h).level]).toEqual(["problem", "content", ["e"]]);
    // The next key closes it, and acts: the panel still at e.
    await h.keys("e");
    expect([h.app.floating?.kind, panelId(h), panel(h).level]).toEqual([undefined, "content", ["e"]]);
    await h.keys("escape");
    onText(h, "other");
    await h.keys("ctrl+k", "h");
    expect([h.app.floating?.kind, panelId(h)]).toEqual(["hover", null]);
  });
});

describe("v: the picture whose rows hold the cursor", () => {
  const images = {
    supported: () => true,
    size: () => ({ width: 1600, height: 400 }),
    cell: () => ({ width: 8, height: 16 }),
  };

  test("v s then v p: its own size, then its path copied, from the row the cursor went to", async () => {
    const root = makeVault();
    writeFileSync(join(root, "p.md"), "# P\n\nText.\n\n![wide](wide.png)\n\nAfter.\n");
    writeFileSync(join(root, "wide.png"), "a stand-in");
    const h = await harness({ root, open: "p.md", width: 100, height: 40, images });
    const v = h.app.view!;
    const first = h.app.currentLayout(v).lines.findIndex((l) => l.image);
    h.app.moveCursor(v, { row: first + 2, col: 0 });
    await h.keys("ctrl+k", "v", "s");
    expect(said(h)).toContain("at its own size — ctrl+k v s fits it to the window again");
    expect(h.app.currentLayout(v).lines[v.cur.row]?.caption).toBeUndefined();
    await h.keys("p");
    expect(h.copied.at(-1)).toBe(join(root, "wide.png"));
    expect(panelId(h)).toBe(null);
  });
});

describe("the first cursor, and counts", () => {
  test("with several cursors its entries act at the first, where you started, leaving one", async () => {
    const h = await open();
    onText(h, "a task");
    await h.keys("ctrl+l", "m", "down", "down", "escape");
    expect(cursorCount(h.app.view)).toBe(3);
    await h.keys("ctrl+k", "t");
    expect(text(h)).toContain("- [x] a task\n- [ ] another\n- [ ] third\n");
    expect(cursorCount(h.app.view)).toBe(1);
  });

  test("a count steps: ctrl+k 2 s s; one before an entry that doesn't step is ignored", async () => {
    const h = await open("# S\n\nwrongg one wrongg two wrongg three\n");
    const v = h.app.view!;
    await h.keys("ctrl+k", "s", "o", "escape");
    for (const t = Date.now(); Date.now() - t < 25_000; await Bun.sleep(20)) {
      h.frame();
      if (h.app.speller.misspelt(v) !== null && !h.app.speller.pending(v)) break;
    }
    expect(h.app.speller.misspelt(v)?.length).toBe(3);
    await h.keys("ctrl+k", "2", "s", "s", "escape");
    expect(h.app.cursorLine(v)).toBe(3);
    const col = v.cur.col;
    expect(v.buf.source.slice(v.buf.lineStarts()[2]! + col).startsWith("wrongg two")).toBe(true);
    await h.keys("ctrl+k", "3", "t");
    expect(said(h)).toContain("no task here");
  });
});

describe("refusals", () => {
  test("a code action, a rename or formatting on a file that can't be edited is refused first, the reason said", async () => {
    const h = await open();
    h.app.view!.buf.readOnly = "n.md is read-only";
    for (const keys of [["ctrl+k", "a"], ["alt+."], ["f2"], ["alt+shift+f"]]) {
      await h.keys(...keys);
      expect([keys.join(" "), said(h), h.app.overlay]).toEqual([keys.join(" "), "n.md is read-only", null]);
      if (panelId(h)) await h.keys("escape");
    }
  });

  test("a server's edit touching a file that can't be edited changes none of them", async () => {
    const h = await open();
    const other = h.app.buffer("other.md")!;
    other.readOnly = "other.md is read-only";
    const at = { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } };
    const url = (rel: string) => `file://${join(h.app.loc.root, rel)}`;
    const r = h.app.languages.applyWorkspaceEdit({
      changes: { [url("n.md")]: [{ range: at, newText: "X" }], [url("other.md")]: [{ range: at, newText: "Y" }] },
    });
    expect([r, said(h), text(h).startsWith("X")]).toEqual([{ files: 0, edits: 0 }, "other.md is read-only", false]);
  });

  test("one touching a file that's gone before it came changes none either (regression)", async () => {
    const h = await open();
    const at = { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } };
    const url = (rel: string) => `file://${join(h.app.loc.root, rel)}`;
    const r = h.app.languages.applyWorkspaceEdit({
      changes: { [url("n.md")]: [{ range: at, newText: "X" }], [url("gone.md")]: [{ range: at, newText: "Y" }] },
    });
    expect([r, said(h), text(h).startsWith("X")]).toEqual([
      { files: 0, edits: 0 },
      "gone.md can't be read, so the change isn't made",
      false,
    ]);
  });
});

describe("c: code cells", () => {
  test("c u leaves once the server's list is open, however late it comes (regression)", async () => {
    const code =
      "export function one(): number {\n  return 1;\n}\n\nexport function two(): number {\n  return one();\n}\n";
    const h = await open(code, { source: false, file: "c.ts" });
    if (!h.app.isCodeDocument(h.app.view!.buf)) throw new Error("c.ts isn't shown as the code view");
    const run = h.app.run.bind(h.app);
    h.app.run = async (spec: string) => {
      if (spec !== "lsp.references") return run(spec);
      await Bun.sleep(50);
      h.app.overlays.openList({
        title: "where one is used",
        items: [{ label: "c.ts:6", data: null }],
        accept: () => {},
      });
    };
    // The cells named once the code is parsed.
    const v = h.app.view!;
    for (const t = Date.now(); Date.now() - t < 10_000; await Bun.sleep(20)) {
      h.frame();
      if (h.app.currentLayout(v).cells?.some((c) => c.name)) break;
    }
    onText(h, "return 1");
    await h.keys("ctrl+k", "c", "u");
    expect([h.app.overlay?.kind, panelId(h)]).toEqual(["list", null]);
    await h.keys("escape");
    expect([h.app.overlay, panelId(h)]).toEqual([null, null]);
  });

  test("c s leaves for the scratch it opens, so the note typed there is the scratch's (regression)", async () => {
    const code = "export function one(): number {\n  return 1;\n}\n";
    const h = await open(code, { source: false, file: "c.ts" });
    if (!h.app.isCodeDocument(h.app.view!.buf)) throw new Error("c.ts isn't shown as the code view");
    onText(h, "return 1");
    await h.keys("ctrl+k", "c", "s");
    expect([h.app.floating?.kind, panelId(h)]).toEqual(["scratch", null]);
  });

  test("e s adds the problem to the scratch without opening it: the panel stays at e", async () => {
    const h = await open("# Home\n\nSee [[Pie]] now.\n", {
      file: "Home.md",
      files: { "Recipes/Baking/Pie.md": "# P\n", "Archive/Old/Older/Pie.md": "# P2\n", ".obsidian/app.json": "{}" },
      config: (c) => void (c.diagnostics.severity = "info"),
    });
    h.app.graph.removeFile("Pie.md");
    await h.keys("ctrl+k", "e", "e", "s");
    expect([h.app.floating?.kind, panelId(h), panel(h).level, said(h)]).toEqual([
      undefined,
      "content",
      ["e"],
      "the problem added to the scratch — C-l y s copies it",
    ]);
  });
});
