---
status: todo
assignee: ""
blocked_by: [KEY-T1, KEY-T2, KEY-T3, KEY-T6]
created: "2026-12-01"
---

# KEY-T7: Normal mode out of the lens and SOURCE view

KEY-D2, KEY-D3, KEY-D10.

## Description

- The lens and SOURCE view open typing, and have no Normal or Visual mode: `vimKey`'s and `visualKey`'s paths for
  editable views go (`src/tui/shell/input/input.ts`, `src/tui/shell/input/vim.ts`, `src/tui/shell/input/vim/`), with the
  operators, the register and `.`'s replay; what the read view uses (its counts, text objects, `f` and `t`) stays.
  `[keys.source]` (`DEFAULT_SOURCE_KEYS`) goes; a user's `[keys.source]` table is reported as no longer read, naming
  where its keys went.
- The read view's editing keys (`i`, `a`, `shift+i`, `shift+a`, `o`, `shift+o`, `g i`) open the lens, or SOURCE view
  with `edit_in = "source"`, and type at once; `space n l` and the Lens button open it typing at the cursor (design.md §
  The lens).
- `escape` while typing: a popup, then the selection or find's highlights, then the lens; never out of SOURCE view.
- An undo step without insert sessions (design.md § Editing's proposal, settled here).
- The status chip shows the view alone while typing (design.md § Screen layout); the block cursor goes from SOURCE view.
- The lens's counters: **Open** in design.md § The lens, settled with the maintainer here, before the code changes.
- Normal mode's unit tests for editable views: each moved to the read view where its feature stays there, or removed
  with its feature, every removal named in the pull request.
- The design kept true as it's built: design.md § Modes and dispatch, § Editing, § The lens, § SOURCE view, § Screen
  layout.

## Acceptance criteria

- Unit tests: `i` in the read view typing at once in the lens; `escape`'s order; SOURCE view never left by `escape`;
  `edit_in = "source"`; no key of Normal mode acting in the lens; an undo step's bounds; the chip; a `[keys.source]` in
  a config reported.
- Terminal checks updated: `editing`, `surround`, `reflow`, `status-line`, `which-key`, `window-header`, `text-files`,
  and every other check that presses Normal mode's keys in the lens or SOURCE view (found by `bun run
  test:terminal:changed` and a search of the checks for `vimKey`'s keys).
- Every bug found gets a regression test; `bun run check` passes; the editing chapter, the keys manual, the lens guide
  (`docs/guides/lens.md`), the getting-started guide's steps and a CHANGELOG line come with it, the CHANGELOG saying
  what a vim user does instead of
  each key that went.
