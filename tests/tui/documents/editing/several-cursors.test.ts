// Several cursors (PNL-T4, design.md § Several cursors and § `ctrl+l`: SELECT): SELECT's `m` entries adding them;
// typing, its keys and the moves at each; the clipboard by line; one undo step; cursors meeting; a move to one place
// and `escape` leaving one; the find box's `ctrl+l`; the chip; the others drawn.

import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { addCursors, cursorCount, cursorsOf } from "../../../../src/tui/documents/editing/cursors.ts";
import { placeAt } from "../../../../src/tui/documents/editing/editing.ts";
import { type Harness, harness, makeSandbox, makeVault, statusRow } from "../../../tui-harness.ts";

makeSandbox();

const NOTE = ["# N", "", "draft one", "second draft two", "the draft three", "last line", ""].join("\n");

/** `n.md` open in SOURCE view (or rendered), typing when asked. */
async function note(typing = true, text = NOTE, source = true): Promise<Harness> {
  const root = makeVault();
  writeFileSync(join(root, "n.md"), text);
  const h = await harness({
    root,
    open: "n.md",
    width: 100,
    height: 24,
    config: (c) => {
      c.render.notes = !source;
    },
  });
  if (typing) await h.keys("i");
  return h;
}

/** The cursor onto the source offset of `text`'s first character (its `nth` one). */
function at(h: Harness, text: string, nth = 0): void {
  const v = h.app.view!;
  let i = -1;
  for (let k = 0; k <= nth; k++) i = v.buf.source.indexOf(text, i + 1);
  if (i < 0) throw new Error(`no ${text}`);
  const starts = v.buf.lineStarts();
  const line = starts.findLastIndex((s) => s <= i);
  const row = h.app.currentLayout(v).lines.findIndex((l) => l.src === line + 1);
  h.app.moveCursor(v, { row, col: i - starts[line]! });
}

const text = (h: Harness) => h.app.view!.buf.source;
const count = (h: Harness) => cursorCount(h.app.view);
const chip = (h: Harness) => statusRow(h.frame());

/** Three cursors on the three "draft"s, by `ctrl+l m n n n` from EDIT, then `escape`: typing, the panel closed. */
async function threeDrafts(): Promise<Harness> {
  const h = await note();
  at(h, "draft");
  await h.keys("ctrl+l", "m", "n", "n", "n");
  expect(count(h)).toBe(3);
  await h.keys("escape");
  expect([h.app.input.panel.active, !!h.app.view!.insert]).toEqual([false, true]);
  return h;
}

describe("adding cursors: SELECT's m", () => {
  test("m n with nothing selected takes the word; again, the next match, selected; the chip says how many", async () => {
    const h = await note();
    at(h, "draft");
    await h.keys("ctrl+l", "m", "n");
    expect([count(h), h.app.views.selectionText(h.app.view!)]).toEqual([1, "draft"]);
    await h.keys("n");
    expect(count(h)).toBe(2);
    expect(chip(h)).toContain("SELECT · 2 cursors");
    // The panel stays open in m, and the others are drawn: the second "draft" as selected.
    expect(h.app.input.panel.level).toEqual(["m"]);
    await h.keys("n");
    expect(chip(h)).toContain("SELECT · 3 cursors");
    // Every match taken: n says so, and adds none.
    await h.keys("n");
    expect(count(h)).toBe(3);
  });

  test("typing at the three replaces each, and one undo takes it all back (the terminal check's case)", async () => {
    const h = await threeDrafts();
    expect(chip(h)).toContain(" 3 cursors ");
    await h.keys("p", "l", "a", "n");
    expect(text(h)).toBe(NOTE.replaceAll("draft", "plan"));
    await h.keys("ctrl+z");
    expect(text(h)).toBe(NOTE);
  });

  test("m shift+n adds the previous match, round the note's start", async () => {
    const h = await note();
    at(h, "draft", 1);
    await h.keys("ctrl+l", "m", "n", "shift+n", "escape", "X");
    expect(text(h)).toBe(NOTE.replace("draft one", "X one").replace("draft two", "X two"));
  });

  test("m j skips the last match added for the next; m u removes the last cursor", async () => {
    const h = await note();
    at(h, "draft");
    await h.keys("ctrl+l", "m", "n", "n", "j");
    expect(count(h)).toBe(2);
    await h.keys("escape", "X");
    expect(text(h)).toBe(NOTE.replace("draft one", "X one").replace("the draft", "the X"));
    const g = await note();
    at(g, "draft");
    await g.keys("ctrl+l", "m", "n", "n", "n", "u");
    expect(count(g)).toBe(2);
    await g.keys("u", "u");
    expect(count(g)).toBe(1);
  });

  test("m down adds plain cursors on the rows below, at the column; typing at three undone in one step", async () => {
    const h = await note();
    at(h, "draft one");
    await h.keys("ctrl+l", "m", "down", "down");
    expect(count(h)).toBe(3);
    // Here the arrows don't extend: nothing is selected.
    expect(h.app.view!.sel).toBeNull();
    await h.keys("escape", "a", "b");
    expect(text(h)).toBe(
      NOTE.replace("draft one", "abdraft one").replace("second", "absecond").replace("the", "abthe"),
    );
    await h.keys("ctrl+z");
    expect([text(h), count(h)]).toEqual([NOTE, 1]);
  });

  test("ctrl+l l l l m r: a cursor at the end of each row, the panel left, typing there", async () => {
    const h = await note();
    at(h, "draft one");
    await h.keys("ctrl+l", "l", "l", "l", "m", "r");
    expect([count(h), h.app.input.panel.active, !!h.app.view!.insert]).toEqual([3, false, true]);
    await h.keys(";");
    expect(text(h)).toBe(NOTE.replace("one", "one;").replace("two", "two;").replace("three", "three;"));
  });

  test("m * from READ: a cursor on every match of the cursor's word, into EDIT, typing replacing them", async () => {
    const h = await note(false);
    at(h, "draft", 2);
    await h.keys("ctrl+l", "m", "*");
    expect([count(h), !!h.app.view!.insert, h.app.input.panel.active]).toEqual([3, true, false]);
    await h.keys("Z");
    expect(text(h)).toBe(NOTE.replaceAll("draft", "Z"));
  });

  test("ctrl+f f draft enter, ctrl+l m f, then typing replaces every match", async () => {
    const h = await note();
    at(h, "last");
    await h.keys("ctrl+f", "f", ..."draft", "enter");
    await h.keys("ctrl+l", "m", "f");
    expect([count(h), !!h.app.view!.insert]).toEqual([3, true]);
    await h.keys("o", "k");
    expect(text(h)).toBe(NOTE.replaceAll("draft", "ok"));
  });

  test("the find box's ctrl+l: a cursor on every match, the box closed (PNL-D31)", async () => {
    const h = await note(false);
    await h.keys("ctrl+f", "f", ..."draft", "ctrl+l");
    expect([h.app.overlay, count(h), !!h.app.view!.insert]).toEqual([null, 3, true]);
    await h.keys("Q");
    expect(text(h)).toBe(NOTE.replaceAll("draft", "Q"));
  });

  test("in RENDER, m switches to SOURCE view, the selection kept", async () => {
    const h = await note(false, NOTE, false);
    expect(h.app.view!.source).toBeFalsy();
    at(h, "draft");
    await h.keys("ctrl+l", "m", "n", "n");
    expect([!!h.app.view!.source, count(h)]).toEqual([true, 2]);
  });
});

describe("at each cursor", () => {
  test("moves and their shift forms; SELECT's moves extend at each", async () => {
    const h = await threeDrafts();
    await h.keys("right", "shift+right", "shift+right");
    // From each draft's end, the two characters after it selected: " o", " t", " t".
    await h.keys("-");
    // typos: off
    expect(text(h)).toBe("# N\n\ndraft-ne\nsecond draft-wo\nthe draft-hree\nlast line\n");
    // typos: on
    const g = await note();
    at(g, "draft");
    await g.keys("ctrl+l", "m", "down", "down", "escape", "ctrl+l", "right", "right", "escape", "#");
    expect(text(g)).toBe("# N\n\n#aft one\n#cond draft two\n#e draft three\nlast line\n");
  });

  test("SELECT's t at each: toggling the case of every match, one undo step", async () => {
    const h = await note();
    at(h, "draft");
    await h.keys("ctrl+l", "m", "n", "n", "n", "t", "u");
    expect(text(h)).toBe(NOTE.replaceAll("draft", "DRAFT"));
    await h.keys("escape", "ctrl+z");
    expect(text(h)).toBe(NOTE);
  });

  test("t b reads its marks once, then changes the pair at each", async () => {
    const h = await note(true, "(ab) x (ab)\n");
    at(h, "ab");
    await h.keys("ctrl+l", "m", "n", "n", "t", "b", "(", "[");
    expect(text(h)).toBe("[ab] x [ab]\n");
  });

  test("copy puts each cursor's text on its own line", async () => {
    const h = await threeDrafts();
    await h.keys("ctrl+c");
    expect(h.copied.at(-1)).toBe("draft\ndraft\ndraft");
  });

  test("paste: one line at each when the counts match, else the whole at each", async () => {
    const h = await threeDrafts();
    h.app.pasteText = async () => ({ text: "1\n2\n3\n", linewise: false });
    await h.keys("ctrl+v");
    expect(text(h)).toBe("# N\n\n1 one\nsecond 2 two\nthe 3 three\nlast line\n");
    await h.keys("ctrl+z");
    expect(text(h)).toBe(NOTE);
    const g = await threeDrafts();
    g.app.pasteText = async () => ({ text: "x\ny", linewise: false });
    await g.keys("ctrl+v");
    expect(text(g)).toBe(NOTE.replaceAll("draft", "x\ny"));
    // A bracketed paste the same.
    const p = await threeDrafts();
    await p.app.input.paste("a\nb\nc");
    expect(text(p)).toBe("# N\n\na one\nsecond b two\nthe c three\nlast line\n");
  });

  test("cursors that meet become one", async () => {
    const h = await note();
    at(h, "draft one");
    await h.keys("ctrl+l", "m", "down", "down", "escape");
    expect(count(h)).toBe(3);
    // Lines 3, 4 and 5 go up a row each, till the note's first line stops them.
    await h.keys("up", "up", "up");
    expect(count(h)).toBe(2);
    await h.keys("up");
    expect(count(h)).toBe(1);
  });
});

describe("back to one", () => {
  test("escape outside the panel leaves the first, its selection kept; a second drops it", async () => {
    const h = await threeDrafts();
    await h.keys("escape");
    const v = h.app.view!;
    expect([count(h), h.app.views.selectionText(v), !!v.insert]).toEqual([1, "draft", true]);
    expect(v.cur.row).toBe(h.app.currentLayout(v).lines.findIndex((l) => l.src === 3));
    await h.keys("escape");
    expect([v.sel, !!v.insert]).toEqual([null, true]);
  });

  test("a move to one place leaves one: the note's top, a click, an undo", async () => {
    const h = await note(false);
    at(h, "draft");
    await h.keys("ctrl+l", "m", "n", "n", "escape");
    expect(count(h)).toBe(2);
    await h.keys("ctrl+home");
    expect(count(h)).toBe(1);
    await h.keys("escape", "escape");
    at(h, "draft");
    await h.keys("ctrl+l", "m", "n", "n", "escape");
    expect(count(h)).toBe(2);
    h.app.moveCursor(h.app.view!, { row: 0, col: 0 }); // as a click moves it
    await h.keys("right");
    expect(count(h)).toBe(1);
  });

  test("leaving SOURCE view leaves one", async () => {
    const h = await threeDrafts();
    await h.app.run("view.source");
    await h.keys("x");
    expect(count(h)).toBe(1);
  });
});

describe("drawn", () => {
  test("the other cursors' selections are drawn as selected", async () => {
    const h = await note();
    at(h, "draft");
    await h.keys("ctrl+l", "m", "n", "n");
    const c = h.canvas();
    const sel = h.app.theme.roles.selection.bg ?? null;
    // The first, where you started: the window shows the last added.
    const y = [...Array(c.height).keys()].find((r) => c.line(r).includes("draft one"))!;
    const x = c.line(y).indexOf("draft");
    expect(c.styles[y]![x]!.bg).toBe(sel);
    expect(c.styles[y]![x + 4]!.bg).toBe(sel);
    expect(c.styles[y]![x + 5]!.bg).not.toBe(sel);
  });
});

describe("fixed after review", () => {
  test("a cut at two cursors on one line cuts it once, the next line kept, copied once", async () => {
    const h = await note(true, "draft draft\nkeep\n");
    at(h, "draft");
    await h.keys("ctrl+l", "m", "n", "n", "escape", "right", "ctrl+x");
    expect([text(h), h.copied.at(-1)]).toEqual(["keep\n", "draft draft\n"]);
  });

  test("rows selected at each in READ are their lines whole: copied as three lines", async () => {
    const h = await note(false, "one\ntwo\nthree\n");
    at(h, "one");
    await h.keys("ctrl+l", "m", "down", "down", "backspace", "l", "c");
    expect(h.copied.at(-1)).toBe("one\ntwo\nthree\n");
  });

  test("ctrl+backspace at each stops where each one's typing started", async () => {
    const h = await note(true, "abcdefgh\nabcdefgh\nabcdefgh\n");
    at(h, "defgh");
    await h.keys("ctrl+l", "m", "down", "down", "escape", "X");
    expect(text(h)).toBe("abcXdefgh\nabcXdefgh\nabcXdefgh\n");
    await h.keys("ctrl+backspace");
    expect(text(h)).toBe("abcdefgh\nabcdefgh\nabcdefgh\n");
  });

  test("ctrl+n opens no completion with several cursors", async () => {
    const h = await note(true, "alpha\nbeta\ngamma\n");
    at(h, "alpha");
    await h.keys("ctrl+l", "m", "down", "down", "escape", "ctrl+n");
    expect([h.app.completion, count(h)]).toEqual([null, 3]);
  });

  test("a move to one place leaves one even when the cursor shown is there already", async () => {
    const h = await note(false, "one\ntwo\nthree\n");
    at(h, "three");
    await h.keys("ctrl+l", "m", "up", "up", "escape");
    expect(count(h)).toBe(3);
    await h.keys("ctrl+home");
    expect(count(h)).toBe(1);
  });

  test("m down lands at the column the cursor shows at, as drawn", async () => {
    const h = await note(true, "界a\nabcd\n");
    placeAt(h.app, h.app.view!, 1, true); // before a, two columns in
    await h.keys("ctrl+l", "m", "down", "escape", "X");
    expect(text(h)).toBe("界Xa\nabXcd\n");
    // In READ, a selection's cursor is on its last character: "one" shows at its e, column 2.
    const g = await note(false, "one in one rest\nabcdefghijk\n");
    at(g, "one");
    await g.keys("ctrl+l", "m", "n", "down");
    expect(cursorsOf(g.app, g.app.view!).map((c) => c.at)).toContain("one in one rest\nab".length);
  });

  test("a cursor an edit at another takes the place of acts there once: alt+delete over the next", async () => {
    const h = await note(true, "xab cd ef\n");
    placeAt(h.app, h.app.view!, 1, true);
    addCursors(h.app, h.app.view!, [{ at: 2, anchor: null }]);
    expect(count(h)).toBe(2);
    await h.keys("alt+delete");
    expect(text(h)).toBe("x cd ef\n");
  });

  test("another window's edit leaves one at once, the chip saying so before any key", async () => {
    const h = await threeDrafts();
    h.app.view!.buf.edit(0, 0, "Z");
    expect(count(h)).toBe(1);
    expect(chip(h)).not.toContain("cursors");
  });

  test("a word of letters past the basic plane is taken and found", async () => {
    const h = await note(true, "𐐀𐐁 x 𐐀𐐁\n");
    at(h, "𐐀𐐁");
    await h.keys("ctrl+l", "m", "n");
    expect(h.app.views.selectionText(h.app.view!)).toBe("𐐀𐐁");
    await h.keys("n", "escape", "Q");
    expect(text(h)).toBe("Q x Q\n");
  });
});
