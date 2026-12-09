// Layout IR (plan 2.1): pure, framework-agnostic. mdast in, styled lines out.
// Only the final draw step (tui/ or the ANSI writer) turns this into terminal output, which is
// what insulates slipbox from OpenTUI churn and makes rendering snapshot-testable.

import type { Role } from "../theme/theme.ts";
import { stringWidth } from "../../foundation/text/width.ts";

export const A_BOLD = 1;
export const A_ITALIC = 2;
export const A_UNDERLINE = 4;
export const A_STRIKE = 8;
export const A_DIM = 16;

export interface Span {
  text: string;
  role: Role;
  /** Attributes added on top of the role's own (A_* bits). */
  attrs: number;
  /** Attributes explicitly reset by supported HTML normal/none declarations. */
  clear?: number;
  /** Background role override; otherwise the role's own background, else the line fill. */
  bg?: Role;
  /** Index into Layout.links. */
  link?: number;
  /** 1-based source line this text came from. */
  src?: number;
  /** Where the text is written, where it's the line's as written (KEY-D14): the column in line `src` of its first
   *  unit (UTF-16, as the parse counts), each unit after it the next. Text slipbox draws has none. */
  at?: number;
  /** Where the text is written, where it isn't as written (an escape, an entity, a part of a wikilink): the column of
   *  each unit in line `src`, -1 for none. */
  map?: number[];
  /** With `map`, where a unit's source is longer than one (an entity, `&amp;`): the column after it, else -1. */
  ends?: number[];
  /** A task item's checkbox: the item's first and last source lines (plan 4.11). */
  task?: { line: number; end: number; checked: boolean };
  /** A button (a code cell's, 24.13): what it does, `action:line` — drawn as a button, clicked to do it. */
  button?: string;
}

export interface Line {
  /** A nearer HTML container supplied alignment; outer containers must retain it. */
  htmlAligned?: boolean;
  /** Original source range of an HTML disclosure summary. */
  details?: { from: number; to: number; open: boolean };
  spans: Span[];
  /** 1-based source line of the first text on this row — reload anchoring stores these (3.5). */
  src: number;
  /** Role whose background extends to the full layout width (headings, code blocks). */
  fill?: Role;
  /** Set on the first row of a heading: index into Layout.headings. */
  heading?: number;
  /**
   * Source-mode rows only (4.13): for each cell of the row, in order, the UTF-16 offset in source
   * line `src` of the grapheme drawn there; `end` is the offset just past the row (where the next
   * wrapped row starts, or the line's length).
   */
  srcMap?: { cells: number[]; end: number };
  /** A frame row drawn in the layout (the lens's rules): no text of the note, never the cursor's. */
  decor?: boolean;
  /** The blank row between two blocks: no line of the note, though it carries the line of the row above (3.5). */
  gap?: boolean;
  /** The lens's rows: its rules, the air outside them, and its rows of markdown. */
  lens?: "top" | "bottom" | "pad" | "source";
  /** The first row of a footnote's definition: its identifier (what a `[^ref]` link targets). */
  footnoteDef?: string;
  /** A folded group's row (the code view's imports, 24.5): `enter` folds or unfolds the group starting on that line. */
  fold?: number;
  /** A code cell's box (24.13): the columns of its borders drawn over this row's spaces there (a border a tree line
   *  meets is drawn into the row instead, 24.14). */
  frame?: number[];
  /** A code cell's row (24.13): the columns its own text takes — the rest is the cell's padding: no cursor stop there,
   *  so no mark either. */
  text?: [number, number];
  /** A picture's first row (12.x): the file, and the columns and rows it takes — this row and the `rows - 1` after
   *  it, blank frame rows the drawing puts the image over. */
  image?: Picture;
  /** Any row of a picture: image rows start at 0; a caption above has negative rows. */
  pic?: { p: Picture; row: number };
  /** Standalone image caption, above or below its picture; target and alt text also back its copy buttons. */
  caption?: { target: string; text: string; top?: boolean; from?: string; kind?: string };
  /** A row of a code block too wide for its room, laid out whole to scroll sideways rather than wrap
   *  (`[render] code_wrap = "scroll"`): see CodeScroll. */
  scroll?: CodeScroll;
}

/**
 * A code block that scrolls sideways on its own: each of its rows says where its code is. From column `x` a row's text
 * is the code's, whole, shown `w` columns at a time from the block's offset (which the TUI keeps); `total` is its widest
 * line. Before `x` (a container's indent, the block's gutter) and after `x + w` (its right margin) nothing moves. The
 * block's first row (`part: "top"`, its label) never moves, and its last (`"bar"`) holds its scrollbar. A container
 * that indents the block moves `x` with it. A block that fits has none.
 */
export interface CodeScroll {
  x: number;
  w: number;
  total: number;
  part?: "top" | "bar";
  /**
   * A second text on the row, scrolled by the same offset (a code file's diff side by side, GIT-D7): its column, past
   * the first's `total` columns and what's fixed after them. It's drawn `total - w` columns to the left of where it's
   * laid out, as the fixed part between is.
   */
  right?: number;
}

/**
 * Where layout column `col` of a row that scrolls is drawn, `off` its block's offset: before `x` where it is; in its
 * text (from `x`, and from `right`) `off` columns to the left; between a side by side row's two texts, `total - w`
 * columns to the left, as its second text is, besides.
 */
export function scrolledCol(s: CodeScroll, col: number, off: number): number {
  if (s.part || col < s.x) return col;
  if (s.right === undefined || col < s.x + s.total) return col - off;
  return col - (s.total - s.w) - (col < s.right ? 0 : off);
}

/** Whether layout column `col` of a row that scrolls is in sight, `off` its block's offset: what's fixed is; a text's
 *  column is when it's among the `w` shown from its offset. */
export function scrolledInSight(s: CodeScroll, col: number, off: number): boolean {
  if (s.part || col < s.x) return true;
  const start = s.right !== undefined && col >= s.right ? s.right : s.x;
  if (start === s.x && s.right !== undefined && col >= s.x + s.total) return true;
  return col - start >= off && col - start < off + s.w;
}

/** The layout column drawn at screen column `col` of a row that scrolls (`scrolledCol`'s inverse). */
export function unscrolledCol(s: CodeScroll, col: number, off: number): number {
  if (s.part || col < s.x) return col;
  if (s.right === undefined || col < s.x + s.w) return col + off;
  const gap = s.total - s.w;
  return col < s.right - gap ? col + gap : col + gap + off;
}

/** A picture drawn in a note (12.x): its file (absolute), and the cells it takes. */
export interface Picture {
  src: string;
  cols: number;
  rows: number;
  /** Where it's from, as found — an SVG's own file, not its PNG; one on the internet by its address: what a window
   *  keeps at its own size by (PIC-D4). A drawing slipbox makes has none. */
  file?: string;
  /** Shown at its own size (PIC-D3), not fitted to its window. */
  own?: boolean;
  /** Its two sizes differ: a click, or `ctrl+k v s`, changes it. */
  toggles?: boolean;
  /** At its own size and wider than its room, with wrapping on: its rows scroll sideways on their own, a bar under
   *  them. */
  scrolls?: boolean;
}

/** `ref`: a place, `path:12-20` — a scratch entry's `**At:**` (D229), its path from the vault's top. */
export type LinkKind = "wiki" | "embed" | "markdown" | "image" | "footnote" | "tag" | "ref";

export interface LayoutLink {
  kind: LinkKind;
  /** Wiki target name, or the URL. */
  target: string;
  heading: string | null;
  /** Visible text. */
  text: string;
  status: LinkStatus;
  /** First row and column the link is drawn at; -1 until placed. */
  line: number;
  col: number;
  src: number;
  /** A link drawn inside an embed (1.11): the embedded note it's resolved from, not the one shown. */
  from?: string;
}

export type LinkStatus = "resolved" | "unresolved" | "ambiguous" | "external" | "unknown";

export interface LayoutHeading {
  level: number;
  text: string;
  slug: string;
  /** An explicit id (`## Setup {#setup}`). */
  id?: string;
  /** Row index in Layout.lines. */
  line: number;
  src: number;
}

export interface Layout {
  lines: Line[];
  links: LayoutLink[];
  headings: LayoutHeading[];
  width: number;
  /** Rows the last line of defence had to cut to the width: a block's bug, lost text. Always 0. */
  clipped?: number;
  /** The notes drawn inside this one (1.11), nested ones too, by absolute path: a change to one re-lays it out. */
  embedded?: string[];
  /** What it waited for, a module still loading (16.6; Mermaid's, 12.10): laid out again when that's in. */
  pending?: string[];
  /** It asked for a picture, its own or an embedded note's (PIC): its window's rows and its pictures at their own
   *  size are part of its key. */
  pictures?: boolean;
  /** Wider than `width`: a picture at its own size past the note's natural width, wrapping off (PIC-D6) — how far the
   *  window scrolls sideways. */
  extent?: number;
  /** The code view's cells (24.13): each one's lines, its title, and its definition's name (where references start). */
  cells?: { from: number; to: number; title: string; name?: { line: number; column: number } }[];
}

/** How wide a layout is to scroll sideways across, wrapping off: its width, or past it to a picture's edge (PIC-D6). */
export function extentOf(layout: Layout): number {
  return Math.max(layout.width, layout.extent ?? 0);
}

/**
 * The source line of what's at column `col` of a row: its span's own (a rendered paragraph joins
 * its source lines into rows that carry only the first), else the row's.
 */
export function srcAt(line: Line, col: number): number {
  let x = 0;
  for (const span of line.spans) {
    const w = stringWidth(span.text);
    if (col < x + w) return span.src ?? line.src;
    x += w;
  }
  return line.src;
}

/** Where line `src`'s text starts among the rows: the first row with a span from it, and its column. */
export function posOfSrc(lines: Line[], src: number): { row: number; col: number } | null {
  for (let row = 0; row < lines.length; row++) {
    let x = 0;
    for (const span of lines[row]!.spans) {
      if (span.src === src && span.text.trim()) return { row, col: x };
      x += stringWidth(span.text);
    }
  }
  return null;
}
