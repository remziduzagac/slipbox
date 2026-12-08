// Several cursors (PNL-T4, design.md § Several cursors): a window's cursors as a list in the order they came, the first
// where you started, the one the window shows the last added. Each is a place in the text and, selecting, the other end
// of its selection, both source offsets between characters, as typing selects; they follow every edit (the buffer's
// `editListeners`). A key or a command that acts at each cursor runs at each in turn, by their order in the text, the
// window put there and read back. They live in SOURCE view: leaving it, another file shown, the window's cursor moved or
// the text changed by anything but them (a click, a search, a move to one place, an undo), leaves one.

import { CONTENT_PANEL } from "../../../core/application/commands/panels.ts";
import type { NoteBuffer } from "../buffers/buffer.ts";
import type { App, View } from "../../app/runtime/app.ts";
import * as E from "./editing.ts";
import { endSnippet } from "./snippets.ts";

export interface Cursor {
  /** Where it is: between two characters while typing; in READ, before the character it's on. */
  at: number;
  /** The selection's other end, or null for a plain cursor. */
  anchor: number | null;
  /** A selection by whole rows (`ctrl+l l`). */
  line: boolean;
  /** When it was added: the first, where you started, is 0. */
  seq: number;
  /** While typing, where its typing started: `ctrl+u` and `ctrl+backspace` stop there, as at one cursor. */
  from?: number;
}

interface CursorSet {
  buf: NoteBuffer;
  /** In the order they were added. */
  list: Cursor[];
  /** The one the window shows. */
  active: Cursor;
  seq: number;
  listener: (at: number, length: number, text: string) => void;
  /** The window's cursor as they last left it, whether it was typing then, and the text's version. */
  left: { at: number; anchor: number | null; insert: boolean; version: number };
}

const sets = new Map<View, CursorSet>();
/** A command running at each cursor: the commands it runs act where they're run, not at each again. */
let inEach = false;

/** How many cursors a window has: one, unless several were added. */
export const cursorCount = (view: View | null | undefined): number => (view ? (sets.get(view)?.list.length ?? 1) : 1);

/** Whether a window has more than one cursor. */
export const several = (view: View | null | undefined): boolean => cursorCount(view) > 1;

/** The cursors but the one the window shows, for drawing. */
export function otherCursors(view: View): Cursor[] {
  const set = sets.get(view);
  return set ? set.list.filter((c) => c !== set.active) : [];
}

/** A window's cursors in the order they were added, the one it shows read from it: just its own with one. */
export function cursorsOf(app: App, view: View): Cursor[] {
  const set = sets.get(view);
  if (!set) return [{ ...fromView(app, view), seq: 0 }];
  Object.assign(set.active, fromView(app, view));
  return [...set.list];
}

/** A cursor's ends in order. */
export const ends = (c: { at: number; anchor: number | null }): [number, number] =>
  c.anchor === null ? [c.at, c.at] : [Math.min(c.at, c.anchor), Math.max(c.at, c.anchor)];

/** The window's cursor as a Cursor's place: while typing, as typing has it; in READ, the character it's on, a visual
 *  selection's characters as the text from the first to after the last, a selection by rows as their lines whole, the
 *  last one's break with them. */
export function fromView(app: App, view: View): Omit<Cursor, "seq"> {
  const at = E.offsetOf(app, view);
  const sel = view.sel;
  const from = view.insert ? view.insertFrom : undefined;
  if (!sel) return { at, anchor: null, line: false, from };
  const anchor = E.offsetAtPos(app, view, sel.anchor);
  if (view.insert) return { at, anchor: anchor === at ? null : anchor, line: sel.line, from };
  const src = view.buf.source;
  const [first, last] = [Math.min(at, anchor), Math.max(at, anchor)];
  const end = sel.line ? E.lineEnd(view, last) : last;
  const [a, b] = [sel.line ? E.lineStart(view, first) : first, end < src.length ? E.nextBoundary(src, end) : end];
  return at >= anchor ? { anchor: a, at: b, line: sel.line } : { anchor: b, at: a, line: sel.line };
}

/** The window put at a cursor: typing's selection while typing; in READ, a visual one on its characters. */
export function toView(app: App, view: View, c: Omit<Cursor, "seq">): void {
  if (view.insert) {
    view.insertFrom = c.from;
    if (c.anchor === null || c.anchor === c.at) {
      view.sel = null;
      E.placeAt(app, view, c.at, true);
    } else {
      E.selectTyped(app, view, c.anchor, c.at);
      if (view.sel) view.sel.line = c.line;
    }
    return;
  }
  view.sel = null;
  view.visual = null;
  if (c.anchor === null || c.anchor === c.at) return E.placeAt(app, view, c.at);
  const src = view.buf.source;
  const [from, to] = c.at > c.anchor ? [c.anchor, E.prevBoundary(src, c.at)] : [E.prevBoundary(src, c.anchor), c.at];
  view.visual = c.line ? "line" : "char";
  E.placeAt(app, view, from);
  app.views.select(view, { ...view.cur }, c.line);
  E.placeAt(app, view, to);
  app.moveCursor(view, view.cur, { extend: true });
}

/** An offset through an edit: past it, moved by what it added or took; inside what it took, at its start. */
const through = (o: number, at: number, d: number) => (o > at ? Math.max(at, o + d) : o);

/** The window's set, made with its cursor the first when it has none. */
function setOf(app: App, view: View): CursorSet {
  const had = sets.get(view);
  if (had) return had;
  const first = { ...fromView(app, view), seq: 0 };
  const left = { at: first.at, anchor: first.anchor, insert: !!view.insert, version: view.buf.version };
  const set: CursorSet = { buf: view.buf, list: [first], active: first, seq: 0, listener: () => {}, left };
  set.listener = (at, length, text) => {
    // An edit not made at them (another window's, a command not built for several, an undo): one is left, at once.
    if (!inEach) return end(view, set);
    const d = text.length - length;
    for (const c of set.list) {
      c.at = through(c.at, at, d);
      if (c.anchor !== null) c.anchor = through(c.anchor, at, d);
      if (c.from !== undefined) c.from = through(c.from, at, d);
    }
  };
  view.buf.editListeners.add(set.listener);
  sets.set(view, set);
  // Typing's popups act at one place: gone while there are several.
  app.completion = null;
  app.signature = null;
  endSnippet(app);
  return set;
}

/** One cursor again: the window's own, or the first, where you started (`escape`), the others gone. */
export function leaveOne(app: App, view: View, first = false): void {
  const set = sets.get(view);
  if (!set) return;
  if (first) toView(app, view, set.list[0]!);
  end(view, set);
}

function end(view: View, set: CursorSet): void {
  set.buf.editListeners.delete(set.listener);
  sets.delete(view);
}

/** Whether two cursors meet: at one place, or one's selection over the other. */
function meets(a: Cursor, b: Cursor): boolean {
  const [a0, a1] = ends(a);
  const [b0, b1] = ends(b);
  return a0 === b0 || (a0 < b1 && b0 < a1);
}

/** Cursors that meet become one, the one added first staying. */
function merge(set: CursorSet): void {
  const byPlace = [...set.list].sort((a, b) => ends(a)[0] - ends(b)[0] || a.seq - b.seq);
  const kept: Cursor[] = [];
  for (const c of byPlace) {
    const prev = kept[kept.length - 1];
    if (!prev || !meets(prev, c)) {
      kept.push(c);
      continue;
    }
    const [stay, gone] = prev.seq <= c.seq ? [prev, c] : [c, prev];
    if (set.active === gone) set.active = stay;
    kept[kept.length - 1] = stay;
  }
  set.list = set.list.filter((c) => kept.includes(c));
}

/** After cursors changed: those that met as one; the window at the one it shows, and that remembered, so a move by
 *  anything else is seen (`settleCursors`); one left, the set's over. */
function settle(app: App, view: View, set: CursorSet): void {
  merge(set);
  toView(app, view, set.active);
  const now = fromView(app, view);
  set.left = { at: now.at, anchor: now.anchor, insert: !!view.insert, version: view.buf.version };
  if (set.list.length < 2) end(view, set);
}

/** Cursors added (`m`'s entries), the last of them the one the window shows; the first, where you started, made from
 *  the window's cursor if there were none. Those meeting one already there become one. */
export function addCursors(app: App, view: View, places: { at: number; anchor: number | null }[]): void {
  const set = setOf(app, view);
  Object.assign(set.active, fromView(app, view));
  for (const p of places) {
    const c = { ...p, line: false, seq: ++set.seq, from: view.insert ? p.at : undefined };
    set.list.push(c);
    set.active = c;
  }
  settle(app, view, set);
}

/** The cursor added last taken away (`m u`, `m j`), the one before it shown; null when there's one. */
export function removeLast(app: App, view: View): Cursor | null {
  const set = sets.get(view);
  if (!set || set.list.length < 2) return null;
  Object.assign(set.active, fromView(app, view));
  const gone = set.list.pop()!;
  if (set.active === gone) set.active = set.list[set.list.length - 1]!;
  settle(app, view, set);
  return gone;
}

/**
 * `run` at each cursor in turn, by their order in the text, the window put at each and read back (`i`: the cursor's
 * place in that order). `undo`: `step`, its edits one undo step, as a command's; `hold`, in typing's open step, as one
 * cursor's typing is; `none`, as they come (moves, which edit nothing). Without several cursors, `run` once.
 */
export async function atEach(
  app: App,
  view: View,
  run: (i: number) => unknown,
  undo: "step" | "hold" | "none" = "none",
): Promise<void> {
  const set = sets.get(view);
  if (!set || set.list.length < 2 || inEach) return void (await run(0));
  Object.assign(set.active, fromView(app, view));
  const buf = view.buf;
  if (undo === "step") E.commandStep(app);
  if (undo !== "none") {
    buf.beginStep(set.active.at);
    buf.held = true;
  }
  inEach = true;
  try {
    const order = [...set.list].sort((a, b) => ends(a)[0] - ends(b)[0]);
    const done: Cursor[] = [];
    for (const [i, c] of order.entries()) {
      if (!set.list.includes(c)) continue;
      toView(app, view, c);
      await run(i);
      // Another file, or the window gone or out of SOURCE view: the rest stay where they are.
      if (app.view !== view || view.buf !== buf || !view.source) return end(view, set);
      Object.assign(c, fromView(app, view));
      done.push(c);
      // One not yet run that a done one now meets (a cut taking the line it was on too) is that one: run again, it
      // would act twice there.
      for (const o of [...set.list]) {
        const met = done.includes(o) ? undefined : done.find((d) => meets(d, o));
        if (met) absorb(set, met, o);
      }
    }
  } finally {
    inEach = false;
    buf.held = false;
    if (undo === "step") buf.endStep(set.active.at);
  }
  if (sets.get(view) === set) settle(app, view, set);
}

/** `gone` met `stay` and is one with it: the first, where you started, if either was; the one shown, if either was. */
function absorb(set: CursorSet, stay: Cursor, gone: Cursor): void {
  stay.seq = Math.min(stay.seq, gone.seq);
  if (set.active === gone) set.active = stay;
  set.list = set.list.filter((c) => c !== gone).sort((a, b) => a.seq - b.seq);
}

/** Plain cursors on one line as one, the one added first staying: a cut of the line takes it once. */
export function oneEachLine(app: App, view: View): void {
  const set = sets.get(view);
  if (!set) return;
  Object.assign(set.active, fromView(app, view));
  const byLine = new Map<number, Cursor>();
  for (const c of [...set.list]) {
    if (c.anchor !== null && c.anchor !== c.at) continue;
    const line = E.lineOf(view, c.at);
    const had = byLine.get(line);
    if (had) absorb(set, had, c);
    else byLine.set(line, c);
  }
  settle(app, view, set);
}

/** The commands that act at each cursor: every move but those to one place (the note's top and bottom, a line, the
 *  screen's rows, a jump label); growing, shrinking, the row, the ends swapped, the text objects; and SELECT's `t`
 *  entries, which change the text (edits, one undo step). */
const EACH =
  /^(cursor\.(?!jump|top|bottom|goto_line|screen_)|visual\.(grow|shrink|select_line|swap)\b|select\.(inside|around)\b)/;
const EDITS = /^edit\.(join|toggle_case|reflow|unwrap|move_line_up|move_line_down|surround_change|surround_delete)\b/;
/** Those that go to one place, which leave one cursor whether it moved or not: the note's top and bottom, a line, the
 *  screen's rows, a jump label, select all, a search's next match. */
const ONE = /^(cursor\.(jump|top|bottom|goto_line|screen_)|edit\.select_all\b|find\.(next|prev|word_next|word_prev)\b)/;
/** Those that ask for a key first (`f`, the surrounding marks): run once, the key then used at each (`markAtEach`). */
const ASKS = /^(cursor\.find_char|edit\.surround_(change|delete))\b/;
/** CONTENT's commands (design.md § Several cursors): one thing at the cursor, at the first cursor, where you started —
 *  but the switches, which act on no place. */
const FIRST = new Set(CONTENT_PANEL.rows.flatMap((r) => (r.run && !r.run.startsWith("ui.") ? [r.run] : [])));

/** A command run (`App.run`): typing's undo step closed first, so its edits are a step of their own (KEY-D26); at each
 *  cursor, one that acts at each. False for a command there's no such. */
export async function runCommand(app: App, spec: string): Promise<boolean> {
  E.commandStep(app);
  const run = () => app.registry.run(app, spec);
  const view = app.region === "content" ? app.view : null;
  const edits = EDITS.test(spec);
  if (view && !inEach && ONE.test(spec)) leaveOne(app, view);
  if (view && !inEach && FIRST.has(spec.split(" ")[0]!)) leaveOne(app, view, true);
  if (!view || inEach || !several(view) || !(EACH.test(spec) || edits)) return run();
  if (ASKS.test(spec)) {
    const found = await run();
    markAtEach(app, view, edits ? "step" : "none");
    return found;
  }
  let found = true;
  await atEach(app, view, async () => void (found = (await run()) && found), edits ? "step" : "none");
  return found;
}

/**
 * Before and after each key: a window's cursors are one again once it leaves SOURCE view, shows another file or
 * closes, or its cursor moved or its text changed by anything but them — a click, a search, a jump, a move to one
 * place, an undo, another window's edit. Going between READ and EDIT keeps them.
 */
export function settleCursors(app: App): void {
  const views = new Set(app.allViews());
  for (const [view, set] of sets) {
    if (!views.has(view) || view.buf !== set.buf || !view.source || view.buf.version !== set.left.version) {
      end(view, set);
      continue;
    }
    const now = fromView(app, view);
    // Into EDIT: each typing from where it is, as the window's cursor does.
    if (view.insert && !set.left.insert) for (const c of set.list) if (c !== set.active) c.from = c.at;
    if (!!view.insert !== set.left.insert)
      set.left = { ...set.left, at: now.at, anchor: now.anchor, insert: !set.left.insert };
    else if (now.at !== set.left.at || now.anchor !== set.left.anchor) end(view, set);
  }
}

/** `escape` with several cursors, outside a panel (design.md § Several cursors): the first left, where you started,
 *  its selection kept for the next `escape`; typing's undo step closed, as `escape` closes it. True when it took it. */
export function escapeCursors(app: App, view: View): boolean {
  if (!several(view)) return false;
  leaveOne(app, view, true);
  if (view.insert) E.restartStep(app, view, E.offsetOf(app, view));
  return true;
}

/** A command's next key at each cursor: a mark asked for (`ctrl+l t b`, `f`) read once, then used at each, and so on
 *  for the next one it asks for. */
export function markAtEach(app: App, view: View, undo: "step" | "none"): void {
  const ask = app.vim.awaitChar;
  if (!ask || !several(view)) return;
  // Its promise is the key's: the next key waits for the mark to be used at every cursor.
  app.vim.awaitChar = (ch) => {
    let next: typeof ask | null = null;
    const used = atEach(
      app,
      view,
      () => {
        app.vim.awaitChar = null;
        ask(ch);
        next ??= app.vim.awaitChar;
      },
      undo,
    ).then(() => {
      app.vim.awaitChar = next;
      if (next) markAtEach(app, view, undo);
    });
    return used;
  };
}
