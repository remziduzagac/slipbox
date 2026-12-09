---
status: review
assignee: ""
blocked_by: [KEY-T4]
created: "2026-12-01"
---

# KEY-T5: The read view's cursor on the file's characters

KEY-D3, KEY-D4.

## Description

- The mapping as KEY-T4 designed it: every cell the render draws from the file's text knows its offset; the cells
  slipbox draws itself map to nothing.
- The read view's cursor and selection carry the offset (design.md § The cursor); the anchors keep it (§ Positions), so
  a resize or a reload keeps the cursor on its character.
- `i` and `a` open the lens before and after the cursor's character (today they open it on the cursor's line); where
  nothing maps, as today.
- The design kept true as it's built: design.md § The cursor, § Positions, § The layout IR.

## Acceptance criteria

- Unit tests per kind of element: a paragraph with inline styles, a heading, a list item and a task, a quote, a table
  cell (wrapped too), a link's text and a wikilink's, inline code, a code block, a footnote, front matter; each cell's
  offset; nothing for a picture, a diagram, a table's border, a bullet, a link's hidden address.
- `i` and `a` on each, the lens opening with the cursor on that character; a resize and a reload keeping the cursor on
  it.
- The layout's timing on the reference set's biggest notes within what KEY-T4 measured.
- A terminal check: `editing` for `i` and `a` across the elements.
- Every bug found gets a regression test; `bun run check` passes; the reading chapter and a CHANGELOG line come with it.
