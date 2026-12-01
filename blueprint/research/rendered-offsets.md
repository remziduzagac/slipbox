---
status: current
created: "2026-12-02"
---

# Research: the read view's cells and their places in the file

Which of the rendered view's cells are drawn from the note's text, what the parse says about where that text is, and
three ways to carry each cell's place in its source line, measured on the reference set's biggest notes. Asked by
[KEY-T4](../workstreams/typing-keys/tasks/mapping-sized.md) for KEY-D4 (the read view's cursor knows its character in
the file), to settle the shape design.md § The layout IR leaves **Open**
([KEY](../workstreams/typing-keys/design.md)).

Provenance: every claim about slipbox was read in its code at commit `a8c5b0c7`, *code* with the file and line; every
number was *measured* by the command given with it, on Bun 1.4.2 on Linux, one run at a time. The prototype the
measurements needed, and the scripts that made them, are throwaway work and are not in the repository: they were kept
in the git-ignored `.scribbles/2026-12-02-key-build/implementer/t4/` of the worktree that did the research (the
prototype as `prototype-spans.patch`, applied with `git apply` on `a8c5b0c7`), and each is described below well enough
to make again.

## Summary

- **The parse has what's needed, for nearly everything.** Every node keeps its start and end as a line and a column
  (UTF-16 units, a tab one unit); the offsets are dropped, on purpose, because a chunk's nodes are reused at other
  lines. A column in a line is the offset D98's anchors would gain (KEY-D4), and it survives the block cache moving a
  block's rows to other lines.
- **Most drawn text is its source as written.** Of the biggest notes' text nodes on one line, all but a few are their
  source slice exactly (85 of 2,874 differ in the cases note); those differ by a backslash escape, an entity, a removed
  control character or an escaped table pipe, and need a column per character.
- **Three shapes were measured.** A: a map per row, a number per cell, as SOURCE view's `srcMap`. B: offsets on the
  spans, a start column (a column per character where the text isn't as written), each row's cells read from its spans
  when asked. C: nothing in the layout; when the cursor needs a place, the block under it is laid out again with
  offsets.
- **B costs least for what it gives.** Layout and resize: within run-to-run noise on three of the six notes, +0.4 ms
  on another, +1 ms (a quarter) on a 2,000-row paragraph, +3 ms (a tenth) on the biggest. Memory: +3 to +20% of
  today's layout. A cell's place: under 3 µs. A: 2 to 5 times today's memory and up to twice the layout time. C: no
  layout cost, but each lookup lays a block out again (up to 9 ms here), and it needs B's work in the renderer all the
  same.
- **The prototype of B placed every character it should.** On the six notes, 100% of the drawn text that carries a
  source line, none wrong; on all 179 notes of the reference set, 97%, none wrong, the rest in the hostile notes and in
  what slipbox draws itself.
- **Recommendation: B**, with the source lines passed to the render, and a test that checks every placed character
  against the file over the reference set.

## What the parse gives

- **Lines and columns, no offsets.** The parse drops each position's offset: "Positions carry lines and columns only: an
  offset would go stale when chunks are reused" (`src/core/documents/markdown/parse/transforms.ts:75`). A note is
  parsed in chunks cached by their text, and a chunk reused at another place has its positions moved by lines alone
  (`src/core/documents/markdown/parse.ts:93`). *code*.
- **A column counts UTF-16 units, a tab one.** In `-\titem`, the item's paragraph starts at column 3; in a table cell
  `😀c` runs from column 12 to 15. *measured*:
  `bun .scribbles/2026-12-02-key-build/implementer/t4/probe-positions.ts`, which parses a note of the hard cases and
  prints each node's position and value.
- **Every node kind slipbox adds keeps its position:** wikilinks (`src/core/documents/markdown/wikilink.ts:5`), tags
  (`tags.ts:4`), highlights and comments (`obsidian.ts:3`), HTML's text, split by physical line before its entities are
  decoded "so &#10; never shifts source positions" (`html.ts:31`). *code*; the probe shows the wikilink, highlight, tag
  and footnote mark with theirs. *measured*.
- **Hostile notes keep their columns but not their characters.** `tame` swaps runs of 64 or more `*` `_` `[` `]` for
  look-alikes and caps deep container prefixes "without moving a single offset"
  (`src/core/documents/markdown/parse/normalization.ts:4`). *code*.
- **What the layout already keeps.** A span carries its 1-based source line (`src/core/rendering/layout/ir.ts:26`), a
  row its first span's (`src/core/rendering/layout/markdown/blocks/dispatch.ts:232`); `srcAt` reads the line under a
  column (`ir.ts:206`). SOURCE view's and the lens's rows carry `srcMap`, a column per cell in the row's one line
  (`ir.ts:46`, `src/core/rendering/layout/markdown/live.ts:148`), and so do the code view's rows of code
  (`src/core/rendering/layout/code/code.ts:9`). The read view's cursor keeps an anchor for its row, the wrapped row of
  that line and its display column (`src/core/workspace/session/position.ts:120`). *code*.
- **The block cache moves rows by lines.** A block's rows are kept by the identity of its parse and placed again with
  their lines moved (`src/core/rendering/layout/markdown/page/render.ts:84`, `rows/finish.ts:8`); a new width empties
  the cache (`page/render.ts:49`). A column within a line needs no moving. *code*.
- **How often drawn text isn't its source as written.** Text nodes on one line that equal their source slice, against
  those that don't; *measured*: `bun .scribbles/2026-12-02-key-build/implementer/t4/verbatim.ts`.

| Note | Text nodes | One line, as written | One line, changed | Several lines |
| --- | --- | --- | --- | --- |
| `CASES.md` | 4,302 | 2,789 | 85 | 1,428 |
| `notes/reading/bookmarks.md` | 3,720 | 3,718 | 0 | 2 |
| `work/kestrel/docs/qa/render-torture.md` | 265 | 258 | 4 | 3 |
| `notes/reading/many-footnotes.md` | 414 | 78 | 0 | 336 |

The two notes left out hold almost no text nodes: the sync log is one paragraph holding two, the Notion export a front
matter of 664 lines and five.

## Each part of the render

How each part draws text from the file, whether its parse gives it a place, and how an offset would reach each cell
it draws. "Placed" means a column in the span's own line; "nothing" means the cell maps to nothing and the cursor
behaves there as today (KEY-D4).

- **Paragraphs and inline styles.** `inline` walks the nodes, taking each one's start line, and pushes a span per line
  of text: a soft break starts a new span on the next line, drawn as a space or, between two CJK characters, as
  nothing (`src/core/rendering/layout/markdown/render-inline.ts:86`). Text is sanitized and its tabs become spaces
  (`:74`). Bold, italic, strike and highlight only restyle their children, which keep their positions (`:111`, `:147`).
  A text node's first line starts at its start column; its last line ends at its end column; a line between ends where
  its source line's text ends, trailing blanks aside. Text not as written (an escape, an entity) takes a column per
  character, found by walking the line past the escapes. The space drawn for a soft break: nothing. A comment
  (`%%…%%`) is hidden (`:151`). *code*; the prototype placed them all. *measured*.
- **Headings.** Their text goes through `inline` (`blocks/headings.ts:22`); the icon or its indent before each row is
  slipbox's: nothing. *code*.
- **Lists and task boxes.** The bullet, the renumbered number and the box are drawn from glyphs
  (`blocks/dispatch.ts:429`) and hang before the item's rows (`rows/spacing.ts:31`): nothing, as KEY-D4 says for a
  bullet. The item's blocks are laid out as any block, their positions absolute in the file, so nesting changes
  nothing. *code*.
- **Quotes and callouts.** The bar is slipbox's: nothing; a quote's paragraphs are placed as any (their columns
  already count the quote markers). A callout cuts its first text node in two, the title and the body's first line, as
  new nodes *without* positions (`blocks/dispatch.ts:348`, `:350`): giving them one (the title after `[!kind]` and its
  spaces, the body from the next line) places them, as the prototype did. A quote nested past the cap is drawn as its
  plain text (`blocks/dispatch.ts:171`): nothing. *code*; *measured* in the prototype.
- **Tables and the allocator's wrapping.** Each cell's text goes through `inline` with its own positions
  (`render-table.ts:36`; the probe shows `a \| b` as the text `a | b` from column 3 to 9, a column per character
  then), and is wrapped in its column like a paragraph. The borders and the padding are slipbox's: nothing
  (`render-table.ts:89`). A table too wide for any grid becomes records, one per row, each repeating the header's cells
  as its labels (`render-table.ts:127`): one place, several cells; the way back from a place finds the first, and
  searches by the spans' lines, not the rows', since those records carry their own row's line. *code*; *measured*.
- **Wrapping.** A row's spans are slices of the paragraph's (`src/core/rendering/layout/wrap.ts:86`, `:215`), a long
  code line's are cut by `breakHard` (`render-context.ts:47`), and a row aligned by HTML moves its padding
  (`render-html.ts:39`): each slice moves its start column by where it starts. A space the wrapper drops at a row's
  edge (`wrap.ts:108`) has no cell at that width: a cursor anchored on one takes the next character after a resize.
  *code*.
- **Links and wikilinks, with their hidden targets.** A link's text is its children, placed as any; its address is not
  drawn (`render-inline.ts:249`): nothing to place. A wikilink's node holds the raw text between its brackets
  (`wikilink.ts:12`); what is drawn is its alias, its target, `target › heading` or `target ^block`
  (`render-inline.ts:273`), each part found in that raw text, the ` › ` slipbox's (nothing). An image's glyph is
  slipbox's, its alt text placed (`render-inline.ts:191`). A tag `#name` is drawn as written (`render-inline.ts:243`).
  *code*.
- **Footnotes.** A mark `[^n]` is drawn `[n]` (`render-inline.ts:227`): its brackets and label placed, the `^` not
  drawn. A definition's `n.` before its text is slipbox's (`blocks/dispatch.ts:202`): nothing; its text is placed as
  any. *code*.
- **Inline code.** Drawn as its value, line breaks as spaces, tabs to stops of two (`render-inline.ts:156`): placed
  from inside its backticks. One that spans lines is pushed as one span on its first line: it needs a span per line,
  as text has. *code*; the prototype placed the one-line ones. *measured*.
- **Code blocks and their highlighting.** The value is sanitized and its tabs expanded (`blocks/code.ts:21`), cut into
  the highlighter's tokens (`:23`), each token a span on its own line (`:48`). Each value line is the end of its source
  line, after the container's prefix and the fence's indent: its start is the line's length less the value line's, and
  each token's is that plus where the token starts; an expanded tab's cells all take the tab's column. The gutter and
  the label are slipbox's. A block from HTML's `<pre>` keeps its own line numbers (`code.ts:48`): its text is placed
  against them as HTML's text is. *code*; the prototype placed every code line it met, the `<pre>` ones aside.
  *measured*.
- **Maths, diagrams and rules.** Inline maths and display maths are drawn as Unicode (`render-inline.ts:171`,
  `blocks/dispatch.ts:106`), Mermaid as a drawing, a rule as a line of glyphs (`blocks/dispatch.ts:131`): nothing, as
  KEY-D4 says for a diagram; one shown "as written" instead is a code block, placed as one. *code*.
- **HTML.** Its text nodes keep a position per physical line (`html.ts:31`), with entities decoded and runs of
  whitespace folded to one space (`html-adapter.ts:179`): placed a column per character, walking the line. *code*.
- **Front matter.** Drawn from the parsed YAML or TOML, which has no positions (`parse.ts:157`): a key's line is found
  by searching the raw text (`render-data.ts:218`), and a value is formatted (`render-data.ts:223`: dates, lists joined
  by commas, objects as `k: v`), its spans carrying no line (`render-data.ts:70`). A key is found at its line's start; a
  value where its formatted text appears in its line after the colon; a list, an object or a value over lines: nothing,
  the row keeping its line as today. Not in the prototype. *code*.
- **Data files.** A field keeps its position and its key's line; its value is "a string unquoted, anything else as
  written" (`src/core/documents/model/data/contracts.ts:10`): key and value found in their line as for front matter.
  Not in the prototype. *code*.
- **Embeds and pictures.** An embedded note's rows are another file's, their lines already cleared
  (`blocks/dispatch.ts:324`): nothing, their columns cleared with them. A picture's cells and its frame: nothing. Its
  caption is its alt text, which could be placed as an image's alt is. *code*.
- **The lens and the code view.** The lens's rows and the code view's rows of code have `srcMap` already. The code
  view's prose is a rendered note made from the comments' text, not the file's (`code/documentation/layout.ts:29`): its
  offsets would be that text's, so nothing until it maps back. *code*.

## The shapes, measured

### How

- **The notes:** the six biggest Markdown files in `examples/home/`
  (`find examples/home -name '*.md' -printf '%s %p\n' | sort -rn`), laid out at 116 columns.

| Short name | File | Rows | Spans | Cells |
| --- | --- | --- | --- | --- |
| cases | `CASES.md` | 3,296 | 11,442 | 230,129 |
| sync log | `Downloads/sync-worker-2026-09-22.log.md` | 2,074 | 7,016 | 227,152 |
| bookmarks | `notes/reading/bookmarks.md` | 2,336 | 9,577 | 84,071 |
| notion | `Downloads/notion-export.md` | 951 | 955 | 69,821 |
| torture | `work/kestrel/docs/qa/render-torture.md` | 794 | 2,801 | 55,948 |
| footnotes | `notes/reading/many-footnotes.md` | 882 | 1,692 | 49,459 |

- **The script**, `bun .scribbles/2026-12-02-key-build/implementer/t4/measure.ts <label>`, calls the parse and the
  layout as the TUI's buffers do (`parseMarkdown`, `renderTree` with its caches), after three warm-up layouts; each
  time is the median of nine. *Layout*: the whole note, no cache. *Resize*: a block cache, then widths 116 and 96 in
  turn, each emptying it. *Reload*: a parse cache and a block cache, then the note with a line appended (an agent's
  write), and with a line changed half-way. *Memory*: the heap after a full collection, before and after holding 20
  layouts, per layout, the median of three tries; the parse isn't counted. Drawing, the same in every shape, isn't
  timed.
- **Today:** the script on `a8c5b0c7`, three runs.
- **B, offsets on spans:** the prototype patch adds `at` (the column of a span's first unit in its line) and `map` (a
  column per unit, -1 for none, only where the text isn't as written) to a span, passes the source lines in the render
  options, places the text in `inline`, code blocks, callouts' titles and bodies, and moves the placement wherever a
  span is sliced (`wrap.ts`, `breakHard`, `alignHtml`), clearing it for an embed. Three runs:
  `git apply .scribbles/2026-12-02-key-build/implementer/t4/prototype-spans.patch`, then the script.
- **A, a map per row:** B, and each row's `cellMap`, a number per cell (the line less the row's, shifted 20 bits, and
  the column), built when a block is laid out and kept with it in the cache. Two runs: the same, with `T4_CELLS=1`.
- **C, on demand:** today's layout, and per lookup the block under the row laid out again, alone, with B's offsets:
  `bun .scribbles/2026-12-02-key-build/implementer/t4/measure-c.ts` with the patch applied, every tenth row.
- **Correctness:** `bun .scribbles/2026-12-02-key-build/implementer/t4/check.ts` (the six) and `… check.ts all` (every
  note in `examples/home/`), with the patch applied: each drawn character that carries a source line, spaces aside,
  checked against the character at its column (a tab for an expanded space, a backslash or `&` for an escape or an
  entity), and the ones left without a column counted by role.

### Layout and resize, ms

Each run's median, lowest to highest.

| Note | Layout: today | Layout: B | Layout: A | Resize: today | Resize: B | Resize: A |
| --- | --- | --- | --- | --- | --- | --- |
| cases | 29.4–30.3 | 32.6–35.3 | 40.2–48.7 | 29.0–30.9 | 33.4–34.8 | 40.9–41.5 |
| sync log | 4.5–5.0 | 5.6–6.5 | 9.3 | 4.9–5.0 | 6.1–7.3 | 9.7–9.8 |
| bookmarks | 9.1–10.6 | 9.9–10.9 | 13.8–14.1 | 9.1–10.3 | 10.0–10.2 | 14.3–14.6 |
| notion | 2.2–2.5 | 2.2–2.7 | 3.3 | 2.3–2.7 | 2.2–2.9 | 3.7 |
| torture | 7.0–7.4 | 6.4–7.0 | 9.2–9.5 | 6.9–7.4 | 7.0–7.1 | 9.6–9.7 |
| footnotes | 1.8–2.0 | 2.2–2.4 | 3.3–3.6 | 2.1–2.3 | 2.5–2.7 | 4.0–4.2 |

### Reload, ms

| Note | Appended: today | Appended: B | Appended: A | Changed: today | Changed: B | Changed: A |
| --- | --- | --- | --- | --- | --- | --- |
| cases | 22.8–23.8 | 23.7–32.5 | 31.2–32.3 | 22.1–23.4 | 25.6–26.9 | 29.6–30.0 |
| sync log | 2.8–3.1 | 3.0–3.6 | 3.3 | 150.6–153.7 | 149.9–162.7 | 146.0–149.8 |
| bookmarks | 8.5–10.3 | 9.8–10.2 | 11.7–14.3 | 10.7–12.1 | 11.1–11.5 | 14.5–16.4 |
| notion | 1.4–2.0 | 1.5–1.9 | 1.6–1.7 | 6.9–8.0 | 6.7–7.4 | 8.3–8.5 |
| torture | 4.5–4.9 | 4.6 | 4.6–4.8 | 5.1–5.4 | 5.0 | 6.1–6.3 |
| footnotes | 4.2–4.7 | 4.3–4.9 | 4.4–4.9 | 4.2–5.0 | 4.4–4.6 | 4.6–5.2 |

The sync log's changed line is inside its one paragraph, which is parsed again whole: the parse, not the layout, is
those 150 ms.

### Memory, KB per layout

Two runs each, 20 layouts held.

| Note | Today | B | A |
| --- | --- | --- | --- |
| cases | 1,399 | 1,445 | 4,552 |
| sync log | 722–724 | 857 | 3,887 |
| bookmarks | 1,197 | 1,247 | 2,307 |
| notion | 275 | 331 | 1,269 |
| torture | 306–402 | 321–335 | 1,281 |
| footnotes | 419 | 459–461 | 1,286 |

### Lookups

- **B:** a cell's place, walking its row's spans as `srcAt` does: 0.7 to 2.8 µs a cell over every cell of every
  seventh row. The way back after a resize, a place to its cell at width 96 (the row before the line's first row on,
  since a line can start at the end of the row above): 1.6 to 4.6 µs, and 205 µs on the torture note, whose rows
  include one line of over 4,000 characters. Of the places sampled, every one was found again but spaces dropped at
  the new width's row edges and, in the torture note, two header cells drawn as records' labels at 96 columns (the way
  back searched rows by their own line). *measured*:
  `bun .scribbles/2026-12-02-key-build/implementer/t4/measure-b-lookup.ts`, patch applied.
- **C:** each lookup a block laid out again.

| Note | Lookups | Median ms | Most ms | Biggest block, rows |
| --- | --- | --- | --- | --- |
| cases | 330 | 0.21 | 2.2 | 87 |
| sync log | 208 | 5.48 | 9.1 | 2,072 |
| bookmarks | 234 | 0.13 | 5.6 | 204 |
| notion | 96 | 2.02 | 4.0 | 942 |
| torture | 80 | 0.05 | 5.2 | 194 |
| footnotes | 89 | 0.01 | 0.1 | 5 |

### Correctness of the prototype

- **The six notes:** 556,147 drawn characters carry a source line; 556,146 placed, none wrong; the one left is an
  image's glyph, slipbox's own. The Notion export's properties and the other front matter carry no line on their spans
  and aren't counted: the prototype didn't place them.
- **All 179 notes:** 897,347 characters, 871,761 placed (97.15%), none wrong. The 25,586 left, by note:
  - `Downloads/chat-export.md`, 18,001: runs `tame` swapped for look-alikes at the same columns, which aligning against
    the tamed text instead of the file's would place;
  - quotes nested past the cap, drawn as plain text: `Downloads/mailing-list-digest.md` (5,000 deep), 4,985;
    `Downloads/forum-thread.md`, 1,398; the fixture `nesting.md`, 432;
  - the hostile escapes: the fixtures `escapes.md` (212) and `quadratic.md` (60), and
    `notes/research/terminal-escapes-in-logs.md` (146);
  - what the prototype left out: inline code over several lines (`work/kestrel/docs/runbooks/deploy.md`, 120), code
    blocks in three notes (HTML's `<pre>` in `notes/research/document-html.md`, 23; tabs in a note with Windows line
    endings, `notes/daily/2026-09-15.md`, 26; one in `work/kestrel/docs/qa/theme-showcase.md`, 16, not looked into);
  - maths drawn as Unicode (36), and the glyphs slipbox draws, an image's, an embed's, a wikilink's `›` (131).
- **The command for the split:** `bun .scribbles/2026-12-02-key-build/implementer/t4/unplaced-files.ts`, patch
  applied.
- **Two prototype bugs the check found, fixed before the numbers:** a tab after a CJK character counted by units, not
  columns, in a code block; inline code with a control character removed. *measured*: the first check's output.

## The shapes compared

- **A, a map per row.** The quickest lookup, by index, and the shape SOURCE view's code reads. But it costs 2 to 5
  times today's memory (a number per cell, 230,000 on the cases note), and a third to twice the layout and resize time.
  It can't reuse `srcMap` as it is: a rendered row holds several lines (a paragraph's soft breaks), so each number
  packs a line and a column. And it is built from spans that carry their places: B's work, and more.
- **B, offsets on spans.** Two fields on a span, the second only where text isn't as written; the rows keep what
  they have, and a cell's place is read from its row's spans when asked, in microseconds. Its cost is in the layout's
  noise on three of six notes, 0.4 to 3 ms on the others; its memory 3 to 20% more. Its columns are in the span's own
  line, so the block cache's moves leave them right. The weak points:
  - every place that slices or rebuilds a span must move its placement: six today (`wrap.ts:97`, `:100`, `:215`,
    `render-context.ts:55` and `:63`, `render-html.ts:39`), and one that forgets later shifts or drops places without
    a word. The prototype's check, as a test over the reference set (every placed character against the file, and
    how much is placed), catches both;
  - the render needs the note's lines, a new option: the parse returns the source with its tree (`parse.ts:165`).
- **C, a lookup on demand.** No layout or memory cost. But each lookup lays a block out again, up to 9 ms here, and a
  resize or a reload with the cursor anchored needs two (its place before, its cell after). It needs B's work in the
  renderer all the same, to lay the block out with places, and the block laid out alone must come out the same as in
  the note, with the note's link definitions and the sizes its pictures were given, or its rows won't line up: a
  second path to keep the same as the first. A cheaper variant, matching a row's text against its source line without
  laying anything out, can't tell hidden text from shown: in `[docs](docs.md) docs`, drawn `docs docs`, a search for
  the second `docs` from after the first finds the one in the address. *inferred*, not run.

## Recommendation

**B: offsets on spans.** It is the only shape that adds no second path or second copy of the row, and what it costs
is within a frame on the biggest notes the reference set has.

- **What it asks of KEY-T5:** a span's start column in its line, and a column per character only where its text isn't
  as written; the note's source lines in the render's options; the placement moved wherever a span is sliced; positions
  given to the callout's title and body, inline code split by line, the front matter's keys and values and the data
  files' fields found in their lines; the tamed text, not the file's, to align against in hostile notes; a test that
  checks every placed character over the reference set, as the prototype's check did. The cursor's anchor gains its
  column in the line (D98's line and column kept as the fallback); the way back after a resize starts from the row
  before the line's first.
- **What would change it:** if the read view came to need many cells' places in every frame (marks drawn by source
  offset across the screen), a row's map could be built from its spans when it is drawn and kept with it: A as a
  cache, not as the layout's shape. If memory mattered more than a lookup's milliseconds, C, at the price above.
- **Small choices it leaves to KEY-T5**, each nothing or the obvious place, none changing the shape: the space drawn
  for a soft break (nothing, or the line's end); a task box (nothing, as a bullet; or its `[ ]`); a records table's
  repeated labels (each its header cell's place).
