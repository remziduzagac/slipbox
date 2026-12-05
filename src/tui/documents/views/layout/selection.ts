// Render-aware selected text in reading order; in the read view, a selection by its range in the file (KEY-D14).

import type { Layout, Line } from "../../../../core/rendering/layout/ir.ts";
import { type Place, placeOfCell, rowPlaces, rowsOfLines } from "../../../../core/rendering/layout/places.ts";
import { cells, type Pos, ordered } from "../../editing/cursor.ts";
import type { Selection } from "../../../app/runtime/app.ts";

/** A selection's ends as places in the file, in reading order: the end's character in it. */
export interface PlaceRange {
  from: Place;
  to: Place;
  /** The column after `to`'s character's source, on its line: all of an entity or an escape drawn as one character. */
  end: number;
}

/**
 * Text of a selection from `sel.anchor` to the cursor, inclusive, in reading order; rows joined
 * with newlines and trailing blanks trimmed. Line selections take whole rows. `note`: the note's text
 * where the selection is the read view's, taken by its range in the file where both its ends have a
 * place (`selectionRange`).
 */
export function selectedText(layout: Layout, sel: Selection, cur: Pos, note?: string): string {
  const range = note !== undefined ? selectionRange(layout, sel, cur) : null;
  if (range) return rangeText(layout, range, note!);
  const [a, b] = ordered(sel.anchor, cur);
  const out: string[] = [];
  for (let r = a.row; r <= b.row; r++) {
    const cs = cells(layout.lines[r]);
    const from = sel.line || r !== a.row ? 0 : a.col;
    const to = sel.line || r !== b.row ? Number.POSITIVE_INFINITY : b.col;
    // A grapheme is selected when any of its cells is — so a wide character counts once.
    out.push(
      cs
        .filter((c) => c.x + c.w > from && c.x <= to)
        .map((c) => c.g)
        .join("")
        .replace(/\s+$/, ""),
    );
  }
  return out.join("\n");
}

/**
 * The read view's selection by its range in the file (KEY-D14): by characters, both its ends on cells with a place.
 * Null — a line-wise one, or an end on a cell that maps to nothing — keeps the rows and columns between its ends.
 */
export function selectionRange(layout: Layout, sel: Selection, cur: Pos): PlaceRange | null {
  if (sel.line) return null;
  // One made by selecting to the note's top or bottom: an end on a cell that maps to nothing is the nearest one inside
  // it that has a place.
  const a =
    cellPlace(layout.lines[sel.anchor.row], sel.anchor.col) ?? (sel.inward ? nearest(layout, sel.anchor, cur) : null);
  const b = cellPlace(layout.lines[cur.row], cur.col) ?? (sel.inward ? nearest(layout, cur, sel.anchor) : null);
  if (!a || !b) return null;
  const [x, y] = compare(a, b) <= 0 ? [a, b] : [b, a];
  return { from: { line: x.line, column: x.column }, to: { line: y.line, column: y.column }, end: y.end };
}

/** From cell `from` toward cell `to`, in reading order, the first with a place (`cellPlace`'s); null for none. */
function nearest(layout: Layout, from: Pos, to: Pos): (Place & { end: number }) | null {
  const step = to.row > from.row || (to.row === from.row && to.col > from.col) ? 1 : -1;
  for (let r = from.row; step > 0 ? r <= to.row : r >= to.row; r += step) {
    const row = layout.lines[r];
    if (!row) continue;
    const n = rowPlaces(row).line.length;
    const first = r === from.row ? from.col : step > 0 ? 0 : n - 1;
    const last = r === to.row ? to.col : step > 0 ? n - 1 : 0;
    for (let x = Math.min(first, n - 1); step > 0 ? x <= last : x >= last; x += step) {
      const place = x >= 0 ? cellPlace(row, x) : null;
      if (place) return place;
    }
  }
  return null;
}

/** The place of the cell at `col` of `row`, and the column after its character's source; null for none. */
function cellPlace(row: Line | undefined, col: number): (Place & { end: number }) | null {
  const place = placeOfCell(row, col);
  return place && { ...place, end: rowPlaces(row!).to[col]! };
}

/** The rows a range's cells can be on: from the first row of its first line to the last of its last. */
export function rangeRows(layout: Layout, range: PlaceRange): [number, number] | null {
  return rowsOfLines(layout, range.from.line, range.to.line);
}

/**
 * The columns of `row` a range selects, as runs `[from, to)`: each cell whose place falls between its ends, and a cell
 * slipbox draws (no place) between two selected ones of the row — a wikilink's ` › `, a table's padding and border.
 */
export function rangeRuns(row: Line | undefined, range: PlaceRange): { from: number; to: number }[] {
  if (!row) return [];
  const p = rowPlaces(row);
  const n = p.line.length;
  // 1: a placed cell in the range; -1: a placed cell outside it; 0: a cell slipbox draws.
  const state = new Int8Array(n);
  for (let x = 0; x < n; x++) {
    if (p.line[x]! <= 0) continue;
    const at = { line: p.line[x]!, column: p.from[x]! };
    state[x] = compare(at, range.from) >= 0 && compare(at, range.to) <= 0 ? 1 : -1;
  }
  const runs: { from: number; to: number }[] = [];
  let x = 0;
  while (x < n) {
    if (state[x] !== 1) {
      x++;
      continue;
    }
    let end = x + 1;
    // On through what slipbox draws, while a selected cell comes after it.
    for (let y = end; y < n && state[y] !== -1; y++) if (state[y] === 1) end = y + 1;
    runs.push({ from: x, to: end });
    x = end;
  }
  return runs;
}

/**
 * The text a range selects in `note`, as the read view draws it: row by row, each row's selected cells, its trailing
 * blanks dropped, the rows joined by line breaks. A row it selects nothing on is left out, but for an empty one between
 * two it does (the blank row between paragraphs). Blank rows on both sides of rows left out (a picture, a diagram, a
 * code block's frame) are one gap, as long as the longest run of them: paragraph, picture, paragraph is one empty line.
 */
export function rangeText(layout: Layout, range: PlaceRange, note: string): string {
  const rows = rangeRows(layout, range);
  if (!rows) return "";
  const lines = note.split("\n");
  // Empty and between blocks, or on an empty line (a code block's): not a row drawn empty for a line with text in it
  // (a code block's closing frame).
  const blank = (line: Line | undefined) =>
    !!line && !cells(line).some((c) => c.g.trim()) && (!!line.gap || !lines[line.src - 1]?.trim());
  const out: string[] = [];
  let run = 0;
  let blanks = 0;
  for (let r = rows[0]; r <= rows[1]; r++) {
    const line = layout.lines[r];
    const runs = rangeRuns(line, range);
    if (!runs.length) {
      if (!out.length) continue;
      run = blank(line) ? run + 1 : 0;
      blanks = Math.max(blanks, run);
      continue;
    }
    const inRun = (x: number) => runs.some((u) => x >= u.from && x < u.to);
    const text = cells(line)
      .filter((c) => inRun(c.x))
      .map((c) => c.g)
      .join("")
      .replace(/\s+$/, "");
    for (; blanks > 0; blanks--) out.push("");
    run = 0;
    out.push(text);
  }
  return out.join("\n");
}

function compare(a: Place, b: Place): number {
  return a.line - b.line || a.column - b.column;
}
