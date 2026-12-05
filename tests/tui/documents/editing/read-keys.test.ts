// The read view's counts, `%`, growing and shrinking the selection, and text objects (KEY-T6, KEY-D5), by the text its
// cells draw (KEY-D14); a selection drawn and copied by its range in the file.
import { describe, expect, test } from "bun:test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { COMMAND_SPECS } from "../../../../src/core/application/commands/catalog.ts";
import { type Config, DEFAULT_CONFIG } from "../../../../src/core/application/config/config.ts";
import { stringWidth } from "../../../../src/core/foundation/text/width.ts";
import { placeOfCell } from "../../../../src/core/rendering/layout/places.ts";
import { loadMermaid } from "../../../../src/core/rendering/media/diagrams/diagrams.ts";
import { elsewhereAt } from "../../../../src/core/workspace/vaults/vault.ts";
import { peekAt } from "../../../../src/tui/documents/navigation/peek/opening.ts";
import type { Host } from "../../../../src/tui/app/runtime/app.ts";
import { type Harness, harness, lineText, makeSandbox, makeVault } from "../../../tui-harness.ts";

const sandbox = makeSandbox();

const NOTE = [
  "# Read keys",
  "",
  "First paragraph with (round brackets) and a [link (with brackets)](http://example.com/a) here.",
  "",
  "Second paragraph, words one two three.",
  "",
  'She said "quoted words" and left.',
  "",
  "A bracket (that starts here",
  "and ends on the next line) closed.",
  "",
  "- item one with words",
  "- item two",
  "",
  "| Col A | Col B |",
  "| --- | --- |",
  "| alpha beta | gamma delta |",
  "",
  "```js",
  "const x = (1 + 2);",
  "function add(a, b) {",
  "  return a + b;",
  "}",
  "```",
  "",
  "## Section two",
  "",
  "Last paragraph [[Some note#Heading]] end.",
  "",
].join("\n");

/** A terminal that draws pictures, as a stand-in: `pic.png` 160 × 64 pixels, 20 × 4 cells. */
const DRAWN: Host["images"] = {
  supported: () => true,
  size: () => ({ width: 160, height: 64 }),
  cell: () => ({ width: 8, height: 16 }),
};
const open = async (note = NOTE, width = 100, images?: typeof DRAWN) => {
  const root = makeVault();
  writeFileSync(join(root, "n.md"), note);
  if (images) writeFileSync(join(root, "pic.png"), "a stand-in: its size is the terminal's to say");
  // `i` opens what it does as shipped: the lens.
  const config = (c: Config) => {
    c.ui.sidebar = false;
    c.editor.edit_in = DEFAULT_CONFIG.editor.edit_in;
  };
  const h = await harness({ root, open: "n.md", width, height: 50, config, ...(images ? { images } : {}) });
  return { h, v: h.app.view! };
};
/** The cursor on the cell drawing `text`'s first character (the `nth` row showing it). */
const onText = (h: Harness, text: string, nth = 0) => {
  const v = h.app.view!;
  const rows = h.app.currentLayout(v).lines.map(lineText);
  const hits = rows.flatMap((t, i) => (t.includes(text) ? [i] : []));
  const row = hits[nth]!;
  expect(row).toBeDefined();
  h.app.moveCursor(v, { row, col: stringWidth(rows[row]!.slice(0, rows[row]!.indexOf(text))) });
  h.frame();
};
/** The offset in the note of the character the cursor's cell draws; -1 where it maps to nothing. */
const at = (h: Harness) => {
  const v = h.app.view!;
  const p = placeOfCell(h.app.currentLayout(v).lines[v.cur.row], v.cur.col);
  return p ? v.buf.lineStarts()[p.line - 1]! + p.column : -1;
};
const selected = (h: Harness) => h.app.views.selectionText(h.app.view!);
/** What the screen shows selected: each row's cells drawn with the selection's colour, and the cursor's own (drawn as
 *  the cursor), its trailing blanks dropped. */
const shown = (h: Harness) => {
  h.frame();
  const c = h.canvas();
  const bgs: (string | null | undefined)[] = [h.app.theme.roles.selection.bg, h.app.theme.roles.cursor.bg];
  const rows: string[] = [];
  for (let y = 0; y < c.height; y++) {
    const text = c.rows[y]!.map((g, x) => (bgs.includes(c.styles[y]![x]?.bg) ? g : "")).join("");
    if (text.trim()) rows.push(text.replace(/\s+$/, ""));
  }
  return rows.join("\n");
};
/** The copy of the selection is what the screen shows selected (the blank rows between paragraphs aside). */
const copiesWhatsShown = (h: Harness) => {
  expect(
    selected(h)
      .split("\n")
      .filter((l) => l.trim())
      .join("\n"),
  ).toBe(shown(h));
};

describe("the read view's keys by the text (KEY-T6)", () => {
  test("a count runs a move that many times, its digits shown as typed; 0 a move when no count has begun", async () => {
    const { h, v } = await open();
    for (const [count, move] of [
      ["3", "j"],
      ["2", "k"],
      ["5", "w"],
      ["3", "b"],
      ["2", "e"],
      ["4", "l"],
      ["2", "h"],
      ["2", "}"],
      ["2", "{"],
    ] as const) {
      onText(h, "words one");
      const start = { ...v.cur };
      for (let k = 0; k < Number(count); k++) await h.keys(move);
      const one = { ...v.cur };
      h.app.moveCursor(v, start);
      await h.keys(count);
      expect(h.app.vim.count).toBe(count);
      expect(h.frame().split("\n").at(-1)).toContain(` ${count} `);
      await h.keys(move);
      expect([count, move, v.cur]).toEqual([count, move, one]);
      expect(h.app.vim.count).toBe("");
    }
    // A count before a key that isn't a move is dropped, not kept for the next move.
    onText(h, "words one");
    const here = { ...v.cur };
    await h.keys("3", "z", "z", "j");
    expect([h.app.vim.count, v.cur.row]).toEqual(["", here.row + 1]);
    // f and t read their count: 2 f o, the second o after the cursor.
    onText(h, "Second paragraph");
    await h.keys("2", "f", "o");
    expect([at(h), h.app.vim.count]).toEqual([NOTE.indexOf("ords one"), ""]);
    // 1 0 j: ten rows down, the 0 a digit; then 0 to the row's start.
    onText(h, "Read keys");
    const top = v.cur.row;
    await h.keys("1", "0", "j");
    expect(v.cur.row).toBe(top + 10);
    onText(h, "words one");
    await h.keys("0");
    expect(v.cur.col).toBe(0);
  });
  test("a count before g g or G: that line of the note", async () => {
    const { h, v } = await open();
    await h.keys("5", "g", "g");
    expect(h.app.cursorLine(v)).toBe(5);
    await h.keys("1", "0", "shift+g");
    expect(h.app.cursorLine(v)).toBe(10);
    // Past the last line (the note ends with a line break): its last line, as SOURCE view goes.
    const last = NOTE.split("\n").length - 1;
    await h.keys(...String(last), "shift+g");
    const there = { ...v.cur };
    await h.keys("9", "9", "9", "shift+g");
    expect([h.app.cursorLine(v), v.cur]).toEqual([last, there]);
  });
  test("a count before the note's top or bottom by another key than g g or G: ignored, one jump, as % makes", async () => {
    const { h, v } = await open();
    await h.keys("shift+g");
    const bottom = { ...v.cur };
    await h.keys("g", "g");
    const top = { ...v.cur };
    const ends = [
      ["ctrl+end", bottom],
      ["ctrl+down", bottom],
      ["cmd+down", bottom],
      ["ctrl+home", top],
      ["ctrl+up", top],
      ["cmd+up", top],
    ] as const;
    for (const [key, to] of ends) {
      onText(h, "words one");
      await h.keys("4", key);
      expect([key, v.cur, h.app.vim.count]).toEqual([key, to, ""]);
    }
    // In visual mode, and with shift: from the cursor to the bottom, not to line 4 (its last row's last character).
    onText(h, "words one");
    await h.keys("v", "4", "ctrl+end");
    expect([v.visual, v.cur.row, h.app.vim.count]).toEqual(["char", bottom.row, ""]);
    await h.keys("escape");
    for (const key of ["ctrl+shift+end", "alt+shift+end", "ctrl+shift+down", "shift+cmd+down"]) {
      onText(h, "words one");
      await h.keys("4", key);
      expect([key, v.cur.row, h.app.vim.count]).toEqual([key, bottom.row, ""]);
      await h.keys("escape");
    }
    // The editing view's Normal mode, until it goes, and after an operator: the same.
    await h.keys("ctrl+k");
    expect(v.source).toBe(true);
    await h.keys("g", "g", "4", "ctrl+end");
    expect(h.app.cursorLine(v)).toBe(NOTE.split("\n").length - 1);
    await h.keys("g", "g", "d", "4", "ctrl+end");
    expect(v.buf.source).not.toContain("Last paragraph");
  });
  test("a count read as a line by g g and G alone: a key of your own bound to the note's bottom drops it too", async () => {
    const root = makeVault();
    writeFileSync(join(root, "n.md"), NOTE);
    const config = (c: Config) => {
      c.ui.sidebar = false;
      c.keys.f9 = "cursor.bottom";
    };
    const h = await harness({ root, open: "n.md", width: 100, height: 50, config });
    const v = h.app.view!;
    await h.keys("shift+g");
    const bottom = { ...v.cur };
    onText(h, "words one");
    await h.keys("4", "f9");
    expect([v.cur, h.app.vim.count]).toEqual([bottom, ""]);
    onText(h, "words one");
    await h.keys("4", "shift+g");
    expect(v.cur.row).toBeLessThan(bottom.row);
    // After an operator, the same: to the note's end, not to line 4.
    await h.keys("ctrl+k", "g", "g", "d", "4", "f9");
    expect(v.buf.source).not.toContain("Last paragraph");
  });
  test("in visual mode the note's other top and bottom keys select as their shift forms; g g and G keep vim's ends", async () => {
    const { h, v } = await open();
    await h.keys("shift+g");
    const G = { ...v.cur };
    await h.keys("g", "g");
    const gg = { ...v.cur };
    for (const key of ["ctrl+end", "cmd+down", "ctrl+down"]) {
      onText(h, "words one");
      await h.keys("v", key);
      // The last row's last character, not G's first: copied to the note's last word.
      expect([key, v.cur.row, v.cur.col > G.col, selected(h).endsWith("end.")]).toEqual([key, G.row, true, true]);
      await h.keys("escape");
    }
    for (const key of ["ctrl+home", "cmd+up", "ctrl+up"]) {
      onText(h, "words one");
      await h.keys("v", key);
      // Past the heading's bar, which gg lands on: copied from the heading's text.
      expect([key, v.cur.row, v.cur.col > gg.col, selected(h).startsWith("Read keys")]).toEqual([key, 0, true, true]);
      await h.keys("escape");
    }
    onText(h, "words one");
    await h.keys("v", "shift+g");
    expect(v.cur).toEqual(G);
    await h.keys("escape");
    onText(h, "words one");
    await h.keys("v", "g", "g");
    expect(v.cur).toEqual(gg);
  });
  test("selecting to the bottom past what draws no text (a picture, a table's border): onto the last row, shown; copied to the text", async () => {
    const paras = Array.from({ length: 30 }, (_, k) => `Para ${k} words.`).join("\n\n");
    for (const [end, copied] of [
      ["![](pic.png)", "Para 29 words."],
      ["| A | B |\n| --- | --- |\n| x | y |", "x │ y"],
    ] as const) {
      const { h, v } = await open(`${paras}\n\n${end}\n`, 80, DRAWN);
      const lines = h.app.currentLayout(v).lines;
      const last = lines.length - 1;
      expect(Array.from({ length: 80 }, (_, x) => placeOfCell(lines[last], x)).every((p) => !p)).toBe(true);
      // The last row the cursor goes to, as G goes (a picture's frame below it isn't one).
      await h.keys("shift+g");
      const bottom = v.cur.row;
      for (const key of ["ctrl+shift+end", "alt+shift+end"]) {
        onText(h, "Para 0");
        await h.keys(key);
        expect([key, v.cur.row, v.top <= last && last < v.top + v.height]).toEqual([key, bottom, true]);
        expect(selected(h).startsWith("Para 0 words.")).toBe(true);
        expect([key, selected(h).endsWith(copied)]).toEqual([key, true]);
        await h.keys("escape");
      }
      // In visual mode too; `o` swaps its ends, the same text selected.
      onText(h, "Para 0");
      await h.keys("v", "ctrl+shift+end");
      const text = selected(h);
      await h.keys("o");
      expect([v.cur.row, selected(h)]).toEqual([0, text]);
    }
  });
  test("selecting to the top past what draws no text (a heading's bar, a table's border): onto the first row; copied from the text", async () => {
    const paras = Array.from({ length: 30 }, (_, k) => `Para ${k} words.`).join("\n\n");
    for (const [start, copied] of [
      ["# Title", "Title\n\nPara 0"],
      ["| A | B |\n| --- | --- |\n| x | y |", "A │ B\nx │ y\n\nPara 0"],
    ] as const) {
      const { h, v } = await open(`${start}\n\n${paras}\n`, 80);
      for (const key of ["ctrl+shift+home", "alt+shift+home"]) {
        onText(h, "Para 20");
        await h.keys(key);
        expect([key, v.cur.row, v.top]).toEqual([key, 0, 0]);
        expect([key, selected(h).startsWith(copied)]).toEqual([key, true]);
        await h.keys("escape");
      }
    }
  });
  test("a click drops a count typed before it: 5, a click into a SOURCE split, then j goes one line", async () => {
    const { h } = await open();
    const reading = h.app.view!;
    await h.keys("ctrl+w", "v", "space", "n", "v");
    const source = h.app.view!;
    expect([source === reading, source.source]).toEqual([false, true]);
    await h.keys("ctrl+w", "w");
    expect(h.app.view).toBe(reading);
    await h.keys("5");
    h.frame();
    const pane = h.app.geometry!.panes.find((p) => p.view === source)!;
    h.app.mouse.handle({ type: "down", x: pane.textX, y: pane.y + 4, button: 0 });
    h.app.mouse.handle({ type: "up", x: pane.textX, y: pane.y + 4, button: 0 });
    expect(h.app.view).toBe(source);
    const line = h.app.cursorLine(source);
    await h.keys("j");
    expect([h.app.vim.count, h.app.cursorLine(source)]).toEqual(["", line + 1]);
  });
  test("in SOURCE view, a count before a floating window's own key: that key's (a peek's o, bound by the user too)", async () => {
    const root = makeVault();
    writeFileSync(join(root, "n.md"), NOTE);
    const dir = join(sandbox, "peeked-count");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "far.md"), "# Far\n\none\ntwo\nthree\nfour\nfive\n");
    const config = (c: Config) => {
      c.ui.sidebar = false;
      c.keys = { o: "cursor.down" } as Config["keys"];
    };
    const h = await harness({ root, open: "n.md", width: 100, height: 50, config });
    peekAt(h.app, join(dir, "far.md"), elsewhereAt(dir));
    const end = performance.now() + 10_000;
    while (!h.frame().includes("five") && performance.now() < end) await Bun.sleep(5);
    await h.keys("space", "n", "v");
    const peek = h.app.view!;
    expect([h.app.floating?.kind, peek.source]).toEqual(["peek", true]);
    const row = peek.cur.row;
    await h.keys("3", "o");
    // The peek's own `o` (go there), not the note's, three times.
    expect([h.app.floating?.kind === "peek" && h.app.view === peek && peek.cur.row !== row]).toEqual([false]);
    expect(h.app.vim.count).toBe("");
  });
  test("%, ctrl+\\ and ctrl+shift+\\: to the matching bracket's cell, across lines and inside a link's text", async () => {
    const { h } = await open();
    for (const key of ["%", "ctrl+\\", "ctrl+shift+\\"]) {
      onText(h, "(round");
      await h.keys(key);
      expect([key, at(h)]).toEqual([key, NOTE.indexOf(") and a")]);
      await h.keys(key);
      expect([key, at(h)]).toEqual([key, NOTE.indexOf("(round")]);
    }
    onText(h, "(that starts");
    await h.keys("%");
    expect(at(h)).toBe(NOTE.indexOf(") closed"));
    onText(h, "(with brackets)");
    await h.keys("%");
    expect(at(h)).toBe(NOTE.indexOf(")](http"));
  });
  test("a count before %, ctrl+\\ or ctrl+shift+\\: one jump to the match, the count dropped", async () => {
    const { h } = await open();
    for (const key of ["%", "ctrl+\\", "ctrl+shift+\\"]) {
      onText(h, "(round");
      // Two jumps would come back to the opening bracket.
      await h.keys("2", key);
      expect([key, at(h), h.app.vim.count]).toEqual([key, NOTE.indexOf(") and a"), ""]);
    }
  });
  test("% from a word: the line's next bracket; one the read view doesn't draw lands on the next drawn cell", async () => {
    const { h } = await open();
    // From "here" the line has no bracket after it: as source mode says.
    onText(h, "here.");
    await h.keys("%");
    expect(h.app.messages.at(-1)?.text).toBe("no bracket here or after it on the line");
    // From "and a", the next bracket is the link's `[`, which isn't drawn; its `]` isn't either: the next drawn cell.
    onText(h, "and a");
    await h.keys("%");
    expect(at(h)).toBe(NOTE.indexOf(" here."));
  });
  test("on a cell that maps to nothing, % does nothing", async () => {
    const { h, v } = await open();
    onText(h, "│ alpha");
    expect(at(h)).toBe(-1);
    const before = { ...v.cur };
    const said = h.app.messages.length;
    await h.keys("%");
    expect([v.cur, h.app.messages.length]).toEqual([before, said]);
  });
  test("alt+o grows from the word to its paragraph, its section; alt+i back each step to the cursor", async () => {
    // Its description, in the palette and help, says nothing of where it works: here too.
    expect(COMMAND_SPECS.find((c) => c.id === "visual.grow")?.desc).not.toMatch(/SOURCE view|the lens/);
    const { h, v } = await open();
    onText(h, "words one");
    const start = at(h);
    await h.keys("alt+o");
    expect(selected(h)).toBe("words");
    copiesWhatsShown(h);
    const grown: string[] = [];
    for (let k = 0; k < 2; k++) {
      await h.keys("alt+o");
      grown.push(selected(h));
    }
    expect(grown[0]).toBe("Second paragraph, words one two three.");
    expect(grown[1]).toStartWith(
      "Read keys\n\nFirst paragraph with (round brackets) and a link (with brackets) here.\n\n",
    );
    expect(grown[1]).toEndWith("Last paragraph Some note › Heading end.");
    copiesWhatsShown(h);
    for (let k = 0; k < 2; k++) await h.keys("alt+i");
    expect(selected(h)).toBe("words");
    await h.keys("alt+i");
    expect([v.sel, at(h)]).toEqual([null, start]);
  });
  test("alt+o from a list item's word: its item, then the list, never a step that draws nothing more", async () => {
    const { h } = await open();
    onText(h, "one with");
    const steps: string[] = [];
    for (let k = 0; k < 3; k++) {
      await h.keys("alt+o");
      steps.push(selected(h));
      copiesWhatsShown(h);
    }
    // By its range in the file: a bullet maps to nothing and isn't between two selected cells of its row.
    expect(steps).toEqual(["one", "item one with words", "item one with words\nitem two"]);
    // alt+i a step, then alt+o: the list again, grown from the item alt+i went back to.
    await h.keys("alt+i", "alt+o");
    expect(selected(h)).toBe("item one with words\nitem two");
    for (const back of ["item one with words", "one"]) {
      await h.keys("alt+i");
      expect(selected(h)).toBe(back);
    }
  });
  test("alt+o on a cell that maps to nothing: the block's rows (a table's border); alt+i the cursor again", async () => {
    const { h } = await open();
    onText(h, "│ alpha");
    const border = { ...h.app.view!.cur };
    await h.keys("alt+o");
    expect(selected(h)).toContain("alpha beta");
    expect(selected(h)).toContain("Col A");
    expect(h.app.view!.visual).toBe("line");
    await h.keys("alt+i");
    expect([h.app.view!.sel, h.app.view!.cur]).toEqual([null, border]);
  });
  test("alt+o on a row between blocks: nothing to grow from, said", async () => {
    const { h, v } = await open();
    onText(h, "Second paragraph");
    const row = v.cur.row - 1;
    expect(lineText(h.app.currentLayout(v).lines[row]!).trim()).toBe("");
    h.app.moveCursor(v, { row, col: 0 });
    await h.keys("alt+o");
    expect([v.sel, h.app.messages.at(-1)?.text]).toEqual([null, "nothing here to grow a selection from"]);
  });
  test("text objects after v: words, paragraphs, brackets, in a paragraph, a list, a table's cell and code", async () => {
    const { h } = await open();
    const cases: [on: string, keys: string[], want: string][] = [
      ["words one", ["i", "w"], "words"],
      // The space after it too, on the cursor's cell; a row's trailing blanks dropped from the copy, as before.
      ["words one", ["a", "w"], "words"],
      ["words one", ["i", "p"], "Second paragraph, words one two three."],
      ["round", ["i", "("], "round brackets"],
      ["round", ["a", "("], "(round brackets)"],
      ["one with", ["i", "w"], "one"],
      ["gamma", ["i", "w"], "gamma"],
      ["const", ["i", "w"], "const"],
      ["1 + 2", ["i", "("], "1 + 2"],
      ["quoted", ["i", '"'], "quoted words"],
      ["quoted", ["a", '"'], '"quoted words"'],
      // The syntax's: a link's text; a section's, a list item's, a fenced block's and a function's by whole rows.
      ["with brackets)", ["i", "k"], "link (with brackets)"],
    ];
    for (const [on, keys, want] of cases) {
      onText(h, on);
      await h.keys("v", ...keys);
      expect([on, keys.join(""), selected(h)]).toEqual([on, keys.join(""), want]);
      if (keys.join("") === "aw") expect(at(h)).toBe(NOTE.indexOf(" one two"));
      copiesWhatsShown(h);
      await h.keys("escape");
    }
    for (const [on, keys, first, last] of [
      ["Last paragraph", ["i", "h"], "Last paragraph", "Last paragraph"],
      ["item two", ["a", "l"], "• item two", "• item two"],
      ["1 + 2", ["i", "o"], "const x", "}"],
      ["return", ["a", "f"], "function add(a, b) {", "}"],
    ] as const) {
      onText(h, on);
      await h.keys("v", ...keys);
      const text = selected(h).split("\n");
      expect([on, h.app.view!.visual, text[0], text.at(-1)]).toEqual([
        on,
        "line",
        expect.stringContaining(first),
        expect.stringContaining(last),
      ]);
      await h.keys("escape");
    }
    // In Normal mode, i still opens the lens.
    onText(h, "words one");
    await h.keys("i");
    expect(h.app.view!.live).toBe(true);
  });
  test("a text object on a cell that maps to nothing: the block's whole rows (a table, a picture, a diagram)", async () => {
    await loadMermaid();
    const note = `${NOTE}\n![A picture](pic.png)\n\n${"```"}mermaid\ngraph TD\n  A[Write] --> B[Disk]\n${"```"}\n`;
    const { h, v } = await open(note);
    onText(h, "│ alpha");
    await h.keys("v", "i", "w");
    expect(v.visual).toBe("line");
    const table = selected(h);
    expect(table).toContain("Col A");
    expect(table).toContain("gamma delta");
    expect(table).not.toContain("item two");
    await h.keys("escape");
    const rows = h.app.currentLayout(v).lines;
    for (const kind of ["picture", "diagram"]) {
      const src = note.split("\n").findIndex((l) => (kind === "picture" ? l.startsWith("![") : l === "```mermaid")) + 1;
      const row = rows.findIndex((l) => l.src === src && !l.gap);
      expect([kind, row >= 0]).toEqual([kind, true]);
      h.app.moveCursor(v, { row, col: 0 });
      expect([kind, at(h)]).toEqual([kind, -1]);
      // % does nothing there.
      const [before, said] = [{ ...v.cur }, h.app.messages.length];
      await h.keys("%");
      expect([kind, v.cur, h.app.messages.length]).toEqual([kind, before, said]);
      await h.keys("v", "a", "p");
      expect([kind, v.visual, v.sel?.anchor.row, h.app.currentLayout(v).lines[v.cur.row]!.src]).toEqual([
        kind,
        "line",
        row,
        rows.findLast((l) => !l.gap && l.src >= src && l.src <= src + (kind === "picture" ? 0 : 3))!.src,
      ]);
      await h.keys("escape");
    }
  });
});

describe("a selection by its range in the file (KEY-D14)", () => {
  test("in a wrapped table cell: that cell's text alone, row by row, not the other column's", async () => {
    const note =
      "| Name | Notes |\n| --- | --- |\n| short | a long cell whose words wrap over several rows of the table here |\n";
    const { h, v } = await open(note, 40);
    onText(h, "a long");
    h.app.views.select(v, { ...v.cur }, false);
    v.visual = "char";
    const rows = h.app.currentLayout(v).lines.map(lineText);
    const last = rows.findIndex((t) => t.includes("here"));
    h.app.moveCursor(v, { row: last, col: stringWidth(rows[last]!.slice(0, rows[last]!.indexOf("here"))) + 3 });
    const text = selected(h);
    expect(text.split("\n").length).toBeGreaterThan(1);
    expect(text.replace(/\s*\n\s*/g, " ")).toBe("a long cell whose words wrap over several rows of the table here");
    expect(text).not.toContain("short");
    expect(text).not.toContain("│");
    copiesWhatsShown(h);
  });
  test("alt+o from a selection across a wrapped table row's cells, its anchor below its cursor: the row", async () => {
    const note = "| Name | Notes |\n| --- | --- |\n| alpha beta gamma delta | one two three four five six seven |\n";
    const { h, v } = await open(note, 36);
    // From column A's last row to column B's first: in the file's order, though the anchor's row is below.
    onText(h, "delta");
    const anchor = { ...v.cur };
    onText(h, "one");
    expect(v.cur.row).toBeLessThan(anchor.row);
    const cursor = { ...v.cur };
    h.app.moveCursor(v, anchor);
    h.app.views.select(v, { ...v.cur }, false);
    v.visual = "char";
    h.app.moveCursor(v, cursor);
    expect(selected(h)).toBe("o\ndelta");
    await h.keys("alt+o");
    const row = selected(h);
    expect([row.includes("alpha"), row.includes("seven"), row.includes("Name")]).toEqual([true, true, false]);
    await h.keys("alt+i");
    expect(selected(h)).toBe("o\ndelta");
  });
  test("blank rows on both sides of rows left out (a picture, a diagram, a code block's frame): one gap", async () => {
    await loadMermaid();
    const note = [
      ...["Para A one.", "", "![A picture](pic.png)", "", "Para B two.", ""],
      ...["```js", "const a = 1;", "", "", "const b = 2;", "", "```", "", "Para C three.", ""],
      ...["```mermaid", "graph TD", "  A[Write] --> B[Disk]", "```", "", "Para D four.", ""],
    ].join("\n");
    const { h, v } = await open(note, 80, DRAWN);
    // The diagram is drawn on its own thread.
    for (let k = 0; k < 200 && !h.frame().includes("│ Write │"); k++) await Bun.sleep(25);
    expect(h.frame()).toContain("│ Write │");
    expect(h.app.currentLayout(v).lines.filter((l) => l.pic && !l.spans.some((s) => s.text)).length).toBeGreaterThan(3);
    const copy = (from: string, to: string) => {
      onText(h, from);
      h.app.views.select(v, { ...v.cur }, false);
      v.visual = "char";
      onText(h, to);
      h.app.moveCursor(v, { row: v.cur.row, col: v.cur.col + to.length - 1 });
      return selected(h);
    };
    // Paragraph, diagram, paragraph: one empty line between, not one on each side of it. A picture's rows draw no text
    // (not an empty line each), its caption the note's own.
    expect(copy("Para A", "Para B two.")).toBe("Para A one.\n\nA picture\n\nPara B two.");
    expect(copy("Para C", "Para D four.")).toBe("Para C three.\n\nPara D four.");
    // The empty line ending a code block and the blank row after its frame: one gap. Two blank lines in it, nothing left
    // out between them, stay as they are.
    expect(copy("const b", "Para C three.")).toBe("const b = 2;\n\nPara C three.");
    expect(copy("const a", "const b = 2;")).toBe("const a = 1;\n\n\nconst b = 2;");
    expect(copy("const a", "Para C three.")).toBe("const a = 1;\n\n\nconst b = 2;\n\nPara C three.");
  });
  test("a cell slipbox draws between two selected ones is selected with them (a wikilink's ›)", async () => {
    const { h, v } = await open();
    onText(h, "Some note");
    await h.keys("v");
    onText(h, "Heading");
    h.app.moveCursor(v, { row: v.cur.row, col: v.cur.col + "Heading".length - 1 });
    expect(selected(h)).toBe("Some note › Heading");
    copiesWhatsShown(h);
  });
  test("an end on a cell that maps to nothing, and a line-wise one: the rows and columns between", async () => {
    const { h, v } = await open();
    onText(h, "item two");
    await h.keys("v");
    onText(h, "• item one");
    expect(selected(h)).toBe("• item one with words\n• i");
    await h.keys("escape", "shift+v", "j");
    expect(selected(h)).toBe("• item one with words\n• item two");
    void v;
  });
});
