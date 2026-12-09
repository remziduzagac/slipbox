---
status: review
assignee: ""
blocked_by: [PNL-T1]
created: "2026-12-06"
---

# PNL-T5: `ctrl+k`, CONTENT

PNL-D10, PNL-D11, PNL-D14, PNL-D16, PNL-D19.

## Description

- The rows of design.md § `ctrl+k`'s tree, in RENDER and SOURCE, in READ and EDIT, with its notes: `k` keeping the
  mode, the cursor and the selection; `r` saving before its preview; `f`, the new fold-here command, by source lines,
  from a body too, the cursor moving to the header when its body folds; `h` finding a link from the text in the editing
  views; `f`, `c` and `v` switching SOURCE view to RENDER first, acting on what the lens holds in the lens; every `v`
  entry acting on the picture whose rows hold the cursor; counts for stepping only; the first cursor.
- `ctrl+k` opens the panel (`src/tui/shell/input/keys/bindings.ts:331`), the switch moving to `ctrl+k k`; lists,
  prompts and pane filters keeping their own `ctrl+k`.
- HTML details keeping open or closed across edits (design.md § MODIFIED design/rendering.md); a language server's
  edits refusing a read-only, deleted or non-UTF-8 file first (design.md § MODIFIED design/lsp.md).
- Messages that name keys this workstream removes (`z p`, `space u s`, `] d` and the others) say the panel's path.
- The `space` chords whose actions this panel holds gone, `space k e` with the `space k` group (PNL-D19). Toggling a
  task keeps `ctrl+k t` and the palette, no direct key yet (PNL-D10's note).

## Acceptance criteria

- Unit tests: every row of the tree, from the data, in both views; `v s` then `v p`; `r` with unsaved changes; `f` on a
  details body and on a cell from the lens; `ctrl+k e e a` coming back to `e`; a code action on a read-only file
  refused.
- Terminal checks updated: the views' switch, what's under the cursor, problems, spelling, code cells, pictures, and
  every check that presses `ctrl+k`.
- Every bug found gets a regression test; `bun run check` passes; the keys manual, the guides that name these keys and
  a CHANGELOG line come with it.
