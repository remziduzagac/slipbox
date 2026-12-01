---
status: active
created: "2026-12-01"
---

# KEY: Typing as in a desktop editor, vim keys in the read view only

slipbox's editing view has modes: the lens and SOURCE view open in Normal mode, vim's keys move and edit there, and `i`
or `a` starts typing, whose keys are a desktop editor's (DF-D15). The maintainer set two goals: typing as capable as a
desktop editor's, so nothing sends you back to Normal mode to get something done; and the read view as capable as the
editing view, short of changing the text. This workstream is the first of two phases toward them. The lens and SOURCE
view lose Normal mode and type every key, with the keys VS Code's users know; the read view keeps vim's keys and Normal
and Visual mode, and gains what Normal mode had that doesn't edit: counts, `%`, growing and shrinking the selection, and
text objects, for which its cursor learns the character of the file it's on. Settled with the maintainer on 2026-12-01,
item by item, over a table of every action's keys in slipbox's three columns, VS Code, Neovim and Emacs; accepted, not
built yet.

- [requirements.md](requirements.md): its goals, what it builds on, its acceptance criteria, its changes to the root's
  requirements.
- [design.md](design.md): its changes to the root's design, and the keys after it.
- [decisions.md](decisions.md): KEY-D1 to KEY-D14.
- [notes.md](notes.md): how it came up, what was settled in writing the design, and the decisions it reopens.
- [tasks/](tasks/README.md): the work, a task per file.

Several settled decisions change, each with the maintainer's agreement, their notes written at consolidation (notes.md §
The decisions it reopens): D146 (editing as a vim-shaped layer), D147 and D224 (the lens opened in Normal mode by an
editing key's first press, closed by `esc` from it), D105 (editing's layers), D99, D106 and D128 (the keys'
conventions), D136 (modal keys), DF-D15 (typing's keys: `ctrl+w` and `ctrl+c` change), D98 (the cursor's anchor gains
its offset), and D97 and D134 in part (the
read view's cursor gets a place in the source, for moving and selecting, not for typing there). VB-D1's status chip
changes with them.

## Goal

Typing in the lens and SOURCE view needs no mode: every key types or does what a desktop editor's does, and every
command the editing view reaches today is still reached from it. The read view keeps reading as it reads today, with
vim's keys, and adds counts, `%`, growing and shrinking the selection and text objects on the file's own characters.

## Scope

In: the keys of the lens, SOURCE view and the read view; the dispatch that routes them; the read view's cursor mapped to
the file's characters; the commands that only make sense from the palette while typing; select all's keyboard setting;
the `cmd` versions of the `ctrl` keys; the docs, the design and the terminal checks that go with them.

Out:

- The which-key panels that replace the `space` leader, the `ctrl+k` chords (`ctrl+k ctrl+i` and the like), and the read
  view without vim keys: the second phase, a workstream of its own (KEY-D1).
- Each side pane's keys: they keep their single-key shortcuts, discussed one pane at a time later.
- `q` closing and `escape` changing mode everywhere: postponed for a thorough analysis.
- Multiple cursors, adding the next match to them, and folding a section while editing: new features, each its own piece
  of work after this one (KEY-D10).
- Typing straight into the rendered view: the lens stays the editor (KEY-D4).
