// An editing command run on a selection made in the read view (KEY-D10), as the palette's `'<,'>` runs one: the window
// switches to editing with that text selected as typing selects it, so the command takes it.

import type { App, View } from "../../app/runtime/app.ts";
import { editable } from "./editable.ts";
import * as E from "./editing.ts";
import { selectedRange } from "./reading-text.ts";

/**
 * A read view's selection carried into editing (`[editor] edit_in`): the lens opens on all the lines it takes, however
 * many (taller than its window, it scrolls), or SOURCE view shows the note; typing starts there with the selection's
 * text selected. True when it was; false, nothing changed, where there's no such selection or the note can't be edited.
 */
export function carrySelection(app: App, view: View): boolean {
  if (editable(view) || E.cannotEdit(view)) return false;
  const r = selectedRange(app, view);
  if (!r) return false;
  const mode = app.lens.editMode(view);
  if (mode === "live") view.lensRange = [E.lineOf(view, r.from), E.lineOf(view, r.to)];
  app.lens.setViewMode(view, mode);
  if (!editable(view)) return false;
  E.startInsert(app, view, () => r.from);
  if (!view.insert) return false;
  E.selectTyped(app, view, r.from, r.to);
  return true;
}
