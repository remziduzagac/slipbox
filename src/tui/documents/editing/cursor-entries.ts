// SELECT's `m` entries (PNL-T4, design.md § `ctrl+l`: SELECT): cursors added on the selection's matches, on the rows
// above and below, at the ends of the selected rows, on every match in the note or of the window's search; and the
// find box's `ctrl+l` (PNL-D31). Cursors live in SOURCE view: from RENDER, the window switches, what was selected kept.
// Those that put a cursor on many (`r`, `*`, `f`) go into EDIT, as SELECT's editing entries do from READ (PNL-D21): what
// comes after them is typing at each.

import type { App, View } from "../../app/runtime/app.ts";
import { graphemes, graphemeWidth, stringWidth } from "../../../core/foundation/text/width.ts";
import { computeFindReady } from "../search/find.ts";
import { addCursors, type Cursor, cursorsOf, ends, leaveOne, removeLast } from "./cursors.ts";
import * as E from "./editing.ts";
import { selectInRead } from "./objects.ts";
import { selectedRange } from "./reading-text.ts";

const WORD = /^[\p{L}\p{N}_]$/u;

/** Whether the character starting at `i` is a word's, a letter past the basic plane (two UTF-16 units) among them. */
const wordStarts = (src: string, i: number) =>
  i >= 0 && i < src.length && WORD.test(String.fromCodePoint(src.codePointAt(i)!));
/** The start of the character before `i`. */
const before = (src: string, i: number) =>
  i >= 2 && /[\uDC00-\uDFFF]/.test(src[i - 1]!) && /[\uD800-\uDBFF]/.test(src[i - 2]!) ? i - 2 : i - 1;
/** Whether the character ending at `i` is a word's. */
const wordEnds = (src: string, i: number) => i > 0 && wordStarts(src, before(src, i));

/** The window in SOURCE view: from RENDER switched, what was selected selected there. False when it can't be. */
function inSource(app: App, view: View): boolean {
  if (view.source) return true;
  const r = selectedRange(app, view);
  app.lens.setViewMode(view, "source");
  if (!view.source) return false;
  view.sel = null;
  view.visual = null;
  if (r && r.to > r.from) select(app, view, r.from, r.to);
  return true;
}

/** The text from `from` to `to` selected, as the window's mode selects. */
function select(app: App, view: View, from: number, to: number): void {
  if (view.insert) E.selectTyped(app, view, from, to);
  else selectInRead(app, view, from, to, false);
}

/** The word at a place: the one it's in, or just after one. */
function wordAt(src: string, at: number): [number, number] | null {
  if (!wordStarts(src, at) && !wordEnds(src, at)) return null;
  let [from, to] = [at, at];
  while (wordEnds(src, from)) from = before(src, from);
  while (wordStarts(src, to)) to += src.codePointAt(to)! > 0xffff ? 2 : 1;
  return [from, to];
}

/** Where `text` is in `src`, each start, not overlapping; `whole`: not inside a longer word. */
function occurrences(src: string, text: string, whole = false): number[] {
  const out: number[] = [];
  for (let i = src.indexOf(text); i >= 0; i = src.indexOf(text, i + text.length))
    if (!whole || (!wordEnds(src, i) && !wordStarts(src, i + text.length))) out.push(i);
  return out;
}

/** Into EDIT from READ, where it can edit: false where it stays in READ. */
function intoEdit(app: App, view: View): boolean {
  return !!view.insert || (!E.cannotEdit(view) && E.editingFor(app, view));
}

/** Cursors put on `places`, the window's first (where you started), any others it had let go. */
function cursorsOn(app: App, view: View, places: [number, number][]): void {
  const [first, ...rest] = places;
  if (!first) return;
  leaveOne(app, view);
  view.sel = null;
  view.visual = null;
  if (first[1] > first[0]) select(app, view, first[0], first[1]);
  else E.placeAt(app, view, first[0], !!view.insert);
  addCursors(
    app,
    view,
    rest.map(([from, to]) => ({ anchor: to > from ? from : null, at: to })),
  );
}

/**
 * `m n` / `m shift+n`: a cursor on the next (previous) match of the last cursor's selection, after (before) it, round
 * the note's end, selecting it; one already a cursor passed over. Nothing selected and one cursor: the cursor's word
 * selected first. `skip` (`m j`): the last match added dropped, the next added in its place; with one cursor, the
 * selection goes on to the next.
 */
export function addMatch(app: App, view: View, dir: 1 | -1, skip = false): void {
  if (!inSource(app, view)) return;
  const src = view.buf.source;
  const list = cursorsOf(app, view);
  const last = list[list.length - 1]!;
  const [from, to] = ends(last);
  if (from === to) {
    if (list.length > 1) return app.message("info", "the last cursor selects nothing: n adds a selection's next match");
    const w = wordAt(src, from);
    if (!w) return app.message("info", "no word at the cursor to select");
    return select(app, view, w[0], w[1]);
  }
  const text = src.slice(from, to);
  const all = occurrences(src, text);
  const taken = (s: number, among: Cursor[]) => among.some((c) => ends(c)[0] === s);
  const alone = list.length === 1;
  const kept = skip && !alone ? list.slice(0, -1) : list;
  const order =
    dir > 0
      ? [...all.filter((s) => s >= to), ...all.filter((s) => s < to)]
      : [
          ...all.filter((s) => s + text.length <= from).reverse(),
          ...all.filter((s) => s + text.length > from).reverse(),
        ];
  const next = order.find((s) => !taken(s, kept) && !(skip && s === from));
  if (next === undefined) return app.message("info", `no other match of the selection`);
  if (skip && alone) return select(app, view, next, next + text.length);
  if (skip) removeLast(app, view);
  addCursors(app, view, [{ anchor: next, at: next + text.length }]);
}

/** `m u`: the cursor added last taken away. */
export function removeCursor(app: App, view: View): void {
  if (!removeLast(app, view)) app.message("info", "one cursor: none to remove");
}

/** Where a cursor shows: while typing, at its place; in READ, on its character, a selection's last when it ends
 *  there. */
function shown(view: View, c: Cursor): number {
  const src = view.buf.source;
  return !view.insert && c.anchor !== null && c.at > c.anchor ? E.prevBoundary(src, c.at) : c.at;
}

/** `m up` / `m down`: a plain cursor on the row above the top cursor (below the bottom one), at the column it shows
 *  at, as drawn, where the row reaches. */
export function addRow(app: App, view: View, dir: 1 | -1): void {
  if (!inSource(app, view)) return;
  const list = cursorsOf(app, view);
  const lineOf = (c: Cursor) => E.lineOf(view, shown(view, c));
  const from = list.reduce((a, c) => ((dir > 0 ? lineOf(c) > lineOf(a) : lineOf(c) < lineOf(a)) ? c : a));
  const line = lineOf(from) + dir;
  const starts = view.buf.lineStarts();
  if (line < 1 || line > starts.length) return app.message("info", `no row ${dir > 0 ? "below" : "above"}`);
  const column = stringWidth(view.buf.source.slice(starts[lineOf(from) - 1]!, shown(view, from)));
  // The row's characters to that column; in READ a cursor is on a character, so the row's last past its end.
  const text = E.lineText(view, line);
  let [offset, width] = [0, 0];
  for (const g of graphemes(text)) {
    width += graphemeWidth(g);
    if (width > column || (!view.insert && offset + g.length >= text.length)) break;
    offset += g.length;
  }
  addCursors(app, view, [{ anchor: null, at: starts[line - 1]! + offset }]);
}

/** `m r`: a plain cursor at the end of every row the cursors' selections cover, into EDIT. */
export function rowEnds(app: App, view: View): void {
  if (!inSource(app, view)) return;
  const lines = new Set<number>();
  for (const c of cursorsOf(app, view)) {
    const [from, to] = ends(c);
    for (let l = E.lineOf(view, from); l <= E.lineOf(view, to > from ? to - 1 : to); l++) lines.add(l);
  }
  intoEdit(app, view);
  const starts = view.buf.lineStarts();
  const at = [...lines].sort((a, b) => a - b).map((l) => starts[l - 1]! + E.lineText(view, l).length);
  cursorsOn(
    app,
    view,
    at.map((o) => [o, o]),
  );
}

/** `m *`: a cursor on every match in the note of the selection, or with none of the cursor's word (whole words), into
 *  EDIT; the first is the one you were on. */
export function everyMatch(app: App, view: View): void {
  if (!inSource(app, view)) return;
  const src = view.buf.source;
  let [from, to] = ends(cursorsOf(app, view).at(-1)!);
  const whole = from === to;
  if (whole) {
    const w = wordAt(src, from);
    if (!w) return app.message("info", "no word at the cursor to find");
    [from, to] = w;
  }
  const n = to - from;
  const all = occurrences(src, src.slice(from, to), whole).map((s): [number, number] => [s, s + n]);
  intoEdit(app, view);
  cursorsOn(app, view, [[from, to], ...all.filter(([s]) => s !== from)]);
}

/** `m f`, and the find box's `ctrl+l` (PNL-D31): a cursor on every match of the window's search, as it finds them (inside
 *  a selection with `ctrl+f i`), into EDIT; the first is the match you're on. */
export async function searchMatches(app: App, view: View): Promise<void> {
  if (!view.find?.query) return app.message("info", "no search to take the matches of: ctrl+f f finds");
  if (!inSource(app, view)) return;
  const layout = app.currentLayout(view);
  let f = view.find;
  if (!f) return;
  if (f.pending) f = await computeFindReady(layout, f.query, f.current, f.whole, f.regex, false, view, f.within);
  if (f.error) return app.message("warn", f.error);
  const at = (row: number, col: number) => E.offsetAtPos(app, view, { row, col });
  const found = f.matches.map((m): [number, number] => [at(m.row, m.col), at(m.row, m.col + m.len)]);
  // The match you're on first; an empty one (a regex's `^`) is no place to type over.
  const first = found[Math.min(f.current, found.length - 1)];
  const rest = found.filter((m) => m !== first && m[1] > m[0]);
  if (!first || (first[1] === first[0] && !rest.length)) return app.message("info", `no match of “${f.query}”`);
  intoEdit(app, view);
  cursorsOn(app, view, first[1] > first[0] ? [first, ...rest] : rest);
}
