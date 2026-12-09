---
status: review
assignee: ""
blocked_by: []
created: "2026-12-01"
---

# KEY-T4: The mapping sized: research, then its design

KEY-D4, KEY-D13.

## Description

- A research note, `blueprint/research/rendered-offsets.md` (a proposal), with provenance: each part of the render that
  draws text from the file — paragraphs and inline styles, headings, lists and task boxes, quotes and callouts, tables
  and the allocator's wrapping, links and wikilinks with their hidden targets, footnotes, code blocks and their
  highlighting, HTML, data files, front matter, embeds — whether the parse gives it source positions, and how an offset
  would reach each cell it draws.
- The options design.md § The layout IR leaves **Open** (a map per row as SOURCE view's `srcMap`, offsets on spans, a
  lookup built on demand from the parse), each measured on the reference set's biggest notes: memory, layout time, the
  time of a resize and of a reload.
- A recommendation, and design.md § The layout IR, § The cursor and § Positions written from it, agreed with the
  maintainer before KEY-T5 starts.
- No product code changes, but for a throwaway measurement kept out of the pull request.

## Acceptance criteria

- The research note, each claim with the file and line it rests on, and each measurement with the command that made it.
- design.md's **Open** on the layout IR settled, with the maintainer's agreement recorded in notes.md.
- `bun run check:docs` passes.
