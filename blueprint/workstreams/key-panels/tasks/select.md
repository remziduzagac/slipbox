---
status: review
assignee: ""
blocked_by: [PNL-T1]
created: "2026-12-06"
---

# PNL-T3: `ctrl+l`, SELECT

PNL-D9, PNL-D11, PNL-D16, PNL-D18, PNL-D19, PNL-D21, PNL-D30, PNL-D31.

## Description

- The rows of design.md § `ctrl+l`'s tree but `m` (PNL-T4), in RENDER and SOURCE, in READ and EDIT: selecting the row,
  all, growing and shrinking, swapping the ends, copy, cut, paste and delete, the text objects inside and around, the
  copies of `y`, the changes of `t`.
- Moves extending the selection from its anchor; entering selecting nothing new; `escape`'s two steps; `ctrl+l` from
  the `ctrl+f` panel taking the match you're on. The find box's `ctrl+l` comes with several cursors (PNL-T4, PNL-D31).
- `ctrl+l` opens the panel (`src/tui/shell/input/keys/bindings.ts:79`), selecting the row moving to `ctrl+l l`, and
  `ctrl+l` again doing the same.
- In RENDER, copies giving the text as you see it, as today (KEY-D14); the text objects on the file's characters
  (KEY-D4).
- The `space` chords of the copies `y` holds gone (PNL-D19).
- SELECT's editing entries opened from READ carrying the selection into EDIT first (PNL-D21); the mark `t b` and
  `t shift+b` ask for read before the panel's keys, `t` staying open after it (PNL-D18).

## Acceptance criteria

- Unit tests: every row of the tree but `m`, from the data, in both views; a move extending; `ctrl+l 5 l`;
  `ctrl+l i p t w` reflowing a paragraph; each copy leaving the panel; `ctrl+l x` from READ cutting in EDIT; `t b`
  changing a mark, `t` still open after it.
- Terminal checks updated: selecting, copying, surround, reflow, and every check that presses `ctrl+l` or Visual mode's
  keys for a job SELECT now does.
- Every bug found gets a regression test; `bun run check` passes; the keys manual, the editing and reading guides and a
  CHANGELOG line come with it.
