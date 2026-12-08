// The read view's cursor on a character (KEY-D14): `i` and `a` open the lens on the character under it, a resize and a
// reload keep it there, and coming back from the lens puts it on the character the lens's cursor was on.

import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_CONFIG } from "../../../../src/core/application/config/config.ts";
import { stringWidth } from "../../../../src/core/foundation/text/width.ts";
import { placeOfCell } from "../../../../src/core/rendering/layout/places.ts";
import { offsetOf } from "../../../../src/tui/documents/editing/editing.ts";
import { TextCanvas } from "../../../../src/tui/shell/terminal/canvas.ts";
import { type Harness, harness, lineText, makeSandbox, makeVault } from "../../../tui-harness.ts";

makeSandbox();

const NOTE = [
  "---",
  "title: Front matter value",
  "---",
  "",
  "# A *heading* here",
  "",
  "Para with **bold** and `code x` text.",
  "",
  "- item one",
  "- [ ] task two",
  "",
  "> quote text",
  "",
  "| Col A | Col B |",
  "| --- | --- |",
  "| cell | a much longer cell that wraps across its rows here |",
  "",
  "See [link text](http://example.com/path) and [[Some note|alias]].",
  "",
  "```js",
  "const x = 1;",
  "```",
  "",
  "A note[^1].",
  "",
  "[^1]: The footnote text.",
  "",
].join("\n");

/** slipbox on the note at `width`, editing in the lens as it does by default. */
const open = async (note = NOTE, width = 60) => {
  const root = makeVault();
  writeFileSync(join(root, "n.md"), note);
  const h = await harness({
    root,
    open: "n.md",
    width,
    height: 40,
    config: (c) => (c.editor.edit_in = DEFAULT_CONFIG.editor.edit_in),
  });
  return { h, v: h.app.view!, file: join(root, "n.md") };
};
/** The read view's cursor put on the first cell drawing `text`. */
const onText = (h: Harness, text: string) => {
  const v = h.app.view!;
  const rows = h.app.currentLayout(v).lines.map(lineText);
  const row = rows.findIndex((t) => t.includes(text));
  expect(row).toBeGreaterThanOrEqual(0);
  h.app.moveCursor(v, { row, col: stringWidth(rows[row]!.slice(0, rows[row]!.indexOf(text))) });
  h.frame();
};
/** The place of the read view's cursor's cell, as an offset into the file. */
const cursorOffset = (h: Harness) => {
  const v = h.app.view!;
  const p = placeOfCell(h.app.currentLayout(v).lines[v.cur.row], v.cur.col);
  if (!p) return -1;
  const starts = v.buf.lineStarts();
  return starts[p.line - 1]! + p.column;
};

describe("the read view's cursor on a character (KEY-D14)", () => {
  // Each drawn text and where it is written: the first character of the first after the second.
  const ON: [string, string][] = [
    ["Front matter", "title: Front"],
    ["heading", "*heading"],
    ["bold", "**bold"],
    ["code x", "`code"],
    ["item one", "- item"],
    ["task two", "] task"],
    ["quote text", "> quote"],
    ["wraps", "that wraps"],
    ["link text", "[link"],
    ["alias", "|alias"],
    ["const x", "```js\n"],
    ["footnote", "The footnote"],
  ];
  const at = (drawn: string, after: string) => NOTE.indexOf(drawn, NOTE.indexOf(after));
  test("i and a open the lens typing before the character (i) or after it (a), on each kind of text", async () => {
    for (const key of ["i", "a"])
      for (const [drawn, after] of ON) {
        const { h, v } = await open();
        onText(h, drawn);
        expect(cursorOffset(h)).toBe(at(drawn, after));
        await h.keys(key);
        expect([drawn, key, v.live, v.insert ?? false]).toEqual([drawn, key, true, true]);
        const want = at(drawn, after) + (key === "a" ? 1 : 0);
        expect([drawn, key, offsetOf(h.app, v)]).toEqual([drawn, key, want]);
      }
  });
  test("one press types before the character (i) or after it (a)", async () => {
    for (const [key, want] of [
      ["i", "Para with **Zbold**"],
      ["a", "Para with **bZold**"],
    ] as const) {
      const { h, v } = await open();
      onText(h, "bold");
      await h.keys(key, "Z", "escape");
      expect(v.buf.source).toContain(want);
    }
  });
  test("where the cursor's cell maps to nothing (a bullet), i opens the lens on its line, as before", async () => {
    const { h, v } = await open();
    onText(h, "• item");
    expect(cursorOffset(h)).toBe(-1);
    await h.keys("i");
    expect(v.live).toBe(true);
    const line = NOTE.slice(0, offsetOf(h.app, v)).split("\n").length;
    expect(NOTE.split("\n")[line - 1]).toBe("- item one");
  });
  test("a resize keeps the cursor on its character, and back", async () => {
    const words = Array.from({ length: 40 }, (_, i) => `word${i}`).join(" ");
    const note = `# Title\n\n${words} target ${words}\n`;
    const { h } = await open(note, 100);
    onText(h, "target");
    const want = note.indexOf("target");
    for (const width of [50, 31, 100]) {
      h.app.draw(new TextCanvas(width, 40));
      expect([width, cursorOffset(h)]).toEqual([width, want]);
    }
  });
  test("a reload keeps it on its character: lines added above its heading, its paragraph re-wrapped before it", async () => {
    const note =
      "# Title\n\nSome words to start the paragraph with here.\nand its second line with the target in it.\n";
    const { h, file } = await open(note, 60);
    onText(h, "target");
    expect(cursorOffset(h)).toBe(note.indexOf("target"));
    const changed = `# Inserted\n\nA new paragraph.\n\n${note.replace("with here.", "with here, and many more words than it had.")}`;
    writeFileSync(file, changed);
    h.app.watch.applyChanges({ changes: [{ rel: "n.md", kind: "changed", isNote: true }], rescan: false });
    h.frame();
    expect(h.app.view!.buf.source).toBe(changed);
    expect(cursorOffset(h)).toBe(changed.indexOf("target"));
  });
  /** The file changed on disk to `changed`, as the watcher reports it. */
  const reload = (h: Harness, file: string, changed: string) => {
    writeFileSync(file, changed);
    h.app.watch.applyChanges({ changes: [{ rel: "n.md", kind: "changed", isNote: true }], rescan: false });
    h.frame();
    expect(h.app.view!.buf.source).toBe(changed);
  };
  test("a reload with no heading: a line added at the top, the cursor still on its word", async () => {
    // Line 10 holds the word; the odd lines are blank, each line of text a paragraph.
    const note = `${Array.from({ length: 20 }, (_, i) => (i % 2 ? `Line ${i + 1} holds word${i + 1} and more.` : "")).join("\n")}\n`;
    expect(note.split("\n")[9]).toContain("word10");
    const { h, file } = await open(note, 60);
    onText(h, "word10");
    expect(cursorOffset(h)).toBe(note.indexOf("word10"));
    const changed = `Added at the top.\n${note}`;
    reload(h, file, changed);
    expect(cursorOffset(h)).toBe(changed.indexOf("word10"));
  });
  test("a reload changing lines on both sides of the cursor: its place counted from the heading above it", async () => {
    // Two lines added above the heading, two taken out below the cursor: the change takes in the cursor's line, whose
    // text is the same, two lines down with its heading.
    const note = "# Title\n\nFirst para with target in it.\n\nSecond para.\n\nThird para.\n";
    const { h, file } = await open(note, 60);
    onText(h, "target");
    const changed = "Top one.\n\n# Title\n\nFirst para with target in it.\n\nThird para.\n";
    reload(h, file, changed);
    expect(cursorOffset(h)).toBe(changed.indexOf("target"));
  });
  test("a records table's label points at nothing: a resize keeps the cursor in its record, and i opens its line", async () => {
    const rec = (i: number) => `| rec${i} | some words here and there value${i} | owner${i} |`;
    const note = `# T\n\n| Name | Description of the thing | Owner of it |\n| --- | --- | --- |\n${[0, 1, 2, 3, 4].map(rec).join("\n")}\n`;
    const { h, v } = await open(note, 30);
    const record = note.split("\n").indexOf(rec(3)) + 1;
    // One record a block of label and value rows: record 3's Owner label, beside its value.
    const row = h.app.currentLayout(v).lines.findIndex((l) => lineText(l).includes("owner3"));
    expect(lineText(h.app.currentLayout(v).lines[row]!)).toMatch(/^Owner/);
    h.app.moveCursor(v, { row, col: 0 });
    h.frame();
    expect(cursorOffset(h)).toBe(-1);
    // Put back by its row and column: on its own record's rows.
    for (const width of [26, 34, 30]) {
      h.app.draw(new TextCanvas(width, 40));
      expect([width, h.app.currentLayout(v).lines[v.cur.row]!.src]).toEqual([width, record]);
    }
    await h.keys("i");
    expect(v.live).toBe(true);
    expect(note.slice(0, offsetOf(h.app, v)).split("\n").length).toBe(record);
  });
  test("ctrl+k opens SOURCE view on the character, and back on it", async () => {
    const { h, v } = await open();
    onText(h, "link text");
    await h.keys("ctrl+k", "k");
    expect(v.source).toBe(true);
    expect(offsetOf(h.app, v)).toBe(NOTE.indexOf("link text"));
    await h.keys("right", "right", "ctrl+k", "k");
    expect(v.source).toBe(false);
    expect(cursorOffset(h)).toBe(NOTE.indexOf("nk text"));
  });
  test("back from the lens, the read view's cursor is on the character the lens's was on", async () => {
    const { h, v } = await open();
    onText(h, "quote text");
    // Typing before the "t" of "ote", escape steps back onto the "o" (KEY-D19).
    await h.keys("i", "right", "right", "right", "escape");
    expect(v.live).toBe(false);
    expect(cursorOffset(h)).toBe(NOTE.indexOf("ote text"));
  });
});
