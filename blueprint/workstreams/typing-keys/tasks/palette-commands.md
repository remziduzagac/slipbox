---
status: review
assignee: ""
blocked_by: [KEY-T1]
created: "2026-12-01"
---

# KEY-T3: The commands typing reaches from the palette

KEY-D9, KEY-D10.

## Description

- Joining lines (`edit.join`), reflowing and unwrapping (`edit.reflow`, `edit.unwrap`), toggling case
  (`edit.toggle_case`), deleting and changing the surrounding marks (`edit.surround_delete`, `edit.surround_change`),
  moving the line (`edit.move_line_up`, `edit.move_line_down`) and the lens's size (`lens.grow`, `lens.shrink`,
  `lens.reset`) run from the palette while typing, in the lens and SOURCE view, on the selection, else the cursor's
  line, typing going on after.
- Toggling case changes the whole selection when there is one, the character under the cursor otherwise.
- Deleting or changing the surrounding marks, picked from the palette, asks for the mark (and the new one) next, as a
  key read after the command; `escape` cancels.
- The design kept true as it's built: design.md § Editing.

## Acceptance criteria

- Unit tests: each command run while typing, with and without a selection, the text and the cursor after; toggling case
  of a selection across lines; the surrounding marks asked for, and `escape` leaving the text as it was.
- Every bug found gets a regression test; `bun run check` passes; the editing chapter (`docs/manual/editing.md`) and a
  CHANGELOG line come with it.
