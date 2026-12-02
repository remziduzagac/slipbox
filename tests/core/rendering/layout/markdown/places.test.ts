// The read view's places (KEY-D14): each cell a row draws from the note's text knows its line and its column there.

import { describe, expect, test } from "bun:test";
import { renderMarkdown } from "../../../../../src/core/rendering/layout/markdown/render.ts";
import { glyphsFor } from "../../../../../src/core/rendering/theme/glyphs.ts";
import type { Layout } from "../../../../../src/core/rendering/layout/ir.ts";

const glyphs = glyphsFor("unicode");
const rowText = (l: Layout, i: number) => l.lines[i]!.spans.map((s) => s.text).join("");
/** The row drawing `text`, and its index. */
const rowOf = (l: Layout, text: string) => {
  const i = l.lines.findIndex((r) =>
    r.spans
      .map((s) => s.text)
      .join("")
      .includes(text),
  );
  expect(i).toBeGreaterThanOrEqual(0);
  return { i, row: l.lines[i]! };
};

describe("lines", () => {
  test("a callout's text below its title carries its own lines, as its spans do", () => {
    const l = renderMarkdown("> [!note] Title\n> body one\n> body two\n", { width: 60, glyphs, showUrls: false });
    expect(rowText(l, 0)).toContain("Title");
    const one = rowOf(l, "body one").row;
    expect(one.src).toBe(2);
    expect(one.spans.find((s) => s.text.includes("body one"))!.src).toBe(2);
    // Joined on its row by the soft break, the next line's text carries its line.
    expect(one.spans.find((s) => s.text.includes("body two"))!.src).toBe(3);
  });
});
