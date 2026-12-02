// A reload's change (KEY-T5): the one stretch where a note's old text and its new text differ, and the read view's
// cursor moved through it, so a change on disk above or below the cursor's character leaves the cursor on it.

import type { CursorAnchor } from "./position.ts";

/** A line (1-based) and a column (UTF-16 units into the line), as a place is. */
export interface LineColumn {
  line: number;
  column: number;
}

/**
 * Where two texts differ: from the first character that differs to the last. `at`, `length` and `text` are the edit
 * that makes the new text from the old; `from` and `to` are the stretch in the old text, `end` where it ends in the new.
 */
export interface Stretch {
  at: number;
  length: number;
  text: string;
  from: LineColumn;
  to: LineColumn;
  end: LineColumn;
}

/** The stretch where `before` and `after` differ; null when they're the same. */
export function changedStretch(before: string, after: string): Stretch | null {
  if (before === after) return null;
  let head = 0;
  while (head < before.length && head < after.length && before[head] === after[head]) head++;
  let tail = 0;
  while (
    tail < before.length - head &&
    tail < after.length - head &&
    before[before.length - 1 - tail] === after[after.length - 1 - tail]
  )
    tail++;
  const text = after.slice(head, after.length - tail);
  const from = lineColumnOf(before, head);
  const last = text.lastIndexOf("\n");
  let breaks = 0;
  for (let i = text.indexOf("\n"); i >= 0; i = text.indexOf("\n", i + 1)) breaks++;
  return {
    at: head,
    length: before.length - head - tail,
    text,
    from,
    to: lineColumnOf(before, before.length - tail),
    end:
      last < 0
        ? { line: from.line, column: from.column + text.length }
        : { line: from.line + breaks, column: text.length - last - 1 },
  };
}

function lineColumnOf(text: string, offset: number): LineColumn {
  let line = 1;
  let start = 0;
  for (let i = text.indexOf("\n"); i >= 0 && i < offset; i = text.indexOf("\n", i + 1)) {
    line++;
    start = i + 1;
  }
  return { line, column: offset - start };
}

/** Where a place in the old text is in the new: before the stretch, where it was; after it, moved with the text after
 *  it; inside it, null. */
export function placeThrough(place: LineColumn, s: Stretch): LineColumn | null {
  if (place.line < s.from.line || (place.line === s.from.line && place.column < s.from.column)) return place;
  if (place.line > s.to.line) return { line: place.line + s.end.line - s.to.line, column: place.column };
  if (place.line === s.to.line && place.column >= s.to.column)
    return { line: s.end.line, column: s.end.column + place.column - s.to.column };
  return null;
}

/**
 * The read view's cursor after a reload that changed `s` (design.md § Positions): a place outside the stretch is moved
 * with its character, its anchor then the line it's on, with no heading to move it again; a place inside the stretch,
 * or none, is left to its anchor's rule, its line moved as the heading above it is.
 */
export function cursorThrough(c: CursorAnchor, s: Stretch): CursorAnchor {
  const place = c.place && placeThrough(c.place, s);
  if (!place) return c;
  // The line its rows start on, for the row and column the cursor falls back on where the place no longer maps.
  const line = placeThrough({ line: c.anchor.line, column: 0 }, s)?.line ?? place.line;
  return { ...c, anchor: { heading: null, headingIndex: 0, offset: line - 1, line }, place };
}
