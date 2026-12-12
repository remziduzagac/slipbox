// CONTENT's own work on the window (PNL-T5, design.md § `ctrl+k`: CONTENT): `k` switching the view and keeping the
// selection, by its place in the file; `f`, `c` and `v` switching SOURCE view to RENDER first, as SELECT's `m` switches
// to SOURCE view; `f`, folding or unfolding the innermost fold the cursor's line is in.

import type { Layout } from "../../../core/rendering/layout/ir.ts";
import type { App, View } from "../../app/runtime/app.ts";
import { type ViewMode, viewMode } from "../../shell/input/modes.ts";
import { diffFold } from "../../workspace/git/views/changes/diffview.ts";
import { fromView, toView } from "./cursors.ts";
import { selectInRead } from "./objects.ts";
import { readsByPlace, selectedRange } from "./reading-text.ts";

/** The selection as the file's text: its ends, the cursor's `at`, and whether it takes rows. Null with none. */
type Kept = { anchor: number; at: number; line: boolean };

function keptSelection(app: App, view: View): Kept | null {
  const sel = view.sel;
  if (!sel) return null;
  if (readsByPlace(app, view)) {
    const r = selectedRange(app, view);
    if (!r || r.to <= r.from) return null;
    const back = view.cur.row < sel.anchor.row || (view.cur.row === sel.anchor.row && view.cur.col < sel.anchor.col);
    return back ? { anchor: r.to, at: r.from, line: sel.line } : { anchor: r.from, at: r.to, line: sel.line };
  }
  const c = fromView(app, view);
  return c.anchor === null || c.anchor === c.at ? null : { anchor: c.anchor, at: c.at, line: c.line };
}

/**
 * `ctrl+k k` (KEY-D21, PNL-T5): the other view, keeping the mode, the cursor and the selection, by their place in the
 * file: what was selected in RENDER is selected in SOURCE view, and back.
 */
export function switchKeeping(app: App, view: View, mode: ViewMode): void {
  const kept = keptSelection(app, view);
  app.lens.setViewMode(view, mode);
  if (!kept || viewMode(view) !== mode) return;
  // The cursor as the switch kept it, by its place: a selection of rows has its ends at the rows' ends, not there.
  const cursor = { ...view.cur };
  restore(app, view, kept);
  if (kept.line && view.sel) app.moveCursor(view, cursor, { extend: true });
}

function restore(app: App, view: View, kept: Kept): void {
  if (!readsByPlace(app, view)) return toView(app, view, { ...kept });
  const [from, to] = kept.at > kept.anchor ? [kept.anchor, kept.at] : [kept.at, kept.anchor];
  if (!selectInRead(app, view, from, to, kept.line) || kept.at > kept.anchor || !view.sel) return;
  // Made backwards: the cursor at its start, as it was.
  const end = view.sel.anchor;
  app.views.select(view, { ...view.cur }, kept.line);
  app.moveCursor(view, end, { extend: true });
}

/** RENDER in the mode a SOURCE window is in: the lens from EDIT, else RENDER · READ (KEY-D21). */
export const renderedFor = (view: View): ViewMode => (view.insert ? "live" : "rendered");

/** CONTENT's `f`, `c` and `v` from SOURCE view: the window switched to RENDER first. False when it can't be (a file
 *  with no render), `setViewMode` saying why. */
export function toRendered(app: App, view: View): boolean {
  if (view.source) app.lens.setViewMode(view, renderedFor(view));
  return !view.source;
}

/** The rows a fold is found in: in the lens, what the lens holds, laid out whole with its cells and details; else the
 *  window's. */
export function foldLayout(app: App, view: View): Layout {
  return view.live && view.liveBase ? view.liveBase.rendered : app.currentLayout(view);
}

/** A fold the cursor's line can be in: its lines, whether it's open, and how it opens or closes. */
interface Fold {
  from: number;
  to: number;
  open: boolean;
  set: (open: boolean) => void;
}

/** The folds of a window's rows: the code view's cells and runs of imports, HTML details. */
function folds(app: App, view: View, layout: Layout): Fold[] {
  const buf = view.buf;
  const out: Fold[] = [];
  for (const c of layout.cells ?? [])
    out.push({
      from: c.from,
      to: c.to,
      open: !buf.codeFolded.has(c.from),
      set: (open) => void (open ? buf.codeFolded.delete(c.from) : buf.codeFolded.add(c.from)),
    });
  const starts = new Set(layout.lines.flatMap((l) => (l.fold === undefined ? [] : [l.fold])));
  for (const run of buf.syntax?.code?.imports ?? [])
    if (starts.has(run.start))
      out.push({
        from: run.start,
        to: run.end,
        open: buf.codeOpen.has(run.start),
        set: (open) => void (open ? buf.codeOpen.add(run.start) : buf.codeOpen.delete(run.start)),
      });
  const seen = new Set<number>();
  for (const l of layout.lines) {
    const d = l.details;
    if (!d || seen.has(d.from)) continue;
    seen.add(d.from);
    // As opened or closed by hand now: the lens's rows were laid out when it opened.
    const open = app.html.openedByHand(buf, d.from) ?? d.open;
    out.push({ from: d.from, to: d.to, open, set: (open) => app.html.setOpen(buf, d.from, open) });
  }
  return out;
}

/**
 * `ctrl+k f` (PNL-T5): the innermost fold the cursor's line is in folded, or unfolded — a code cell, HTML details, the
 * code view's run of imports, a diff's unchanged lines (the section's, once built). "In" goes by source lines, a body
 * included. From SOURCE view, in RENDER; in the lens, what it holds. When the body the cursor is on folds away, the
 * cursor goes to its header, as a cell's does; in the lens it stays on its line, which the lens shows as text.
 */
export function foldHere(app: App, view: View): void {
  if (diffFold(app, view)) return;
  // A file with no rendered view (CSS, plain text) has no folds: none is asked of it, as the cell entries ask none of a
  // file with no cells, and it says what it says anywhere with none. Data that doesn't parse says why, from the switch.
  if (view.source && view.buf.kind.group !== "data" && !app.canRender(view.buf))
    return app.message("info", "nothing to fold here");
  if (!toRendered(app, view)) return;
  const line = app.cursorLine(view);
  const here = folds(app, view, foldLayout(app, view))
    .filter((f) => f.from <= line && line <= f.to)
    .sort((a, b) => a.to - a.from - (b.to - b.from) || b.from - a.from)[0];
  if (!here) return app.message("info", "nothing to fold here");
  here.set(!here.open);
  for (const v of app.allViews()) if (v.buf === view.buf) v.layoutKey = "";
  if (!here.open || line === here.from || view.live) return;
  const rows = app.currentLayout(view).lines;
  const row = rows.findIndex((l) => !l.decor && l.src >= here.from && l.src <= here.to);
  if (row < 0) return;
  if (rows[row]!.srcMap) app.placeAtLine(view, rows[row]!.src);
  else app.moveCursor(view, { row, col: 0 });
}
