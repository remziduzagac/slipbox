---
status: review
assignee: ""
blocked_by: [KEY-T5]
created: "2026-12-01"
---

# KEY-T6: Counts, `%`, growing and shrinking, and text objects in the read view

KEY-D5.

## Description

- A count before the read view's moves (`3 j`, `5 w`, `2 }`, `4 g g`'s line), its digits shown as typed as Normal mode
  shows them; `0` a move when no count has begun.
- `%`, `ctrl+\` and `ctrl+shift+\` to the matching bracket (`src/core/documents/editing/brackets.ts`), landing on the
  bracket's cell.
- `alt+o` / `alt+i` growing and shrinking the selection by the text's structure (`visual.grow`, EG-D7), from the
  cursor's word.
- Text objects after `v` and `shift+v` (`i w`, `a w`, `i p`, `a p`, the brackets' and quotes', the syntax's), selecting
  by the text; on a cell mapping to nothing, the block's whole rows. In Visual mode `i` and `a` start a text object; in
  Normal mode they still open the lens.
- What is copied stays the rendered text.
- The design kept true as it's built: design.md § The cursor.

## Acceptance criteria

- Unit tests: each count on each move; `%` across lines and on a bracket inside a link's text; growing from a word to a
  paragraph, a list item, a section, and back; each text object in a paragraph, a list, a table cell and a code block;
  on a picture, a diagram and a table, the whole block, and `%` doing nothing; a copy of each selection being what's
  shown.
- A terminal check: `navigation-tools` or a new `reading-keys` check for counts, `%`, growing and a text object.
- Every bug found gets a regression test; `bun run check` passes; the reading chapter, the keys manual and a CHANGELOG
  line come with it.
