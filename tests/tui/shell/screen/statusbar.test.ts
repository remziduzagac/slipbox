import { describe, expect, test } from "bun:test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { makeSandbox, makeVault, harness, statusRow } from "../../../tui-harness.ts";

// The model harness applies the file-local timeout and sandbox policy.
makeSandbox();

describe("review cycle 1 (TUI)", () => {
  test("the status chip shows what waits: a panel's count, the mark SELECT asks for (PNL-T6: f and t went)", async () => {
    const h = await harness({ open: "index.md", width: 120, height: 30 });
    const chips = () => statusRow(h.frame()).split("‹")[0]!.trim();
    await h.keys("ctrl+l", "2");
    expect(chips()).toBe("RENDER │ SELECT  2");
    await h.keys("escape", "escape", "ctrl+k", "k", "ctrl+l", "t", "b");
    expect(chips()).toBe("SOURCE │ SELECT  mark to change?");
    await h.keys("escape");
  });
});

describe("the status line's view and mode (KEY-D20)", () => {
  test("RENDER or SOURCE, then READ or EDIT in their roles, a selection no mode (PNL-T6); short of room R or S, then a letter", async () => {
    const h = await harness({ open: "index.md", width: 120, height: 30, config: (c) => (c.editor.edit_in = "live") });
    const v = h.app.view!;
    const chips = () => statusRow(h.frame()).split("‹")[0]!.trim(); // up to the file's name
    /** The view's chip and the mode's, each with its role's colours where the line draws it. */
    const roles = (mode: "mode_normal" | "mode_insert", view: "view_read" | "view_source") => {
      const c = h.canvas();
      const y = h.app.height - 1;
      const at = c.line(y).indexOf(" ", c.line(y).indexOf("│") + 2) - 1; // the mode's last letter
      const theme = h.app.theme.roles;
      return [c.styles[y]![1]!.fg === theme[view].fg, c.styles[y]![at]!.fg === theme[mode].fg];
    };
    expect([chips(), roles("mode_normal", "view_read")]).toEqual(["RENDER │ READ", [true, true]]);
    await h.keys("i");
    expect([chips(), roles("mode_insert", "view_read")]).toEqual(["RENDER │ EDIT", [true, true]]); // the lens
    await h.keys("ctrl+k", "k");
    expect([chips(), roles("mode_insert", "view_source")]).toEqual(["SOURCE │ EDIT", [true, true]]);
    await h.keys("escape", "shift+right");
    expect([chips(), roles("mode_normal", "view_source")]).toEqual(["SOURCE │ READ", [true, true]]);
    await h.keys("ctrl+l", "l", "escape");
    expect(chips()).toBe("SOURCE │ READ");
    await h.keys("escape", "ctrl+k", "k");
    expect(v.source ?? false).toBe(false);
    // A count, a pane's name: a third segment, only then. A count is a panel's alone.
    await h.keys("3");
    expect(chips()).toBe("RENDER │ READ");
    await h.keys("ctrl+f", "3");
    expect(chips()).toBe("RENDER │ FIND  3");
    await h.keys("escape", "escape");
    // Short of room: the view's letter, then the mode's.
    const narrow = await harness({ open: "index.md", width: 34, height: 12 });
    expect(statusRow(narrow.frame()).trimStart()).toMatch(/^R │ R /);
    await narrow.keys("ctrl+k", "k", "i");
    expect(statusRow(narrow.frame()).trimStart()).toMatch(/^S │ E /);
  });

  test("with no window the mode says READ, the focused pane's name beside it", async () => {
    const h = await harness({ width: 120, height: 30 });
    await h.app.run("tab.close_all");
    expect(h.app.view).toBeNull();
    expect(statusRow(h.frame()).trim()).toBe("READ  FILES"); // the files pane focused, the last window closed
    h.app.region = "content";
    expect(statusRow(h.frame()).trim()).toBe("READ");
  });
});

describe("review cycle 5 (TUI journeys: the status line when narrow)", () => {
  test("a kept conflict at 40 columns: the marker shrinks, the position and the note's name stay", async () => {
    const root = makeVault();
    mkdirSync(join(root, "deep", "folder"), { recursive: true });
    const file = join(root, "deep", "folder", "logbook.md");
    writeFileSync(file, "one\n");
    const h = await harness({ root, open: "deep/folder/logbook.md", width: 40, height: 12 });
    const v = h.app.view!;
    await h.keys("ctrl+k", "k", "end", "a", "!", "escape");
    writeFileSync(file, "theirs\n");
    const t = Date.now() / 1000 + 5;
    (await import("node:fs")).utimesSync(file, t, t);
    h.app.watch.reloadBuffer(v.buf);
    await h.keys("k"); // keep mine
    expect(v.buf.conflictKept).toBe(true);
    const status = statusRow(h.frame());
    expect(status).toMatch(/L\d+:\d+/);
    expect(status).toContain("logbook");
    expect(status).toContain("⚠");
  });
});

describe("word count, save all, the change list, moving lines", () => {
  test("words in the status line, the selection's while one is made; note info; frontmatter not counted", async () => {
    const { countWords } = await import("../../../../src/core/foundation/text/words.ts");
    expect(countWords("# Title\n\n- one two, three's\n| a | b |\n")).toBe(6);
    expect(countWords("---\ntitle: x y\n---\nhello world\n", true)).toBe(2);
    expect(countWords("日本語のノート")).toBe(7);
    expect(countWords("日本語、ノート。")).toBe(6); // punctuation is no word
    const root = makeVault();
    writeFileSync(join(root, "w.md"), "one two three\nfour five\n");
    const h = await harness({ root, open: "w.md", width: 120 });
    expect(statusRow(h.frame())).toContain("5 words");
    await h.keys("ctrl+k", "k", ...Array<string>(6).fill("shift+right")); // "one two"
    expect(statusRow(h.frame())).toContain("2 words selected");
    await h.keys("escape");
    await h.app.run("file.info");
    expect(h.frame()).toMatch(/words\s+5/);
  });
});

describe("what keymap.md and tui.md promise (review: docs against the tests)", () => {
  test("the status line counts the tabs (tab N/M) once there are two", async () => {
    const h = await harness();
    expect(statusRow(h.frame())).not.toMatch(/tab \d+\/\d+/);
    await h.keys("ctrl+t", "c", "ctrl+t", "c");
    expect(statusRow(h.frame())).toContain("tab 3/3");
    await h.keys("ctrl+t", "1");
    expect(statusRow(h.frame())).toContain("tab 1/3");
    await h.keys("ctrl+t", "o");
    expect(statusRow(h.frame())).not.toMatch(/tab \d+\/\d+/);
  });
});
