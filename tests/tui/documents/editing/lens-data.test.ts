import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { makeSandbox, makeVault, harness } from "../../../tui-harness.ts";

// The model harness applies the file-local timeout and sandbox policy.
makeSandbox();

describe("the lens on a CSV (16.14)", () => {
  test("a few rows around the cursor, never the whole table; sliding a row at a time as the cursor goes past", async () => {
    const root = makeVault();
    // Records counted, a row each.
    const h = await harness({
      root,
      open: "samples/logs/photometry-2026.csv",
      width: 140,
      height: 40,
    });
    const v = h.app.view!;
    const lens = () => /editing · lines? (\d+(?:–\d+)?)/.exec(h.frame())?.[1] ?? "none";
    h.app.moveCursor(v, { row: h.app.currentLayout(v).lines.findIndex((l) => l.src === 10), col: 2 });
    await h.keys("space", "n", "l");
    expect(lens()).toBe("8–13"); // lens_min_rows of records, not 2,601 lines
    // An arrow past its rule (KEY-D27), or a jump past its end: one row in, one out, typing on.
    await h.keys("down", "down", "down", "down");
    expect([lens(), h.app.cursorLine(v), v.insert]).toEqual(["9–14", 14, true]);
    await h.app.run("cursor.goto_line 15");
    expect(lens()).toBe("10–15");
    await h.keys("up", "up", "up", "up", "up", "up");
    expect([lens(), h.app.cursorLine(v)]).toEqual(["9–14", 9]);
  });
});

describe("the lens on a JSON file's cards (16.12)", () => {
  test("an arrow past its rule stops at the root's brace, which no card holds, as at a note's first line (KEY-D27)", async () => {
    const root = makeVault();
    writeFileSync(join(root, "o.json"), '{\n  "a": 1,\n  "b": 2,\n  "c": 3,\n  "d": 4,\n  "e": 5,\n  "f": 6\n}\n');
    const h = await harness({ root, open: "o.json", width: 100, height: 30 });
    const v = h.app.view!;
    const lens = () => /editing · lines? (\d+(?:–\d+)?)/.exec(h.frame())?.[1] ?? "none";
    await h.keys("space", "n", "l");
    h.app.placeAtLine(v, 2);
    expect([lens(), h.app.cursorLine(v)]).toEqual(["2–8", 2]);
    await h.keys("up", "up");
    expect([lens(), h.app.cursorLine(v), v.insert]).toEqual(["2–8", 2, true]);
  });
});
