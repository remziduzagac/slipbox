// Insert-key coordination, clipboard guards, selection and typing motions.

import type { App, View } from "../../../app/runtime/app.ts";
import type { Layout } from "../../../../core/rendering/layout/ir.ts";
import { cells } from "../cursor.ts";
import { keyChar } from "../../../shell/input/keys/decoding.ts";
import { autoPair, matchBracket } from "../../../../core/documents/editing/brackets.ts";
import { deleteTypedSelection, typedSelection } from "./selection.ts";
import { wrapSelectionTyped } from "../surround.ts";
import { insertText, nextBoundary, prevBoundary } from "./text.ts";
import { lineOf, lineText, offsetAtPos, offsetOf, placeAt } from "./position.ts";
import { stopInsert } from "./lifecycle.ts";
import { newline } from "./newline.ts";
import {
  backspace,
  deleteForward,
  deleteToLineEnd,
  deleteToLineStart,
  deleteWordBack,
  deleteWordForward,
} from "./deleting.ts";
import { commentLine, commentSelection, indentLine, indentSelection } from "./lines.ts";
import { copyLine, cutLine, openLine, pasteLine, selectLine } from "./line-actions.ts";

/**
 * Keys while typing (EDIT): text goes in; the arrows and friends move; `escape` goes back to READ. As in a desktop editor
 * (DF-D15), a move with `shift` selects, and what's typed next replaces the selection (`selectionKey`). Only the keys
 * `typingOwns` are sent here; the rest go on to the keymaps (KEY-D7).
 */
export async function insertKey(app: App, view: View, key: string): Promise<void> {
  const move = selectingMove(key);
  const moving = move ?? key;
  // A move closes typing's undo step (KEY-D26): what's typed after it is a step of its own. The selection's growing and
  // shrinking moves too, and ctrl+l's line; an escape that typing goes on after closes it without moving.
  const moves =
    MOVING.has(moving) || !!WORD_KEYS[moving] || BRACKET_KEYS.has(moving) || GROWING.has(key) || key === "ctrl+l";
  const closes = moves || key === "escape" || key === "ctrl+[";
  const from = closes ? offsetOf(app, view) : 0;
  await typingKey(app, view, key, move);
  if (closes && view.insert) restartStep(app, view, from, moves);
}

/**
 * Typing's undo step closed at `from` and a new one begun where the cursor is (KEY-D26). After a move the insert starts
 * again there too, as vim's does: ctrl+u and ctrl+backspace stop at it.
 */
export function restartStep(app: App, view: View, from: number, moved = false): void {
  const at = offsetOf(app, view);
  view.buf.endStep(from);
  view.buf.beginStep(at);
  if (moved) view.insertFrom = at;
}

/** The selection grown or shrunk by the text's structure (EG-D7). */
const GROWING = new Set(["alt+o", "alt+i"]);

async function typingKey(app: App, view: View, key: string, move: string | null): Promise<void> {
  if (key === "ctrl+v") {
    const version = view.buf.version;
    const reg = await app.pasteText();
    if (reg && !app.quitting && app.view === view && view.buf.version === version) {
      const text = reg.text.replace(/\r\n?/g, "\n").replaceAll("\n", view.buf.eol);
      // A line copied whole (ctrl+c or ctrl+x with nothing selected, y y): above the cursor's line, as a desktop editor
      // puts it.
      const r = typedSelection(app, view);
      if (reg.linewise && !(r && r[1] > r[0])) {
        view.sel = null;
        return pasteLine(app, view, text);
      }
      deleteTypedSelection(app, view);
      insertText(app, view, text);
    }
    return;
  }
  // Growing and shrinking the selection by the text's structure (EG-D7), as typing selects.
  if (key === "alt+o" || key === "alt+i") {
    if (key === "alt+o") await app.structure.grow(view);
    else app.structure.shrink(view);
    return;
  }
  if (move) selectTo(app, view, move);
  else if (!view.sel || !selectionKey(app, view, key)) insertKeyNow(app, view, key);
}

/** Typing's moves: the arrows, home and end, the page keys — and macOS's cmd+arrows, cmd+← / cmd+→ arriving as ctrl+a
 *  / ctrl+e — ctrl+← / ctrl+→ to the line's start and end beside them, ctrl+home / ctrl+end and ctrl+↑ / ctrl+↓ to
 *  the note's start and end, as cmd+↑ / cmd+↓; alt+↑ / alt+↓ by paragraph, alt+page keys half a page (KEY-D6). */
const MOVING = new Set([
  "left",
  "right",
  "up",
  "down",
  "home",
  "end",
  "pageup",
  "pagedown",
  "cmd+left",
  "cmd+right",
  "ctrl+a",
  "ctrl+e",
  "ctrl+left",
  "ctrl+right",
  "cmd+up",
  "cmd+down",
  "ctrl+home",
  "ctrl+end",
  "ctrl+up",
  "ctrl+down",
  "alt+up",
  "alt+down",
  "alt+pageup",
  "alt+pagedown",
]);

/** The matching bracket's keys (KEY-D6): ctrl+\\ and ctrl+shift+\\, the latter VS Code's. Moves, but none that selects. */
const BRACKET_KEYS = new Set(["ctrl+\\", "ctrl+shift+\\"]);

/**
 * Typing's own chords (DF-D15 and KEY-D6), besides its moves and their `shift` versions: what it does with `ctrl`,
 * `alt` or `cmd`. Every other such key, and every function key, isn't typing's: it goes on to the keymaps (KEY-D7).
 */
const TYPING_CHORDS = new Set([
  "ctrl+v",
  "ctrl+c",
  "ctrl+x",
  "ctrl+z",
  "ctrl+y",
  "ctrl+s",
  "ctrl+h",
  "ctrl+u",
  "ctrl+d",
  "ctrl+delete",
  "ctrl+backspace",
  "alt+backspace",
  "alt+delete",
  "ctrl+enter",
  "ctrl+shift+enter",
  "ctrl+]",
  "ctrl+/",
  "ctrl+_",
  "ctrl+[",
  "ctrl+l",
  "ctrl+n",
  "alt+/",
  "alt+o",
  "alt+i",
  "alt+b",
  "alt+f",
  "alt+left",
  "alt+right",
  ...BRACKET_KEYS,
]);

/**
 * Whether a key is typing's while typing (KEY-D7, design/tui.md § Modes and dispatch): printable characters, `space`,
 * `enter`, `tab`, `backspace`, `delete`, `escape` and the moves — any key without `ctrl`, `alt` or `cmd` that isn't a
 * function key — and typing's own chords. A key it doesn't own goes on to the keymaps, as in the read view: `ctrl+a`
 * too on a PC's keyboard, where the keymap has it select all (KEY-D12), and its `shift` pair, then no move's.
 */
export function typingOwns(key: string, keyboard: "mac" | "pc"): boolean {
  if (/(^|\+)f\d{1,2}$/.test(key)) return false;
  if (keyboard === "pc" && (key === "ctrl+a" || key === "ctrl+shift+a")) return false;
  if (!/(^|\+)(ctrl|alt|cmd)\+/.test(key)) return true;
  return MOVING.has(key) || TYPING_CHORDS.has(key) || selectingMove(key) !== null;
}

/** A key that selects while typing: one of typing's moves with `shift` added (`shift+left`, `ctrl+shift+right`,
 *  `shift+end`, `shift+pagedown`), as the move without it; null for any other key. Not alt+b / alt+f with it: they're
 *  what a Mac's terminal sends for option+← / option+→, which with shift it sends as alt+shift+arrows; and
 *  alt+shift+f formats (KEY-D6). alt+shift+home / end select to the note's top and bottom, as ctrl+shift+home / end:
 *  Windows Terminal keeps those for its scrolling. */
export function selectingMove(key: string): string | null {
  const note = NOTE_ENDS[key];
  if (note) return note;
  if (!/(^|\+)shift\+/.test(key) || BRACKET_KEYS.has(key)) return null;
  const move = key.replace(/(^|\+)shift\+/, "$1");
  return MOVING.has(move) || (WORD_KEYS[move] && move !== "alt+b" && move !== "alt+f") ? move : null;
}

/** A shifted move while typing: the selection from where it started (the cursor, the first time) to where it goes. */
function selectTo(app: App, view: View, move: string): void {
  if (!view.sel) app.views.select(view, { ...view.cur }, false);
  insertKeyNow(app, view, move);
  // Back where it started, nothing is selected.
  if (view.sel && view.sel.anchor.row === view.cur.row && view.sel.anchor.col === view.cur.col) view.sel = null;
}

/**
 * A key while typing with a selection (DF-D15), as a desktop editor has it: a character typed, `enter` or a paste
 * replaces it; `backspace`, `delete` and the other deleting keys delete it; `ctrl+c` copies it and `ctrl+x` cuts it;
 * `tab`, `shift+tab` and `ctrl+]` indent its lines, `ctrl+/` comments them (KEY-D6); `left` and `right` go to its
 * start and end; `escape` lets it go, find's highlights too; with closing pairs on, a bracket or a quote typed wraps it (EG-D8). Any other key
 * lets it go, then does what it does. True when the key is spent here.
 */
function selectionKey(app: App, view: View, key: string): boolean {
  switch (key) {
    // escape lets it go, and find's highlights with it, typing on: READ is the next escape's (KEY-D19).
    case "escape":
    case "ctrl+[":
      view.sel = null;
      view.find = null;
      return true;
    case "backspace":
    case "ctrl+h":
    case "delete":
    case "ctrl+backspace":
    case "alt+backspace":
    case "ctrl+u":
    case "ctrl+d":
    case "ctrl+delete":
    case "alt+delete":
      deleteTypedSelection(app, view);
      return true;
    // Its lines in or out a level, or commented (KEY-D6); ctrl+l takes the next line too.
    case "tab":
    case "ctrl+]":
      indentSelection(app, view, 1);
      return true;
    case "shift+tab":
      indentSelection(app, view, -1);
      return true;
    case "ctrl+/":
    case "ctrl+_":
      commentSelection(app, view);
      return true;
    case "ctrl+l":
      selectLine(app, view);
      return true;
    case "ctrl+c":
    case "ctrl+x": {
      const r = typedSelection(app, view);
      if (r && r[1] > r[0]) {
        const text = view.buf.source.slice(r[0], r[1]);
        app.copy(text);
        // What a paste puts where the clipboard can't be read back, as a yank's is.
        app.vim.register = { text, linewise: false };
      }
      if (key === "ctrl+x") deleteTypedSelection(app, view);
      return true;
    }
    case "left":
    case "right": {
      const r = typedSelection(app, view);
      view.sel = null;
      if (r) placeAt(app, view, key === "left" ? r[0] : r[1], true);
      return true;
    }
  }
  const typed = keyChar(key);
  // A mark typed over it wraps it, with closing pairs on (EG-D8).
  if (typed !== null && wrapSelectionTyped(app, view, typed)) return true;
  if (typed !== null || key === "enter" || key === "ctrl+v") deleteTypedSelection(app, view);
  else view.sel = null;
  return false;
}

/** The note's top and bottom selected with `alt+shift`, beside `ctrl+shift` (KEY-D6). */
const NOTE_ENDS: Record<string, string> = { "alt+shift+home": "ctrl+home", "alt+shift+end": "ctrl+end" };

/** Typing, by words: alt+← / alt+→ (macOS's option+arrows), alt+b / alt+f (what its terminals send); ctrl+← / ctrl+→
 *  go to the line's ends (KEY-D6). */
const WORD_KEYS: Record<string, -1 | 1> = {
  "alt+left": -1,
  "alt+b": -1,
  "alt+right": 1,
  "alt+f": 1,
};

/** A word back (to its start) or forward (to its end) from `at`, across lines: a run of letters and digits, or of
 *  other marks, past the spaces before it. */
export function wordFrom(text: string, at: number, dir: -1 | 1): number {
  if (dir < 0) return at - /(?:[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]+)?\s*$/u.exec(text.slice(0, at))![0].length;
  return at + /^\s*(?:[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]+)?/u.exec(text.slice(at))![0].length;
}

/**
 * Up to `n` rows up or down while typing (wrapped rows count), at the goal column, past a row's end allowed — only onto
 * rows of text. An arrow (`arrow`) past the lens's rule slides the lens on (KEY-D27); a page stops at the rule, however
 * few rows it is. The rows it went.
 */
function rowsWhileTyping(app: App, view: View, n: number, arrow = false): number {
  const layout = app.currentLayout(view);
  const step = n < 0 ? -1 : 1;
  let row = view.cur.row;
  for (let k = 0; k < Math.abs(n) && layout.lines[row + step]?.srcMap; k++) row += step;
  if (row === view.cur.row && arrow && view.live && layout.lines[row + step]?.lens)
    return slideWhileTyping(app, view, step);
  if (row === view.cur.row) return 0;
  const went = row - view.cur.row;
  toGoal(app, view, layout, row);
  return went;
}

/** An arrow past the lens's rule (KEY-D27): the line beyond it, the next a press, at the goal column; the lens slides on
 *  to its block, as it follows the cursor everywhere. The rows it went (one), or none at the note's first or last line. */
function slideWhileTyping(app: App, view: View, step: -1 | 1): number {
  const starts = view.buf.lineStarts();
  const last = view.buf.source.endsWith("\n") ? starts.length - 1 : starts.length;
  const at = offsetOf(app, view);
  const line = lineOf(view, at) + step;
  if (line < 1 || line > last) return 0;
  const goal = view.goal;
  // Selecting (`shift` with the arrow): the lens takes the selection's lines whole, as for a selection carried into it
  // (KEY-D10), so its other end keeps its column instead of falling back to a rendered row's line start.
  if (view.sel) {
    const from = lineOf(view, offsetAtPos(app, view, view.sel.anchor));
    view.lensRange = [Math.min(from, line), Math.max(from, line)];
  }
  // Its start going down, its end going up: the row of it the arrow reaches when it wraps.
  placeAt(app, view, starts[line - 1]! + (step > 0 ? 0 : lineText(view, line).length), true);
  view.goal = goal;
  // A line the lens can't hold (a JSON file's opening brace, which no card draws): nothing beyond the rule, as at the
  // note's ends.
  if (lineOf(view, offsetOf(app, view)) !== line) {
    placeAt(app, view, at, true);
    view.goal = goal;
    return 0;
  }
  toGoal(app, view, app.currentLayout(view), view.cur.row);
  return step;
}

/** The cursor onto `row` at the goal column, or the row's end if it's shorter, the goal kept for the next row. */
function toGoal(app: App, view: View, layout: Layout, row: number): void {
  const cs = cells(layout.lines[row]);
  const last = cs[cs.length - 1];
  const endCol = last ? last.x + last.w : 0;
  const goal = view.goal;
  const col = Math.min(goal, endCol);
  view.cur = { row, col: cs.find((c) => c.x + c.w > col)?.x ?? endCol };
  app.views.setCursorAnchor(view, layout);
  view.goal = goal;
}

/**
 * A page up or down while typing (DF-D15), as reading's page keys: the cursor a window's height less two rows on (half
 * the height, `half`: alt+pageup / alt+pagedown), and in source mode the view with it, so the cursor keeps its place on
 * the screen. In the lens it stops at the lens's rules.
 */
function pageWhileTyping(app: App, view: View, dir: -1 | 1, half = false): void {
  const top = view.top;
  const went = rowsWhileTyping(app, view, dir * Math.max(1, half ? Math.floor(view.height / 2) : view.height - 2));
  if (!went || view.live) return;
  // The view scrolled by as many rows as the cursor went, from where it was (the cursor's move may have scrolled it).
  const cur = view.cur;
  view.top = top;
  app.views.scrollBy(view, went, false);
  view.cur = cur;
  app.views.setCursorAnchor(view, app.currentLayout(view));
}

/**
 * alt+↑ / alt+↓ while typing (KEY-D6): to the blank line before the cursor's paragraph, or after it, past the blank
 * lines the cursor is on, as `{` and `}`; the text's start or end where there's none.
 */
function paragraphWhileTyping(app: App, view: View, dir: -1 | 1): void {
  const starts = view.buf.lineStarts();
  const last = view.buf.source.endsWith("\n") ? starts.length - 1 : starts.length;
  const blank = (n: number) => !lineText(view, n).trim();
  const inside = (n: number) => n >= 1 && n <= last;
  let n = lineOf(view, offsetOf(app, view));
  while (inside(n) && blank(n)) n += dir;
  while (inside(n) && !blank(n)) n += dir;
  if (n < 1) return placeAt(app, view, 0, true);
  if (n > last) return placeAt(app, view, view.buf.source.length - (view.buf.source.endsWith("\n") ? 1 : 0), true);
  placeAt(app, view, starts[n - 1] ?? 0, true);
}

/** ctrl+\\ / ctrl+shift+\\ while typing (KEY-D6): to the bracket matching the one after the cursor, or else the one
 *  before it, as their highlight pairs them; onto it, so the keys go back and forth. */
function bracketWhileTyping(app: App, view: View): void {
  const text = view.buf.source;
  const at = offsetOf(app, view);
  let to = matchBracket(text, at);
  if (to < 0 && at > 0) to = matchBracket(text, at - 1);
  if (to < 0) return app.message("info", "no bracket at the cursor to match");
  placeAt(app, view, to, true);
}

function insertKeyNow(app: App, view: View, key: string): void {
  const typed = keyChar(key);
  switch (key) {
    // Find's highlights first, then back to READ (KEY-D19): from the lens to RENDER · READ, from SOURCE · EDIT to
    // SOURCE · READ. A popup (the completion list, a snippet's stops) and the selection went before (input.ts).
    case "escape":
    case "ctrl+[":
      if (view.find) {
        view.find = null;
        return;
      }
      return stopInsert(app, view);
    // With nothing selected, the line (KEY-D6).
    case "ctrl+c":
      return copyLine(app, view);
    case "ctrl+x":
      return cutLine(app, view);
    case "ctrl+l":
      return selectLine(app, view);
    case "enter":
      return newline(app, view);
    case "ctrl+enter":
    case "ctrl+shift+enter":
      return openLine(app, view, key === "ctrl+enter");
    case "backspace":
    case "ctrl+h":
      return backspace(app, view);
    case "delete":
      return deleteForward(app, view);
    case "alt+backspace":
      return deleteWordBack(app, view);
    case "alt+delete":
      return deleteWordForward(app, view);
    case "ctrl+u":
    case "ctrl+backspace":
      return deleteToLineStart(app, view);
    case "ctrl+d":
    case "ctrl+delete":
      return deleteToLineEnd(app, view);
    case "ctrl+\\":
    case "ctrl+shift+\\":
      return bracketWhileTyping(app, view);
    case "ctrl+/":
    case "ctrl+_":
      return commentLine(app, view);
    case "tab":
    case "ctrl+]":
      return indentLine(app, view, 1);
    case "shift+tab":
      return indentLine(app, view, -1);
    case "left": {
      const at = offsetOf(app, view);
      const start = view.buf.lineStarts()[lineOf(view, at) - 1] ?? 0;
      return placeAt(app, view, at > start ? prevBoundary(view.buf.source, at) : at, true);
    }
    case "right": {
      const at = offsetOf(app, view);
      const src = lineOf(view, at);
      const end = (view.buf.lineStarts()[src - 1] ?? 0) + lineText(view, src).length;
      return placeAt(app, view, at < end ? nextBoundary(view.buf.source, at) : at, true);
    }
    case "home": {
      // The line's first non-blank character, or, there already, its start, as VS Code's (PNL-D8).
      const at = offsetOf(app, view);
      const line = lineOf(view, at);
      const start = view.buf.lineStarts()[line - 1] ?? 0;
      const first = start + (/^[ \t]*/.exec(lineText(view, line))?.[0].length ?? 0);
      return placeAt(app, view, at === first ? start : first, true);
    }
    case "cmd+left":
    case "ctrl+a":
    case "ctrl+left": {
      const at = offsetOf(app, view);
      return placeAt(app, view, view.buf.lineStarts()[lineOf(view, at) - 1] ?? 0, true);
    }
    case "cmd+up":
    case "ctrl+home":
    case "ctrl+up":
      return placeAt(app, view, 0, true);
    case "pageup":
    case "pagedown":
      return pageWhileTyping(app, view, key === "pageup" ? -1 : 1);
    case "alt+pageup":
    case "alt+pagedown":
      return pageWhileTyping(app, view, key === "alt+pageup" ? -1 : 1, true);
    case "alt+up":
    case "alt+down":
      return paragraphWhileTyping(app, view, key === "alt+up" ? -1 : 1);
    case "cmd+down":
    case "ctrl+end":
    case "ctrl+down": {
      // The last line's end (a final newline ends it; it starts none).
      const src = view.buf.source;
      return placeAt(app, view, src.endsWith("\n") ? src.length - 1 : src.length, true);
    }
    case "alt+left":
    case "alt+b":
    case "alt+right":
    case "alt+f":
      return placeAt(app, view, wordFrom(view.buf.source, offsetOf(app, view), WORD_KEYS[key]!), true);
    case "end":
    case "cmd+right":
    case "ctrl+e":
    case "ctrl+right": {
      const src = lineOf(view, offsetOf(app, view));
      return placeAt(app, view, (view.buf.lineStarts()[src - 1] ?? 0) + lineText(view, src).length, true);
    }
    case "up":
    case "down":
      return void rowsWhileTyping(app, view, key === "up" ? -1 : 1, true);
  }
  if (typed !== null && app.config.editor.auto_pairs && typed.length === 1) {
    // A pair closed as it's typed (25.3): its other half after the cursor, or one already there stepped over.
    const at = offsetOf(app, view);
    const pair = autoPair(view.buf.source, at, typed);
    if (pair !== null) {
      insertText(app, view, pair);
      return placeAt(app, view, at + 1, true);
    }
  }
  if (typed !== null) insertText(app, view, typed);
}
