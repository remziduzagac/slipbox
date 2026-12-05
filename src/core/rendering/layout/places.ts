// The read view's places (KEY-D14): where each cell a row draws from the note's text is written, its line and its
// column in that line (UTF-16 units, as the parse counts them). Spans carry them (`at`, `map`, `ends`); a row's cells
// read them when asked, kept with the row; and a place finds its cell again through an index of each line's rows.

import { graphemes, graphemeWidth } from "../../foundation/text/width.ts";
import type { Layout, Line, Span } from "./ir.ts";

/** A character's place: its 1-based line and its column in that line. */
export interface Place {
  line: number;
  column: number;
}

/** A span's placement, alone. */
export type Placed = Pick<Span, "at" | "map" | "ends">;

/** The placement of the units `a`..`b` of a span's text. */
export function sliced(sp: Placed, a: number, b: number): Placed {
  if (sp.map) return sp.ends ? { map: sp.map.slice(a, b), ends: sp.ends.slice(a, b) } : { map: sp.map.slice(a, b) };
  if (sp.at !== undefined) return { at: sp.at + a };
  return {};
}

/** `{ ...sp, text }` for the units `a`..`b` of `sp`'s text, its placement moved with it: every place that slices a
 *  span slices through here (the wrapper, `breakHard`), or the cells after the cut would take wrong places. */
export function sliceSpan(sp: Span, a: number, b: number): Span {
  const out: Span = { ...sp, text: sp.text.slice(a, b) };
  if (sp.at === undefined && !sp.map) return out;
  delete out.at;
  delete out.map;
  delete out.ends;
  return Object.assign(out, sliced(sp, a, b));
}

/** A placement as a column per unit, over `n` units (-1 for none). */
export function mapOf(sp: Placed, n: number): number[] {
  if (sp.map) return sp.map;
  if (sp.at !== undefined) return Array.from({ length: n }, (_, i) => sp.at! + i);
  return new Array(n).fill(-1);
}

/** A placement's ends over `n` units: the column after a unit's source where it is longer than one, else -1. */
export function endsOf(sp: Placed, n: number): number[] {
  return sp.ends ?? new Array(n).fill(-1);
}

/** Two pieces of one span joined (a space the wrapper dropped between them): the placement of both. */
export function joined(a: Span, b: Placed, bLength: number): Placed {
  if (a.at === undefined && !a.map && b.at === undefined && !b.map) return {};
  const map = [...mapOf(a, a.text.length), ...mapOf(b, bLength)];
  return a.ends || b.ends ? { map, ends: [...endsOf(a, a.text.length), ...endsOf(b, bLength)] } : { map };
}

/** A row's cells' places: per display column, its line (0 for none), its column and the column after its source. */
export interface RowPlaces {
  line: Int32Array;
  from: Int32Array;
  to: Int32Array;
}

const rows = new WeakMap<Line, RowPlaces>();

/** The places of a row's cells, built from its spans the first time they're asked for and kept with the row. A wide
 *  character's cells both take its place; a cell slipbox draws takes none. */
export function rowPlaces(row: Line): RowPlaces {
  const kept = rows.get(row);
  if (kept) return kept;
  let n = 0;
  for (const span of row.spans) for (const g of graphemes(span.text)) n += graphemeWidth(g);
  const out: RowPlaces = { line: new Int32Array(n), from: new Int32Array(n).fill(-1), to: new Int32Array(n).fill(-1) };
  let x = 0;
  for (const span of row.spans) {
    const placed = span.src !== undefined && (span.at !== undefined || !!span.map);
    let o = 0;
    for (const g of graphemes(span.text)) {
      const w = graphemeWidth(g);
      if (placed) {
        const from = span.map ? span.map[o]! : span.at! + o;
        const last = o + g.length - 1;
        const end = span.ends?.[last] ?? -1;
        const to = end >= 0 ? end : span.map ? span.map[last]! + 1 : span.at! + last + 1;
        if (from >= 0 && to > from)
          for (let k = 0; k < w; k++) {
            out.line[x + k] = span.src!;
            out.from[x + k] = from;
            out.to[x + k] = to;
          }
      }
      x += w;
      o += g.length;
    }
  }
  rows.set(row, out);
  return out;
}

/** The place of the cell at display column `col` of `row`, or null where it maps to nothing. */
export function placeOfCell(row: Line | undefined, col: number): Place | null {
  if (!row) return null;
  const p = rowPlaces(row);
  return col >= 0 && col < p.line.length && p.line[col]! > 0 ? { line: p.line[col]!, column: p.from[col]! } : null;
}

/** Each source line's first and last row whose spans carry a place on it (0: none): by the spans' lines, not the
 *  rows', since a row carries its first span's line. */
interface LineRows {
  first: Int32Array;
  last: Int32Array;
}

const indexes = new WeakMap<Layout, LineRows>();

function lineRows(layout: Layout): LineRows {
  const kept = indexes.get(layout);
  if (kept) return kept;
  let max = 0;
  for (const row of layout.lines) for (const s of row.spans) if (s.src !== undefined && s.src > max) max = s.src;
  const out: LineRows = { first: new Int32Array(max + 2), last: new Int32Array(max + 2) };
  layout.lines.forEach((row, i) => {
    if (row.decor) return;
    for (const s of row.spans) {
      if (s.src === undefined || (s.at === undefined && !s.map)) continue;
      if (!out.first[s.src]) out.first[s.src] = i + 1;
      out.last[s.src] = i + 1;
    }
  });
  indexes.set(layout, out);
  return out;
}

/** The first and last rows whose spans carry a place on lines `from` to `to`; null where none does. */
export function rowsOfLines(layout: Layout, from: number, to: number): [number, number] | null {
  const index = lineRows(layout);
  let first = Number.POSITIVE_INFINITY;
  let last = -1;
  for (let line = Math.max(1, from); line <= Math.min(to, index.first.length - 1); line++) {
    if (!index.first[line]) continue;
    first = Math.min(first, index.first[line]! - 1);
    last = Math.max(last, index.last[line]! - 1);
  }
  return last < 0 ? null : [first, last];
}

/**
 * The cell of a place (§ The cursor): the cell whose source holds it, so any place in `&amp;` is the `&` drawn from
 * it; else, on a character not drawn (a link's brackets, `**`, an escape's backslash), the next drawn cell (`next`:
 * the cursor, a selection's start) or the previous one (`prev`: a selection's end), on the nearest line that has one
 * when its own has none that way — or, with `sameLine`, none. A place drawn in several cells takes the first.
 */
export function cellOfPlace(
  layout: Layout,
  place: Place,
  toward: "next" | "prev" = "next",
  sameLine = false,
): { row: number; col: number } | null {
  const index = lineRows(layout);
  const max = index.first.length - 2;
  const best = (
    line: number,
    test: (from: number, to: number) => boolean,
    better: (a: number, b: number) => boolean,
  ) => {
    let found: { row: number; col: number; from: number } | null = null;
    const first = index.first[line] ?? 0;
    if (!first) return null;
    for (let r = first - 1; r < index.last[line]!; r++) {
      const p = rowPlaces(layout.lines[r]!);
      for (let x = 0; x < p.line.length; x++) {
        if (p.line[x] !== line || (x > 0 && p.line[x - 1] === line && p.from[x - 1] === p.from[x])) continue;
        const from = p.from[x]!;
        if (test(from, p.to[x]!) && (!found || better(from, found.from))) found = { row: r, col: x, from };
      }
    }
    return found && { row: found.row, col: found.col };
  };
  if (place.line < 1 || place.line > max) return null;
  const c = place.column;
  const holder = best(
    place.line,
    (from, to) => from <= c && c < to,
    () => false,
  );
  if (holder) return holder;
  const next = toward === "next";
  const same = best(
    place.line,
    (from) => (next ? from > c : from < c),
    (a, b) => (next ? a < b : a > b),
  );
  if (same || sameLine) return same;
  for (let line = place.line + (next ? 1 : -1); line >= 1 && line <= max; line += next ? 1 : -1) {
    const end = best(
      line,
      () => true,
      (a, b) => (next ? a < b : a > b),
    );
    if (end) return end;
  }
  return null;
}
