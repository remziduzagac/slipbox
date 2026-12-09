// An editing command run on a selection made in READ (KEY-D10), as the palette's `'<,'>` runs one: the window goes into
// EDIT with that text selected as typing selects it, so the command takes it.

import type { App, View } from "../../app/runtime/app.ts";
import { ordered } from "./cursor.ts";
import { editable } from "./editable.ts";
import * as E from "./editing.ts";
import { selectedRange } from "./reading-text.ts";

/**
 * A selection made in READ carried into EDIT: from RENDER, the lens opens on all the lines it takes, however many
 * (taller than its window, it scrolls), or SOURCE view shows the note (`[editor] edit_in`); in SOURCE view, typing starts
 * there. Typing starts with the selection's text selected. True when it was; false when the switch was refused (said
 * why), the command to go no further; null, nothing changed, where there's no such selection, typing is on already, or
 * the note can't be edited: the command goes into EDIT as it would.
 */
export function carrySelection(app: App, view: View): boolean | null {
  if (view.insert || E.cannotEdit(view)) return null;
  const r = editable(view) ? sourceSelected(app, view) : wholeRows(view, selectedRange(app, view));
  if (!r) return null;
  if (!editable(view)) {
    const mode = app.lens.editMode(view);
    app.lens.setViewMode(view, mode);
    if (!editable(view)) return false;
    // Read by the lens's next layout, as typing starts.
    if (mode === "live") view.lensRange = [E.lineOf(view, r.from), E.lineOf(view, Math.max(r.from, r.to - 1))];
  }
  E.startInsert(app, view, () => r.from);
  if (!view.insert) return false;
  E.selectTyped(app, view, r.from, r.to);
  return true;
}

/** A selection by whole rows in RENDER (`ctrl+l l`) as its lines whole, the marks the rows draw (a bullet, a quote's
 *  `>`) and the break after them with it, as SOURCE view carries one (PNL-D30); else the text the selection holds. */
function wholeRows(view: View, r: { from: number; to: number } | null): { from: number; to: number } | null {
  if (!r || !view.sel?.line) return r;
  const starts = view.buf.lineStarts();
  const last = E.lineOf(view, Math.max(r.from, r.to - 1));
  return { from: starts[E.lineOf(view, r.from) - 1] ?? 0, to: starts[last] ?? view.buf.source.length };
}

/** Visual mode's selection in SOURCE · READ, as typing would select it: from its first character to after its last; a
 *  line-wise one's lines whole, to the start of the line after them. Null without one. */
function sourceSelected(app: App, view: View): { from: number; to: number } | null {
  if (!view.sel) return null;
  const [s, e] = ordered(view.sel.anchor, view.cur);
  const from = E.offsetAtPos(app, view, s);
  const to = E.offsetAtPos(app, view, e);
  const src = view.buf.source;
  if (view.visual === "line" || view.sel.line) {
    const starts = view.buf.lineStarts();
    return { from: starts[E.lineOf(view, from) - 1] ?? 0, to: starts[E.lineOf(view, to)] ?? src.length };
  }
  return { from, to: Math.min(E.nextBoundary(src, to), Math.max(to, E.lineEnd(view, to))) };
}
