// Document find matches and pending regex results, independent of workspace search composition.

import { layoutMatches } from "../../../core/workspace/search/regex-jobs.ts";
import { compilePattern, findAll } from "../../../core/documents/editing/replace.ts";
import type { Layout } from "../../../core/rendering/layout/ir.ts";
import type { FindState } from "../../app/runtime/app.ts";
import type { TextPoint } from "../../app/runtime/contracts.ts";
import type { Pos } from "../editing/cursor.ts";
import { cells } from "../editing/cursor.ts";
import { stringWidth, prefixWidths } from "../../../core/foundation/text/width.ts";
import { cursorFromAnchor } from "../views/layout/anchors.ts";

/** Where a source row's cell is in the text (`TextPoint`): the character drawn at `col`, else the row's end. Null on a
 *  row that isn't the source's (a rendered one). */
export function textPointAt(layout: Layout, p: Pos): TextPoint | null {
  const line = layout.lines[p.row];
  if (!line?.srcMap) return null;
  const c = cells(line).find((x) => x.x + x.w > p.col);
  return { src: line.src, at: c?.at ?? line.srcMap.end };
}

/** A find's matches inside `within` alone (`ctrl+f i`): each wholly in the selection it was — its two ends' characters
 *  included as a selection's are, but for typing's, whose end is between characters; whole lines for a line-wise one.
 *  On source rows, by the text's lines and offsets, which a re-wrap doesn't move; else as `layout` draws them. */
function inside(layout: Layout, state: FindState, within?: FindState["within"]): FindState {
  if (!within) return state;
  const { line, exclusive } = within;
  const text = (e: TextPoint | object): e is TextPoint => "src" in e;
  const byText = (a: TextPoint, b: TextPoint) => (a.src - b.src || (line ? 0 : a.at - b.at)) as number;
  const byPos = (a: Pos, b: Pos) => a.row - b.row || (line ? 0 : a.col - b.col);
  const from = text(within.from) ? within.from : cursorFromAnchor(layout, within.from);
  const to = text(within.to) ? within.to : cursorFromAnchor(layout, within.to);
  const ends = (m: FindState["matches"][number]) => [
    { row: m.row, col: m.col },
    { row: m.row, col: m.col + m.len - 1 },
  ];
  const matches = state.matches.filter((m) => {
    const [first, last] = ends(m) as [Pos, Pos];
    const [a, b] = [text(from) ? textPointAt(layout, first) : first, text(to) ? textPointAt(layout, last) : last];
    if (!a || !b) return false;
    const after = text(from) ? byText(a as TextPoint, from) : byPos(a as Pos, from as Pos);
    const before = text(to) ? byText(b as TextPoint, to) : byPos(b as Pos, to as Pos);
    return after >= 0 && (exclusive && !line ? before < 0 : before <= 0);
  });
  return { ...state, matches, current: Math.min(state.current, Math.max(0, matches.length - 1)), within };
}

const findReady = new WeakMap<FindState, Promise<FindState>>();

export function computeFind(
  layout: Layout,
  query: string,
  current = 0,
  whole = false,
  regex = false,
  ignoreCase = false,
  owner: object = layout,
  within?: FindState["within"],
): FindState {
  const matches: FindState["matches"] = [];
  let error: string | undefined;
  if (query) {
    const re = compilePattern(query, { regex, whole, ignoreCase });
    if (typeof re === "string") error = re;
    else if (regex) {
      const lines = layout.lines.map((line) => (line.decor ? "" : line.spans.map((span) => span.text).join("")));
      const entry = layoutMatches(lines, re, owner);
      const finish = (): FindState => {
        if (!entry.value)
          return {
            query,
            matches: [],
            current: 0,
            whole,
            regex,
            error: entry.error ?? "search cancelled",
            failed: true,
            within,
          };
        const columns = new Map<number, number[]>();
        const offsets = new Map<number, number[]>();
        for (const match of entry.value.matches) {
          const row = offsets.get(match.row) ?? [];
          row.push(match.from);
          offsets.set(match.row, row);
        }
        for (const [row, starts] of offsets) columns.set(row, prefixWidths(lines[row]!, starts));
        const indices = new Map<number, number>();
        const matches = entry.value.matches.map((match) => {
          const index = indices.get(match.row) ?? 0;
          indices.set(match.row, index + 1);
          return {
            row: match.row,
            col: columns.get(match.row)![index]!,
            len: stringWidth(lines[match.row]!.slice(match.from, match.to)),
          };
        });
        return inside(
          layout,
          {
            query,
            matches,
            current: Math.min(current, Math.max(0, matches.length - 1)),
            whole,
            regex,
            limited: entry.value.limited,
          },
          within,
        );
      };
      if (entry.value || entry.error || entry.abort.signal.aborted) return finish();
      const pending: FindState = { query, matches: [], current: 0, whole, regex, pending: true, within };
      findReady.set(pending, entry.pending.then(finish));
      return pending;
    } else {
      // Plain text, worked out at once: every match, as many as there are (n reaches the last).
      layout.lines.forEach((line, row) => {
        if (line.decor) return; // the lens's rules aren't the note's text
        const text = line.spans.map((span) => span.text).join("");
        for (const match of findAll(text, re))
          matches.push({
            row,
            col: stringWidth(text.slice(0, match.from)),
            len: stringWidth(text.slice(match.from, match.to)),
          });
      });
    }
  }
  return inside(
    layout,
    { query, matches, current: Math.min(current, Math.max(0, matches.length - 1)), whole, regex, error },
    within,
  );
}

export async function computeFindReady(...args: Parameters<typeof computeFind>): Promise<FindState> {
  const state = computeFind(...args);
  return (await findReady.get(state)) ?? state;
}
