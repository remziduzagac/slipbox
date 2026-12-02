// Line indentation, comments and undoable line movement.

import type { App, View } from "../../../app/runtime/app.ts";
import { indentUnit } from "../../../../core/documents/editing/indent.ts";
import { type CommentStyle, commentStyle, toggleComments } from "../../../../core/documents/editing/comments.ts";
import { lineOf, lineText, offsetAtPos, offsetOf, placeAt } from "./position.ts";
import { cannotEdit, toEditing } from "./policy.ts";
import { selectTyped, typedSelection } from "./selection.ts";

/** Tab / shift+tab: indent or outdent the cursor's line a level, as the file indents (25.1): a tab, or its spaces. */
export function indentLine(app: App, view: View, dir: 1 | -1): void {
  const at = offsetOf(app, view);
  const src = lineOf(view, at);
  const start = view.buf.lineStarts()[src - 1] ?? 0;
  const indent = view.buf.indent();
  if (dir === 1) {
    const unit = indentUnit(indent);
    view.buf.edit(start, 0, unit);
    return placeAt(app, view, at + unit.length, true);
  }
  const n = outdentLength(lineText(view, src), indent.size);
  if (!n) return;
  view.buf.edit(start, n, "");
  placeAt(app, view, Math.max(start, at - n), true);
}

/** How a line of the file is commented (25.2): its own part's language (a component's script, its style), else the
 *  file's; null for one with no comments. */
export function commentStyleAt(view: View, line: number): CommentStyle | null {
  const buf = view.buf;
  return commentStyle(buf.syntax?.languages.get(line) ?? buf.kind.format);
}

/** ctrl+/ while typing (25.2): the line's comment toggled, the cursor kept on the character it was on. */
export function commentLine(app: App, view: View): void {
  const at = offsetOf(app, view);
  const src = lineOf(view, at);
  const style = commentStyleAt(view, src);
  if (!style) return app.message("info", `${view.buf.kind.format} has no comments`);
  const start = view.buf.lineStarts()[src - 1] ?? 0;
  const line = lineText(view, src);
  const next = toggleComments([line], style)?.[0];
  if (next === undefined || next === line) return;
  // Where the line's own text starts, before and after: past the marker (and its space) where it's commented.
  const head = /^[ \t]*/.exec(line)![0].length;
  const marker = "line" in style ? style.line : style.open;
  const after = (text: string) =>
    head + (text.slice(head).startsWith(marker) ? marker.length + (text[head + marker.length] === " " ? 1 : 0) : 0);
  const [was, now] = [after(line), after(next)];
  const col = at - start;
  view.buf.edit(start, line.length, next);
  placeAt(app, view, start + Math.min(next.length, col <= head ? col : col < was ? now : col - was + now), true);
}

/** The lines a selection made while typing covers: a last line it only reaches the start of isn't one of them. */
function selectedLines(view: View, r: [number, number]): [number, number] {
  const first = lineOf(view, r[0]);
  const last = lineOf(view, r[1]);
  const atStart = r[1] === (view.buf.lineStarts()[last - 1] ?? 0);
  return [first, last > first && atStart ? last - 1 : last];
}

/** The lines from offset `x` to `y`; while typing, a last one only reached at its start isn't one (`selectedLines`). */
function linesOf(view: View, x: number, y: number): [number, number] {
  const r: [number, number] = [Math.min(x, y), Math.max(x, y)];
  return view.insert ? selectedLines(view, r) : [lineOf(view, r[0]), lineOf(view, r[1])];
}

/** The lines a selection covers, made while typing or in visual mode; null without one. */
export function selectionLines(app: App, view: View): [number, number] | null {
  if (!view.sel || !(view.insert || view.visual)) return null;
  return linesOf(view, offsetAtPos(app, view, view.sel.anchor), offsetOf(app, view));
}

/**
 * Part of the text replaced, and `marks` (offsets) moved with it: those after it by what it added or took, those inside
 * it to its start or as far into the new text; one at its start stays, before what's put there.
 */
export function replaceKeeping(view: View, from: number, length: number, text: string, marks: number[]): void {
  view.buf.edit(from, length, text);
  const to = from + length;
  for (let k = 0; k < marks.length; k++) {
    const x = marks[k]!;
    if (x <= from) continue;
    marks[k] = x >= to ? x + text.length - length : from + Math.min(x - from, text.length);
  }
}

/**
 * tab / shift+tab and ctrl+] with a selection while typing (KEY-D6): each line it covers in or out a level, as the file
 * indents (blank lines not indented); the selection kept on the same text.
 */
export function indentSelection(app: App, view: View, dir: 1 | -1): void {
  const r = typedSelection(app, view);
  if (!r || !view.sel) return indentLine(app, view, dir);
  const marks = [offsetAtPos(app, view, view.sel.anchor), offsetOf(app, view)];
  const [first, last] = selectedLines(view, r);
  const indent = view.buf.indent();
  for (let n = last; n >= first; n--) {
    const start = view.buf.lineStarts()[n - 1] ?? 0;
    const text = lineText(view, n);
    if (dir === 1 && text.trim()) replaceKeeping(view, start, 0, indentUnit(indent), marks);
    else if (dir === -1) {
      const k = outdentLength(text, indent.size);
      if (k) replaceKeeping(view, start, k, "", marks);
    }
  }
  selectTyped(app, view, marks[0]!, marks[1]!); // the same text selected again
}

/** ctrl+/ with a selection while typing (KEY-D6): the lines it covers commented, or uncommented when they all are, as
 *  `g c` does them; the selection kept on the same text. */
export function commentSelection(app: App, view: View): void {
  const r = typedSelection(app, view);
  if (!r || !view.sel) return commentLine(app, view);
  const [first, last] = selectedLines(view, r);
  const style = commentStyleAt(view, first);
  if (!style) return app.message("info", `${view.buf.kind.format} has no comments`);
  const lines = Array.from({ length: last - first + 1 }, (_, k) => lineText(view, first + k));
  const next = toggleComments(lines, style);
  if (!next) return;
  const marks = [offsetAtPos(app, view, view.sel.anchor), offsetOf(app, view)];
  for (let k = lines.length - 1; k >= 0; k--) {
    const [was, now] = [lines[k]!, next[k]!];
    if (was === now) continue;
    // Only what changed (the marker after the indent, mostly), so a place on the line's own text moves with it.
    let p = 0;
    while (p < was.length && p < now.length && was[p] === now[p]) p++;
    let q = 0;
    while (q < was.length - p && q < now.length - p && was[was.length - 1 - q] === now[now.length - 1 - q]) q++;
    const start = (view.buf.lineStarts()[first + k - 1] ?? 0) + p;
    replaceKeeping(view, start, was.length - p - q, now.slice(p, now.length - q), marks);
  }
  selectTyped(app, view, marks[0]!, marks[1]!); // the same text selected again
}

/** How much of a line's start a level out takes: its first tab, or up to `size` spaces. */
export function outdentLength(line: string, size: number): number {
  if (line.startsWith("\t")) return 1;
  return new RegExp(`^ {0,${size}}`).exec(line)![0].length;
}

/**
 * Move the cursor's line — or, in visual mode and while typing (KEY-D10), the selected lines — up or down past its
 * neighbour, one undo step; the cursor (and the selection) go with them. From the render, the window switches to
 * editing first, as the other editing keys do (the lens's first press only opens it).
 */
export function moveLines(app: App, view: View, dir: -1 | 1): void {
  const why = cannotEdit(view);
  if (why) return app.message("warn", `${why} — not editing`);
  if (!toEditing(app, view)) return;
  const buf = view.buf;
  const src = buf.source;
  const lines = src.split("\n");
  const real = src.endsWith("\n") ? lines.length - 1 : lines.length; // the empty string after a final newline is no line
  const cur = offsetOf(app, view);
  const anchor = view.sel && (view.visual || view.insert) ? offsetAtPos(app, view, view.sel.anchor) : cur;
  const [a, b] = linesOf(view, cur, anchor);
  if (dir < 0 ? a <= 1 : b >= real) return;
  const starts = buf.lineStarts();
  // Each line without its break (a CRLF one's \r too), joined again with the note's own; the
  // range ends before the last line's break, which stays where it is.
  const bare = (n: number) => lines[n]!.replace(/\r$/, "");
  const eol = buf.eol;
  const block = lines
    .slice(a - 1, b)
    .map((_, k) => bare(a - 1 + k))
    .join(eol);
  const other = bare(dir < 0 ? a - 2 : b);
  const from = starts[dir < 0 ? a - 2 : a - 1]!;
  const to = (starts[dir < 0 ? b - 1 : b] ?? src.length) + bare(dir < 0 ? b - 1 : b).length;
  const text = dir < 0 ? `${block}${eol}${other}` : `${other}${eol}${block}`;
  const moveBy = dir < 0 ? -(other.length + eol.length) : other.length + eol.length;
  buf.beginStep(cur);
  buf.edit(from, to - from, text, cur);
  buf.endStep(cur + moveBy);
  // A selection made while typing, kept on the lines: an end at the start of the line after them, too.
  if (view.insert && view.sel) return selectTyped(app, view, anchor + moveBy, cur + moveBy);
  if (view.sel && view.visual) {
    placeAt(app, view, anchor + moveBy);
    view.sel = { ...view.sel, anchor: { ...view.cur } };
  }
  placeAt(app, view, cur + moveBy);
}
