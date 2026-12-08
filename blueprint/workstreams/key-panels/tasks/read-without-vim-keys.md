---
status: review
assignee: ""
blocked_by: [PNL-T2, PNL-T3, PNL-T4, PNL-T5]
created: "2026-12-06"
---

# PNL-T6: READ without vim keys

PNL-D12, PNL-D15, PNL-D20.

## Description

- Every key of design.md § READ's keys out of READ, in both views, its work reached the way the table gives; READ's
  plain letters `i`, `a`, `o` and `shift+o` alone; `shift+i`, `shift+a` and `g i` gone.
- The layers that go with them (design.md § MODIFIED § Modes and dispatch): Visual mode, READ's counts, `f` and `t`
  waiting for a character, the `z`, `[`, `]`, `g` and `y` prefixes and their which-key explanations.
- `alt+right` with a Mac keyboard stopping at a word's end; `ctrl+\` and `ctrl+shift+\` by typing's rule (PNL-D20).
- `q` gone, `ctrl+w q` closing; `:` staying; `enter` following the link under the cursor in SOURCE · READ as in RENDER ·
  READ; `tab` stepping through no links (PNL-D20).
- A user's binding of a removed key, or a `[keys]` table naming one, reported as no longer read, naming the panel
  entry that does its work (a proposal, settled here).

## Acceptance criteria

- Unit tests: each removed key doing nothing in READ, in both views, and its replacement doing the work; `i`, `a`, `o`
  and `shift+o`; `q` doing nothing; `enter` on a link in SOURCE · READ; `alt+right` with each keyboard; `ctrl+\` on each
  side of a bracket; a removed binding reported.
- Terminal checks updated: every check that presses a removed key (found by `bun run test:terminal:changed` and a
  search of the checks for the keys in design.md § READ's keys).
- Every bug found gets a regression test; `bun run check` passes; the keys manual, the reading guide, the
  getting-started tour and a CHANGELOG line come with it, the CHANGELOG saying what a vim user presses instead of each
  key.
