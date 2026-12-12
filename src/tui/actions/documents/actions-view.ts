// The commands that move and view (`cursor.*`, `scroll.*`, `picture.*`, `visual.*`, `view.*`, `lens.*`): the cursor's
// motions; scrolling; a picture's size; selecting, SELECT's and select all; the view, keeping the mode; and the lens's
// size.

import { letGo, type Run, lay, withView } from "../actions.ts";
import * as C from "../../documents/editing/cursor.ts";
import type { App, View } from "../../app/runtime/app.ts";
import { editable } from "../../documents/editing/editable.ts";
import { bracketNear } from "../../../core/documents/editing/brackets.ts";
import * as E from "../../documents/editing/editing.ts";
import { cellOfOffset, offsetOfCell, readsByPlace, selectText } from "../../documents/editing/reading-text.ts";
import { selectObject } from "../../documents/editing/objects.ts";
import * as M from "../../documents/editing/cursor-entries.ts";
import { switchKeeping, toRendered } from "../../documents/editing/content.ts";
import type { ViewMode } from "../../documents/editing/lens.ts";
import type { Layout } from "../../../core/rendering/layout/ir.ts";
import { rowPlaces } from "../../../core/rendering/layout/places.ts";

/** Moving and viewing: the cursor's motions, scrolling, selecting, the view's mode and the lens. */
/** Where `scroll.cycle` puts the cursor's line, in turn. */
const CYCLE = ["center", "top", "bottom"] as const;
/** Where it last put a window's: the turn it took, and the window's top and cursor's row it left. */
const cycled = new WeakMap<View, { i: number; top: number; row: number }>();

export function viewActions(): Record<string, Run> {
  return {
    // cursor
    "cursor.left": motion((a, v, extend) => (!extend && selectionEdge(a, v, "start")) || C.left(lay(a, v), v.cur)),
    "cursor.right": motion((a, v, extend) => (!extend && selectionEdge(a, v, "end")) || C.right(lay(a, v), v.cur)),
    "cursor.up": motion((a, v) => C.vertical(lay(a, v), v.cur, -1, v.goal, goalAt(a, v)), { keepGoal: true }),
    "cursor.down": motion((a, v) => C.vertical(lay(a, v), v.cur, 1, v.goal, goalAt(a, v)), { keepGoal: true }),
    "cursor.word_prev": motion((a, v) => C.wordPrev(lay(a, v), v.cur)),
    "cursor.word_next": motion((a, v) => C.wordNext(lay(a, v), v.cur)),
    "cursor.word_end": motion((a, v) => C.wordEnd(lay(a, v), v.cur)),
    "cursor.line_start": motion((a, v) => C.lineStart(lay(a, v), v.cur)),
    "cursor.home": motion((a, v) => C.home(lay(a, v), v.cur)),
    "cursor.line_end": motion((a, v) => C.lineEnd(lay(a, v), v.cur)),
    "cursor.first_nonblank": motion((a, v) => C.firstNonBlank(lay(a, v), v.cur)),
    // The note's top and bottom. Selecting to them (ctrl+shift+home / end) in the read view: onto the first or last row,
    // the selection on the text (KEY-D14).
    "cursor.top": (a, arg) => withView(a, (v) => toEdge(a, v, "top", arg === "extend")),
    "cursor.bottom": (a, arg) => withView(a, (v) => toEdge(a, v, "bottom", arg === "extend")),
    "cursor.heading_prev": motion((a, v) => C.headingPrev(lay(a, v), v.cur)),
    "cursor.heading_next": motion((a, v) => C.headingNext(lay(a, v), v.cur)),
    "cursor.paragraph_prev": motion((a, v) => C.paragraphPrev(lay(a, v), v.cur)),
    "cursor.paragraph_next": motion((a, v) => C.paragraphNext(lay(a, v), v.cur)),
    "cursor.screen_top": motion((a, v) => C.firstNonBlank(lay(a, v), a.views.screenRow(v, "top"))),
    "cursor.screen_middle": motion((a, v) => C.firstNonBlank(lay(a, v), a.views.screenRow(v, "middle"))),
    "cursor.screen_bottom": motion((a, v) => C.firstNonBlank(lay(a, v), a.views.screenRow(v, "bottom"))),
    // ctrl+\ (25.3): by typing's rule in every view (PNL-D20), from the bracket at the cursor, else the one just before
    // it, to its match — by the text. In RENDER (KEY-D5) from the character the cursor's cell draws, onto the match's
    // cell; on a cell that maps to nothing, nothing.
    "cursor.match_bracket": (a) =>
      withView(a, (v) => {
        const read = !editable(v) && readsByPlace(a, v);
        if (!editable(v) && !read) return a.message("info", "the matching bracket goes by the text: ctrl+k k for it");
        const at = read ? offsetOfCell(a, v) : E.offsetOf(a, v);
        if (at === null) return;
        const to = bracketNear(v.buf.source, at);
        if (to < 0) return a.message("info", "no bracket at the cursor to match");
        if (!read) return void (letGo(v) && E.placeAt(a, v, to)); // not a selecting move: the selection let go
        // A bracket the read view doesn't draw (a link's): the next drawn cell (KEY-D14).
        const cell = cellOfOffset(a, v, to, "next");
        if (cell) extendOrMove(a, v, cell, false);
      }),
    // Jump labels (EG-D3): the words and links on screen labelled; the keys after are the labels' (labels.ts).
    "cursor.jump": (a) => a.labels.start(),
    // Syntax jumps (EG-D6): by the code's grammar, a note's fenced blocks (structure.ts); a panel's count repeats them.
    "cursor.function_next": (a) => withView(a, (v) => a.structure.jump(v, "function", 1)),
    "cursor.function_prev": (a) => withView(a, (v) => a.structure.jump(v, "function", -1)),
    "cursor.argument_next": (a) => withView(a, (v) => a.structure.jump(v, "argument", 1)),
    "cursor.argument_prev": (a) => withView(a, (v) => a.structure.jump(v, "argument", -1)),
    "cursor.block_next": (a) => withView(a, (v) => a.structure.jump(v, "block", 1)),
    "cursor.block_prev": (a) => withView(a, (v) => a.structure.jump(v, "block", -1)),
    "scroll.center": (a) => withView(a, (v) => a.views.scrollCursorTo(v, "center")),
    "scroll.top": (a) => withView(a, (v) => a.views.scrollCursorTo(v, "top")),
    "scroll.bottom": (a) => withView(a, (v) => a.views.scrollCursorTo(v, "bottom")),
    // `ctrl+f space z` (PNL-D16): the middle, then the top, then the bottom, while it's pressed again where it left the
    // window; anything else between, the middle again.
    "scroll.cycle": (a) =>
      withView(a, (v) => {
        const last = cycled.get(v);
        const i = last && last.top === v.top && last.row === v.cur.row ? (last.i + 1) % CYCLE.length : 0;
        a.views.scrollCursorTo(v, CYCLE[i]!);
        cycled.set(v, { i, top: v.top, row: v.cur.row });
      }),
    // The picture on the cursor's ▣ line (PIC-D3): at its own size or fitted to the window; scrolled sideways.
    // A picture's (PNL-T5): from SOURCE view, in RENDER; the picture whose rows hold the cursor; a caption button's
    // row.
    "picture.copy_path": (a, arg) => withPicture(a, arg, (v, at) => a.pictures.copy(v, at.row, "path", at.layout)),
    "picture.copy_caption": (a, arg) =>
      withPicture(a, arg, (v, at) => a.pictures.copy(v, at.row, "caption", at.layout)),
    "picture.copy_image": (a, arg) => withPicture(a, arg, (v, at) => a.pictures.copy(v, at.row, "image", at.layout)),
    "picture.size": (a) => withPicture(a, undefined, (v, at) => a.pictures.toggle(v, at.row, undefined, at.layout)),
    "picture.scroll_left": (a) => withPicture(a, undefined, (v, at) => a.pictures.scrollSideways(v, -1, at)),
    "picture.scroll_right": (a) => withPicture(a, undefined, (v, at) => a.pictures.scrollSideways(v, 1, at)),
    "cursor.goto_line": (a, arg) =>
      withView(a, (v) => {
        const go = (text: string) => {
          const n = Number(text.trim());
          if (!Number.isInteger(n) || n < 1) return a.message("warn", `not a line number: ${text}`);
          a.history.push(v);
          // Onto that line's text: in a rendered paragraph joined from several, not its row's end.
          a.placeAtLine(v, Math.min(n, v.buf.lineStarts().length));
        };
        if (arg) return go(arg);
        a.overlays.prompt("line", go, undefined, undefined, v);
      }),
    // A page or half without `shift` lets the selection go, as any move does (PNL-T6).
    "cursor.half_down": (a) =>
      withView(a, (v) => letGo(v) && a.views.scrollBy(v, Math.max(1, Math.floor(v.height / 2)), true)),
    "cursor.half_up": (a) =>
      withView(a, (v) => letGo(v) && a.views.scrollBy(v, -Math.max(1, Math.floor(v.height / 2)), true)),
    "cursor.page_down": (a, arg) =>
      withView(a, (v) => {
        const n = Math.max(1, v.height - 2);
        if (arg === "extend") extendOrMove(a, v, C.vertical(lay(a, v), v.cur, n, v.goal, goalAt(a, v)), true, true);
        else letGo(v) && a.views.scrollBy(v, n, true);
      }),
    "cursor.page_up": (a, arg) =>
      withView(a, (v) => {
        const n = Math.max(1, v.height - 2);
        if (arg === "extend") extendOrMove(a, v, C.vertical(lay(a, v), v.cur, -n, v.goal, goalAt(a, v)), true, true);
        else letGo(v) && a.views.scrollBy(v, -n, true);
      }),
    // SELECT's `l` (PNL-D9): the row selected (the line where the text is editable; while typing, as typing selects),
    // and each press the next one too.
    "visual.select_line": (a) =>
      withView(a, async (v) => {
        if (v.insert) return E.selectLine(a, v);
        if (v.sel?.line) return a.run("cursor.down extend");
        v.visual = "line";
        if (v.sel) v.sel.line = true;
        else a.views.select(v, { ...v.cur }, true);
      }),
    // cmd+a, and ctrl+a with a PC's keyboard (KEY-D12): the whole text, the cursor at its end; while typing as typing
    // selects; in the read view by the text, from its first drawn character to its last (KEY-D14), so it's copied by its
    // range; where the view doesn't read by place, by character from the first row's start to the last row's end.
    "edit.select_all": (a) =>
      withView(a, (v) => {
        // To the last line's end: a final line break ends it and starts none (as ctrl+end goes).
        if (v.insert)
          return E.selectTyped(a, v, 0, v.buf.source.length - (/\r?\n$/.exec(v.buf.source)?.[0].length ?? 0));
        if (readsByPlace(a, v) && selectText(a, v, 0, v.buf.source.length, false)) return;
        const layout = lay(a, v);
        v.visual = "char";
        a.views.select(v, C.lineStart(layout, { row: 0, col: 0 }), false);
        a.moveCursor(v, C.lineEnd(layout, { row: C.lastRow(layout), col: 0 }), { extend: true });
      }),
    "visual.swap": (a) =>
      withView(a, (v) => {
        if (!v.sel) return;
        const { anchor, inward } = v.sel;
        a.views.select(v, { ...v.cur }, v.sel.line);
        if (inward) v.sel!.inward = true;
        // Extending: a selection made while typing goes with a move that doesn't (PNL-T3).
        a.moveCursor(v, anchor, { extend: true });
      }),
    // SELECT's text objects (PNL-D9): `ctrl+l i w`, `ctrl+l o (`; a count after the mark, as the panel gives it. From
    // the palette, the next key is the mark.
    "select.inside": (a, arg) => withView(a, (v) => selectBy(a, v, "i", arg)),
    "select.around": (a, arg) => withView(a, (v) => selectBy(a, v, "a", arg)),
    // Several cursors (PNL-T4).
    "select.add_next": (a) => withView(a, (v) => M.addMatch(a, v, 1)),
    "select.add_previous": (a) => withView(a, (v) => M.addMatch(a, v, -1)),
    "select.skip_match": (a) => withView(a, (v) => M.addMatch(a, v, 1, true)),
    "select.remove_cursor": (a) => withView(a, (v) => M.removeCursor(a, v)),
    "select.add_above": (a) => withView(a, (v) => M.addRow(a, v, -1)),
    "select.add_below": (a) => withView(a, (v) => M.addRow(a, v, 1)),
    "select.row_ends": (a) => withView(a, (v) => M.rowEnds(a, v)),
    "select.every_match": (a) => withView(a, (v) => M.everyMatch(a, v)),
    "select.search_matches": (a) => withView(a, (v) => M.searchMatches(a, v)),
    // Growing the selection by syntax and back (EG-D7; structure.ts).
    "visual.grow": (a) => withView(a, (v) => a.structure.grow(v)),
    "visual.shrink": (a) => withView(a, (v) => a.structure.shrink(v)),
    // ctrl+k (KEY-D21): the other view, keeping the mode: READ stays READ, the lens goes to SOURCE · EDIT, and SOURCE ·
    // EDIT comes back to the lens on the cursor's block.
    // ctrl+k k (PNL-T5): the selection kept too, by its place in the file.
    "view.source": (a) => withView(a, (v) => switchKeeping(a, v, v.source ? rendered(v) : "source")),
    "view.live": (a) => withView(a, (v) => switchMode(a, v, v.live ? "rendered" : "live")),
    // The header's buttons (KEY-D23): Render and Source switch the view as ctrl+k does; Lens opens the lens; in the view
    // the window is in, nothing, but Render clicked in the lens closes it.
    "view.mode_read": (a) => withView(a, (v) => switchMode(a, v, v.source ? rendered(v) : "rendered")),
    "view.mode_lens": (a) => withView(a, (v) => switchMode(a, v, "live")),
    "view.mode_source": (a) => withView(a, (v) => switchMode(a, v, "source")),
    // The lens's size by hand, from the palette: a block more or less, kept as it moves; reset lets it size itself.
    "lens.grow": (a) => lensStep(a, 1),
    "lens.shrink": (a) => lensStep(a, -1),
    "lens.reset": (a) =>
      withView(a, (v) => {
        if (!v.live) return a.message("info", "the lens isn't open — space n l opens it");
        Object.assign(v, { lensSize: undefined, liveBase: undefined, layoutKey: "" });
      }),
  };
}

/**
 * A window switched to `mode`, then what it shows now said. In that mode already, nothing; refused (a file with no
 * render, a diff), `setViewMode`'s own message says why.
 */
function switchMode(a: App, v: View, mode: ViewMode): void {
  a.lens.setViewMode(v, mode);
}

/** RENDER in the mode a SOURCE window is in: the lens from EDIT, else RENDER · READ (KEY-D21). */
function rendered(v: View): ViewMode {
  return v.insert ? "live" : "rendered";
}

/** Where a vertical move lands on a row: the layout column drawn at the goal's screen column (Code.layoutCol). */
function goalAt(a: App, v: View): (row: number, col: number) => number {
  const layout = lay(a, v);
  return (row, col) => a.code.layoutCol(v, layout, row, col);
}

/** A text object selected: `arg` its letter or mark, then a count (`w 2`); none, the next key typed is the mark. */
function selectBy(a: App, v: View, kind: "i" | "a", arg?: string): Promise<void> | void {
  const m = /^(\S)(?:\s+(\d+))?\s*$/.exec(arg ?? "");
  if (m) return selectObject(a, v, kind, m[1]!, Math.max(1, Number(m[2] ?? 1)));
  a.vim.awaitChar = (ch) => void selectObject(a, v, kind, ch);
}

/** A cursor command: compute the target from the layout, then move (extending when asked). */
function motion(target: (a: App, v: View, extend: boolean) => C.Pos, opts: { keepGoal?: boolean } = {}): Run {
  return (a, arg) =>
    withView(a, (v) => {
      extendOrMove(a, v, target(a, v, arg === "extend"), arg === "extend", opts.keepGoal);
    });
}

/** Where `left` / `right` go with a selection they don't grow: its start or its end, as typing's do (§ Selection); a
 *  selection by whole rows, its first row's start or its last row's end. The move lets it go. */
function selectionEdge(a: App, v: View, edge: "start" | "end"): C.Pos | null {
  if (!v.sel) return null;
  const [first, last] = C.ordered(v.sel.anchor, v.cur);
  if (v.visual === "line") return edge === "start" ? C.lineStart(lay(a, v), first) : C.lineEnd(lay(a, v), last);
  return edge === "start" ? first : last;
}

/** The cursor moved, the selection extended when asked (`shift` with a move, SELECT's moves); else dropped, as
 *  typing's is (PNL-T6). */
function extendOrMove(a: App, v: View, to: C.Pos, extend: boolean, keepGoal?: boolean): void {
  a.moveCursor(v, to, { extend, keepGoal });
}

/**
 * The note's top and bottom (`ctrl+home`, `ctrl+end`…): the first row's first non-blank (KEY-D6); the bottom READ's
 * as typing's `ctrl+end` is the note's end, its last character (PNL-D35), and the last line's first non-blank while
 * typing. Selecting (`extend`, their `shift` forms) in the read view, `edgeCell`.
 */
function toEdge(a: App, v: View, edge: "top" | "bottom", extend: boolean): void {
  const layout = lay(a, v);
  const byPlace = !editable(v) && readsByPlace(a, v);
  const cell = byPlace && (extend || (edge === "bottom" && !v.insert)) ? edgeCell(layout, edge) : null;
  // Anchored where the cursor is before the last line's place is found, which moves it.
  if (extend && !v.sel) a.views.select(v, { ...v.cur }, v.visual === "line");
  const to =
    cell ??
    (edge === "top" ? C.top(layout) : !editable(v) ? C.bottom(layout) : v.insert ? lastLine(a, v) : lastChar(a, v));
  extendOrMove(a, v, to, extend);
  if (cell && v.sel) v.sel.inward = true;
}

/** The note's last character in editable text, read (PNL-D35): its last line's, or that line's start when it's empty. */
function lastChar(a: App, v: View): C.Pos {
  const n = lines(v);
  const text = E.lineText(v, n);
  const last = [...text].at(-1) ?? "";
  E.placeAt(a, v, (v.buf.lineStarts()[n - 1] ?? 0) + text.length - last.length);
  return { ...v.cur };
}

/**
 * Where selecting to the note's top or bottom goes in the read view: its first or last row, on that row's first or last
 * character with a place; where the row has none (a heading's bar, a picture, a table's border), as gg and G go there,
 * the selection's end standing for the nearest character inside it (`Selection.inward`).
 */
function edgeCell(layout: Layout, edge: "top" | "bottom"): C.Pos {
  const at = edge === "top" ? C.top(layout) : C.bottom(layout);
  const row = layout.lines[at.row];
  if (!row) return at;
  const p = rowPlaces(row);
  let x = -1;
  for (let k = 0; k < p.line.length; k++) if (p.line[k]! > 0 && (edge === "bottom" || x < 0)) x = k;
  // A wide character's first cell.
  while (x > 0 && p.line[x - 1] === p.line[x] && p.from[x - 1] === p.from[x]) x--;
  return x < 0 ? at : { row: at.row, col: x };
}

/**
 * The note's bottom where the text is editable: the last source line's first non-blank. (The last rendered row belongs
 * to its block's first line: in the lens, a move there would take the wrong line.)
 */
function lastLine(a: App, v: View): C.Pos {
  const n = lines(v);
  E.placeAt(a, v, (v.buf.lineStarts()[n - 1] ?? 0) + /^\s*/.exec(E.lineText(v, n))![0].length);
  return { ...v.cur };
}

/** The note's lines, the empty one after a final line break not counted. */
function lines(v: View): number {
  return Math.max(1, v.buf.lineStarts().length - (v.buf.source.endsWith("\n") ? 1 : 0));
}

function lensStep(a: App, step: 1 | -1): void {
  withView(a, (v) => {
    if (!v.live) return a.message("info", "the lens isn't open — space n l opens it");
    Object.assign(v, { lensStep: step, layoutKey: "" });
  });
}

/** A picture command's window and place: from SOURCE view, a note's switched to RENDER first (PNL-T5); the row a
 *  caption's button gives, else the picture's rows holding the cursor, in the lens what it holds. */
function withPicture(
  a: App,
  arg: string | undefined,
  run: (v: View, at: { layout: Layout; row: number }) => void | Promise<void>,
): void | Promise<void> {
  return withView(a, (v) => {
    if (v.source && v.buf.kind.group === "note" && !toRendered(a, v)) return;
    return run(v, arg === undefined ? a.pictures.place(v) : { layout: a.currentLayout(v), row: Number(arg) });
  });
}
