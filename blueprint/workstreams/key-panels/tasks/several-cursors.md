---
status: review
assignee: ""
blocked_by: [PNL-T3]
created: "2026-12-06"
---

# PNL-T4: Several cursors

PNL-D9, PNL-D21, PNL-D22, PNL-D31, PNL-D32.

## Description

- A view's cursors as a list, the first where you started; SELECT's `m` entries: adding the next or previous match,
  skipping, removing the last cursor added, adding one on the row above or below, one at the end of every selected
  row, one on every match in the note or of the last search. In the find box, `ctrl+l` putting a cursor on every match
  and closing the box (PNL-D31).
- design.md § Several cursors: typing and its keys at each cursor, moves and their `shift` forms at each, SELECT's `l`,
  `g`, `i`, `o` and `t` at each; plain cursors on rows, selecting cursors on matches; copy and paste by line; one undo
  step; cursors that meet becoming one; a move to one place leaving one cursor; `escape` outside the panel leaving the
  first.
- In RENDER, `m`'s entries switching to SOURCE view, keeping the cursors; CONTENT's entries acting at the first cursor.
- The chip, `SELECT · 3 cursors`; outside SELECT, in EDIT too, the third segment `3 cursors` (PNL-D21).
- The cursors EG-T17 needs; its several selections keep what's left as SELECT entries, settled in its task (PNL-D22).

## Acceptance criteria

- Unit tests: each rule above, typing at three cursors undone in one step; paste with matching and differing counts;
  cursors meeting; `ctrl+f f` "draft", `ctrl+l m f`, then typing replacing every match.
- A terminal check: `ctrl+l m n n n`, `escape`, typing, the chip, and one undo, with SELECT opened from EDIT, since
  `escape` goes back to the mode it was opened from (PNL-D18).
- Every bug found gets a regression test; `bun run check` passes; the editing guide, the keys manual and a CHANGELOG
  line come with it.
