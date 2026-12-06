---
status: todo
assignee: ""
blocked_by: [PNL-T3]
created: "2026-12-06"
---

# PNL-T4: Several cursors

PNL-D9.

## Description

- A view's cursors as a list, the first where you started; SELECT's `m` entries: adding the next or previous match,
  skipping, removing the last cursor added, adding one on the row above or below, one at the end of every selected
  row, one on every match in the note or of the last search.
- design.md § Several cursors: typing and its keys at each cursor, moves and their `shift` forms at each, SELECT's `l`,
  `g`, `i`, `o` and `t` at each; plain cursors on rows, selecting cursors on matches; copy and paste by line; one undo
  step; cursors that meet becoming one; a move to one place leaving one cursor; `escape` outside the panel leaving the
  first.
- In RENDER, `m`'s entries switching to SOURCE view, keeping the cursors; CONTENT's entries acting at the first cursor.
- The chip, `SELECT · 3 cursors`; outside SELECT as design.md § Open points, item 7, settles.
- Where this meets EG-T17 (design.md § Open points, item 9), settled with the maintainer first.

## Acceptance criteria

- Unit tests: each rule above, typing at three cursors undone in one step; paste with matching and differing counts;
  cursors meeting; `ctrl+f f` "draft", `ctrl+l m f`, then typing replacing every match.
- A terminal check: `ctrl+l m n n n`, `escape`, typing, the chip, and one undo. Typing there types only if SELECT was
  opened from EDIT, or as design.md § Open points, item 1, settles.
- Every bug found gets a regression test; `bun run check` passes; the editing guide, the keys manual and a CHANGELOG
  line come with it.
