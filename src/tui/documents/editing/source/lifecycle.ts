// READ and EDIT (KEY-D17, KEY-D19): into EDIT, typing at once, and back to READ, over the original view and buffer.

import type { App, View } from "../../../app/runtime/app.ts";
import { endSnippet } from "../snippets.ts";
import { cannotEdit, toEditing } from "./policy.ts";
import { lineOf, offsetOf, placeAt } from "./position.ts";
import { prevBoundary } from "./text.ts";

/**
 * Into EDIT at offset `at`, typing at once (KEY-D19): from RENDER · READ the window switches first, to the lens on the
 * cursor's block or to SOURCE view (`[editor] edit_in`); from SOURCE · READ it types where it is.
 */
export function startInsert(app: App, view: View, at: (v: View) => number, past = true): void {
  const why = cannotEdit(view);
  if (why) return app.message("warn", `${why} — not editing`);
  if (!toEditing(app, view)) return;
  view.sel = null;
  view.visual = null;
  const off = at(view);
  view.buf.beginStep(offsetOf(app, view));
  view.insert = true;
  placeAt(app, view, off, past);
  view.insertFrom = offsetOf(app, view);
}

/**
 * Into EDIT for a command that edits as typing would (KEY-D10), from READ in either view, at the cursor; typing's undo
 * step closed, so the command's edits are a step of their own, as from the palette while typing (KEY-D26). False,
 * nothing changed, when the window can't type (said why).
 */
export function editingFor(app: App, view: View): boolean {
  if (!view.insert) startInsert(app, view, (v) => offsetOf(app, v));
  if (!view.insert) return false;
  view.buf.endStep(offsetOf(app, view));
  return true;
}

/**
 * A command about to run (KEY-D26): while the focused window types, typing's undo step closes first, so the command's
 * own edits are a step apart from the typing around them. What's typed after it begins a new one
 * (`Input.settleTyping`).
 */
export function commandStep(app: App): void {
  const typing = app.region === "content" ? app.view : null;
  if (typing?.insert) typing.buf.endStep(offsetOf(app, typing));
}

/** What typing alone holds, gone as it ends (KEY-D26): its undo step closed at `at`; the completion popup, the
 *  signature and a snippet's stops (19.16, 25.8). */
export function endTyping(app: App, view: View, at: number): void {
  app.completion = null;
  app.signature = null;
  endSnippet(app);
  view.buf.lastInsert = at; // gi comes back here
  view.buf.endStep(at);
}

/**
 * Back to READ (KEY-D19): typing's undo step closes; the cursor steps back onto a character, as vim's does; a selection
 * made while typing goes. The lens, which is EDIT in RENDER, closes: RENDER · READ, the cursor on the cell of the place
 * it was on (KEY-T5). SOURCE · EDIT goes to SOURCE · READ, never out of SOURCE view.
 */
export function stopInsert(app: App, view: View): void {
  if (!view.insert) return;
  leaveTyping(app, view);
  if (view.live) app.lens.setViewMode(view, "rendered");
}

/** Typing ended where it is, the view left as it is: `stopInsert` but for the lens's closing, which a switch of view
 *  to RENDER does itself (`Lens.setViewMode`). */
export function leaveTyping(app: App, view: View): void {
  // Where typing stopped, read while still typing: a new layout pending (the index done, a grammar loaded) puts the
  // cursor back by typing's rule, past a line's last character. Read after, by READ's, it would be on that character,
  // and the cursor and gi one short.
  const at = offsetOf(app, view);
  view.insert = false;
  if (!view.visual) view.sel = null;
  endTyping(app, view, at);
  const start = view.buf.lineStarts()[lineOf(view, at) - 1] ?? 0;
  placeAt(app, view, at > start ? prevBoundary(view.buf.source, at) : at);
}
