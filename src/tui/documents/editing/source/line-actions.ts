// Typing's keys on whole lines (KEY-D6): selecting the line, copying and cutting it with nothing selected, a line so
// copied pasted above the cursor's, and opening a line below or above.

import type { App, View } from "../../../app/runtime/app.ts";
import { lineEnd, lineOf, lineStart, lineText, offsetOf, placeAt } from "./position.ts";
import { selectTyped, typedSelection } from "./selection.ts";
import { newline } from "./newline.ts";

/** Where the line after the one holding `at` starts; the text's end on the last line. */
function nextLineStart(view: View, at: number): number {
  return view.buf.lineStarts()[lineOf(view, at)] ?? view.buf.source.length;
}

/**
 * ctrl+l while typing: the cursor's line selected, its break too, the cursor at the next line's start; again, the next
 * line too. A selection that isn't whole lines grows to the lines it covers.
 */
export function selectLine(app: App, view: View): void {
  const at = offsetOf(app, view);
  const r = typedSelection(app, view) ?? [at, at];
  const from = lineStart(view, r[0]);
  // A selection ending at a line's start doesn't cover that line (as tab and ctrl+/ count them): it's taken only when
  // the selection is whole lines already, the next one with each press.
  const endsAtStart = r[1] > r[0] && r[1] === lineStart(view, r[1]);
  const to = endsAtStart && r[0] !== from ? r[1] : nextLineStart(view, r[1]);
  selectTyped(app, view, from, to);
}

/** The cursor's line with its break (one added on a last line without one), as a desktop editor copies it. */
function wholeLine(view: View, at: number): { from: number; to: number; text: string } {
  const from = lineStart(view, at);
  const to = nextLineStart(view, at);
  const text = view.buf.source.slice(from, to);
  return { from, to, text: to === view.buf.source.length && !text.endsWith("\n") ? text + view.buf.eol : text };
}

/** ctrl+c while typing with nothing selected: the cursor's line copied whole, as a line (ctrl+v puts it above). */
export function copyLine(app: App, view: View): void {
  const { text } = wholeLine(view, offsetOf(app, view));
  app.vim.register = { text, linewise: true };
  app.copy(text, true, "the line");
}

/** ctrl+x while typing with nothing selected: the cursor's line cut whole, the cursor on the line that took its place,
 *  at its column where it reaches. */
export function cutLine(app: App, view: View): void {
  const at = offsetOf(app, view);
  const { from, to, text } = wholeLine(view, at);
  app.vim.register = { text, linewise: true };
  app.copy(text, true, "the line");
  // The last line has no break after it: the one before it goes with it, so no empty line is left behind.
  const cutFrom = to === view.buf.source.length && from > 0 && !view.buf.source.endsWith("\n") ? from - 1 : from;
  view.buf.edit(cutFrom, to - cutFrom, "");
  // The last line cut from a text ending in a line break: no line takes its place, the one before it has the cursor
  // (past that break is no line at all).
  const src = view.buf.source;
  const after = Math.min(cutFrom, src.length);
  const here = lineStart(view, after === src.length && after > 0 && src.endsWith("\n") ? after - 1 : after);
  placeAt(app, view, Math.min(here + (at - from), lineEnd(view, here)), true);
}

/** ctrl+v while typing with a line copied whole and nothing selected: put above the cursor's line, the cursor kept on
 *  its character. */
export function pasteLine(app: App, view: View, text: string): void {
  const at = offsetOf(app, view);
  const line = text.endsWith(view.buf.eol) ? text : text + view.buf.eol;
  view.buf.edit(lineStart(view, at), 0, line);
  placeAt(app, view, at + line.length, true);
}

/** ctrl+enter / ctrl+shift+enter while typing, and `o` / `O`: a line opened below or above the cursor's (its indent
 *  kept, a list going on below, an empty item too), the cursor on it. */
export function openLine(app: App, view: View, below: boolean): void {
  view.sel = null;
  const at = offsetOf(app, view);
  if (below) {
    placeAt(app, view, lineEnd(view, at), true);
    return newline(app, view, true);
  }
  const start = lineStart(view, at);
  const indent = /^\s*/.exec(lineText(view, lineOf(view, at)))![0];
  view.buf.edit(start, 0, indent + view.buf.eol);
  placeAt(app, view, start + indent.length, true);
}
