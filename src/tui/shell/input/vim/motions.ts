// Text-object ranges, for visual mode in READ (KEY-D5); the moves a count doesn't repeat.
import type { View } from "../../../app/runtime/app.ts";
import * as E from "../../../documents/editing/editing.ts";
import type { Range } from "./state.ts";

/** Moves a count doesn't repeat (KEY-D5): the matching bracket, one jump whatever the number (`3 %`). */
export const ONCE = new Set(["cursor.match_bracket"]);

/** Whole source lines `first`..`last` (1-based), with their line break. */
export function linesRange(view: View, first: number, last: number): Range {
  const starts = view.buf.lineStarts();
  const len = view.buf.source.length;
  const n = starts.length - (view.buf.source.endsWith("\n") ? 1 : 0);
  last = Math.min(Math.max(first, last), Math.max(1, n));
  const from = starts[first - 1] ?? len;
  const to = starts[last] ?? len;
  return { from, to, linewise: true };
}

/**
 * A text object around `at`: `w`/`W` a word (and `a` its space), quotes `"` `'` `` ` `` on the
 * line, brackets `(` `b` `[` `{` `B` `<` across lines, `p` a paragraph (whole lines).
 */
export function textObject(view: View, at: number, kind: "i" | "a", ch: string, count = 1): Range | null {
  const src = view.buf.source;
  const line = E.lineOf(view, at);
  const ls = view.buf.lineStarts()[line - 1] ?? 0;
  const text = E.lineText(view, line);
  const i = at - ls;
  if ((ch === "w" || ch === "W" || ch === "p") && count > 1) {
    // 2aw, 2ap: this one, then the next, each taken from where the last ended.
    let r = textObject(view, at, kind, ch, 1);
    const end = ch === "p" ? src.length : ls + text.length; // words stay on the line; paragraphs don't
    for (let k = 1; r && k < count && r.to < end; k++) {
      const next = textObject(view, r.to, kind, ch, 1);
      if (!next || next.to <= r.to) break;
      r = { ...r, to: next.to };
    }
    return r;
  }
  if (ch === "w" || ch === "W") {
    const cls = (c: string | undefined) =>
      c === undefined ? -1 : /\s/.test(c) ? 0 : ch === "W" || /[\p{L}\p{N}_]/u.test(c) ? 1 : 2;
    const k = cls(text[i]);
    if (k < 0) return null;
    let a = i;
    let b = i;
    while (a > 0 && cls(text[a - 1]) === k) a--;
    while (b < text.length && cls(text[b]) === k) b++;
    if (kind === "a") {
      if (k !== 0 && /\s/.test(text[b] ?? "x")) while (b < text.length && /\s/.test(text[b]!)) b++;
      else if (k !== 0) while (a > 0 && /\s/.test(text[a - 1]!)) a--;
    }
    return { from: ls + a, to: ls + b, linewise: false };
  }
  if (ch === '"' || ch === "'" || ch === "`") {
    const qs: number[] = [];
    for (let k = 0; k < text.length; k++) if (text[k] === ch && text[k - 1] !== "\\") qs.push(k);
    for (let k = 0; k + 1 < qs.length; k += 2) {
      const [a, b] = [qs[k]!, qs[k + 1]!];
      if (i <= b && (i >= a || k === 0 || i > qs[k - 1]!)) {
        if (kind === "i") return { from: ls + a + 1, to: ls + b, linewise: false };
        // a": the quotes, and the white space after them (else before them), as vim takes it.
        let [x, y] = [a, b + 1];
        if (/[ \t]/.test(text[y] ?? "")) while (/[ \t]/.test(text[y] ?? "")) y++;
        else while (x > 0 && /[ \t]/.test(text[x - 1]!)) x--;
        return { from: ls + x, to: ls + y, linewise: false };
      }
    }
    return null;
  }
  const pairs: Record<string, [string, string]> = {
    "(": ["(", ")"],
    ")": ["(", ")"],
    b: ["(", ")"],
    "[": ["[", "]"],
    "]": ["[", "]"],
    "{": ["{", "}"],
    "}": ["{", "}"],
    B: ["{", "}"],
    "<": ["<", ">"],
    ">": ["<", ">"],
  };
  const pair = pairs[ch];
  if (pair) {
    const [open, close] = pair;
    let a = -1;
    let depth = 0;
    let found = 0;
    for (let k = at; k >= 0; k--) {
      if (src[k] === close && k !== at) depth++;
      else if (src[k] === open) {
        if (depth === 0) {
          if (++found === count) {
            a = k;
            break;
          }
        } else depth--;
      }
    }
    if (a < 0) return null;
    depth = 0;
    for (let k = a + 1; k < src.length; k++) {
      if (src[k] === open) depth++;
      else if (src[k] === close) {
        if (depth === 0) {
          if (kind === "a") return { from: a, to: k + 1, linewise: false };
          // The brackets on lines of their own around the inside (f(⏎ … ⏎)): the lines between,
          // whole (vim's rule), so ci( keeps the brackets' lines.
          const openLine = E.lineOf(view, a);
          const closeLine = E.lineOf(view, k);
          const afterOpen = src.slice(a + 1, E.lineEnd(view, a));
          const beforeClose = src.slice(view.buf.lineStarts()[closeLine - 1] ?? 0, k);
          if (closeLine - openLine >= 2 && !afterOpen.trim() && !beforeClose.trim())
            return linesRange(view, openLine + 1, closeLine - 1);
          return { from: a + 1, to: k, linewise: false };
        }
        depth--;
      }
    }
    return null;
  }
  if (ch === "p") {
    const n = view.buf.lineStarts().length - (src.endsWith("\n") ? 1 : 0);
    const blank = (l: number) => !E.lineText(view, l).trim();
    const b0 = blank(line);
    let first = line;
    let last = line;
    while (first > 1 && blank(first - 1) === b0) first--;
    while (last < n && blank(last + 1) === b0) last++;
    if (kind === "a") {
      const before = last;
      while (last < n && blank(last + 1) !== b0) last++;
      // Nothing blank after the paragraph (the note's last): the blank lines before it instead.
      if (last === before && !b0) while (first > 1 && blank(first - 1)) first--;
    }
    return linesRange(view, first, last);
  }
  return null;
}
