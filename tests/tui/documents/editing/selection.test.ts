import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Config } from "../../../../src/core/application/config/config.ts";
import { makeSandbox, makeVault, harness, statusRow, rowStarting } from "../../../tui-harness.ts";

// The model harness applies the file-local timeout and sandbox policy.
makeSandbox();

describe("selection", () => {
  test("shift+arrows extend; ctrl+c copies a selection, or with none the row (KEY-D6)", async () => {
    const h = await harness({ open: "notes/alpha.md" });
    h.app.moveCursor(h.app.view!, { row: rowStarting(h, "Back to"), col: 0 });
    await h.keys("ctrl+c");
    expect(h.copied).toEqual(["Back to index and on to beta."]);
    for (let i = 0; i < 6; i++) await h.keys("shift+right");
    await h.keys("ctrl+c");
    expect(h.copied.at(-1)).toBe("Back to");
    await h.keys("right");
    expect(h.app.view!.sel).toBeNull();
    await h.keys("ctrl+c");
    expect(h.copied.at(-1)).toBe("Back to index and on to beta.");
  });
  test("shift+alt by word, shift+end and shift+ctrl+right to the row end", async () => {
    const h = await harness({ open: "notes/alpha.md" });
    h.app.moveCursor(h.app.view!, { row: rowStarting(h, "Back to"), col: 0 });
    await h.keys("shift+alt+right", "ctrl+c");
    expect(h.copied.at(-1)).toBe("Back t");
    await h.keys("escape", "ctrl+left", "shift+end", "ctrl+c");
    expect(h.copied.at(-1)).toBe("Back to index and on to beta.");
    await h.keys("escape", "ctrl+left", "shift+ctrl+right", "ctrl+c");
    expect(h.copied.at(-1)).toBe("Back to index and on to beta.");
  });
  test("SOURCE · READ: alt+shift+end / home go to the note's ends selecting, as ctrl+shift+end / home", async () => {
    const root = makeVault();
    writeFileSync(join(root, "s.md"), "# Top\n\nalpha beta gamma\n\nlast line\n");
    const h = await harness({ root, open: "s.md" });
    const v = h.app.view!;
    await h.keys("ctrl+k", "k");
    expect([v.source, !!v.insert]).toEqual([true, false]);
    for (const [ctrl, alt, text] of [
      // From where the cursor was, not from where it goes (the last line's place found first moved it).
      ["ctrl+shift+end", "alt+shift+end", "beta gamma\n\nlast line"], // to the note's last character (PNL-D35)
      ["ctrl+shift+home", "alt+shift+home", "# Top\n\nalpha b"],
    ]) {
      await h.app.run("cursor.goto_line 3");
      await h.keys("alt+right", ctrl!);
      const want = [{ ...v.cur }, v.visual, h.app.views.selectionText(v)];
      expect([v.cur.row, h.app.views.selectionText(v)]).toEqual([ctrl === "ctrl+shift+end" ? 4 : 0, text!]);
      await h.keys("escape");
      await h.app.run("cursor.goto_line 3");
      await h.keys("alt+right", alt!);
      expect([alt, { ...v.cur }, v.visual, h.app.views.selectionText(v)]).toEqual([alt, ...want]);
      await h.keys("escape");
    }
  });
  test("READ, either view: a page, a bracket's match and a change list step let a selection go, as typing's moves (PNL-T6)", async () => {
    const root = makeVault();
    const lines = Array.from({ length: 60 }, (_, i) => `line ${i} (words) here`);
    writeFileSync(join(root, "s.md"), `${lines.join("\n")}\n`);
    for (const view of ["render", "source"] as const) {
      const h = await harness({ root, open: "s.md", width: 60, height: 20 });
      const v = h.app.view!;
      if (view === "source") await h.keys("ctrl+k", "k");
      // A change for the change list to step back to: typed and undone leaves the note as it was, the change kept.
      await h.keys("ctrl+end", "i", "x", "escape", "ctrl+z");
      const kept: string[] = [];
      for (const move of [
        ["pagedown"],
        ["pageup"],
        ["alt+pagedown"],
        ["alt+pageup"],
        ["ctrl+\\"],
        ["ctrl+shift+\\"],
        ["ctrl+f", "v", "c", "escape"],
      ]) {
        h.app.moveCursor(v, { row: 3, col: 7 }); // on the "(" of "(words)"
        await h.keys("shift+right");
        expect(v.sel).not.toBeNull();
        await h.keys(...move);
        if (v.sel) kept.push(move.join(" "));
      }
      expect([view, kept]).toEqual([view, []]);
      // With shift, a page selects on.
      h.app.moveCursor(v, { row: 3, col: 7 });
      await h.keys("shift+right", "shift+pagedown");
      expect(v.sel).not.toBeNull();
    }
  });
  test("a shift selection while typing, in SOURCE view or the lens: backspace and delete delete it, as a desktop editor's", async () => {
    const root = makeVault();
    writeFileSync(join(root, "s.md"), "alpha beta gamma\n");
    const h = await harness({ root, open: "s.md", config: (c) => (c.editor.edit_in = "live") });
    const v = h.app.view!;
    await h.keys("ctrl+k", "k", "alt+right", "i", "shift+right", "shift+right", "shift+right"); // "bet"
    await h.keys("delete");
    expect(v.buf.source).toBe("alpha a gamma\n");
    expect([v.visual ?? null, v.sel]).toEqual([null, null]);
    await h.keys("shift+left", "shift+left", "backspace"); // "a " before the cursor
    expect(v.buf.source).toBe("alpha gamma\n");
    // The lens: RENDER while typing opens it (KEY-D23), and a shift selection there deletes the same way.
    await h.keys("ctrl+k", "k", "home");
    expect([v.live, v.insert]).toEqual([true, true]);
    await h.keys("shift+right", "shift+right", "delete"); // "al"
    expect(v.buf.source).toBe("pha gamma\n");
    await h.keys("shift+right", "shift+right", "backspace"); // "ph"
    expect(v.buf.source).toBe("a gamma\n");
    expect(v.live).toBe(true);
    // In READ, a selection is a plain one: nothing to delete, and the note unchanged (KEY-D17).
    await h.keys("escape", "shift+right", "delete", "backspace");
    expect(v.buf.source).toBe("a gamma\n");
  });
  test("in SOURCE · READ a shift selection is typing's, as a drag's: ctrl+c copies it, editing keys type nothing, a move lets it go (PNL-D34)", async () => {
    const root = makeVault();
    writeFileSync(join(root, "s.md"), "alpha beta gamma delta\n");
    const h = await harness({ root, open: "s.md" });
    const v = h.app.view!;
    await h.keys("ctrl+k", "k", "alt+right", "shift+right", "shift+right"); // on "beta": b, e and t
    expect(v.sel).not.toBeNull();
    expect(statusRow(h.frame())).toContain("READ");
    expect(statusRow(h.frame())).not.toContain("VISUAL");
    await h.keys("d", "x", "c", "delete"); // READ types nothing (KEY-D17)
    expect(v.buf.source).toBe("alpha beta gamma delta\n");
    await h.keys("ctrl+c");
    expect(h.copied.at(-1)).toBe("bet");
    await h.keys("shift+right", "ctrl+c");
    expect(h.copied.at(-1)).toBe("beta");
    await h.keys("right");
    expect([v.visual, v.sel]).toEqual([null, null]);
    await h.keys("shift+right", "escape");
    expect([v.visual, v.sel]).toEqual([null, null]);
  });
  test("ctrl+l, ctrl+l l, s, c and esc do Visual mode's work (PNL-T6)", async () => {
    const h = await harness({ open: "notes/alpha.md" });
    const v = h.app.view!;
    h.app.moveCursor(v, { row: rowStarting(h, "Back to"), col: 0 });
    await h.keys("ctrl+l", "right", "right", "right");
    expect(statusRow(h.frame())).toContain("SELECT");
    await h.keys("s");
    expect(v.cur.col).toBe(0);
    await h.keys("c");
    expect(h.copied.at(-1)).toBe("Back");
    expect(statusRow(h.frame())).not.toContain("SELECT");
    await h.keys("escape");
    expect(v.sel).toBeNull();
    await h.keys("ctrl+l", "l", "up", "up", "c");
    expect(h.copied.at(-1)).toBe("▌ Section One\n\nBack to index and on to beta.");
    await h.keys("escape");
    expect(v.sel).toBeNull();
  });
  test("mouse drag selects and copies on release", async () => {
    const h = await harness({ open: "notes/alpha.md" });
    const pane = h.app.geometry!.panes[0]!;
    const row = rowStarting(h, "Back to");
    h.app.mouse.handle({ type: "down", x: pane.textX, y: pane.y + row, button: 0 });
    h.app.mouse.handle({ type: "drag", x: pane.textX + 6, y: pane.y + row, button: 0 });
    h.app.mouse.handle({ type: "up", x: pane.textX + 6, y: pane.y + row, button: 0 });
    expect(h.copied.at(-1)).toBe("Back to");
  });
  test("ctrl+l y p, y r (cursor row), y k (link under the cursor)", async () => {
    const h = await harness({ open: "notes/alpha.md" });
    await h.keys("ctrl+l", "y", "p");
    expect(h.copied.at(-1)).toEndWith("/notes/alpha.md");
    h.app.moveCursor(h.app.view!, { row: rowStarting(h, "Back to"), col: 0 });
    await h.keys("ctrl+l", "y", "r");
    expect(h.copied.at(-1)).toBe("notes/alpha.md:9");
    await h.keys("ctrl+f", "g", "k", "escape", "ctrl+l", "y", "k");
    expect(h.copied.at(-1)).toEndWith("/index.md");
  });
});

describe("review round 1", () => {
  test("a drag selection survives the re-layout its copy message causes", async () => {
    const h = await harness({ open: "samples/about-this-vault.md", width: 120, height: 30 });
    h.frame();
    const p = h.app.geometry!.panes[0]!;
    h.app.mouse.handle({ type: "down", x: p.textX + 2, y: p.y + 2, button: 0 });
    h.app.mouse.handle({ type: "drag", x: p.textX + 10, y: p.y + 8, button: 0 });
    h.app.mouse.handle({ type: "up", x: p.textX + 10, y: p.y + 8, button: 0 });
    const cur = { ...h.app.view!.cur };
    h.frame(); // the message line changes the pane's height
    expect(h.app.view!.cur).toEqual(cur);
    expect(h.copied.at(-1)!.length).toBeGreaterThan(10);
  }); // 29 harnesses
});

describe("review round 2", () => {
  test("a selection stays on the same source lines when the width changes", async () => {
    const h = await harness({
      open: "samples/handbook/operations-handbook.md",
      width: 140,
      height: 30,
      config: (c) => (c.ui.sidebar = false),
    });
    for (let i = 0; i < 12; i++) await h.keys("down");
    await h.keys("ctrl+l", "l", "down", "down", "escape");
    const lines = () => {
      const v = h.app.view!;
      const l = h.app.currentLayout(v);
      return [l.lines[v.sel!.anchor.row]!.src, l.lines[v.cur.row]!.src];
    };
    const before = lines();
    await h.keys("space", "e", "escape"); // the explorer takes width: the note re-wraps
    h.frame();
    // The same place (a blank line between paragraphs has no row, so the next one stands in),
    // never another paragraph as before.
    const after = lines();
    expect(Math.abs(after[0]! - before[0]!)).toBeLessThanOrEqual(1);
    expect(after[1]).toBe(before[1]);
  });
});

describe("review cycle 1 (TUI)", () => {
  const source = async (text: string, config?: (c: Config) => void, width = 100, height = 30) => {
    const root = makeVault();
    const file = join(root, "r.md");
    writeFileSync(file, text);
    const h = await harness({ root, open: "r.md", width, height, config });
    await h.keys("ctrl+k", "k");
    const v = h.app.view!;
    const at = (row: number, col: number) => h.app.moveCursor(v, { row, col });
    const ex = (cmd: string) => h.keys(":", ...[...cmd].map((ch) => (ch === " " ? "space" : ch)), "enter");
    return { h, v, at, ex, file, root };
  };
  test("'<,'> is the last selection's lines after it ends", async () => {
    const { h, v, at, ex } = await source("a\nb\nc\nd\n");
    at(1, 0);
    await h.keys("ctrl+l", "l", "down", "escape", "escape");
    await ex("'<,'>s/$/!/");
    expect(v.buf.source).toBe("a\nb!\nc!\nd\n");
  });
  test("'<,'> whose lines were deleted since is the line after them, as vim's marks: never the note's first", async () => {
    const { h, v, ex } = await source("x1\nx2\nx3\nx4\nx5\nx6\n");
    await h.keys("down", "down", "down", "ctrl+l", "l", "down", "escape", ":", "escape", "escape");
    expect(v.buf.visualMarks).toEqual([9, 12]);
    await h.keys("ctrl+home", "down", "i", "shift+down", "shift+down", "shift+down", "shift+down", "delete", "escape");
    expect(v.buf.source).toBe("x1\nx6\n");
    await ex("'<,'>s/x/y/");
    expect(v.buf.source).toBe("x1\ny6\n");
  });
  test("'<,'> moves with the text: lines added above the last selection, it still works on its lines", async () => {
    const { h, v, ex } = await source("one\ntwo\nfoo a\nfoo b\nfoo c\n");
    await h.keys("down", "down", "ctrl+l", "l", "down", "escape", "escape");
    await h.keys("ctrl+home", "shift+o", "n", "e", "w", "escape");
    await ex("'<,'>s/foo/BAR/");
    expect(v.buf.source).toBe("new\none\ntwo\nBAR a\nBAR b\nfoo c\n");
    await h.keys("ctrl+home", "i", "ctrl+x", "escape", "ctrl+z");
    await ex("'<,'>s/BAR/X/");
    expect(v.buf.source).toBe("new\none\ntwo\nX a\nX b\nfoo c\n");
    await h.keys("ctrl+home", "down", "down", "down", "shift+o", "X", "escape"); // a line opened above the first marked
    await ex("'<,'>s/X/Y/");
    expect(v.buf.source).toBe("new\none\ntwo\nX\nY a\nY b\nfoo c\n");
  });
});

describe("review cycle 5 (TUI journeys: a drag in source)", () => {
  test("a drag in SOURCE · READ is a selection, copied: editing keys type nothing, esc lets it go (PNL-D34)", async () => {
    const root = makeVault();
    writeFileSync(join(root, "d.md"), "alpha beta gamma\n");
    const h = await harness({ root, open: "d.md" });
    await h.keys("ctrl+k", "k");
    const pane = h.app.geometry!.panes[0]!;
    const y = pane.y + h.app.view!.cur.row - h.app.view!.top;
    h.app.mouse.handle({ type: "down", x: pane.textX + 6, y, button: 0 });
    h.app.mouse.handle({ type: "drag", x: pane.textX + 9, y, button: 0 }); // "beta", its last letter included
    h.app.mouse.handle({ type: "up", x: pane.textX + 9, y, button: 0 });
    expect(h.app.view!.sel).not.toBeNull();
    expect(h.copied.at(-1)).toBe("beta");
    await h.keys("x"); // READ types nothing
    expect(h.app.view!.buf.source).toBe("alpha beta gamma\n");
    await h.keys("escape");
    expect(h.app.view!.sel).toBeNull();
  });
});

describe("what keymap.md and tui.md promise (review: docs against the tests)", () => {
  test("selection keys: shift+ctrl+end / home and shift+ctrl+down / up to the note's ends, shift+alt+down by paragraph, shift+pagedown by page", async () => {
    const root = makeVault();
    writeFileSync(join(root, "long.md"), Array.from({ length: 60 }, (_, i) => `Line ${i + 1}.`).join("\n\n") + "\n");
    const h = await harness({ root, open: "long.md", height: 30 });
    const v = h.app.view!;
    const last = h.app.currentLayout(v).lines.length - 1;
    await h.keys("down", "down", "shift+ctrl+end");
    expect(v.sel?.anchor.row).toBe(2);
    expect(v.cur.row).toBe(last);
    await h.keys("escape", "shift+ctrl+home");
    expect(v.sel?.anchor.row).toBe(last);
    expect(v.cur.row).toBe(0);
    await h.keys("escape", "shift+ctrl+down");
    expect(v.sel?.anchor.row).toBe(0);
    expect(v.cur.row).toBe(last);
    await h.keys("escape", "shift+ctrl+up");
    expect(v.sel?.anchor.row).toBe(last);
    expect(v.cur.row).toBe(0);
    await h.keys("escape", "shift+alt+down");
    expect(v.sel?.anchor.row).toBe(0);
    expect(v.cur.row).toBe(1); // the blank row after the first paragraph
    await h.keys("escape", "ctrl+home", "shift+pagedown");
    expect(v.sel?.anchor.row).toBe(0);
    expect(v.cur.row).toBeGreaterThan(15);
    await h.keys("ctrl+c");
    expect(h.copied.at(-1)).toMatch(/^Line 1\.\n\nLine 2\.\n\nLine 3\./); // the rows between, copied
  });
});
