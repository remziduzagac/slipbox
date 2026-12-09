---
status: review
assignee: ""
blocked_by: [PNL-T6]
created: "2026-12-06"
---

# PNL-T7: The docs, the screenshots, and consolidation

PNL-D1 to PNL-D23.

## Description

- The user docs read through for what each task changed: the keys manual (`docs/manual/keys.md`) and its conventions,
  the reading and editing chapters, the getting-started guide and the first tour's notes
  (`examples/guide/slipbox-tour/`), the configuration chapter; the panels called which-key panels, never panels alone
  (PNL-D23); nothing left naming a vim key in READ.
- The screenshots that show the read view's keys, the which-key popup or the status line's chip retaken
  (`bun run shots`), each PNG looked at.
- Consolidation, with the maintainer's approval: design.md's sections into the root's design, the requirements' changes
  into `blueprint/requirements.md`, PNL-D1 to PNL-D23 into the root's decisions, a dated note under each decision
  notes.md § The decisions it reopens names, the roadmap's line ticked, the workstream to `archive/`.

## Acceptance criteria

- `bun run check` passes, `check:docs` included; the docs' tests (`tests/docs.test.ts`) pass; no doc names a removed
  key.
