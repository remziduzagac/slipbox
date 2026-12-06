// READ's key grammar (KEY-D22), in either view: a count before a move, and visual mode's counts and text objects.
import type { App, View } from "../../../app/runtime/app.ts";
import * as E from "../../../documents/editing/editing.ts";
import { keyChar } from "../keys.ts";
import { takeCount } from "./state.ts";
import { ONCE, textObject } from "./motions.ts";
import { STRUCTURE_OBJECTS } from "../../../documents/editing/structure.ts";
import { offsetOfCell, readsByPlace, selectBlock, selectText } from "../../../documents/editing/reading-text.ts";
/** What a key alone runs, by the keymaps in force (a floating window's own over the note's). */
export type Binding = (key: string) => string | null | undefined;

/**
 * Before the keymaps, in READ (KEY-D5, KEY-D22), in either view: a count, its digits kept as typed, and a move after it
 * run that many times; `0` a move when no count has begun. `binding` is what the key runs, by the keymaps in force (a floating
 * window's own over the note's: the merge screen's `b` keeps both sides). The key's handling when it's used here; else
 * null, at once (a key going on reaches the keymaps in the same turn), and the count stays for the command the key runs
 * to read (`4 g g`).
 */
export function countKey(app: App, key: string, binding: Binding): Promise<void> | null {
  const s = app.vim;
  if (app.pending.length) return null;
  if (/^[1-9]$/.test(key) || (key === "0" && s.count)) {
    s.count += key;
    return Promise.resolve();
  }
  if (!s.count) return null;
  const spec = binding(key);
  if (lineless(key, spec)) {
    s.count = "";
    return null;
  }
  return countedMove(app, key, spec) ? repeat(app, spec!, takeCount(app)) : null;
}

async function repeat(app: App, spec: string, n: number): Promise<void> {
  for (let k = 0; k < n; k++) await app.run(spec);
}

/**
 * The note's top or bottom by a key other than vim's (`ctrl+end`, `cmd+up`, `ctrl+up`, `ctrl+shift+home`…): a count
 * before it is dropped, one jump, as `%` makes. `shift+g` and `g g` (a sequence, never seen here) read it as the note's
 * line. By the key, not the command, on purpose (KEY-D5): only those two read a count as a line, so a key of your own
 * bound to the note's top or bottom drops it too.
 */
function lineless(key: string, spec: string | null | undefined): boolean {
  return key !== "shift+g" && /^cursor\.(top|bottom)( extend)?$/.test(spec ?? "");
}

/** A move a count repeats: not G (a line number), f or t (they read it), `%` (one jump: the count dropped), or a key
 *  that starts a sequence (`g g`). */
function countedMove(app: App, key: string, spec: string | null | undefined): boolean {
  return (
    !!spec?.startsWith("cursor.") &&
    spec !== "cursor.bottom" &&
    !spec.startsWith("cursor.find_") &&
    !ONCE.has(spec) &&
    !app.keymap.isPrefix(key)
  );
}

/**
 * Before the keymaps, in visual mode, READ's in either view: a count (v2j) and, in SOURCE view or where the rendered
 * view's cells have their places, `i` or `a` and a text object, which becomes the selection (viw, vi(, vap). `binding`:
 * what a key after a count runs (`countKey`'s).
 */
export async function visualKey(
  app: App,
  view: View,
  key: string,
  dispatch: () => Promise<void>,
  binding: Binding = (k) => app.visualKeys.lookup(k) ?? app.keymap.lookup(k),
): Promise<void> {
  const s = app.vim;
  if (s.visualObject) {
    const kind = s.visualObject;
    s.visualObject = null;
    const ch = key === "escape" ? null : keyChar(key);
    if (ch === null) return;
    // RENDER: from the character the cursor's cell draws; on a cell that maps to nothing, its block (KEY-D5).
    const read = !view.source && !view.live;
    const at = read ? offsetOfCell(app, view) : E.offsetOf(app, view);
    if (at === null) {
      if (!selectBlock(app, view)) app.message("info", `no ${kind}${ch} here`);
      return;
    }
    const structure = STRUCTURE_OBJECTS.has(ch);
    const r = structure
      ? await app.structure.object(view, at, kind, ch, takeCount(app))
      : textObject(view, at, kind, ch, takeCount(app));
    if (!r) return app.message("info", `no ${kind}${ch} here`);
    // Its ends onto the cells drawing them, snapped inward from what the read view doesn't draw (KEY-D14).
    if (read) {
      if (!selectText(app, view, r.from, r.to, view.visual === "line" || (structure && r.linewise)))
        app.message("info", `${kind}${ch} here draws nothing to select`);
      return;
    }
    // A section, a fenced block's lines, a list item's: by whole lines, as they're taken (EG-D6).
    if (structure && r.linewise) view.visual = "line";
    E.placeAt(app, view, r.from);
    app.views.select(view, { ...view.cur }, view.visual === "line");
    E.placeAt(app, view, Math.max(r.from, E.prevBoundary(view.buf.source, r.to)));
    app.moveCursor(view, view.cur);
    return;
  }
  if (!app.pending.length && (/^[1-9]$/.test(key) || (key === "0" && s.count))) {
    s.count += key;
    return;
  }
  if (!app.pending.length && (key === "i" || key === "a") && (view.source || view.live || readsByPlace(app, view))) {
    s.visualObject = key;
    return;
  }
  // The note's top or bottom by another key than vim's (`ctrl+end`, `cmd+up`…), selecting in RENDER: as its
  // `shift` form selects, onto the text (KEY-D14); `g g` and `shift+g` keep vim's ends. A count before it is dropped.
  const edge = app.pending.length || view.source || view.live ? null : binding(key);
  if (edge && lineless(key, edge)) {
    s.count = "";
    return app.run(edge.endsWith(" extend") ? edge : `${edge} extend`);
  }
  if (s.count && !app.pending.length) {
    const spec = binding(key);
    if (lineless(key, spec)) s.count = "";
    else if (countedMove(app, key, spec)) return repeat(app, spec!, takeCount(app));
  }
  await dispatch();
  if (!app.pending.length) s.count = "";
}
