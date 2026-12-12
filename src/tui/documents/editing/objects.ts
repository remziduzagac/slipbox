// Text objects made the selection (KEY-D22, PNL-D9): what's inside or around the cursor by a letter or a mark — visual
// mode's `i` and `a`, SELECT's `ctrl+l i` and `ctrl+l o` — selected as the view and mode select. In RENDER by the file's
// characters (KEY-D4), the cells drawing them selected (KEY-D14); in SOURCE · READ a visual selection; while typing, as
// typing selects, its ends between characters.

import type { App, View } from "../../app/runtime/app.ts";
import { textObject } from "../../shell/input/vim/motions.ts";
import * as E from "./editing.ts";
import { offsetOfCell, readsByPlace, selectBlock, selectText } from "./reading-text.ts";
import { STRUCTURE_OBJECTS } from "./structure.ts";

/** Whether `view` selects text objects: by its text, in SOURCE view, the lens and the code view, whose rows are its
 *  lines, or where the read view's cells have their places. */
export function selectsObjects(app: App, view: View): boolean {
  return !!(view.source || view.live || app.isCodeDocument(view.buf) || readsByPlace(app, view));
}

/**
 * `from` to `to` selected as READ selects: in a rendered note, the cells drawing it (KEY-D14), false when none does;
 * elsewhere a visual selection, from its first character to its last, a line-wise one by whole lines (EG-D6).
 */
export function selectInRead(app: App, view: View, from: number, to: number, linewise: boolean): boolean {
  if (readsByPlace(app, view)) return selectText(app, view, from, to, linewise);
  view.visual = linewise ? "line" : "char";
  E.placeAt(app, view, from);
  app.views.select(view, { ...view.cur }, linewise);
  E.placeAt(app, view, Math.max(from, E.prevBoundary(view.buf.source, to)));
  app.moveCursor(view, view.cur, { extend: true });
  return true;
}

/**
 * The text object `kind` (`i` inside, `a` around) `ch` at the cursor selected, `count` of them (`2aw`); said when there's
 * none. On a cell of the read view that maps to nothing, its block.
 */
export async function selectObject(app: App, view: View, kind: "i" | "a", ch: string, count = 1): Promise<void> {
  if (!selectsObjects(app, view))
    return app.message("info", `${kind}${ch} goes by the text: in SOURCE view (ctrl+k k)`);
  // A rendered note: from the character the cursor's cell draws; on a cell that maps to nothing, its block (KEY-D5).
  const read = readsByPlace(app, view);
  const at = read ? offsetOfCell(app, view) : E.offsetOf(app, view);
  if (at === null) {
    if (!selectBlock(app, view)) app.message("info", `no ${kind}${ch} here`);
    return;
  }
  const structure = STRUCTURE_OBJECTS.has(ch);
  const r = structure ? await app.structure.object(view, at, kind, ch, count) : textObject(view, at, kind, ch, count);
  if (!r) return app.message("info", `no ${kind}${ch} here`);
  // By its own kind, whatever was selected before: a word after whole rows is the word, as vim's `iw` after `V`; a
  // paragraph, or brackets' inside on lines of their own, whole rows, as a list item is.
  const linewise = !!r.linewise;
  // While typing: from its first character to after its last, a section's or a block's lines whole as they're taken.
  if (view.insert) return E.selectTyped(app, view, r.from, r.to);
  // In a rendered note, its ends onto the cells drawing them, snapped inward from what isn't drawn (KEY-D14).
  if (!selectInRead(app, view, r.from, r.to, linewise) && read)
    app.message("info", `${kind}${ch} here draws nothing to select`);
}
