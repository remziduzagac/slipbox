import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Config } from "../../../../src/core/application/config/config.ts";
import { makeSandbox, makeVault, harness, rowText } from "../../../tui-harness.ts";

// The model harness applies the file-local timeout and sandbox policy.
makeSandbox();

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
  test("a line by its number (vim's 5G): ctrl+f 2 l lands at its start, as ctrl+g does; past the end, on the last line", async () => {
    const { h, v } = await source("aa\n    bb\ncc\n");
    await h.keys("ctrl+f", "2", "l", "escape");
    expect(v.cur).toEqual({ row: 1, col: 0 });
    await h.keys("ctrl+f", "9", "l", "escape");
    expect(v.cur.row).toBe(2);
  });
});

describe("review cycle 5 (TUI, behaviour no test had pinned)", () => {
  test("a count in a panel moves that many (ctrl+f 5 space j); insert's tab, shift+tab, up and down", async () => {
    const root = makeVault();
    writeFileSync(join(root, "c.md"), "a b c d e\n1\n2\n3\n4\n5\n6\n");
    const h = await harness({ root, open: "c.md" });
    const v = h.app.view!;
    await h.keys("ctrl+k", "k", "alt+right", "alt+right", "alt+right");
    expect(v.cur.col).toBe(6);
    await h.keys("ctrl+f", "5", "space", "j", "escape");
    expect(rowText(h)).toBe("5");
    await h.keys("i", "tab");
    expect(v.buf.source.split("\n")[5]).toBe("  5");
    await h.keys("shift+tab", "up", "x", "down", "down", "y", "escape");
    expect(v.buf.source).toBe("a b c d e\n1\n2\n3\nx4\n5\n6y\n"); // down keeps the goal column
  });
});

describe("the key map as agreed (desktop editors' keys, the panels, space for the rest)", () => {
  const long = () => {
    const root = makeVault();
    writeFileSync(join(root, "long.md"), Array.from({ length: 80 }, (_, i) => `Line ${i + 1}.`).join("\n\n") + "\n");
    return root;
  };
  test("ctrl+f space shift+h, shift+m, shift+l: the screen's top, middle and bottom rows; space z scrolls the cursor's line to each", async () => {
    const h = await harness({ root: long(), open: "long.md", height: 30 });
    const v = h.app.view!;
    await h.keys("alt+pagedown", "alt+pagedown", "alt+pagedown"); // far enough down for zb to have room above
    const rows = h.app.lens.screenRows(v, h.app.currentLayout(v));
    await h.keys("ctrl+f", "space", "shift+h", "escape");
    expect(v.cur.row).toBeGreaterThanOrEqual(rows[0]!);
    expect(v.cur.row).toBeLessThan(rows[0]! + 5); // scrolloff rows in
    await h.keys("ctrl+f", "space", "shift+l", "escape");
    expect(v.cur.row).toBeLessThanOrEqual(rows.at(-1)!);
    expect(v.cur.row).toBeGreaterThan(rows.at(-1)! - 5);
    await h.keys("ctrl+f", "space", "shift+m", "escape");
    expect(Math.abs(v.cur.row - rows[Math.floor((rows.length - 1) / 2)]!)).toBeLessThanOrEqual(1);
    const row = v.cur.row;
    // The top and the bottom keep the scrolloff rows (3) to the edge, so shift+h and shift+l stay on the cursor's row,
    // and space z, pressed again, goes on: the middle, the top, the bottom.
    const at = () => h.app.lens.screenRows(v, h.app.currentLayout(v)).indexOf(row);
    await h.keys("ctrl+f", "space", "z", "z");
    expect(at()).toBe(3);
    await h.keys("shift+h");
    expect(v.cur.row).toBe(row);
    await h.keys("z");
    expect(at()).toBe(h.app.lens.screenRows(v, h.app.currentLayout(v)).length - 1 - 3);
    await h.keys("shift+l", "escape");
    expect(v.cur.row).toBe(row);
    await h.keys("ctrl+f", "space", "z", "escape");
    const shown = h.app.lens.screenRows(v, h.app.currentLayout(v));
    expect(Math.abs(shown.indexOf(row) - Math.floor((shown.length - 1) / 2))).toBeLessThanOrEqual(1);
  });
});
