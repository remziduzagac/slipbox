---
status: review
assignee: ""
blocked_by: []
created: "2026-12-01"
---

# KEY-T1: The typing keys, what they take from the read view, and chords going on to the normal keys

KEY-D6, KEY-D7, KEY-D8.

## Description

- Typing (`insertKey` in `src/tui/documents/editing/source/keyboard.ts`, and the keys `Input.handleKey` takes first
  while typing
  in `src/tui/shell/input/input.ts`) gains design.md § Typing gains and loses § Typing loses, but for `escape` and
  Normal mode, which go in KEY-T7, and select all, which is KEY-T2's.
- The read view gets design.md § The read view changes, and § The read view gains' chords and function keys:
  `alt+pagedown` / `alt+pageup`, `ctrl+l`, `ctrl+c` with nothing selected, `ctrl+r`, `f3` / `shift+f3`, the code keys,
  `f1`, `ctrl+shift+o`, `ctrl+shift+s`; `shift` with the changed moves selecting as far as they move. `ctrl+\` stops
  splitting in the read view; the bracket keys reach it in KEY-T6, with the mapping.
- Until KEY-T7 removes it, the editing view's Normal mode gives these keys typing's meanings, so no key means two things
  in the lens.
- While typing, a key typing doesn't own goes on to the layers below (design.md § Modes and dispatch), and a pending
  sequence's next key goes to it: `ctrl+w h`, `ctrl+t n`, `ctrl+q`, `ctrl+shift+f`, `ctrl+tab`, `alt+1`, the F-keys,
  `ctrl+k`.
- The keys are the commands' (D11): the keymaps (`src/tui/shell/input/keys/bindings.ts`, `contexts.ts`), the which-key
  labels, the commands' descriptions in `src/core/application/commands/areas/`.
- The design kept true as it's built: design.md § The keys after this workstream, § Modes and dispatch, § Editing.

## Acceptance criteria

- Unit tests: each key design.md gives typing, in the lens and in SOURCE view; each read view change, and the other way
  its action keeps; a chord typing doesn't own reaching its command; `ctrl+w h` while typing focusing the window to the
  left; `ctrl+k` while typing switching the view.
- Terminal checks: `editing`, `windows-and-tabs`, `navigation-tools`, `finding`, `links`, `notes`, `terminal-input`,
  `watching` and `symlinks` updated for the changed keys, and any other check pressing one, found by searching the
  checks for each changed key; run
  with `bun run test:terminal`.
- Every bug found gets a regression test; `bun run check` passes; the keys manual (`docs/manual/keys.md`), the
  keys-you-know guide (`docs/guides/keys-you-know.md`), the editing and reading chapters and a CHANGELOG line, naming
  each read view key that changed and its other way, come with it.
