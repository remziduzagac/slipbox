// The read view's places (KEY-D14): each cell a row draws from the note's text knows its line and its column there;
// the cells slipbox draws know none; and a place finds its cell again.

import { describe, expect, spyOn, test } from "bun:test";
import { parseMarkdown, parsedLines } from "../../../../../src/core/documents/markdown/parse.ts";
import * as sanitizing from "../../../../../src/core/foundation/text/sanitize.ts";
import { graphemes, stringWidth } from "../../../../../src/core/foundation/text/width.ts";
import { type Layout, srcAt } from "../../../../../src/core/rendering/layout/ir.ts";
import {
  newRenderCache,
  renderMarkdown,
  renderTree,
} from "../../../../../src/core/rendering/layout/markdown/render.ts";
import { cellOfPlace, placeOfCell } from "../../../../../src/core/rendering/layout/places.ts";
import { rowForSource } from "../../../../../src/core/workspace/session/position.ts";
import { loadMermaid } from "../../../../../src/core/rendering/media/diagrams/diagrams.ts";
import { glyphsFor } from "../../../../../src/core/rendering/theme/glyphs.ts";

const glyphs = glyphsFor("unicode");
const rowText = (l: Layout, i: number) => l.lines[i]!.spans.map((s) => s.text).join("");
/** The note laid out as the TUI lays it out: with its lines, so its cells are placed. */
const lay = async (source: string, width = 60): Promise<Layout> => {
  await loadMermaid();
  const p = parseMarkdown(source);
  return renderTree(p.tree, { width, glyphs, showUrls: false, lines: parsedLines(p) }, p.frontmatter);
};
/** Where the cells drawing `drawn` are written (its `nth` occurrence among the rows): `line:column` each, `-` for none. */
const placesOf = (l: Layout, drawn: string, nth = 0): string[] => {
  let seen = 0;
  for (const row of l.lines) {
    const text = row.spans.map((s) => s.text).join("");
    for (let i = text.indexOf(drawn); i >= 0; i = text.indexOf(drawn, i + 1)) {
      if (seen++ < nth) continue;
      let x = stringWidth(text.slice(0, i));
      return [...graphemes(drawn)].map((g) => {
        const p = placeOfCell(row, x);
        x += stringWidth(g);
        return p ? `${p.line}:${p.column}` : "-";
      });
    }
  }
  throw new Error(`not drawn: ${drawn}`);
};
/** Where `text` is written: its `nth` occurrence in line `line` of `source`, `line:column` for each unit. */
const written = (source: string, line: number, text: string, nth = 0): string[] => {
  const L = source.split("\n")[line - 1]!;
  let i = -1;
  for (let k = 0; k <= nth; k++) i = L.indexOf(text, i + 1);
  expect(i).toBeGreaterThanOrEqual(0);
  return [...text].map((_, k) => `${line}:${i + k}`);
};
const none = (text: string) => [...graphemes(text)].map(() => "-");

describe("lines", () => {
  test("a callout's text below its title carries its own lines, as its spans do", () => {
    const l = renderMarkdown("> [!note] Title\n> body one\n> body two\n", { width: 60, glyphs, showUrls: false });
    expect(rowText(l, 0)).toContain("Title");
    const one = l.lines.find((r) => r.spans.some((s) => s.text.includes("body one")))!;
    expect(one.src).toBe(2);
    expect(one.spans.find((s) => s.text.includes("body one"))!.src).toBe(2);
    // Joined on its row by the soft break, the next line's text carries its line.
    expect(one.spans.find((s) => s.text.includes("body two"))!.src).toBe(3);
  });
});

describe("each cell drawn from the text knows where it is written; slipbox's own cells know nothing", () => {
  test("a paragraph with inline styles: its words past their marks, an entity, an escaped character", async () => {
    const s = "Para with **bold**, _em_, ~~gone~~ and `code x` &amp; \\*star\\* end.\n";
    const l = await lay(s, 100);
    expect(placesOf(l, "Para with ")).toEqual(written(s, 1, "Para with "));
    for (const w of ["bold", "em", "gone", "code x", " end."]) expect(placesOf(l, w)).toEqual(written(s, 1, w));
    // `&amp;` draws one `&`, at the entity's start; `\*` its `*`, past the backslash.
    expect(placesOf(l, "&")).toEqual(written(s, 1, "&amp;").slice(0, 1));
    const e = s.indexOf("\\*star");
    expect(placesOf(l, "*star*")).toEqual([e + 1, e + 2, e + 3, e + 4, e + 5, e + 7].map((c) => `1:${c}`));
  });
  test("a heading, past its marks", async () => {
    const s = "# A *heading* here\n";
    const l = await lay(s);
    expect(placesOf(l, "heading")).toEqual(written(s, 1, "heading"));
    expect(placesOf(l, "here")).toEqual(written(s, 1, "here"));
  });
  test("a list item and a task: their text; neither the bullet nor the box", async () => {
    const s = "- item one\n- [ ] task two\n";
    const l = await lay(s);
    expect(placesOf(l, "item one")).toEqual(written(s, 1, "item one"));
    expect(placesOf(l, "task two")).toEqual(written(s, 2, "task two"));
    expect(placesOf(l, "• ")).toEqual(none("• "));
    expect(placesOf(l, "☐")).toEqual(none("☐"));
  });
  test("a quote's text, past its marker; not the bar", async () => {
    const s = "> quote text\n";
    const l = await lay(s);
    expect(placesOf(l, "quote text")).toEqual(written(s, 1, "quote text"));
    expect(placesOf(l, "▎")).toEqual(none("▎"));
  });
  test("a table's cells, one wrapped over two rows; not its borders", async () => {
    const s = "| Col A | Col B |\n| --- | --- |\n| cell one | a much longer cell that wraps across rows here |\n";
    const l = await lay(s, 40);
    expect(placesOf(l, "Col A")).toEqual(written(s, 1, "Col A"));
    expect(placesOf(l, "Col B")).toEqual(written(s, 1, "Col B"));
    expect(placesOf(l, "a much longer cell that")).toEqual(written(s, 3, "a much longer cell that"));
    expect(placesOf(l, "wraps across rows here")).toEqual(written(s, 3, "wraps across rows here"));
    expect(placesOf(l, "one")).toEqual(written(s, 3, "one"));
    for (const border of ["┌─", "│ ", "╞═", "└─"]) expect(placesOf(l, border)).toEqual(none(border));
  });
  test("a link's text and a wikilink's, its alias or its target and heading; never a hidden address, nor the ›", async () => {
    const s = "See [link text](http://example.com/path) and [[Some note|alias]] and [[Other note#Part]].\n";
    const l = await lay(s, 100);
    expect(placesOf(l, "link text")).toEqual(written(s, 1, "link text"));
    expect(placesOf(l, "alias")).toEqual(written(s, 1, "alias"));
    expect(placesOf(l, "Other note")).toEqual(written(s, 1, "Other note"));
    expect(placesOf(l, "Part")).toEqual(written(s, 1, "Part"));
    expect(placesOf(l, "›")).toEqual(none("›"));
    // Nothing drawn is placed in the address, the brackets or the target an alias hides.
    const hidden = [s.indexOf("]("), s.indexOf(")") + 1, s.indexOf("[[Some"), s.indexOf("|") + 1];
    for (const row of l.lines)
      for (let x = 0; x < 100; x++) {
        const p = placeOfCell(row, x);
        if (!p) continue;
        expect(p.column >= hidden[0]! && p.column < hidden[1]!).toBe(false);
        expect(p.column >= hidden[2]! && p.column < hidden[3]!).toBe(false);
      }
  });
  test("a picture embedded by its path draws its name: placed there, never on the folder's letters", async () => {
    const s = "An embed ![[attachments/a.png]] and ![[pics/b.png|300]].\n";
    const l = await lay(s, 80);
    expect(placesOf(l, "a.png")).toEqual(written(s, 1, "a.png"));
    expect(placesOf(l, "b.png")).toEqual(written(s, 1, "b.png"));
  });
  test("a footnote label with a character of two units: each unit, and the ] after it, placed", async () => {
    const s = "Mark[^😀] here.\n\n[^😀]: The note.\n";
    const l = await lay(s);
    // The emoji's cells both take its place; the brackets theirs.
    expect(placesOf(l, "[😀]")).toEqual(["1:4", "1:6", "1:8"]);
  });
  test("inline code: two spaces at its start, of which the parse strips one: the drawn one is the second", async () => {
    const s = "Run `  a ` now.\n";
    const l = await lay(s);
    const tick = s.indexOf("`");
    expect(placesOf(l, " a")).toEqual([`1:${tick + 2}`, `1:${tick + 3}`]);
  });
  test("inline code: inside its backticks; over two lines, each line's code on its line", async () => {
    const s = "Run `make it` now.\n\n> a `one\n> two` b\n";
    const l = await lay(s);
    expect(placesOf(l, "make it")).toEqual(written(s, 1, "make it"));
    expect(placesOf(l, "one")).toEqual(written(s, 3, "one"));
    expect(placesOf(l, "two")).toEqual(written(s, 4, "two"));
    // The line break between them is drawn as a space, from nothing.
    expect(placesOf(l, "one two").slice(3, 4)).toEqual(["-"]);
  });
  test("a table drawn as records: its labels, repeated for each record, nothing; its values where written", async () => {
    const s = "| Name | Owner |\n| --- | --- |\n| rec0 | first owner here |\n| rec1 | second owner here |\n";
    const l = await lay(s, 16);
    expect(l.lines.some((_, i) => rowText(l, i).startsWith("Owner"))).toBe(true);
    for (const nth of [0, 1]) expect(placesOf(l, "Owner", nth)).toEqual(none("Owner"));
    expect(placesOf(l, "second")).toEqual(written(s, 4, "second"));
  });
  test("a code block: each line as written, a tab's cells its column; not its label", async () => {
    const s = "```js\nconst x = 1;\n\tindented();\n```\n";
    const l = await lay(s);
    expect(placesOf(l, "const x = 1;")).toEqual(written(s, 2, "const x = 1;"));
    expect(placesOf(l, "    indented")).toEqual([...Array(4).fill("3:0"), ...written(s, 3, "indented")]);
    expect(placesOf(l, "js")).toEqual(none("js"));
  });
  test("a code line with a tab and a character sanitizing takes out: nothing, never a tab's cell on another", async () => {
    const s = "```\n\t q\u0007z\n```\n";
    const l = await lay(s);
    expect(placesOf(l, "     qz")).toEqual(none("     qz"));
  });
  test("a footnote: its mark's label and brackets, its text; not the number before it", async () => {
    const s = "A note[^1].\n\n[^1]: The footnote text.\n";
    const l = await lay(s);
    expect(placesOf(l, "A note[1].")).toEqual([...written(s, 1, "A note["), ...written(s, 1, "1].")]);
    expect(placesOf(l, "The footnote text.")).toEqual(written(s, 3, "The footnote text."));
    expect(placesOf(l, "1. The").slice(0, 2)).toEqual(["-", "-"]);
  });
  test("front matter: each key and a value written plainly; not a list, nor the frame", async () => {
    const s = '---\ntitle: Front "matter"\ntags: [a, b]\ncount: 3\n---\n\nText.\n';
    const l = await lay(s);
    expect(placesOf(l, "title")).toEqual(written(s, 2, "title"));
    expect(placesOf(l, 'Front "matter"')).toEqual(written(s, 2, 'Front "matter"'));
    expect(placesOf(l, "count")).toEqual(written(s, 4, "count"));
    expect(placesOf(l, "3")).toEqual(written(s, 4, "3"));
    expect(placesOf(l, "a, b")).toEqual(none("a, b"));
    expect(placesOf(l, "properties")).toEqual(none("properties"));
  });
  test("a picture: none of its cells, its frame or glyph; its alt words, which are the text's", async () => {
    const s = "![alt words](pic.png)\n";
    const l = await lay(s);
    expect(placesOf(l, "alt words")).toEqual(written(s, 1, "alt words"));
    expect(placesOf(l, "▣")).toEqual(none("▣"));
    const p = parseMarkdown(s);
    const drawn = renderTree(
      p.tree,
      {
        width: 40,
        glyphs,
        showUrls: false,
        lines: parsedLines(p),
        picture: () => ({ src: "pic.png", cols: 20, rows: 3 }) as never,
      },
      p.frontmatter,
    );
    // Its rows, the picture's cells; its caption, the alt words again, placed as they are above.
    const pic = drawn.lines.filter((row) => row.pic && !row.caption);
    expect(pic.length).toBeGreaterThan(2);
    for (const row of pic) for (let x = 0; x < 40; x++) expect(placeOfCell(row, x)).toBeNull();
  });
  test("a diagram drawn: none of its cells", async () => {
    const s = "```mermaid\ngraph TD\n  A[Write] --> B[Disk]\n```\n";
    await lay(s); // asked for, drawn in its worker
    const l = await lay(s);
    expect(l.lines.some((_, i) => rowText(l, i).includes("Write"))).toBe(true);
    expect(l.lines.some((_, i) => rowText(l, i).includes("mermaid"))).toBe(false); // drawn, not its code
    for (const row of l.lines) for (let x = 0; x < 60; x++) expect(placeOfCell(row, x)).toBeNull();
  });
  test("a callout: its title past `[!kind]`, its body past the quote's markers on the lines below", async () => {
    const s = "> [!note] Title words\n> body one\n> body two\n";
    const l = await lay(s);
    expect(placesOf(l, "Title words")).toEqual(written(s, 1, "Title words"));
    expect(placesOf(l, "body one")).toEqual(written(s, 2, "body one"));
    expect(placesOf(l, "body two")).toEqual(written(s, 3, "body two"));
  });
  test("a hostile note's tamed run: each look-alike at its own character's place", async () => {
    const s = `x ${"*".repeat(64)} y\n`;
    const l = await lay(s, 100);
    expect(placesOf(l, "∗".repeat(64))).toEqual(written(s, 1, "*".repeat(64)));
    expect(placesOf(l, "y")).toEqual(written(s, 1, "y"));
  });
  test("a CRLF note's line of many pieces: what sanitizing takes out read once for the line, not once a piece", async () => {
    const s = `${Array.from({ length: 40 }, (_, i) => `\`c${i}\` a\\*b`).join(" ")}\r\nnext\r\n`;
    await lay(s, 2000);
    const spy = spyOn(sanitizing, "sanitizeMap");
    try {
      const l = await lay(s, 2000);
      expect(placesOf(l, "c39")).toEqual(written(s, 1, "c39"));
      expect(spy.mock.calls.length).toBeLessThanOrEqual(2);
    } finally {
      spy.mockRestore();
    }
  });
  test("a block the render kept from a render without the lines is laid out again with them", () => {
    const p = parseMarkdown("Kept **text**.\n");
    const cache = newRenderCache();
    const opts = { width: 40, glyphs, showUrls: false };
    renderTree(p.tree, opts, p.frontmatter, cache);
    const l = renderTree(p.tree, { ...opts, lines: parsedLines(p) }, p.frontmatter, cache);
    expect(placesOf(l, "text")).toEqual(written("Kept **text**.", 1, "text"));
  });
  test("an embedded note: not placed in its host's lines, its rows another file's", async () => {
    // The embedded note's first line is the host's first line, an entity at the same column: placed against the
    // host's, it would carry places, and an entity's ends.
    const host = "a &amp; b\n\n![[inner]]\n";
    const p = parseMarkdown(host);
    const inner = parseMarkdown("a &amp; b\n").tree.children;
    const l = renderTree(
      p.tree,
      {
        width: 40,
        glyphs,
        showUrls: false,
        lines: parsedLines(p),
        embed: () => ({ path: "/inner.md", title: "inner", nodes: inner }),
      },
      p.frontmatter,
    );
    const embedded = l.lines.slice(l.lines.findIndex((_, i) => i > 0 && rowText(l, i).includes("inner")));
    expect(embedded.length).toBeGreaterThan(1);
    for (const row of embedded)
      for (const s of row.spans)
        expect([s.text, s.at, s.map, s.ends]).toEqual([s.text, undefined, undefined, undefined]);
  });
  test("without the note's lines, nothing is placed", () => {
    const l = renderMarkdown("Some **text**.\n", { width: 40, glyphs, showUrls: false });
    for (let x = 0; x < 12; x++) expect(placeOfCell(l.lines[0], x)).toBeNull();
  });
});

describe("front matter's lines", () => {
  test("a key written twice: its row where it first is, the rows in line order; its key and value placed at the last pair", async () => {
    const s = "---\na: 1\nb: 2\na: 3\n---\n";
    const l = await lay(s);
    const a = l.lines.findIndex((_, i) => /^ a\s+3/.test(rowText(l, i)));
    const b = l.lines.findIndex((_, i) => /^ b\s+2/.test(rowText(l, i)));
    expect([l.lines[a]!.src, l.lines[b]!.src]).toEqual([2, 3]);
    // A line's row found as the anchors and `ctrl+f p shift+e` find it: b's line is b's row.
    expect(rowForSource(l, 3)).toBe(b);
    // On the key and its value, the line handed to an editor (`ctrl+f p shift+e`) is the pair drawn.
    expect([srcAt(l.lines[a]!, 1), srcAt(l.lines[a]!, rowText(l, a).indexOf("3"))]).toEqual([4, 4]);
    expect(placesOf(l, "3")).toEqual(written(s, 4, "3"));
    expect(placesOf(l, " a").slice(1)).toEqual(written(s, 4, "a"));
  });
});

describe("a place finds its cell", () => {
  test("the cell whose source holds it: any place in an entity is its character", async () => {
    const s = "a &amp; b\n";
    const l = await lay(s);
    const amp = s.indexOf("&");
    for (let c = amp; c < amp + 5; c++) expect(cellOfPlace(l, { line: 1, column: c })).toEqual({ row: 0, col: 2 });
  });
  test("a place not drawn: the next drawn cell, or for a selection's end the previous; on its line alone if asked", async () => {
    const s = "one **two**\n\nthree\n";
    const l = await lay(s);
    const star = s.indexOf("**");
    expect(cellOfPlace(l, { line: 1, column: star })).toEqual({ row: 0, col: 4 }); // the t
    expect(cellOfPlace(l, { line: 1, column: star }, "prev")).toEqual({ row: 0, col: 3 }); // the space
    // Past the line's last drawn character: the next line that has one, or none on its own line.
    expect(cellOfPlace(l, { line: 1, column: 10 })).toEqual({ row: 2, col: 0 });
    expect(cellOfPlace(l, { line: 1, column: 10 }, "next", true)).toBeNull();
    expect(cellOfPlace(l, { line: 3, column: 0 }, "prev")).toEqual({ row: 2, col: 0 });
    expect(cellOfPlace(l, { line: 2, column: 0 }, "prev")).toEqual({ row: 0, col: 6 });
    expect(cellOfPlace(l, { line: 9, column: 0 })).toBeNull();
  });
  test("a wide character: both its cells are its place; the place finds its first", async () => {
    const s = "a 漢字 b\n";
    const l = await lay(s);
    expect(placeOfCell(l.lines[0], 2)).toEqual({ line: 1, column: 2 });
    expect(placeOfCell(l.lines[0], 3)).toEqual({ line: 1, column: 2 });
    expect(placeOfCell(l.lines[0], 4)).toEqual({ line: 1, column: 3 });
    expect(cellOfPlace(l, { line: 1, column: 3 })).toEqual({ row: 0, col: 4 });
  });
  test("a resize keeps a place's character: it finds its cell at any width", async () => {
    const s = `${Array.from({ length: 30 }, (_, i) => `w${i}`).join(" ")} target end\n`;
    const at = s.indexOf("target");
    for (const width of [100, 40, 20]) {
      const l = await lay(s, width);
      const cell = cellOfPlace(l, { line: 1, column: at })!;
      expect(rowText(l, cell.row).slice(cell.col, cell.col + 6)).toBe("target");
    }
  });
});
