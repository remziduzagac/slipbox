---
status: review
assignee: ""
blocked_by: [KEY-T1, KEY-T2, KEY-T3, KEY-T6]
created: "2026-12-01"
---

# KEY-T7: Normal mode out; READ and EDIT in both views

KEY-D2, KEY-D3, KEY-D10, KEY-D15 to KEY-D26. Built first, before any of the second phase (KEY-D22, PNL).

## Description

- **Normal mode out of the editing view.** `vimKey`'s and `visualKey`'s paths for editable text go
  (`src/tui/shell/input/input.ts`, `src/tui/shell/input/vim.ts`, `src/tui/shell/input/vim/`), with the operators, the
  register and `.`'s replay; what READ uses (its counts, text objects, `f` and `t`, Visual mode) stays, now in both
  views. `[keys.source]` (`DEFAULT_SOURCE_KEYS`) goes; a user's `[keys.source]` table is reported as no longer read,
  naming where its keys went.
- **Two modes in each view** (KEY-D17, KEY-D22): a window is in READ or EDIT, in RENDER or SOURCE. SOURCE · READ shows
  the coloured source, types nothing and has the read view's keys on the source's layout, with the block cursor Normal
  mode draws there today; the keys that edit (`x`, `d`, `c`, `p`, `r`, `.` and the rest of design.md § Normal mode's
  editing keys) are gone from it. EDIT types every key, with the terminal's bar cursor, and has no mode inside it.
- **Opening** (KEY-D18): every file opens in READ, in the view it opens in today (VB-D2's `[render]` defaults); a file
  with no rendered view in SOURCE · READ, its Render button disabled; a new note in EDIT, typed into after its title as
  today (the lens, or SOURCE · EDIT by `edit_in`).
- **Into EDIT and out** (KEY-D19): READ's editing keys (`i`, `a`, `shift+i`, `shift+a`, `o`, `shift+o`, `g i`) go into
  EDIT in one press, in both views, where they say: from RENDER, the lens on the cursor's block (or SOURCE · EDIT with
  `edit_in = "source"`); from SOURCE · READ, at the cursor's character. `space n l` and the header's Lens button open
  the lens in EDIT at the cursor. `escape` in EDIT: a popup, then the selection or find's highlights, then READ; never
  out of SOURCE view. This ends the lens opening in Normal mode on an editing key's first press, as `dev` has it today.
- **Switching the view** (KEY-D21): `ctrl+k` keeps the mode: READ stays READ, the lens goes to SOURCE · EDIT at the same
  place, SOURCE · EDIT comes back to the lens on the cursor's block, typing on.
- **The lens** (KEY-D15, KEY-D19): one look, typing's; its counters go, and SOURCE view's relative line numbers and
  `[ui] relative_numbers` with them, a config setting it reported as no longer read; the roles `lens`, `lens_band` and
  `view_lens` still read in a theme, unused (KEY-D19's note). A note reached from the lens, by a link or back and
  forward, opens in READ (KEY-D25).
- **A drag** (KEY-D16, amended): by mode: in EDIT a drag, a double click or a triple click only selects, `ctrl+c`
  copying; in READ, in either view, a drag copies what it selects.
- **The header's buttons** (KEY-D23): Render and Source switch the view as `ctrl+k` does, keeping the mode; Lens opens
  the lens in EDIT from either view; Render clicked in the lens closes it to RENDER · READ.
- **The floating editors** (KEY-D25): the scratch and the properties editor open in EDIT, as today.
- **The chips and the name** (KEY-D17, KEY-D20): the view (`RENDER`, `SOURCE`), the mode (`READ`, `EDIT`), and the third
  segment as today; short of room `R` or `S`, then the mode's first letter; `READ` with no window; `VISUAL` or `V-LINE`
  while READ keeps Visual mode (KEY-D24). RENDER takes READ's place wherever users see the view's name: the chip, the
  header's button, the commands' titles, the messages; the commands' ids stay (`view.mode_read`).
- **An undo step without insert sessions** (KEY-D26): closed by a move other than typing, a command or `escape`; a
  palette command run while typing is its own step, apart from the typing around it, where today it undoes together with
  what was typed before it, and toggling case never ends typing's step.
- Normal mode's unit tests for editable views: each moved to READ where its feature stays there, or removed with its
  feature, every removal named in the pull request.
- The design kept true as it's built: design.md § Modes and dispatch, § Editing, § The lens, § SOURCE view, § The
  cursor, § Screen layout, design/terms.md.

## Acceptance criteria

- Unit tests: a note, a code file, a data file and a file with no rendered view each opening in READ, a new note in
  EDIT; `i`, `a`, `o` and `shift+o` in RENDER · READ typing at once in the lens, and in SOURCE · READ at the cursor's
  character; SOURCE · READ typing nothing; `escape`'s order, ending in READ, SOURCE view never left by it; `ctrl+k`
  keeping the mode both ways, from the lens and from SOURCE · EDIT at the same place; `edit_in = "source"`; no key of
  Normal mode acting in EDIT; an undo step's bounds; the chips, `RENDER` where `READ` named the view; a drag in EDIT
  only selecting and in SOURCE · READ copying; the header's buttons keeping the mode; a link followed from the lens
  opening the note in READ; the scratch opening in EDIT; the chips short of room and with no window; a palette command
  undone alone; a `[keys.source]` and a `relative_numbers` in a config reported.
- Terminal checks updated: `editing`, `surround`, `reflow`, `status-line`, `which-key`, `window-header`, `text-files`,
  and every other check that presses Normal mode's keys in the lens or SOURCE view, or reads the chip (found by
  `bun run test:terminal:changed` and a search of the checks for `vimKey`'s keys and `NORMAL`).
- Every bug found gets a regression test; `bun run check` passes; the editing chapter, the keys manual, the lens guide
  (`docs/guides/lens.md`), the getting-started guide's steps and a CHANGELOG line come with it, the docs saying RENDER
  where READ named the view and SOURCE view opening in READ, the CHANGELOG saying what a vim user does instead of each
  key that went.
