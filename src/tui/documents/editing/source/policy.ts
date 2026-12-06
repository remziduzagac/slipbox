// Existing edit admission and document-mode selection.

import type { App, View } from "../../../app/runtime/app.ts";
import { editable } from "../editable.ts";

/** Why a buffer can't be edited, or null when it can. */
export function cannotEdit(view: Pick<View, "buf">): string | null {
  if (view.buf.readOnly) return view.buf.readOnly;
  if (view.buf.deleted) return `${view.buf.key} was deleted on disk`;
  if (view.buf.invalidUtf8) return `${view.buf.key} isn't valid UTF-8 — editing would change bytes it doesn't show`;
  return null;
}

// ---------------------------------------------------------------------------------------------
// EDIT
/** What the lens shows of a file, as its messages say: a note's markdown, code, a data file's own format (`the YAML`). */
export function lensWhat(buf: View["buf"]): string {
  const group = buf.kind.group;
  return group === "text" ? "code" : group === "data" ? buf.kind.format.toUpperCase() : "markdown";
}

/**
 * An editing key on a window in RENDER · READ switches it to editing first (`[editor] edit_in`, KEY-D19): to the lens,
 * opened on the cursor's block and typing, or to SOURCE view; the key then types at once, no second press. True when
 * the window can be typed in now; false when the switch was refused (said why).
 */
export function toEditing(app: App, view: View): boolean {
  if (editable(view)) return true;
  app.lens.setViewMode(view, app.lens.editMode(view));
  return editable(view);
}
