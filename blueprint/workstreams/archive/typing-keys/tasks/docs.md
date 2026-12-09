---
status: review
assignee: ""
blocked_by: [KEY-T7]
created: "2026-12-01"
---

# KEY-T8: The docs, the screenshots, and consolidation

KEY-D1 to KEY-D28.

## Description

- The user docs read through for what each task changed: the keys manual (`docs/manual/keys.md`) and its conventions,
  the editing and reading chapters, the getting-started guide and the first tour's notes
  (`examples/guide/slipbox-tour/`), the configuration chapter; nothing left saying Normal mode in the lens or SOURCE
  view, or READ for the rendered view.
- The screenshots that show the lens, SOURCE view or the status line's chip retaken (`bun run shots`), each PNG looked
  at.
- Consolidation, with the maintainer's approval: design.md's sections into the root's design, the requirements' changes
  into `blueprint/requirements.md`, KEY-D1 to KEY-D28 into the root's decisions, a dated note under each decision
  notes.md § The decisions it reopens names, the roadmap's line ticked, and the workstream moved to `archive/`.

## Acceptance criteria

- `bun run check:docs` and `bun run test:docs` pass; the shots retaken and inspected.
- Every reopened decision has its note; the root's design says what the code does.
