// READ's vim keys, in both views until the panels (KEY-D22): counts before the moves, visual mode's text objects, f and
// t. Normal mode's operators, register and `.` went with it from the editing view (KEY-T7); EDIT types every key.

export {
  type FindKind,
  type Range,
  reverseFind,
  type VimState,
  newVimState,
  takeCount,
  PASTE,
} from "./vim/state.ts";
export { linesRange, textObject } from "./vim/motions.ts";
export { countKey, visualKey } from "./vim/grammar.ts";
