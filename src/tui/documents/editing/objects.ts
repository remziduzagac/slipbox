// Text objects made the selection (KEY-D22, PNL-D9): what's inside or around the cursor by a letter or a mark — visual
// mode's `i` and `a`, SELECT's `ctrl+l i` and `ctrl+l o` — selected as the view and mode select. In RENDER by the file's
// characters (KEY-D4), the cells drawing them selected (KEY-D14); in SOURCE · READ a visual selection; while typing, as
// typing selects, its ends between characters.

import type { App, View } from "../../app/runtime/app.ts";
import { textObject } from "../../shell/input/vim/motions.ts";
import * as E from "./editing.ts";
import { offsetOfCell, readsByPlace, selectBlock, selectText } from "./reading-text.ts";
import { STRUCTURE_OBJECTS } from "./structure.ts";

/** Whether `view` selects text objects: by its text, in SOURCE view and the lens, or where the read view's cells have
 *  their places. */
export function selectsObjects(app: App, view: View): boolean {
  return !!(view.source || view.live || readsByPlace(app, view));
}

/**
 * The text object `kind` (`i` inside, `a` around) `ch` at the cursor selected, `count` of them (`2aw`); said when there's
 * none. On a cell of the read view that maps to nothing, its block.
 */
export async function selectObject(app: App, view: View, kind: "i" | "a", ch: string, count = 1): Promise<void> {
  if (!selectsObjects(app, view)) return app.message("info", `${kind}${ch} goes by the text: in SOURCE view (ctrl+k)`);
  // RENDER: from the character the cursor's cell draws; on a cell that maps to nothing, its block (KEY-D5).
  const read = !view.source && !view.live;
  const at = read ? offsetOfCell(app, view) : E.offsetOf(app, view);
  if (at === null) {
    if (!selectBlock(app, view)) app.message("info", `no ${kind}${ch} here`);
    return;
  }
  const structure = STRUCTURE_OBJECTS.has(ch);
  const r = structure ? await app.structure.object(view, at, kind, ch, count) : textObject(view, at, kind, ch, count);
  if (!r) return app.message("info", `no ${kind}${ch} here`);
  const linewise = view.visual === "line" || (structure && r.linewise);
  // Its ends onto the cells drawing them, snapped inward from what the read view doesn't draw (KEY-D14).
  if (read) {
    if (!selectText(app, view, r.from, r.to, linewise))
      app.message("info", `${kind}${ch} here draws nothing to select`);
    return;
  }
  // While typing: from its first character to after its last, a section's or a block's lines whole as they're taken.
  if (view.insert) return E.selectTyped(app, view, r.from, r.to);
  // A section, a fenced block's lines, a list item's: by whole lines, as they're taken (EG-D6).
  view.visual = linewise ? "line" : "char";
  E.placeAt(app, view, r.from);
  app.views.select(view, { ...view.cur }, linewise);
  E.placeAt(app, view, Math.max(r.from, E.prevBoundary(view.buf.source, r.to)));
  app.moveCursor(view, view.cur);
}
