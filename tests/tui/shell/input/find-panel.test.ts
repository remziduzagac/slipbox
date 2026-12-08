// `ctrl+f`, finding and going (PNL-T2, design.md § `ctrl+f`: find and go): its tree reaching its commands, from the
// data; the keys it frees; a count; finding inside a selection; `home`; the line cycled through the window.

import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { FIND_PANEL, SELECT_PANEL } from "../../../../src/core/application/commands/panels.ts";
import { textPointAt } from "../../../../src/tui/documents/search/find.ts";
import { type Harness, harness, makeSandbox, makeVault } from "../../../tui-harness.ts";

makeSandbox();

const NOTE = [
  "# N",
  "",
  ...Array.from({ length: 60 }, (_, i) => `line ${i + 3} pear`),
  "",
  "    indented pear here",
  "",
].join("\n");

/** `n.md` open, READ: in SOURCE view (its rows its lines), or rendered. */
async function note(source = true, text = NOTE, width = 100): Promise<Harness> {
  const root = makeVault();
  writeFileSync(join(root, "n.md"), text);
  return harness({
    root,
    open: "n.md",
    width,
    height: 30,
    config: (c) => {
      c.render.notes = !source;
    },
  });
}

/** The commands `app.run` is asked for, none of them run: the panel's own (`panel.find`) aside, which opens it. */
function recording(h: Harness): string[] {
  const ran: string[] = [];
  const run = h.app.run.bind(h.app);
  h.app.run = async (spec: string) => {
    if (spec === "panel.find") return run(spec);
    ran.push(spec);
  };
  return ran;
}

const said = (h: Harness) => h.app.messages.at(-1)?.text ?? "";

/** design.md § `ctrl+f`'s tree written out, each entry's path and its command: the data must say the same. */
const TREE = `
  f = find.open · n = find.next · shift+n = find.prev · shift+f = find.vault · r = find.replace
  shift+r = find.replace_vault · shift+s = find.substitute · s = search.open · w = find.word_next
  shift+w = find.word_prev · i = find.in_selection · h = outline.pick · l = cursor.goto_line · o = switcher.open
  j = cursor.jump · b = history.back · shift+b = history.forward · t = tag.list · d = type.list
  space space = cursor.page_down · space shift+space = cursor.page_up · space d = cursor.half_down
  space u = cursor.half_up · space j = cursor.down · space k = cursor.up · space g = cursor.top
  space shift+g = cursor.bottom · space shift+h = cursor.screen_top · space shift+m = cursor.screen_middle
  space shift+l = cursor.screen_bottom · space z = scroll.cycle
  g d = lsp.definition · g y = lsp.type_definition · g i = lsp.implementation · g u = lsp.references
  g m = cursor.function_next · g shift+m = cursor.function_prev · g a = cursor.argument_next
  g shift+a = cursor.argument_prev · g o = cursor.block_next · g shift+o = cursor.block_prev
  g h = cursor.heading_next · g shift+h = cursor.heading_prev · g t = type.next · g shift+t = type.prev
  g s = spell.next · g shift+s = spell.prev · g e = problem.next · g shift+e = problem.prev · g g = git.change_next
  g shift+g = git.change_prev · g k = link.next · g shift+k = link.prev · g p = breadcrumb.path
  v v = history.list · v c = change.prev · v shift+c = change.next · v ' = list.resume
  k f = link.follow · k t = link.follow_tab · k s = link.follow_split · k g = link.go · k l = links.open
  k b = backlinks.open · k i = link.insert · k y = copy.link · k r = link.relink · k c = link.convert · k u = ui.urls
  p e = file.open_path · p shift+e = note.edit · p n = file.create · p r = file.rename · p m = file.move
  p shift+y = file.copy · p d = file.delete · p u = trash.restore · p t = trash.open · p shift+u = rename.undo
  p y = file.yank · p x = file.cut · p i = file.info · p v = explorer.reveal · p shift+v = vault.open
  p shift+r = file.reload · p z = file.revert · p o = file.save_force · p c = note.resolve · p s = file.send
  p shift+s = file.send_pick · p w = note.export · p shift+w = note.export_many
  p f n = folder.create · p f r = folder.rename · p f m = folder.move · p f d = folder.delete · p f y = folder.yank
  p f x = folder.cut · p f p = folder.paste
`
  .split(/·|\n/)
  .map((e) => e.trim())
  .filter(Boolean)
  .map((e) => e.split(" = ") as [string, string]);

describe("its tree, from the data", () => {
  test("the data is the design's tree: each entry, its command, none more", () => {
    const entries = FIND_PANEL.rows.filter((r) => r.run).map((r) => [r.path, r.run!]);
    expect(entries.sort()).toEqual([...TREE].sort());
  });

  for (const [what, source, typing] of [
    ["SOURCE, READ", true, false],
    ["RENDER, READ", false, false],
    ["SOURCE, EDIT", true, true],
  ] as const)
    test(`every entry runs its command: ${what}`, async () => {
      const h = await note(source);
      if (typing) await h.keys("i");
      const ran = recording(h);
      const entries = FIND_PANEL.rows.filter((r) => r.run);
      expect(entries.length).toBe(TREE.length);
      for (const row of entries) {
        ran.length = 0;
        await h.keys("ctrl+f", ...row.path.split(" "));
        expect([row.path, ran]).toEqual([row.path, [row.run!]]);
        // It stays, but after an entry that leaves (a copy).
        expect([row.path, h.app.input.panel.def?.id ?? null]).toEqual([row.path, row.leaves ? null : "find"]);
        if (h.app.input.panel.def) await h.keys("escape");
      }
    });

  test("ctrl+f opens it; ctrl+o and ctrl+shift+n are free (PNL-D2)", async () => {
    const h = await note();
    const ran = recording(h);
    await h.keys("ctrl+f");
    expect(h.app.input.panel.def?.id).toBe("find");
    await h.keys("escape");
    for (const key of ["ctrl+o", "ctrl+shift+n"]) {
      await h.keys(key);
      expect([key, said(h)]).toEqual([key, expect.stringContaining("is not bound")]);
    }
    expect(ran).toEqual([]);
    expect(h.app.keymap.keysFor("history.back")).toEqual([]);
    expect(h.app.keymap.keysFor("folder.create")).toEqual([]);
  });
});

describe("a count (PNL-D5)", () => {
  test("before n, the next match that many times; before l, the line of that number", async () => {
    const h = await note();
    await h.keys("ctrl+f", "f", ..."pear", "enter");
    const v = h.app.view!;
    expect(v.cur.row).toBe(2);
    await h.keys("ctrl+f", "3", "n");
    expect(v.cur.row).toBe(5);
    await h.keys("2", "n"); // the panel still open: its own count again
    expect(v.cur.row).toBe(7);
    await h.keys("4", "2", "l"); // a number given, no question asked: it goes there
    expect(v.cur.row + 1).toBe(42);
    expect(h.app.overlay).toBeNull();
  });
});

describe("finding inside the selection (ctrl+f i)", () => {
  test("from SELECT: the matches inside it alone, its ends' characters included, the selection let go", async () => {
    const h = await note();
    const v = h.app.view!;
    h.app.moveCursor(v, { row: 4, col: 7 }); // line 5's "pear"
    await h.keys("shift+down", "shift+down", "shift+right", "shift+right", "shift+right"); // to line 7's last r
    expect([v.sel?.anchor, v.cur]).toEqual([
      { row: 4, col: 7 },
      { row: 6, col: 10 },
    ]);
    h.app.input.panel.open(SELECT_PANEL);
    await h.keys("ctrl+f", "i", ..."pear", "enter");
    expect([v.sel, v.visual]).toEqual([null, null]); // out of it: the jump to the match selects nothing
    expect(v.find!.matches.map((m) => m.row)).toEqual([4, 5, 6]);
    expect(v.cur).toEqual({ row: 4, col: 7 });
  });

  test("line-wise, whole rows, from its first match; with nothing selected, it says so", async () => {
    const h = await note();
    const v = h.app.view!;
    h.app.moveCursor(v, { row: 10, col: 0 });
    await h.keys("ctrl+l", "l", "down"); // SELECT's whole rows, carried into FIND (PNL-D5)
    await h.find("i");
    await h.keys(..."pear", "enter");
    expect(v.find!.matches.map((m) => m.row)).toEqual([10, 11]);
    expect([v.find!.current, v.cur.row]).toEqual([0, 10]); // from its start, the cursor at its end: its first match
    await h.keys("ctrl+f", "f", ..."pear", "enter"); // a find of its own: the whole note again
    expect(v.find!.matches.length).toBe(61);
    await h.keys("escape", "escape");
    await h.find("i");
    expect(said(h)).toBe("nothing selected: select the text to find in first");
  });
});

describe("finding inside the selection: where its ends are", () => {
  test("typing's selection ends between characters: the one after it is outside", async () => {
    const h = await note(true, "# N\n\npearX here\n");
    const v = h.app.view!;
    h.app.moveCursor(v, { row: 2, col: 0 });
    await h.keys("i", "shift+right", "shift+right", "shift+right", "shift+right"); // "pear", the cursor before X
    await h.keys("ctrl+f", "i", "X", "enter");
    expect(v.find!.matches).toEqual([]);
    await h.keys("escape", "ctrl+f", "f", "X", "enter"); // the note's own X, found by a find of the whole note
    expect(v.find!.matches.length).toBe(1);
  });

  test("SOURCE: wrapping switched off keeps the same stretch of the text", async () => {
    const long = Array.from({ length: 30 }, () => "pear").join(" ");
    const h = await note(true, `# N\n\n${long}\n`, 40);
    const v = h.app.view!;
    const offsets = () => v.find!.matches.map((m) => textPointAt(h.app.currentLayout(v), m)!.at);
    h.app.moveCursor(v, { row: 3, col: 5 }); // the line's second row, its second "pear"
    await h.keys("shift+down", "shift+right");
    await h.keys("ctrl+f", "i", ..."pear", "enter");
    const before = offsets();
    expect(before.length).toBeGreaterThan(3);
    await h.app.run("ui.wrap");
    h.frame();
    expect(h.app.currentLayout(v).lines.filter((l) => l.src === 3).length).toBe(1); // one row now
    expect(offsets()).toEqual(before);
  });
});

describe("an entry whose list waits for a read (the notes, off the screen's thread)", () => {
  test("the panel waits, and leaves once the list opens, as for one opened at once", async () => {
    const h = await note();
    const run = h.app.run.bind(h.app);
    h.app.run = async (spec: string) => {
      if (spec !== "switcher.open") return run(spec);
      void h.app.reads.hold(new Promise((r) => setTimeout(r, 20)).then(() => run(spec)));
    };
    await h.keys("ctrl+f", "o");
    await h.app.reads.settled();
    expect(h.app.overlay?.kind).toBe("list");
    expect(h.app.input.panel.def).toBeNull();
  });
});

describe("home (design.md § MODIFIED § The cursor)", () => {
  test("the first non-blank character, then the line's start: in READ and typing; shift+home selects to them", async () => {
    const h = await note();
    const v = h.app.view!;
    const row = 63; // "    indented pear here"
    h.app.moveCursor(v, { row, col: 14 });
    await h.keys("home");
    expect(v.cur).toEqual({ row, col: 4 });
    await h.keys("home");
    expect(v.cur).toEqual({ row, col: 0 });
    await h.keys("home");
    expect(v.cur).toEqual({ row, col: 4 });
    h.app.moveCursor(v, { row, col: 14 });
    await h.keys("shift+home");
    expect([v.sel?.anchor, v.cur]).toEqual([
      { row, col: 14 },
      { row, col: 4 },
    ]);
    await h.keys("escape");
    // Typing: the same two places in the text.
    h.app.moveCursor(v, { row, col: 14 });
    await h.keys("i", "home", "X");
    expect(v.buf.source).toContain("    Xindented pear here");
    await h.keys("home", "home", "Y");
    expect(v.buf.source).toContain("Y    Xindented pear here");
  });
});

describe("home on a wrapped source line", () => {
  test("the line's first non-blank character, then its start, in READ as typing's goes (PNL-D26)", async () => {
    const long = `    ${Array.from({ length: 30 }, () => "pear").join(" ")}`;
    const h = await note(true, `# N\n\n${long}\n`, 40);
    const v = h.app.view!;
    h.app.moveCursor(v, { row: 4, col: 10 }); // the line's third row
    await h.keys("home");
    expect(v.cur).toEqual({ row: 2, col: 4 });
    await h.keys("home");
    expect(v.cur).toEqual({ row: 2, col: 0 });
    h.app.moveCursor(v, { row: 4, col: 10 });
    await h.keys("i", "home");
    expect(v.cur).toEqual({ row: 2, col: 4 });
  });
});

describe("the line through the window (ctrl+f space z)", () => {
  test("to the middle, the top, the bottom, in turn; moved meanwhile, the middle again", async () => {
    const at = async (spec?: string) => {
      const h = await note();
      h.app.moveCursor(h.app.view!, { row: 40, col: 0 });
      h.frame();
      if (spec) await h.app.run(spec);
      return h.app.view!.top;
    };
    const [center, top, bottom] = [await at("scroll.center"), await at("scroll.top"), await at("scroll.bottom")];
    expect(new Set([center, top, bottom]).size).toBe(3);
    const h = await note();
    const v = h.app.view!;
    h.app.moveCursor(v, { row: 40, col: 0 });
    h.frame();
    await h.keys("ctrl+f", "space", "z");
    expect(v.top).toBe(center);
    await h.keys("z"); // `space` stays: its z again
    expect(v.top).toBe(top);
    await h.keys("z");
    expect(v.top).toBe(bottom);
    await h.keys("z");
    expect(v.top).toBe(center);
    await h.keys("j", "z"); // moved: the middle first
    expect(v.top).toBe(center + 1);
  });
});

describe("substitute (ctrl+f shift+s)", () => {
  test("without its text, the command line with s/ typed", async () => {
    const h = await note();
    await h.keys("ctrl+f", "shift+s");
    const o = h.app.overlay as { kind: string; title: string; input: string };
    expect([o.kind, o.title, o.input]).toEqual(["list", expect.stringMatching(/^Commands/), "s/"]);
    expect(h.app.input.panel.def).toBeNull();
  });
});
