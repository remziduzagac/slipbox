// Several cursors drawn (PNL-T4): the window's own is the terminal's; each other one marks its selection as selected,
// or, plain, its character as a cursor's cell, the cell after the text at its line's end.

import type { Role } from "../../../../core/rendering/theme/theme.ts";
import type { Line } from "../../../../core/rendering/layout/ir.ts";
import type { View } from "../../../app/runtime/app.ts";
import { cells } from "../../editing/cursor.ts";
import { ends, otherCursors } from "../../editing/cursors.ts";
import { offsetMarks } from "./lines.ts";

/** On one source line: the selections' ranges and the plain cursors' offsets, both in the line. */
export interface CursorsOnLine {
  sel: { from: number; to: number }[];
  plain: number[];
}

/** The window's other cursors by the source line (1-based) they're on; null with one, or outside SOURCE view. */
export function cursorLines(view: View): Map<number, CursorsOnLine> | null {
  const others = view.source ? otherCursors(view) : [];
  if (!others.length) return null;
  const starts = view.buf.lineStarts();
  const out = new Map<number, CursorsOnLine>();
  const on = (ln: number) => {
    const had = out.get(ln);
    if (had) return had;
    const made = { sel: [], plain: [] };
    out.set(ln, made);
    return made;
  };
  for (const c of others) {
    const [from, to] = ends(c);
    let ln = Math.max(
      0,
      starts.findLastIndex((s) => s <= from),
    );
    if (from === to) {
      on(ln + 1).plain.push(from - starts[ln]!);
      continue;
    }
    for (; ln < starts.length && starts[ln]! < to; ln++)
      on(ln + 1).sel.push({ from: Math.max(0, from - starts[ln]!), to: to - starts[ln]! });
  }
  return out;
}

/** A row's marks for the cursors on its line, and the column of one at the line's end (on its last row), past its
 *  text: drawn as a cursor's cell there. */
export function cursorMarks(
  line: Line,
  here: CursorsOnLine | undefined,
  lastRow: boolean,
): { marks: { from: number; to: number; role: Role }[]; end: number | null } {
  if (!here || !line.srcMap) return { marks: [], end: null };
  const marks = [
    ...offsetMarks(line, here.sel, false, "selection"),
    ...offsetMarks(
      line,
      here.plain.map((o) => ({ from: o, to: o + 1 })),
      false,
      "cursor",
    ),
  ];
  const cs = cells(line);
  const last = cs[cs.length - 1];
  const end = line.srcMap.end;
  const atEnd = lastRow && here.plain.some((o) => o >= end);
  return { marks, end: atEnd ? (last ? last.x + last.w : 0) : null };
}
