# Requirements

## Goals

- **Two views, two modes** (KEY-D17 to KEY-D21): RENDER and SOURCE, each in READ, the default, or EDIT; every file opens
  in READ, a new note in EDIT; `i`, `a`, `o` and `shift+o` go into EDIT in one press, `escape` back to READ; switching
  the view keeps the mode; the status chips show the view and the mode.
- **Typing without a mode inside it** (KEY-D2, KEY-D7): in EDIT, in the lens or SOURCE view, every key types or does
  what typing's keys do; `escape` closes what opened while typing, then goes back to READ; SOURCE view is never left by
  `escape`; every command the editing view reaches today is still reached from it.
- **The keys VS Code's users know while typing** (KEY-D6, KEY-D11, KEY-D12): the typing keys agreed row by row, their
  `cmd` versions, select all.
- **One key, one meaning** (KEY-D6): a key the typing keys use means the same in the read view, `ctrl+d` / `ctrl+u`
  aside until the second phase; every action they displace keeps another way.
- **Reading as it reads, with more** (KEY-D3, KEY-D5, KEY-D22): READ keeps the read view's vim keys and Visual mode, in
  both views, and gains counts, `%`, growing and shrinking the selection and text objects; an editing key goes into
  EDIT and types at once.
- **The cursor on the file's characters** (KEY-D4): the read view's cursor and selection carry exact source offsets;
  where nothing maps, the cursor behaves as today.

## Non-goals

- The which-key panels, `ctrl+k` opening one, READ without vim keys (KEY-D1): the second phase,
  [PNL](../../key-panels/README.md).
- Each side pane's keys; `q` and `escape` everywhere.
- Typing into the rendered text, or the row under the cursor un-rendering (D97, KEY-D4).
- Multiple cursors, folding while editing (KEY-D10): the second phase has them (PNL-T4, `ctrl+k f`).
- `.`, registers, `r`, `s`, counts and operators while editing (KEY-D10): they go with Normal mode.
- Keys for joining, reflowing, toggling case, the surrounding marks, moving lines, the lens's size (KEY-D10): palette
  commands for now.

## Builds on

- Typing's keys (DF-D15; design/tui.md § Editing): `insertKey` in `tui/documents/editing/source/keyboard.ts`, the few
  keys
  `Input.handleKey` takes first while typing (`tui/shell/input/input.ts`), the completion popup and snippets.
- The dispatch and its layers (D99, D105; design/tui.md § Modes and dispatch): `vimKey` and `visualKey`
  (`tui/shell/input/vim.ts`, `tui/shell/input/vim/`), the keymaps (`tui/shell/input/keys/bindings.ts`,
  `DEFAULT_SOURCE_KEYS` in `tui/shell/input/keys/contexts.ts`), every key a named command (D11;
  `core/application/commands/areas/`).
- The lens (D147, D224; design/tui.md § The lens) and `edit_in`.
- The render's IR (design/rendering.md; `core/rendering/layout/ir.ts`): a row's `src` line, and `srcMap`, the offset of
  each cell, on SOURCE view's and the lens's rows only (design/tui.md § SOURCE view).
- The views' anchors (D98; design/tui.md § Positions): a source line, the wrapped row, the column.
- What acts on the text's structure: `%` (`core/documents/editing/brackets.ts`), growing the selection by syntax (EG-D7,
  `visual.grow`), text objects (`core/documents/editing/structure.ts`, `core/documents/syntax/grammar/textobjects.ts`),
  surrounding (`tui/documents/editing/surround.ts`), reflowing (`tui/documents/editing/reflow.ts`).
- What macOS terminals send for a Mac's keys (D128), and the newer keyboard protocol slipbox turns on
  (`tui/shell/terminal/run.ts`).

## Acceptance criteria

- **The typing keys** (KEY-T1): in the lens and SOURCE view, each key design.md § The keys after this workstream gives
  typing does what it says, and in the read view each chord and function key it gives the read view (counts, `%`,
  growing and text objects are KEY-T6's); the read view's displaced meanings
  (KEY-D6) are gone and each action is reached the other way the design names; `ctrl+w` opens the window keys and
  `ctrl+t` the tab keys while typing; `ctrl+k` switches the view while typing; a chord typing doesn't use reaches its
  command (`ctrl+q`, `ctrl+shift+f`, `ctrl+tab`, the F-keys). Unit tests for each key; a terminal check for typing's
  chords and the read view's changed ones.
- **`cmd` and select all** (KEY-T2): each agreed `ctrl` key's `cmd` version runs the same command where the terminal
  reports Cmd; `ctrl+a` and `ctrl+e` keep the line's start and end on a Mac's keyboard; select all by `cmd+a`, the
  palette and `ctrl+a` with the keyboard setting saying it isn't a Mac's; the setting's default follows the system. Unit
  tests with the keys as each kind of terminal sends them.
- **The palette commands** (KEY-T3): joining, reflowing, unwrapping, toggling case, the surrounding marks, moving lines
  and the lens's size run from the palette while typing in the lens and SOURCE view, on the selection or the cursor's
  line; toggling case changes a whole selection; the surrounding marks' commands ask for the mark. A unit test each.
- **The mapping sized** (KEY-T4): a research note of which parts of the render draw text, how a character's offset can
  travel with it, and what it costs (memory, time on a big note); the mapping's design written into design.md from it,
  with the maintainer's agreement before KEY-T5 starts.
- **The mapping** (KEY-T5): in the read view, every cell drawn from the file's text knows its offset; `i` and `a` open
  the lens before and after the cursor's character, in a paragraph, a heading, a list item, a table cell, a link's text,
  inline code and a code block; on a picture, a diagram or a table's border the cursor lands as today; a resize or a
  reload keeps the cursor on the same character. Unit tests per kind of element; a terminal check for `i` and `a` across
  them.
- **The read view's keys** (KEY-T6): counts before the read view's moves; `%`, `ctrl+\` and `ctrl+shift+\` in the read
  view; `alt+o` / `alt+i`; text objects after `v`; a text object on a picture, a diagram or a table selects the block,
  and `%` there does nothing; what is copied is still the text as you see it. Unit tests; a terminal check.
- **Normal mode out, the modes in** (KEY-T7): every file opens in READ, SOURCE view included, a new note in EDIT; READ
  in SOURCE view types nothing and has the read view's keys; EDIT has no Normal or Visual mode; READ's editing keys go
  into EDIT and type at once, in both views; `escape` closes the popups, then the selection, then goes back to READ, and
  never leaves SOURCE view; `ctrl+k` keeps the mode; `.`, registers, operators and counts are gone from EDIT; the lens
  has one look and no counters; a drag only selects in EDIT and copies in READ, in either view; the header's buttons
  switch the view as `ctrl+k` does; the floating editors open in EDIT, a note reached from the lens in READ; a palette
  command run while typing is its own undo step; the chips show the view and the mode, `RENDER` where `READ` named the
  view, and shorten to letters short of room. The terminal checks of editing updated; every unit test of Normal mode in
  the editing view moved to READ or removed with its feature, each removal named in the pull request.
- **Docs and consolidation** (KEY-T8): the keys manual, the editing and reading chapters, the getting-started tour and
  its screenshots say the new keys; the root's design, requirements and decisions take this workstream's text, each
  reopened decision with a dated note; the CHANGELOG says what changed, and what a vim user does instead of each key
  that went.
- Every task: `bun run check` passes; every bug found gets a regression test that fails without its fix.

## Changes to the root's requirements

At consolidation (KEY-T8):

- § Keys and configuration: "Keys keep vim's meaning where slipbox has the action" becomes: while reading, keys keep
  vim's meaning where slipbox has the action; while typing, keys are a desktop editor's, every key typing doesn't use
  reaching the reading keys' command; a key means the same in both where both have it, `ctrl+d` / `ctrl+u` aside until
  the second phase (KEY-D6, KEY-D7). Every `ctrl+`
  chord's other route may be the palette. The `ctrl` keys have `cmd` versions (KEY-D11); select all's `ctrl+a` follows a
  keyboard setting (KEY-D12).
- § Editing: "The editor is vim-shaped and consistent with the other modes" becomes: each view, RENDER and SOURCE, has
  two modes, READ, the default, and EDIT, which types; EDIT has no mode inside it, its keys a desktop editor's (KEY-D2,
  KEY-D17); READ keeps the read view's vim keys and Visual mode, in both views, until the second phase (KEY-D3,
  KEY-D22). Every file opens in READ, a new note in EDIT (KEY-D18).
- The status chips show the view and the mode, `RENDER` or `SOURCE` beside `READ` or `EDIT` (VB-D1, KEY-D20); the view
  the read view was is called RENDER wherever users see it, its commands' ids kept (KEY-D17).
- § Reading gains: the read view's cursor and selection are on the file's characters, for counts, `%`, growing and
  shrinking and text objects; copying gives what you see (KEY-D4, KEY-D5).
