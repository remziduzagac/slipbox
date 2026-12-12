---
status: review
assignee: ""
blocked_by: [KEY-T1]
created: "2026-12-01"
---

# KEY-T2: The `cmd` keys, and select all with its keyboard setting

KEY-D11, KEY-D12.

## Description

- Every `ctrl` key of the normal keymap and of typing is also bound with `cmd` in its place, unless that `cmd` key
  already has a binding of its own (the `cmd` arrows) or a Mac terminal sends a `ctrl` key for it (design.md § Editing,
  `cmd` keys). The decoding already names the protocol's `super` as `cmd` (`src/tui/shell/input/keys/decoding.ts`);
  which `cmd` keys kitty, Ghostty, WezTerm and iTerm2 pass on by default is checked against their own docs and recorded.
- Select all (`edit.select_all`) in the read view and while typing: `cmd+a`, the palette, and `ctrl+a` when
  `[input] keyboard` (a proposal) is `"pc"`; the setting's `"auto"` default follows the system; `ctrl+a` stays the
  line's start with `"mac"`.
- The setting in the config's defaults, contracts and validation (`src/core/application/config/`), reloaded with the
  config.
- The design kept true as it's built: design.md § Editing.

## Acceptance criteria

- Unit tests: a `cmd` key, as the protocol sends it, running its `ctrl` twin's command; `cmd+left` keeping its own;
  `ctrl+a` the line's start with `"mac"` and select all with `"pc"`; `"auto"` from the system; select all in the read
  view and while typing, from each route.
- A terminal check in `terminal-input` for `cmd+s` and `cmd+a` sent in the protocol's form, and `ctrl+a` under each
  setting.
- Every bug found gets a regression test; `bun run check` passes; the keys manual, the configuration chapter
  (`docs/manual/configuration.md`) and a CHANGELOG line come with it.
