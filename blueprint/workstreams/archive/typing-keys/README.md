---
status: consolidated
created: "2026-12-01"
---

# KEY: Typing as in a desktop editor; READ and EDIT in both views

slipbox's editing view has modes: the lens and SOURCE view open in Normal mode, vim's keys move and edit there, and `i`
or `a` starts typing, whose keys are a desktop editor's (DF-D15). The maintainer set two goals: typing as capable as a
desktop editor's, so nothing sends you back to Normal mode to get something done; and the read view as capable as the
editing view, short of changing the text. This workstream is the first of two phases toward them. Normal mode leaves the
editing view: each view, RENDER (until now the read view) and SOURCE, has two modes, READ, the default, which types
nothing, and EDIT, which types every key with the keys VS Code's users know; the lens is EDIT in RENDER. READ keeps the
read view's vim keys and its Visual mode, in both views, and gains what Normal mode had that doesn't edit: counts, `%`,
growing and shrinking the selection, and text objects, for which the rendered view's cursor learns the character of the
file it's on. Settled with the maintainer on 2026-12-01, item by item, over a table of every action's keys in slipbox's
three columns, VS Code, Neovim and Emacs; the views and modes on 2026-12-06 (KEY-D17 to KEY-D22), and their open points
the same day (KEY-D23 to KEY-D26).

**Built, and consolidated on 2026-12-09.** Every task is done: KEY-T1 to KEY-T3, typing's keys, KEY-T4 to KEY-T6, the
read view's cursor on the file's characters and READ's new keys, KEY-T7, Normal mode out and the modes in, and KEY-T8,
the docs and consolidation, done with PNL's last task, since PNL changed the same sections after it. design.md's changes
are in the root (design/tui.md § Modes and dispatch, § Editing, § The lens, § SOURCE view, § The cursor, § Positions,
§ Screen layout; design/rendering.md's places in the source; terms.md and how-it-works.md), and requirements.md's in the
root's requirements (Reading, Editing, Keys); the roadmap's item is ticked and the folder archived. Its decisions stay
here under their KEY IDs; each root decision one of them changed has a dated note naming it (§ The decisions it reopens,
in notes.md). The text below is the workstream's as it was built: the root's design, with PNL's which-key panels after
it, is what holds now.

- [requirements.md](requirements.md): its goals, what it builds on, its acceptance criteria, its changes to the root's
  requirements.
- [design.md](design.md): its changes to the root's design, applied at consolidation, and the keys after it.
- [decisions.md](decisions.md): KEY-D1 to KEY-D28.
- [notes.md](notes.md): how it came up, what was settled in writing the design, and the decisions it reopens.
- [tasks/](tasks/README.md): the work, a task per file.

Several settled decisions change, each with the maintainer's agreement, their notes written at consolidation (notes.md
§ The decisions it reopens): D146 (editing as a vim-shaped layer), D147 and D224 (the lens opened in Normal mode by an
editing key's first press, closed by `esc` from it), D105 (editing's layers), D99, D106 and D128 (the keys'
conventions), D136 (modal keys), DF-D15 (typing's keys: `ctrl+w` and `ctrl+c` change), D98 (the cursor's anchor gains
its offset), and D97 and D134 in part (the
read view's cursor gets a place in the source, for moving and selecting, not for typing there). VB-D1's views, modes and
status chip change with them (KEY-D17, KEY-D20), and HDR-D2's Read button is named Render.

## Goal

Typing needs no mode inside it: in EDIT, in the lens or SOURCE view, every key types or does what a desktop editor's
does, and every command the editing view reaches today is still reached from it, `escape` back to READ away. READ keeps
reading as the read view reads today, with vim's keys, in both views, and adds counts, `%`, growing and shrinking the
selection and text objects on the file's own characters.

## Scope

In: the keys of the lens, SOURCE view and the read view; the views' two modes, READ and EDIT, and the status chips that
show them; the dispatch that routes them; the read view's cursor mapped to the file's characters; the commands that only
make sense from the palette while typing; select all's keyboard setting; the `cmd` versions of the `ctrl` keys; the
docs, the design and the terminal checks that go with them.

Out:

- The which-key panels that replace the `space` leader, `ctrl+k` opening one of them, and READ without vim keys: the
  second phase, a workstream of its own (KEY-D1): [PNL](../../key-panels/README.md).
- Each side pane's keys: they keep their single-key shortcuts, discussed one pane at a time later.
- `q` closing and `escape` changing mode everywhere: postponed for a thorough analysis.
- Multiple cursors, adding the next match to them, and folding a section while editing: new features, each its own piece
  of work after this one (KEY-D10).
- Typing straight into the rendered view: the lens stays the editor (KEY-D4).
