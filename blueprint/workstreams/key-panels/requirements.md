# Requirements

## Goals

- **Panels that are modes** (PNL-D2 to PNL-D7): each panel opens on its own `ctrl` chord, stays open, shows itself by
  its border and the status chip, runs only its own keys, and leaves on `escape` or an action that needs it gone; the
  same rules in every panel (design.md § How a panel behaves).
- **Finding and going on `ctrl+f`** (PNL-D8): every entry of design.md § `ctrl+f`, in both views.
- **Selecting on `ctrl+l`** (PNL-D9): every entry of design.md § `ctrl+l`, moves extending the selection, and several
  cursors.
- **The content's operations on `ctrl+k`** (PNL-D10): every entry of design.md § `ctrl+k`, `ctrl+k k` switching the
  view.
- **READ without vim keys** (PNL-D12): READ keeps `i`, `a`, `o` and `shift+o` of its plain letters; every vim key's
  work is done by a panel's entry or a direct key (design.md § READ's keys).
- **One place per action** (PNL-D11): an action in a second panel only when it's a step in that panel's job.

## Non-goals

- The other panels (PNL-D1): tabs (`ctrl+t`) and windows (`ctrl+w`), problems, git, the scratch, the views, the notes
  folder, slipbox itself, Settings, a place for running a command. Their actions keep the keys they have (PNL-D13):
  the 44 app keys in design.md § The app's keys that wait for their panels.
- Each side pane's keys (PNL-D13).
- Typing straight into the rendered text (KEY-D4); editing in the read view may come later, with an editor built for
  it.
- VS Code's `ctrl+k` chords (PNL-D10).
- Copying as Markdown (`ctrl+l y m`): not in slipbox yet, and this workstream doesn't build it.
- A direct key for toggling a task: none yet; `ctrl+k t` and the palette do it (PNL-D10's note).

## Builds on

- KEY (../typing-keys/README.md): the views and modes and their chips (KEY-D17 to KEY-D26, KEY-T7, built first);
  typing's keys (KEY-D6); the read view's cursor on the file's characters (KEY-D4, KEY-D14), which SELECT's text objects
  and copies use in RENDER; the palette commands of KEY-D10, which SELECT's `t` runs.
- The which-key popup (design/tui.md § Overlays) and resize mode, a keymap that stays until left
  (`DEFAULT_RESIZE_KEYS`, `src/tui/shell/input/keys/contexts.ts:260`; `src/tui/shell/input/input.ts:217-224`).
- Every key a named command (D11; `src/core/application/commands/areas/`), registered by
  `src/tui/actions/actions.ts`.
- The commands the entries run, as they are today, but those design.md names as new (`ctrl+k f`, several cursors) or
  changed (`ctrl+k r` with unsaved changes, the picture entries, `ctrl+k h` in the editing views, the language server's
  edits on files that can't be edited, HTML details kept across edits).
- Folding a note's sections (EG-T9), which `ctrl+k f` folds once built.

## Acceptance criteria

- **How a panel behaves** (PNL-T1): each rule of design.md § How a panel behaves, by a unit test on a panel built from
  data; the test of the trees' data (design.md § Built from data); a terminal check that opens a panel, steps with it,
  shows the chip and the border, ignores a key outside it with its line, and leaves on `escape` to the mode it was
  opened from (PNL-D18).
- **`ctrl+f`** (PNL-T2): every entry of its tree runs its command, in RENDER and SOURCE; `ctrl+o` and `ctrl+shift+n`
  free; "Find in all files" named so; `home`'s two presses; terminal checks for finding, going and links updated.
- **`ctrl+l` and several cursors** (PNL-T3, PNL-T4): every entry of its tree; moves extending at every cursor; the
  several cursors' rules of design.md § Several cursors, each by a unit test; copying in RENDER giving the text as you
  see it.
- **`ctrl+k`** (PNL-T5): every entry of its tree, in both views, with design.md § `ctrl+k`'s behaviour for `k`, `r`,
  `f`, `h`, the pictures and the views; a language server's edit refused on a read-only, deleted or non-UTF-8 file;
  HTML details kept open across an edit.
- **READ without vim keys** (PNL-T6): each key of design.md § READ's keys doing nothing in READ, its work reached the
  way the table gives; `i`, `a`, `o` and `shift+o` going into EDIT; `alt+right` with a Mac keyboard; `ctrl+\`'s one
  rule; a user's binding of a removed key reported.
- **Docs and consolidation** (PNL-T7): the keys manual, the guides and the getting-started tour with no vim key left in
  the read view; the screenshots retaken; a CHANGELOG line per task users see, saying what a vim user presses instead.
- Every bug found gets a regression test; `bun run check` passes for each task.

## Changes to the root's requirements

- § Keys and configuration: "Keys keep vim's meaning where slipbox has the action, then the `ctrl` keys desktop editors
  share, and everything else is under the leader, `space`" becomes: keys are the `ctrl` keys desktop editors share,
  then three which-key panels, each on its own `ctrl` chord, that stay open as modes (`ctrl+f` find and go, `ctrl+l`
  SELECT, `ctrl+k` CONTENT); READ's plain letters are `i`, `a`, `o` and `shift+o`; the leader, `space`, keeps the
  actions whose panels are still to come (PNL-D2, PNL-D12, PNL-D13).
- § Editing, as KEY changes it: READ keeps the read view's vim keys until the second phase; after it, none (PNL-D12),
  Visual mode's work goes to SELECT, several cursors with it, and `shift` with a move still selects in every view and
  mode (PNL-D9).
