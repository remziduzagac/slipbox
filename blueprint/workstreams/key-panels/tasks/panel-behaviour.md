---
status: review
assignee: ""
blocked_by: [KEY-T7]
created: "2026-12-06"
---

# PNL-T1: How a panel behaves, built from data

PNL-D2 to PNL-D7, PNL-D11, PNL-D18, PNL-D23.

## Description

- The panel layer (design.md § MODIFIED § Modes and dispatch): a panel opened by its chord from READ or EDIT, in either
  view, its tree's keys looked up level by level, digits as a count, its entries' direct keys, `ctrl+z` / `ctrl+y`,
  `escape`; any other key ignored with the panel's line.
- Each rule of design.md § How a panel behaves: staying open and what closes it, levels and `backspace`, subgroups you
  pick from going back to the top, the letter rule, switching panels carrying the cursors and the selection, counts,
  the list shrinking to the chip and `?`, a list from a subgroup that stays returning to it, which window, editing
  entries refusing what can't be edited first, no panel inside a list or a prompt.
- The trees as data (design.md § Built from data, a proposal settled here): one table per panel, read by the dispatch,
  the which-key popup, help and the keys manual; a user's remapping by an entry's path.
- The popup and the chip (design.md § MODIFIED § Overlays, § Screen layout): the border in the panel's role, the title
  with the level, the hint, the mode segment naming the panel, the count as it's typed.
- Built on an empty panel and a small test panel, so the three panels' tasks add rows, not rules.
- `escape` leaving a panel to the mode it was opened from, after a switch too; a paste while a panel is open; a key
  awaited as a character read before the panel's keys, a subgroup that stays staying open after it (PNL-D18).
- The key tables `[keys.find]`, `[keys.select]` and `[keys.content]`, and the roles `panel_find`, `panel_select` and
  `panel_content` (PNL-D23).

## Acceptance criteria

- Unit tests: each rule above, on the test panel; the data test (a key bound twice at a level, a stay-open subgroup
  taking a top-level letter, a missing command, an "also" key bound elsewhere, each failing); a panel opened from a side
  pane acting on the note's window; a read-only popup closing first; an editing entry refusing a read-only file before
  its prompt; `escape` from a panel opened in READ landing in READ, and from EDIT in EDIT; a paste in SELECT and in
  FIND.
- A terminal check: open a panel, step with it, see the chip and the border, press a key outside it and see the line,
  leave on `escape`.
- Every bug found gets a regression test; `bun run check` passes; the design kept true as it's built.
