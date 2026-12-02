// The read view by the note's text (KEY-T6, KEY-D14): the offset of the character a cell draws, the cell drawing an
// offset — snapped inward from a character the read view doesn't draw — a stretch of the text selected by its ends'
// cells, and the block a cell that maps to nothing is in. What `%`, growing the selection and text objects go by there.

import type { App, View } from "../../app/runtime/app.ts";
import { cellOfPlace, placeOfCell } from "../../../core/rendering/layout/places.ts";
import type { Pos } from "./cursor.ts";
import * as E from "./editing.ts";

/** Whether `view` is a Markdown note's read view whose layout is its text's: its cells' places are this text's. */
export function readsByPlace(app: App, view: View): boolean {
  const kind = view.buf.kind;
  return (
    !view.source &&
    !view.live &&
    kind.group === "note" &&
    kind.format === "markdown" &&
    !app.isCodeDocument(view.buf) &&
    view.buf.parseCurrent
  );
}

/** Whether a selection in `view` is drawn and copied by its range in the file (KEY-D14): the read view's. */
export function selectsByRange(app: App, view: View): boolean {
  return !view.source && !view.live && !app.isCodeDocument(view.buf);
}

/** The offset of the character the cell at `pos` draws; null on a cell that maps to nothing, or while the layout is of
 *  an older parse than the text (its places another text's). */
export function offsetOfCell(app: App, view: View, pos: Pos = view.cur): number | null {
  if (!view.buf.parseCurrent) return null;
  const place = placeOfCell(app.currentLayout(view).lines[pos.row], pos.col);
  if (!place) return null;
  const start = view.buf.lineStarts()[place.line - 1];
  return start === undefined ? null : Math.min(view.buf.source.length, start + place.column);
}

/**
 * The cell drawing offset `at`; on a character the read view doesn't draw, the next drawn cell (`next`: the cursor, a
 * selection's start) or the previous one (`prev`: a selection's end), on the nearest line with one (§ The cursor).
 */
export function cellOfOffset(app: App, view: View, at: number, toward: "next" | "prev"): Pos | null {
  const line = E.lineOf(view, at);
  const start = view.buf.lineStarts()[line - 1] ?? 0;
  return cellOfPlace(app.currentLayout(view), { line, column: at - start }, toward);
}

/**
 * The text from `from` to `to` (after its last character) selected in visual mode: from its first drawn cell to its
 * last, by whole rows when `linewise`. False, and nothing changed, when it draws no cell.
 */
export function selectText(app: App, view: View, from: number, to: number, linewise: boolean): boolean {
  const ends = drawnEnds(app, view, from, to);
  if (!ends) return false;
  view.visual = linewise ? "line" : "char";
  app.views.select(view, ends[0], linewise);
  app.moveCursor(view, ends[1]);
  return true;
}

/** The text from `from` to `to` as the read view would select it: from its first drawn character to after its last. */
export function drawnText(app: App, view: View, from: number, to: number): { from: number; to: number } | null {
  const ends = drawnEnds(app, view, from, to);
  if (!ends) return null;
  const last = offsetOfCell(app, view, ends[1])!;
  return { from: offsetOfCell(app, view, ends[0])!, to: E.nextBoundary(view.buf.source, last) };
}

/** The cells of the first and last characters from `from` to `to` that the read view draws; null for none. */
function drawnEnds(app: App, view: View, from: number, to: number): [Pos, Pos] | null {
  const last = Math.max(from, E.prevBoundary(view.buf.source, to));
  const a = cellOfOffset(app, view, from, "next");
  const b = cellOfOffset(app, view, last, "prev");
  if (!a || !b) return null;
  const [x, y] = [offsetOfCell(app, view, a), offsetOfCell(app, view, b)];
  return x === null || y === null || x > y ? null : [a, b];
}

/**
 * The rows of the top-level block holding row `row` (a picture, a diagram, a table, a list), its gaps left out: what a
 * text object takes on a cell that maps to nothing (KEY-D5). Null where no block holds it.
 */
export function blockRows(app: App, view: View, row: number): [number, number] | null {
  const lines = app.currentLayout(view).lines;
  const src = lines[row]?.src;
  if (src === undefined || lines[row]!.gap) return null;
  const node = view.buf.parsed.tree.children.find(
    (n) => n.position && n.position.start.line <= src && src <= n.position.end.line,
  );
  if (!node?.position) return null;
  const { start, end } = node.position;
  const inside = (i: number) => !lines[i]!.gap && lines[i]!.src >= start.line && lines[i]!.src <= end.line;
  let first = row;
  while (first > 0 && inside(first - 1)) first--;
  let last = row;
  while (last < lines.length - 1 && inside(last + 1)) last++;
  return [first, last];
}

/** The block's whole rows around the cursor selected, by rows. False where no block holds it. */
export function selectBlock(app: App, view: View): boolean {
  const rows = blockRows(app, view, view.cur.row);
  if (!rows) return false;
  view.visual = "line";
  app.views.select(view, { row: rows[0], col: 0 }, true);
  app.moveCursor(view, { row: rows[1], col: 0 });
  return true;
}
