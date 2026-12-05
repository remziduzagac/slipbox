// Fenced/indented code rows, labels, source maps and sideways-scroll metadata.
import { expandTabs, sanitize } from "../../../../foundation/text/sanitize.ts";
import { graphemes, graphemeWidth, stringWidth, truncate } from "../../../../foundation/text/width.ts";
import { highlight } from "../highlight.ts";
import { mapOf } from "../../places.ts";
import { place } from "../placing.ts";
import type { CodeScroll, Line, Span } from "../../ir.ts";
import { type Ctx, breakHard } from "../render-context.ts";

/** `note`: why a block that's drawn elsewhere is its code here (a diagram too wide, a kind not drawn), after its
 *  language in the label. */
export function codeBlock(
  value: string,
  lang: string | null,
  src: number,
  ctx: Ctx,
  width: number,
  firstLine = 1,
  note?: string,
  originalLines?: number[],
): Line[] {
  const g = ctx.opts.glyphs;
  const code = sanitize(value);
  const sourceLines = code.split("\n").map((l) => expandTabs(l));
  const tokens = highlight(sourceLines.join("\n"), lang);
  const out: Line[] = [];
  const label = lang ? sanitize(note ? `${lang} — ${note}` : lang) : "";
  // Top padding row carries the language label, right-aligned.
  const top: Span[] = [];
  if (label) {
    // Cut with … when wider than the row, never left to the last defence's clip (lost text).
    const shown = truncate(label, Math.max(1, width - 1));
    const lw = stringWidth(shown) + 1;
    top.push(
      { text: " ".repeat(Math.max(0, width - lw)), role: "code_block", attrs: 0 },
      { text: `${shown} `, role: "code_label", attrs: 0 },
    );
  }
  const inner = Math.max(1, width - 2);
  // A line too long for the block: with `codeScroll`, every line kept whole, the block scrolling sideways in the
  // window — its label row and its last, where its scrollbar goes, staying put; else each long line wrapped.
  const widest = Math.max(0, ...sourceLines.map((l) => stringWidth(l)));
  const scroll: CodeScroll | undefined =
    ctx.opts.codeScroll && widest > inner ? { x: 1, w: inner, total: widest } : undefined;
  // With neither a label nor a scrollbar, its first and last rows would be empty: left out, the block its code alone.
  const padded = !!label || !!scroll;
  if (padded)
    out.push({ spans: top, src, fill: "code_block", ...(scroll ? { scroll: { ...scroll, part: "top" } } : {}) });
  const raws = value.split("\n");
  sourceLines.forEach((text, i) => {
    const lineSrc = originalLines?.[i] ?? src + firstLine + i;
    // Where it's written (KEY-D14); HTML's `<pre>` keeps lines of its own, not placed.
    const places = originalLines ? null : codeLinePlaces(text, raws[i] ?? "", ctx.opts.lines?.[lineSrc - 1]);
    let q = 0;
    const placedAt = (t: string): Partial<Span> => {
      const a = q;
      q += t.length;
      if (!places) return {};
      return places.map ? { map: places.map.slice(a, a + t.length) } : { at: places.at + a };
    };
    const spans: Span[] = tokens?.[i]?.length
      ? tokens[i]!.map((t) => ({
          text: t.text,
          role: t.role ?? "code_block",
          attrs: 0,
          src: lineSrc,
          ...placedAt(t.text),
        }))
      : [{ text, role: "code_block", attrs: 0, src: lineSrc, ...placedAt(text) }];
    const gutter: Span = { text: " ", role: "code_gutter", attrs: 0 };
    if (scroll) {
      out.push({ spans: [gutter, ...spans], src: lineSrc, fill: "code_block", scroll });
      return;
    }
    // Hard wrap at the block width; continuation rows carry a marker in the gutter.
    breakHard(spans, inner).forEach((row, r) => {
      out.push({
        spans: [r === 0 ? gutter : { ...gutter, text: g.codeWrap.slice(0, 1) }, ...row],
        src: lineSrc,
        fill: "code_block",
      });
    });
  });
  if (padded)
    out.push({
      spans: [],
      src: originalLines?.at(-1) ?? src + sourceLines.length + 1,
      fill: "code_block",
      ...(scroll ? { scroll: { ...scroll, part: "bar" } } : {}),
    });
  return out;
}

/**
 * Where a code line drawn as `text` is written: the end of its source line `line`, after a container's prefix and the
 * fence's indent, which the parse took off to give `raw`. Its start there, or a column per unit where it isn't as
 * written: an expanded tab's cells each take the tab's column, what sanitizing removed is skipped. Null where the line
 * doesn't end with it.
 */
function codeLinePlaces(text: string, raw: string, line: string | undefined): { at: number; map?: number[] } | null {
  if (line?.endsWith("\r")) line = line.slice(0, -1);
  if (line === undefined || !line.endsWith(raw)) return null;
  const base = line.length - raw.length;
  if (text === raw) return { at: base };
  // What sanitizing took out, skipped by the walk; with a tab too, nothing: the walk can't tell a tab's cells apart.
  if (sanitize(raw) !== raw)
    return raw.includes("\t") ? null : { at: base, map: mapOf(place(text, line, base), text.length) };
  // Tabs to their stops, by display columns as `expandTabs` counts them.
  const map: number[] = [];
  let col = 0;
  let k = 0;
  for (const g of graphemes(raw)) {
    if (g === "\t") {
      const n = 4 - (col % 4);
      for (let j = 0; j < n; j++) map.push(base + k);
      col += n;
    } else {
      for (let j = 0; j < g.length; j++) map.push(base + k + j);
      col += graphemeWidth(g);
    }
    k += g.length;
  }
  return { at: base, map };
}
