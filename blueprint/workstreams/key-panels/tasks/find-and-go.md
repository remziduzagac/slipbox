---
status: review
assignee: ""
blocked_by: [PNL-T1]
created: "2026-12-06"
---

# PNL-T2: `ctrl+f`, finding and going

PNL-D2, PNL-D8, PNL-D11, PNL-D16, PNL-D19.

## Description

- The rows of design.md § `ctrl+f`'s tree, each running its command, in RENDER and SOURCE, in READ and EDIT; reading
  (`ctrl+f space`) on the view's rows in both views.
- `ctrl+f` opens the panel (`src/tui/shell/input/keys/bindings.ts:181`), finding moving to `ctrl+f f`; `ctrl+o` and
  `ctrl+shift+n` freed (`src/tui/shell/input/keys/bindings.ts:119`, `:357`), the keys a VS Code user expects kept
  beside the panel (PNL-D2).
- "Find in every note" retitled "Find in all files"; what replace in every note reaches checked before it's renamed
  the same (design.md § `ctrl+f`).
- `home`: the first non-blank character, then the line's start (design.md § MODIFIED § The cursor).
- The `space` chords whose actions this panel holds (`space /`, `space l`, `space h`, `space f`, `space d` and the rest)
  gone, D274's groups shrinking with them; save, save all and the other chords with a direct key and no panel entry
  staying (PNL-D19).
- Messages and help that name the keys this moves (`ctrl+o` and those chords) say the panel's path.

## Acceptance criteria

- Unit tests: every row of the tree reaching its command, from the data; `home` twice; `ctrl+o` and `ctrl+shift+n`
  unbound; a count before `n` and before `l`; `ctrl+f i` from SELECT finding inside the selection.
- Terminal checks updated: finding, replacing, search, links, history, the explorer's new folder, and every check that
  presses `ctrl+f`, `ctrl+o` or `ctrl+shift+n` (found by `bun run test:terminal:changed` and a search of the checks).
- Every bug found gets a regression test; `bun run check` passes; the keys manual, the finding and links guides and a
  CHANGELOG line come with it.
