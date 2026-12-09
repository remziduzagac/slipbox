import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { TextCanvas } from "../../../../src/tui/shell/terminal/canvas.ts";
import { makeSandbox, makeVault, harness, rowText, rowStarting } from "../../../tui-harness.ts";

// The model harness applies the file-local timeout and sandbox policy.
makeSandbox();

describe("cursor movement", () => {
  test("the arrows; up and down keep the goal column", async () => {
    const h = await harness({ open: "samples/scratch/wrap-probe.md" });
    await h.keys("down", "down", "end");
    const long = h.app.view!.cur.col;
    expect(long).toBeGreaterThan(20);
    await h.keys("down");
    expect(h.app.view!.cur.col).toBe(0); // a blank row
    await h.keys("up");
    expect(h.app.view!.cur.col).toBe(long); // back to the goal column
    await h.keys("left", "left");
    expect(h.app.view!.cur.col).toBe(long - 2);
    await h.keys("right", "right");
    expect(h.app.view!.cur.col).toBe(long);
  });
  test("row start and end: home and end, ctrl+left and ctrl+right", async () => {
    const h = await harness({ open: "samples/scratch/wrap-probe.md" });
    await h.keys("down", "down", "end");
    const end = h.app.view!.cur.col;
    for (const k of ["ctrl+left", "home"]) {
      await h.keys("end", k);
      expect(h.app.view!.cur.col).toBe(0);
    }
    for (const k of ["ctrl+right", "end"]) {
      await h.keys("ctrl+left", k);
      expect(h.app.view!.cur.col).toBe(end);
    }
  });
  test("alt+arrows move by word, alt+right to a word's end with a Mac keyboard (PNL-D15); ctrl+arrows to the row's ends (KEY-D6)", async () => {
    for (const [keyboard, cols] of [
      ["pc", [5, 11, 14]], // "links", "to", "the"
      ["mac", [3, 9, 12]], // the ends of "Beta", "links", "to"
    ] as const) {
      const g = await harness({ open: "notes/beta.md", config: (c) => (c.input.keyboard = keyboard) });
      g.app.moveCursor(g.app.view!, { row: rowStarting(g, "Beta links"), col: 0 });
      const went: number[] = [];
      for (const _ of cols) {
        await g.keys("alt+right");
        went.push(g.app.view!.cur.col);
      }
      expect([keyboard, went]).toEqual([keyboard, [...cols]]);
    }
    const h = await harness({ open: "notes/beta.md", config: (c) => (c.input.keyboard = "pc") });
    const row = rowStarting(h, "Beta links");
    h.app.moveCursor(h.app.view!, { row, col: 11 });
    await h.keys("ctrl+right");
    expect(h.app.view!.cur.col).toBe(rowText(h).trimEnd().length - 1); // the row's end
    await h.keys("ctrl+left");
    expect(h.app.view!.cur.col).toBe(0);
    await h.keys("alt+right", "alt+left");
    expect(h.app.view!.cur.col).toBe(0);
    await h.keys("alt+left");
    expect(h.app.view!.cur.row).toBeLessThan(row);
  });
  test("ctrl+home and ctrl+end, the note's top and bottom", async () => {
    const h = await harness({ open: "samples/handbook/operations-handbook.md" });
    await h.keys("ctrl+end");
    const last = h.app.currentLayout(h.app.view!).lines.length - 1;
    expect(h.app.view!.cur.row).toBe(last);
    expect(h.app.view!.top).toBeGreaterThan(0);
    await h.keys("ctrl+home");
    expect(h.app.view!.cur.row).toBe(0);
    await h.keys("ctrl+end");
    expect(h.app.view!.cur.row).toBe(last);
    await h.keys("ctrl+home");
    expect(h.app.view!.cur.row).toBe(0);
  });
  test("READ's ctrl+end: the note's last character in either view, as typing's goes to its end; shift selects to it; a counted line jump keeps its line (PNL-D35)", async () => {
    const root = makeVault();
    writeFileSync(join(root, "e.md"), "# Top\n\nalpha beta gamma\n\nlast line\n");
    for (const view of ["render", "source"] as const) {
      const h = await harness({ root, open: "e.md" });
      const v = h.app.view!;
      if (view === "source") await h.keys("ctrl+k", "k");
      // `a` types after the cursor's character: after the note's last.
      await h.keys("ctrl+end", "a", "X", "escape");
      expect([view, v.buf.source]).toEqual([view, "# Top\n\nalpha beta gamma\n\nlast lineX\n"]);
      await h.keys("ctrl+z");
      await h.app.run("cursor.goto_line 3");
      await h.keys("shift+ctrl+end");
      expect([view, h.app.views.selectionText(v)]).toEqual([view, "alpha beta gamma\n\nlast line"]);
      // FIND's line jump with a count: that line's start, not the last character.
      await h.keys("escape", "ctrl+f", "3", "l", "escape", "a", "Y", "escape");
      expect([view, v.buf.source.split("\n")[2]]).toEqual([view, "aYlpha beta gamma"]);
    }
  });
  test("headings with ctrl+f g h and shift+h; paragraphs with alt+up alt+down; ctrl+up ctrl+down the note's ends (KEY-D6)", async () => {
    const h = await harness({ open: "samples/handbook/operations-handbook.md" });
    const heads = () => h.app.currentLayout(h.app.view!).headings.map((x) => x.line);
    await h.keys("ctrl+f", "g", "h", "escape");
    expect(heads()).toContain(h.app.view!.cur.row);
    const first = h.app.view!.cur.row;
    await h.keys("ctrl+f", "g", "h", "escape");
    expect(h.app.view!.cur.row).toBeGreaterThan(first);
    await h.keys("ctrl+f", "g", "shift+h", "escape");
    expect(h.app.view!.cur.row).toBe(first);
    await h.keys("alt+down");
    expect(rowText(h).trim()).toBe("");
    const p = h.app.view!.cur.row;
    await h.keys("ctrl+home", "ctrl+f", "g", "h", "escape", "alt+down");
    expect(h.app.view!.cur.row).toBe(p); // alt+down: to the paragraph's end
    await h.keys("alt+down");
    expect(h.app.view!.cur.row).toBeGreaterThan(p);
    await h.keys("alt+up", "alt+up");
    expect(h.app.view!.cur.row).toBeLessThan(p);
    const last = h.app.currentLayout(h.app.view!).lines.length - 1;
    await h.keys("ctrl+down");
    expect(h.app.view!.cur.row).toBe(last);
    await h.keys("ctrl+up");
    expect(h.app.view!.cur.row).toBe(0);
  });
  test("alt+pagedown alt+pageup pagedown pageup move cursor and view together; scrolloff holds", async () => {
    const h = await harness({ open: "samples/handbook/operations-handbook.md", height: 30 });
    await h.keys("alt+pagedown");
    const v = h.app.view!;
    expect(v.top).toBeGreaterThan(0);
    expect(v.cur.row).toBeGreaterThanOrEqual(v.top + 3);
    await h.keys("pagedown", "pagedown", "pageup", "alt+pageup");
    expect(v.cur.row - v.top).toBeGreaterThanOrEqual(3);
  });
  test("alt+right and alt+left at the note's ends: on the last word to its end, there it stays; in the first word to its start", async () => {
    for (const keyboard of ["pc", "mac"] as const) {
      const root = makeVault();
      writeFileSync(join(root, "w.md"), "one two\nthree four\n");
      const h = await harness({ root, open: "w.md", config: (c) => (c.input.keyboard = keyboard) });
      await h.keys("ctrl+k", "k");
      const v = h.app.view!;
      const from = async (row: number, col: number, key: string) => {
        h.app.moveCursor(v, { row, col });
        await h.keys(key);
        return [v.cur.row, v.cur.col];
      };
      expect([keyboard, await from(1, 6, "alt+right")]).toEqual([keyboard, [1, 9]]); // no next word: the last one's end
      expect([keyboard, await from(1, 9, "alt+right")]).toEqual([keyboard, [1, 9]]); // nothing after: stays
      expect([keyboard, await from(0, 2, "alt+left")]).toEqual([keyboard, [0, 0]]);
      expect([keyboard, await from(0, 0, "alt+left")]).toEqual([keyboard, [0, 0]]);
      // In a word: a PC keyboard's goes to the next word's start, a Mac's to this word's end.
      expect([keyboard, await from(0, 0, "alt+right")]).toEqual([keyboard, keyboard === "pc" ? [0, 4] : [0, 2]]);
    }
  });
  test("wide characters are one stop", async () => {
    const h = await harness({ open: "cjk/日本語.md" });
    const row = rowStarting(h, "alpha");
    h.app.moveCursor(h.app.view!, { row, col: 0 });
    await h.keys("alt+right");
    const col = h.app.view!.cur.col;
    expect(col).toBe(6);
    await h.keys("right");
    expect(h.app.view!.cur.col).toBe(col + 2);
  });
  test("mouse click moves the cursor; the wheel scrolls the view", async () => {
    const h = await harness({ open: "samples/handbook/operations-handbook.md" });
    const pane = h.app.geometry!.panes[0]!;
    h.app.mouse.handle({ type: "down", x: pane.textX + 3, y: pane.y + 5, button: 0 });
    h.app.mouse.handle({ type: "up", x: pane.textX + 3, y: pane.y + 5, button: 0 });
    expect(h.app.view!.cur.row).toBe(5);
    h.app.mouse.handle({
      type: "scroll",
      x: pane.x + 5,
      y: pane.y + 2,
      button: 0,
      scroll: { direction: "down", delta: 1 },
    });
    expect(h.app.view!.top).toBe(3);
  });
});

test("a relayout while typing at a line's end — a resize, the problems bar appearing — keeps the cursor after it", async () => {
  const root = makeVault();
  writeFileSync(join(root, "a.ts"), "const a = 1;\n");
  const h = await harness({ root, open: "a.ts" });
  await h.keys("end", "a", "x");
  h.app.draw(new TextCanvas(100, 30)); // the terminal narrowed: laid out again
  await h.keys("y");
  expect(h.app.view!.buf.source).toBe("const a = 1;xy\n"); // not "1;yx"
});
