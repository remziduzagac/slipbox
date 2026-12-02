// A reload's one changed stretch, and a place moved through it (design.md § Positions, KEY-T5).
import { describe, expect, test } from "bun:test";
import { changedStretch, cursorThrough, placeThrough } from "../../../../src/core/workspace/session/reload-stretch.ts";

describe("a reload's changed stretch", () => {
  test("the edit it is, and where it starts and ends in the old text and the new", () => {
    const s = changedStretch("a\nb\nc\n", "a\nX\nY\nb\nc\n")!;
    expect("a\nb\nc\n".slice(0, s.at) + s.text + "a\nb\nc\n".slice(s.at + s.length)).toBe("a\nX\nY\nb\nc\n");
    expect([s.from, s.to, s.end]).toEqual([
      { line: 2, column: 0 },
      { line: 2, column: 0 },
      { line: 4, column: 0 },
    ]);
    expect(changedStretch("same", "same")).toBeNull();
  });
  test("a place before it stays; after it, moves with its text; inside it, has no answer", () => {
    // Line 2's "old" becomes "new words" and a line is added after it.
    const s = changedStretch("one\ntwo old here\nthree\nfour\n", "one\ntwo new words\nadded\n here\nthree\nfour\n")!;
    expect(placeThrough({ line: 1, column: 2 }, s)).toEqual({ line: 1, column: 2 });
    expect(placeThrough({ line: 2, column: 1 }, s)).toEqual({ line: 2, column: 1 });
    expect(placeThrough({ line: 2, column: 5 }, s)).toBeNull();
    // " here" after the change, on its line's rest, and "four" two lines down.
    expect(placeThrough({ line: 2, column: 8 }, s)).toEqual({ line: 4, column: 1 });
    expect(placeThrough({ line: 4, column: 3 }, s)).toEqual({ line: 6, column: 3 });
  });
  test("the cursor moved through it: its place, and an anchor on that line with no heading to move it again", () => {
    const s = changedStretch("# H\n\nx target\n", "new\n# H\n\nx target\n")!;
    const c = cursorThrough(
      { anchor: { heading: "h", headingIndex: 0, offset: 2, line: 3 }, sub: 0, col: 2, place: { line: 3, column: 2 } },
      s,
    );
    expect(c).toEqual({
      anchor: { heading: null, headingIndex: 0, offset: 3, line: 4 },
      sub: 0,
      col: 2,
      place: { line: 4, column: 2 },
    });
    // Inside the stretch, or with no place: as it was.
    const inside = {
      anchor: { heading: null, headingIndex: 0, offset: 0, line: 1 },
      sub: 0,
      col: 0,
      place: { line: 1, column: 0 },
    };
    const t = changedStretch("ab\n", "aXb\n")!;
    expect(cursorThrough({ ...inside, place: { line: 1, column: 1 } }, changedStretch("abc\n", "aXc\n")!)).toEqual({
      ...inside,
      place: { line: 1, column: 1 },
    });
    expect(cursorThrough({ ...inside, place: undefined }, t)).toEqual({ ...inside, place: undefined });
  });
});
