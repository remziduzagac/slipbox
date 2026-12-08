// Document find matches and pending regex results, independent of workspace search composition.

import { layoutMatches } from "../../../core/workspace/search/regex-jobs.ts";
import { compilePattern, findAll } from "../../../core/documents/editing/replace.ts";
import type { Layout } from "../../../core/rendering/layout/ir.ts";
import type { FindState } from "../../app/runtime/app.ts";
import { stringWidth, prefixWidths } from "../../../core/foundation/text/width.ts";
import { cursorFromAnchor } from "../views/layout/anchors.ts";

/** A find's matches inside `within` alone (`ctrl+f i`): each wholly in the selection it was, as `layout` draws them —
 *  its two ends' characters included, as a selection's are; whole rows for a line-wise one. */
function inside(layout: Layout, state: FindState, within?: FindState["within"]): FindState {
  if (!within) return state;
  const from = cursorFromAnchor(layout, within.from);
  const to = cursorFromAnchor(layout, within.to);
  const atOrAfter = (row: number, col: number, p: { row: number; col: number }) =>
    row > p.row || (row === p.row && (within.line || col >= p.col));
  const matches = state.matches.filter(
    (m) => atOrAfter(m.row, m.col, from) && atOrAfter(to.row, to.col, { row: m.row, col: m.col + m.len - 1 }),
  );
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
