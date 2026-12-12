---
status: current
created: "2026-12-02"
---

# Research: the read view's cells and their places in the file

Which of the rendered view's cells are drawn from the note's text, what the parse says about where that text is, and
three ways to carry each cell's place in its source line, measured on the reference set's biggest notes. Asked by
[KEY-T4](../workstreams/archive/typing-keys/tasks/mapping-sized.md) for KEY-D4 (the read view's cursor knows its
character in the file), to settle the shape design.md § The layout IR left **Open**
([KEY](../workstreams/archive/typing-keys/design.md)).

Provenance: every claim about slipbox was read in its code at commit `a8c5b0c7`, *code* with the file and line; every
number was *measured* by the command given with it, on Bun 1.4.2 on Linux, one run at a time. The prototype the
measurements needed, and the scripts that made them, are throwaway work and are not in the repository: they were kept
in the git-ignored `.scribbles/2026-12-02-key-build/implementer/t4/` of the worktree that did the research, and each is
described below well enough to make again. The prototype was written twice: first as `prototype-spans-1.patch`, then,
after a review of this note, as `prototype-spans-2.patch`, each applied with `git apply` on `a8c5b0c7`. Every figure
below is the second one's unless it says otherwise. `traps.md`, beside them, is a note of the cases a search by text
gets wrong: a URL drawn before an empty link to it, a word drawn again in a link's address, escapes, entities,
wikilinks, code spans, an escaped table pipe, a callout, a task, a hard break.

## Summary

- **The parse has what's needed, for nearly everything.** Every node keeps its start and end as a line and a column
  (UTF-16 units, a tab one unit); the offsets are dropped, on purpose, because a chunk's nodes are reused at other
  lines. A column in a line is the offset D98's anchors would gain (KEY-D4), and it survives the block cache moving a
  block's rows to other lines.
- **Most drawn text is its source as written.** Of the biggest notes' text nodes on one line, all but a few are their
  source slice exactly: 85 of 2,874 differ in the cases note, each by a backslash escape, and 4 of 262 in the torture
  note, by three escapes and an entity. Those need a column per character.
- **Three shapes were measured.** A: a map per row, a number per cell, as SOURCE view's `srcMap`. B: offsets on the
  spans, a start column (a column per character where the text isn't as written), each row's cells read from its spans
  when asked. C: nothing in the layout; when the cursor needs a place, the block under it is laid out again with
  offsets.
- **B costs least for what it gives.** Layout and resize: within run-to-run noise on the Notion export and the
  torture note, +0.3 ms on the footnotes, +1 ms (a fifth) on a 2,000-row paragraph, +4 ms (an eighth) on the biggest
  note; the bookmarks' runs of B spread too widely to say (a layout in 10.1 to 13.2 ms, today's in 9.2 to 10.0).
  Memory, today's layout and B's alternated in one process: +0 to +19%. A cell's place: under 4 µs. A place's cell:
  under 8 µs, but 1.7 ms on a line drawn over 235 rows. A, built with plain arrays: 1.9 to 5.4 times today's memory and
  up to about twice the layout time; its maps as typed arrays measure 5.5 to 6.4 bytes a cell. C: no layout cost, but
  each lookup lays a block out again (up to 9 ms here), and it needs B's work in the renderer all the same.
- **The prototype of B placed none wrong, by a check that can see a wrong place.** A placed character changed in the
  file must change the cell it was placed at, and no other. On the six notes, 556,146 of the 556,147 drawn characters
  that carry a source line are placed; on all 179 notes of the reference set, 97%; none wrong. The rest are in the
  hostile notes, in what slipbox draws itself, and in what the prototype leaves out. The first prototype's check
  compared characters only, and couldn't see that its search put a URL on an earlier copy of it.
- **Not measured: front matter, data files and embeds,** from code only. The Notion export's 664 lines of front matter
  placed nothing, so B's figures there hold no placement work. The YAML library slipbox uses gives each node its
  offsets, which the data files' reader already reads lines from: a way to place front matter without searching the
  line's text, for KEY-T5 to try.
- **Recommendation: B**, with the source lines passed to the render, the rows on screen given a map each when drawn,
  and a test that checks every placed character over the reference set. **What it informed:** the maintainer chose B
  on 2026-12-02, with three more choices (§ Recommendation); the KEY workstream's KEY-D14, notes.md § The mapping's
  shape and design.md § The cursor, § Positions and § The layout IR record them.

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

What the changed ones' source has that their value doesn't: in the cases note, a backslash escape in each of the 85;
in the torture note, an escape in three and an entity in one. *measured*:
`bun .scribbles/2026-12-02-key-build/implementer/t4/verbatim-causes.ts`, which tests each for an escape, an entity, a
control character and an escaped table pipe. The two notes left out hold almost no text nodes: the sync log is a
heading and one paragraph of 2,000 lines, two text nodes; the Notion export is 664 lines of front matter and five.

## Each part of the render

How each part draws text from the file, whether its parse gives it a place, and how an offset would reach each cell
it draws. "Placed" means a column in the span's own line; "nothing" means the cell maps to nothing and the cursor
behaves there as today (KEY-D4). The figures per part are in § Correctness of the prototype.

- **Paragraphs and inline styles.** `inline` walks the nodes, taking each one's start line, and pushes a span per line
  of text: a soft break starts a new span on the next line, drawn as a space or, between two CJK characters, as
  nothing (`src/core/rendering/layout/markdown/render-inline.ts:86`). Text is sanitized and its tabs become spaces
  (`:74`). Bold, italic, strike and highlight only restyle their children, which keep their positions (`:111`, `:147`).
  A text node's first line starts at its start column; its last line ends at its end column; a line between ends where
  its source line's text ends, trailing blanks aside. Text not as written (an escape, an entity) takes a column per
  character, found by walking the line past what the render removed. The space drawn for a soft break: nothing. A
  comment (`%%…%%`) is hidden (`:151`), the space before it with it where the sentence closes after it (`:80`), and
  the blanks after it where a blank came before it (`:76`): the text after it starts that much further on. *code*;
  the prototype placed them all. *measured*.
- **Headings.** Their text goes through `inline` (`blocks/headings.ts:22`); the icon or its indent before each row is
  slipbox's: nothing. *code*.
- **Lists and task boxes.** The bullet, the renumbered number and the box are drawn from glyphs
  (`blocks/dispatch.ts:429`) and hang before the item's rows (`rows/spacing.ts:31`): nothing, as KEY-D4 says for a
  bullet. The item's blocks are laid out as any block, their positions absolute in the file, so nesting changes
  nothing, up to the cap: a list nested past it is drawn as its plain text (`blocks/dispatch.ts:169–171`): nothing.
  *code*.
- **Quotes and callouts.** The bar is slipbox's: nothing; a quote's paragraphs are placed as any (their columns
  already count the quote markers). A callout cuts its first text node in two, the title and the body's first line, as
  new nodes *without* positions (`blocks/dispatch.ts:348`, `:350`): giving them one (the title after `[!kind]` and its
  spaces, the body from the next line, after its markers) places them, as the prototype did. A quote nested past the
  cap is drawn as its plain text, as a list is (`blocks/dispatch.ts:169–171`): nothing. *code*; *measured* in the
  prototype.
- **Tables and the allocator's wrapping.** Each cell's text goes through `inline` with its own positions
  (`render-table.ts:36`; the probe shows `a \| b` as the text `a | b` from column 3 to 9, a column per character
  then), and is wrapped in its column like a paragraph. The borders and the padding are slipbox's: nothing
  (`render-table.ts:89`). A table too wide for any grid becomes records, one per row, each repeating the header's cells
  as its labels (`render-table.ts:127`): one place, several cells, and rows whose spans carry other lines than the
  row's own. *code*; *measured*.
- **Wrapping.** A row's spans are slices of the paragraph's (`src/core/rendering/layout/wrap.ts:86`, `:215`), and a long
  code line's are cut by `breakHard` (`render-context.ts:47`): each slice moves its start column by where it starts. A
  space the wrapper drops at a row's edge (`wrap.ts:108`) has no cell at that width: a cursor anchored on one takes the
  next character after a resize. Two trims cut a span's end, a space before a hidden comment (`render-inline.ts:82`) and
  a row cut at its width (`rows/finish.ts:92`): its start column stays right and its map runs past its text, unread.
  `alignHtml` pads a boxed caption's border spans, its first and last (`render-html.ts:31–40`; `render-caption.ts:37`,
  `:39`), or puts a span of padding before the row (`render-html.ts:48`): the spans it places pass through unchanged,
  and the prototype needs no change there. *code*.
- **Links and wikilinks, with their hidden targets.** A link's text is its children, placed as any; its address is not
  drawn (`render-inline.ts:249`): nothing to place. One with no text is drawn as its address, which is placed inside
  the link, never searched for in the line. A wikilink's node holds the raw text between its brackets
  (`wikilink.ts:12`); what is drawn is its alias, its target, `target › heading` or `target ^block`
  (`render-inline.ts:273`), each part found in that raw text, the ` › ` slipbox's (nothing). An image's glyph is
  slipbox's, its alt text placed while it is its source as written (`render-inline.ts:191`): markup inside it (`**`)
  ends the placement, since the parse keeps an alt as plain text. A tag `#name` is drawn as written
  (`render-inline.ts:243`). *code*.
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
  KEY-D4 says for a diagram. Inline maths that can't become Unicode is drawn as written, `$…$`
  (`render-inline.ts:172–176`), and is placed as text is; the reference set has none. A diagram shown "as written"
  instead is a code block, placed as one. *code*.
- **HTML.** Its text nodes keep a position per physical line (`html.ts:31`), with entities decoded and runs of
  whitespace folded to one space (`html-adapter.ts:179`): placed a column per character, walking the line. An `<img>`'s
  alt text comes from an attribute: the prototype doesn't place it. *code*.
- **Front matter.** Drawn from the parsed YAML or TOML, parsed without positions (`parse.ts:157`): a key's line is
  found by searching the raw text (`render-data.ts:218`), and a value is formatted (`render-data.ts:223`: dates, lists
  joined by commas, objects as `k: v`), its spans carrying no line (`render-data.ts:70`). The YAML library's document
  parse gives each node its offsets (`range`, `node_modules/yaml/dist/nodes/Node.d.ts:33`), and the data files' reader
  already turns them into lines with the library's `LineCounter`
  (`src/core/documents/model/data/readers/yaml.ts:30`, `:73`): a key, and a value drawn as written, placed from
  their node's range, a value formatted otherwise (a date, a list joined) nothing. TOML's parser: not looked into. Not
  in the prototype, and not measured. *code*.
- **Data files.** A field keeps its position and its key's line; its value is "a string unquoted, anything else as
  written" (`src/core/documents/model/data/contracts.ts:10`); the YAML reader's lines come from the same node ranges
  (`readers/yaml.ts:137`), which give the columns too. Not in the prototype, and not measured. *code*.
- **Embeds and pictures.** An embedded note's rows are another file's, their lines already cleared
  (`blocks/dispatch.ts:324`): nothing, their columns cleared with them. A picture's cells and its frame: nothing. Its
  caption is its alt text, which could be placed as an image's alt is. Not measured. *code*.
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
  timed. Each run is a process of its own.
- **Today:** the script on `a8c5b0c7`, three runs.
- **B, offsets on spans:** the patch adds to a span `at` (the column of its first unit in its line), or, where the text
  isn't as written, `map` (a column per unit, -1 for none) and `ends` (the column after each unit whose source is
  longer than one, an entity's; -1 otherwise). It passes the source lines in the render options; places the text in
  `inline`, code blocks, callouts' titles and bodies; and moves the placement wherever a span is sliced (`wrap.ts`,
  `breakHard`), clearing it for an embed. Three runs: `git apply
  .scribbles/2026-12-02-key-build/implementer/t4/prototype-spans-2.patch`, then the script.
- **A, a map per row:** B, and each row's `cellMap`, a plain array of numbers, one per cell (the line less the row's,
  shifted 20 bits, and the column), built when a block is laid out and kept with it in the cache. Two runs: the same,
  with `T4_CELLS=1`.
- **C, on demand:** today's layout, and per lookup the block under the row laid out again, alone, with B's offsets:
  `bun .scribbles/2026-12-02-key-build/implementer/t4/measure-c.ts` with the first patch applied, every tenth row.
- **The first measurements,** made with the first patch before the review, agree with these within their noise; they
  are superseded here, and kept beside the scripts (`today-1.txt`, `today-2.txt`, `options-1.txt`, `options-2.txt`).

### Layout and resize, ms

Each run's median, lowest to highest.

| Note | Layout: today | Layout: B | Layout: A | Resize: today | Resize: B | Resize: A |
| --- | --- | --- | --- | --- | --- | --- |
| cases | 30.2–31.3 | 34.3–35.1 | 42.0–42.2 | 30.7–31.2 | 33.0–35.3 | 40.7–41.9 |
| sync log | 4.5–5.4 | 5.8–6.2 | 9.3–11.2 | 4.9–5.6 | 6.3–6.9 | 10.3–10.9 |
| bookmarks | 9.2–10.0 | 10.1–13.2 | 15.0–15.4 | 8.9–9.4 | 9.5–16.3 | 14.8–15.4 |
| notion | 2.2–2.5 | 2.2–2.3 | 3.2–3.5 | 2.4–2.5 | 2.3–2.5 | 3.4–3.5 |
| torture | 7.2–9.9 | 6.9–7.0 | 9.1–9.3 | 7.0–7.8 | 7.5–8.0 | 9.7–9.9 |
| footnotes | 1.9–2.2 | 2.1–2.3 | 3.3–3.4 | 2.2–2.3 | 2.5–2.8 | 4.0 |

### Reload, ms

| Note | Appended: today | Appended: B | Appended: A | Changed: today | Changed: B | Changed: A |
| --- | --- | --- | --- | --- | --- | --- |
| cases | 23.5–24.3 | 25.3–26.1 | 29.5–30.1 | 23.2–24.7 | 26.6–29.5 | 30.2–30.5 |
| sync log | 2.8–3.0 | 3.1–3.5 | 3.1–3.8 | 153.1–156.3 | 149.6–154.2 | 145.3–150.2 |
| bookmarks | 8.7–9.1 | 9.2–11.7 | 12.3–12.5 | 10.9–11.3 | 11.3–11.9 | 14.5–15.0 |
| notion | 1.7–1.9 | 1.6–1.8 | 1.7 | 6.8–7.2 | 6.6–6.9 | 7.8–8.1 |
| torture | 4.5–5.3 | 4.4–5.0 | 4.5–4.6 | 4.8–5.3 | 4.9–5.8 | 6.4 |
| footnotes | 4.3–4.5 | 4.6–4.7 | 4.5–4.6 | 4.7–4.9 | 4.7–4.8 | 4.7–4.8 |

The sync log's changed line is inside its one paragraph, which is parsed again whole: the parse, not the layout, is
those 150 ms.

### Memory, KB per layout

Run by run, each in its own process, the same layout weighs differently: today's Notion export 275 KB alone and 334 KB
beside other work, B's torture note 338 to 430 KB over three runs of the same code. That noise is as large as B's
cost, so B was weighed against today in one process instead, the two alternated over nine rounds, each round a full
collection and 20 layouts held: `bun .scribbles/2026-12-02-key-build/implementer/t4/memory.ts` with the patch applied
(a layout given no source lines has no place fields: today's spans). The median, the range in brackets, of the first
of two such runs; "B over today" gives both runs'. The same script measures A's maps alone, built as typed arrays
(`Int32Array`), a number per cell, as a cache of the rows on screen would keep them.

| Note | Today | B | B over today | A's maps, typed | Bytes a cell |
| --- | --- | --- | --- | --- | --- |
| cases | 1,399 (1,327–1,424) | 1,445 (1,376–1,448) | +3%, +3% | 1,283 | 5.7 |
| sync log | 765 (695–776) | 907 (906–907) | +19%, +19% | 1,230 | 5.5 |
| bookmarks | 1,196 (1,140–1,225) | 1,245 (1,179–1,274) | +4%, +4% | 522 | 6.4 |
| notion | 334 (329–334) | 334 (333–335) | +0%, +0% | 389 | 5.7 |
| torture | 296 (288–302) | 317 (316–321) | +7%, +1% | 328 | 6.0 |
| footnotes | 294 (293–296) | 335 (334–338) | +14%, +11% | 304 | 6.3 |

A as built in the timing runs, plain arrays of numbers: 4,549–4,551 KB on the cases note, 3,887 on the sync log,
2,307 on the bookmarks, 1,269 on the Notion export, 1,170–1,280 on the torture note and 1,160–1,284 on the footnotes,
against today's 1,397–1,399, 722–724, 1,197, 275, 319–364 and 364–419 in the same kind of runs: 1.9 to 5.4 times.
Typed, every row's map and B's spans together would come to 1.5 to 2.8 times today's.

### Lookups

*measured*: `bun .scribbles/2026-12-02-key-build/implementer/t4/measure-lookup.ts` with the patch applied, which uses
the lookups of `lookup.ts` beside it; two runs, each figure the median of five passes.

- **The index:** for each source line, the first and last row whose spans carry it, built once per layout. It reads
  the spans' lines, not the rows', since a row carries its first span's line and a records table's labels carry their
  header's.
- **A cell's place:** walking its row's spans as `srcAt` does, over every cell of every seventh row. This build walks
  grapheme by grapheme through a generator; the first build's walk took 0.7 to 2.8 µs.
- **A place's cell:** places sampled at width 116 (every 13th cell of every seventh row, up to 2,000), each taken to
  its cell at width 96: the cell whose source holds it, else the next drawn cell (§ The way back).
- **A frame's maps:** a place per cell, packed in an `Int32Array` per row, for the 40 rows of a screen, at every 40th
  row of the note: what drawing a selection by its range needs on each frame. The median frame and the slowest.

| Note | Index, ms | A cell's place, µs | A place's cell, µs | Inside / snapped | A frame's maps, µs |
| --- | --- | --- | --- | --- | --- |
| cases | 0.28–0.31 | 2.8–3.0 | 7.2–7.4 | 1,986 / 14 | 270–306, 466–619 |
| sync log | 0.11–0.15 | 1.5 | 4.9–5.2 | 1,981 / 19 | 272–285, 375–400 |
| bookmarks | 0.16 | 2.7–3.0 | 4.5–5.0 | 663 / 0 | 195–254, 1,199–1,278 |
| notion | 0.01–0.03 | 1.8–2.0 | no places | no places | 167–207, 266–702 |
| torture | 0.05–0.10 | 3.8–3.9 | 671–682 | 532 / 4 | 320–323, 668–729 |
| footnotes | 0.04–0.09 | 2.2–2.3 | 5.4–5.7 | 493 / 1 | 265–273, 323–389 |

- **Each place snapped was a space** with no cell at the narrower width, which drops a space at a row's edge
  (`wrap.ts:108`). *measured*:
  `bun .scribbles/2026-12-02-key-build/implementer/t4/snapped.ts`.
- **The torture note's 670 µs** is one line: its line 279, a records table's row of 20,000 characters, whose cell is
  drawn over 235 rows at 96 columns. One lookup there takes 1.7 ms; building that line's cells once, 1.2 ms; a lookup
  in them kept, 62 µs. *measured*: `bun .scribbles/2026-12-02-key-build/implementer/t4/probe-wide-line.ts`.
- **C:** each lookup a block laid out again; measured with the first patch.

| Note | Lookups | Median ms | Most ms | Biggest block, rows |
| --- | --- | --- | --- | --- |
| cases | 330 | 0.21 | 2.2 | 87 |
| sync log | 208 | 5.48 | 9.1 | 2,072 |
| bookmarks | 234 | 0.13 | 5.6 | 204 |
| notion | 96 | 2.02 | 4.0 | 942 |
| torture | 80 | 0.05 | 5.2 | 194 |
| footnotes | 89 | 0.01 | 0.1 | 5 |

### The way back, on characters not drawn

`%`, a text object or growing a selection can end on a character the read view doesn't draw: a link's brackets and
address, `**`, `[[`, an escape's backslash, a table's delimiter row. The rule the prototype's lookup follows (the
maintainer's, § Recommendation): a place inside a character's source, such as anywhere in `&amp;`, is that
character's cell, by the column after it that `ends` keeps; any other place snaps inward, to the next drawn cell for
the cursor and a selection's start, the previous for a selection's end, on the nearest line with one when its own has
none that way.

*measured*: `bun .scribbles/2026-12-02-key-build/implementer/t4/check-snap.ts`, which takes every column of every line
(its end too) both ways, and compares the lookup's cell with a brute force's: every drawn cell sorted by its place and
binary-searched. At 116 columns over the traps note, the torture note and the cases note: 593,226 places, every one
the same cell both ways; 554,434 inside a drawn character's source, 38,779 snapped, 13 with no drawn cell that way
(before a note's first or after its last). At 96 columns (`T4_WIDTH=96`, the torture note's wide tables as records)
over the traps and torture notes: 111,278, every one the same; 106,104 inside, 5,166 snapped, 8 with none. On the
traps note:

- a link's `[` takes its text's first character going on, the space before it going back; a place in its address,
  the space after the link going on and its text's last character going back;
- an escape's backslash takes the character it escapes;
- any place in `&amp;` or `&copy;` takes the character drawn from it;
- `[[` takes the wikilink's first drawn character;
- a table's delimiter row takes the next row's first cell going on, the header's last going back;
- a callout's `[!note]` takes its title, a task's `[ ]` its text, a hard break's backslash the next line's first
  character.

### Correctness of the prototype

- **What the first check couldn't see.** It compared each drawn character with the character at its column. The first
  prototype assigned a column only where the same character sat, so "none wrong" tested slicing and tab arithmetic,
  not which of two equal characters was chosen. Its walk searched forward past what it couldn't match, and a link with
  no text had its address searched for from the line's start: in `http://a [](http://a)` the second URL landed on the
  first. That is the search by text this note turns down for C's cheap variant.
- **The second check** changes a placed letter or digit in the file (`q` for `x`, `3` for `7` and so on), lays the
  note out again, and requires the cell placed there, and no other, to change; a layout that changes shape isn't
  counted. *measured*: `bun .scribbles/2026-12-02-key-build/implementer/t4/check-mutate.ts six` (up to 300 per note),
  `… all` (up to 40 per note), or a file. On the traps note it finds the first prototype's walk wrong 9 times in 110
  (`T4_GREEDY=1` puts that walk back), and the second's right in all 110.
- **The second prototype's walk** skips only what the render removed (what `sanitize` takes out, an escape's
  backslash, an entity's other characters, blanks folded to one) and stops at the first character it can't explain,
  leaving the rest unplaced. Each walk stops at its node's end column, and a link with no text has its address looked
  for inside the link alone.
- **The six notes:** 556,147 drawn characters carry a source line; 556,146 placed, none wrong by the first check; the
  one left is an image's glyph, slipbox's own. 1,686 characters changed, each changing its placed cell alone. The
  Notion export's properties and the other front matter carry no line on their spans and aren't counted.
- **All 179 notes:** 897,347 characters, 871,552 placed (97.13%), none wrong by the first check; 7,377 changed, 7,374
  changing their placed cell alone, 3 reshaping the layout. *measured*: `check.ts all`, `check-mutate.ts all`.
- **By part,** the deepest block holding the span's source line: *measured*:
  `bun .scribbles/2026-12-02-key-build/implementer/t4/check-parts.ts all`.

| Part | Drawn | Placed |
| --- | --- | --- |
| paragraph | 408,262 | 389,544 (95.42%) |
| list item | 329,723 | 328,081 (99.50%) |
| table | 74,276 | 74,249 (99.96%) |
| code block | 24,786 | 24,745 (99.83%) |
| footnote definition | 21,563 | 21,563 (100%) |
| heading | 19,534 | 19,518 (99.92%) |
| quote or callout | 18,620 | 13,382 (71.87%) |
| block HTML | 583 | 470 (80.62%) |

- **Inline, by the span's role** (`check.ts all`): links 57,948 of 58,049; wikilinks 562 of 565; footnote marks 1,035
  of 1,035; tags 691 of 691; inline code 95,379 of 95,564; callouts' titles and text 1,946 of 1,946.
- **The 25,795 left, by note** (`bun .scribbles/2026-12-02-key-build/implementer/t4/unplaced-files.ts`):
  - `Downloads/chat-export.md`, 18,001: runs `tame` swapped for look-alikes at the same columns, which aligning against
    the tamed text instead of the file's would place;
  - quotes and lists nested past the cap, drawn as plain text: `Downloads/mailing-list-digest.md` (5,000 deep), 4,985;
    `Downloads/forum-thread.md`, 1,398; the fixture `nesting.md`, 432;
  - the hostile escapes: the fixtures `escapes.md` (212) and `quadratic.md` (60), and
    `notes/research/terminal-escapes-in-logs.md` (146);
  - what the prototype leaves out: inline code over several lines (`work/kestrel/docs/runbooks/deploy.md`, 185); code
    blocks in three notes (HTML's `<pre>` in `notes/research/document-html.md`, 23; tabs in a note with Windows line
    endings, `notes/daily/2026-09-15.md`, 26; one in `work/kestrel/docs/qa/theme-showcase.md`, 16, not looked into);
    an image by reference (`![…][sent]`) and an `<img>`'s alt;
  - maths drawn as Unicode, 36; and what slipbox draws, 275: an image's glyph, the file name drawn for an image with no
    alt text, an embed's glyph, a wikilink's `›`; with the two kinds of image the prototype leaves out, and alt text
    after markup, counted in with these.
- **Bugs the checks found in the prototypes, fixed before the figures:** in the first, a tab after a CJK character
  counted by units, not columns, in a code block, and inline code with a control character removed; in the second, an
  escaped backslash tried as a plain character first, text after a hidden comment looked for a column early, `&nbsp;`
  not taken for the space it is drawn as, and an `&` taken as itself before its entity: each left text unplaced.
  *measured*: the first check's output, and `bun .scribbles/2026-12-02-key-build/implementer/t4/unplaced-text.ts` on
  the six notes.
- **The layout stays today's.** Every note of the reference set laid out by today's code and by each prototype, each
  row's spans compared by text, role, attributes, line and link: the same in all 179, but one change both prototypes
  make on purpose. A callout's first body line carries its own line; today it carries the title's, the line of the node
  it was cut from (11 notes). Each note draws the same number of characters with a source line in all
  three builds, 897,347 in all. *measured*: `bun .scribbles/2026-12-02-key-build/implementer/t4/dump.ts`, and
  `dump-rows.ts` for the notes that differ. The first check's total, 897,672, came from a draft of the first prototype
  before it was saved, which can't be run again; no figure here uses it.

## The shapes compared

- **A, a map per row.** The quickest lookup, by index, and the shape SOURCE view's code reads. As built here, with plain
  arrays, it costs 1.9 to 5.4 times today's memory (a number per cell, 230,000 on the cases note) and up to about twice
  the layout and resize time; as typed arrays its maps come to 5.5 to 6.4 bytes a cell, 1.5 to 2.8 times today's memory
  with B's spans. It can't reuse `srcMap` as it is: a rendered row holds several lines (a paragraph's soft breaks), so
  each number packs a line and a column. And it is built from spans that carry their places: B's work, and more.
- **B, offsets on spans.** At most three fields on a span, the last two only where text isn't as written; the rows
  keep what they have, and a cell's place is read from its row's spans when asked, in microseconds. Its layout cost is
  within the noise on two of the six notes, 0.3 to 4 ms on the others; its memory 0 to 19% more. Its columns are in
  the span's own line, so the block cache's moves leave them right. The weak points:
  - every place that slices or rebuilds a span must move its placement: five today (`wrap.ts:97`, `:100`, `:215`,
    `render-context.ts:55` and `:63`), and one that forgets later shifts or drops places without a word. A test over
    the reference set that changes characters at their places, as the second check does, catches both;
  - the render needs the note's lines, a new option: the parse returns the source with its tree (`parse.ts:165`);
  - the way back walks every row of a line, so a line drawn over hundreds of rows costs a millisecond or two a lookup,
    unless its cells are kept once built.
- **C, a lookup on demand.** No layout or memory cost. But each lookup lays a block out again, up to 9 ms here, and a
  resize or a reload with the cursor anchored needs two (its place before, its cell after). It needs B's work in the
  renderer all the same, to lay the block out with places, and the block laid out alone must come out the same as in
  the note, with the note's link definitions and the sizes its pictures were given, or its rows won't line up: a
  second path to keep the same as the first. A cheaper variant, matching a row's text against its source line without
  laying anything out, can't tell hidden text from shown: in `[docs](docs.md) docs`, drawn `docs docs`, a search for
  the second `docs` from after the first finds the one in the address. The first prototype's search made that mistake
  on the traps note, where the second check caught it.

## Recommendation

**B: offsets on spans.** It is the only shape that adds no second path or second copy of the row, and what it costs
is within a frame on the biggest notes the reference set has.

- **What it asks of KEY-T5:** a span's start column in its line, and a column per character only where its text isn't
  as written, with the column after it where its source is longer than one; the note's source lines in the render's
  options; the placement moved wherever a span is sliced; positions given to the callout's title and body, inline code
  split by line, the front matter's keys and values from the YAML library's node ranges, and the data files' fields;
  the tamed text, not the file's, to align against in hostile notes. A test over the reference set that checks every
  placed character by more than its equality to the file: each placed column inside its node's range in the parse,
  the same character reached through SOURCE view's `srcMap`, and a character changed at the place changing that cell
  alone. The cursor's anchor gains its column in the line (D98's line and column kept as the fallback); the way back
  finds a line's rows by the spans' lines.
- **The maintainer's choices** (2026-12-02), made with a review of this note in hand:
  1. B, and the rows on screen given a map each, built from their spans when they are drawn and kept with the row: A
     as a cache, not as the layout's shape, since choice 2 needs every visible cell's place on every frame (0.2 to
     0.3 ms a screen here, at most 1.3 ms).
  2. A selection is drawn and copied by its range in the file: every visible cell whose place falls between its ends.
     A selection between two places in a wrapped table cell or a records table then takes in that cell's text alone,
     not the other columns' text read in between. Copying gives those cells' drawn text, as today. KEY-T6 builds it.
  3. A place on a character the read view doesn't draw snaps inward (§ The way back): the cursor and a selection's
     start to the next drawn cell, a selection's end to the previous one.
  4. Front matter stays in KEY-T5, tried first on the Notion export; if it can't be placed exactly, without searching
     the line's text, KEY-T5 stops and reports before going further.
- **What would change it:** if memory mattered more than a lookup's milliseconds, C, at the price above.
- **Small choices it leaves to KEY-T5 and KEY-T6**, each nothing or the obvious place, none changing the shape: the
  space drawn for a soft break (nothing, or the line's end); a task box (nothing, as a bullet; or its `[ ]`); a records
  table's repeated labels (each its header cell's place); a cell slipbox draws inside a selection's range, such as a
  wikilink's ` › ` (selected with the cells either side of it in its row, or not).
