// Editing in the lens and SOURCE view (plan 4.3, 4.4): EDIT, typing (KEY-D17). The text is the buffer's `source`; a
// cursor is a place in it, found through the source layout's `srcMap` (every cell drawn knows the offset it shows).
// READ's keys into EDIT (`i`, `a`, `o`…) are named commands in actions-edit.ts that call in here.

export { offsetOf, offsetAtPos, placeAt, lineText, lineStart, lineEnd, lineOf } from "./source/position.ts";
export { cannotEdit, lensWhat, toEditing } from "./source/policy.ts";
export { commandStep, editingFor, endTyping, leaveTyping, startInsert, stopInsert } from "./source/lifecycle.ts";
export { insertText, prevBoundary, nextBoundary } from "./source/text.ts";
export { newline } from "./source/newline.ts";
export { backspace, deleteForward, deleteWordBack, deleteToLineStart } from "./source/deleting.ts";
export { indentLine, commentStyleAt, commentLine, outdentLength, moveLines, selectionLines } from "./source/lines.ts";
export { typedSelection, deleteTypedSelection, selectTyped } from "./source/selection.ts";
export { copyLine, openLine, selectLine } from "./source/line-actions.ts";
export { insertKey, restartStep, typingMoves, typingOwns } from "./source/keyboard.ts";
