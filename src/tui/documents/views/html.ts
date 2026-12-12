import { headingsOf } from "../../../core/documents/markdown/parse.ts";
import { rowForSource } from "../../../core/workspace/session/position.ts";
import type { Layout, LayoutHeading } from "../../../core/rendering/layout/ir.ts";
// Document disclosures own their state per buffer; App supplies commands and layout wiring.
import type { App, View } from "../../app/runtime/app.ts";
import type { NoteBuffer } from "../buffers/buffer.ts";
import { adaptHtml } from "../../../core/documents/markdown/html-adapter.ts";
import type { Nodes } from "mdast";

export class Html {
  /** The details opened or closed by hand, each by the offset where its first line starts, which follows the text's
   *  edits: they stay open or closed across edits (PNL-T5), an undo's too. */
  private readonly states = new WeakMap<NoteBuffer, Map<number, boolean>>();
  constructor(private readonly app: App) {}

  private stateOf(buf: NoteBuffer): Map<number, boolean> {
    const had = this.states.get(buf);
    if (had) return had;
    const state = new Map<number, boolean>();
    this.states.set(buf, state);
    buf.editListeners.add((at, length, text) => {
      if (!state.size) return;
      // Past the edit, moved by what it added or took; text put in where a line starts pushes that line on. Details
      // whose start the edit took are gone, their state with them: it isn't handed to what's there now.
      const moved = [...state].flatMap(([o, open]): [number, boolean][] =>
        length && o >= at && o < at + length
          ? []
          : [[o > at || (o === at && !length) ? o + text.length - length : o, open]],
      );
      state.clear();
      for (const [o, open] of moved) state.set(o, open);
    });
    return state;
  }

  options(buf: NoteBuffer): { htmlTheme: "light" | "dark"; htmlDetails: Map<number, boolean> } {
    const starts = buf.lineStarts();
    const details = new Map<number, boolean>();
    for (const [o, open] of this.stateOf(buf)) details.set(lineAt(starts, o), open);
    return { htmlTheme: this.app.theme.kind, htmlDetails: details };
  }

  /** Whether the details starting on `line` were opened (true) or closed (false) by hand; undefined when not. */
  openedByHand(buf: NoteBuffer, line: number): boolean | undefined {
    return this.stateOf(buf).get(buf.lineStarts()[line - 1] ?? 0);
  }

  /** The details starting on `line` opened or closed, each window on the note laid out again. */
  setOpen(buf: NoteBuffer, line: number, open: boolean): void {
    this.stateOf(buf).set(buf.lineStarts()[line - 1] ?? 0, open);
    for (const v of this.app.allViews()) if (v.buf === buf) v.layoutKey = "";
  }

  /** The outline also lists headings whose disclosure is currently closed. */
  headings(view: View, layout: Layout): (LayoutHeading & { hidden?: boolean })[] {
    if (view.buf.kind.group !== "note" || adaptHtml(view.buf.parsed.tree) === view.buf.parsed.tree)
      return layout.headings;
    return headingsOf(view.buf.parsed.tree).map((h) => {
      const visible = layout.headings.find((v) => v.src === h.line && v.slug === h.slug);
      return (
        visible ?? {
          level: h.depth,
          text: h.text,
          slug: h.slug,
          src: h.line,
          id: h.id,
          line: rowForSource(layout, h.line),
          hidden: true,
        }
      );
    });
  }

  toggle(view = this.app.view): boolean {
    if (!view || view.source || view.live) return false;
    const summary = this.app.currentLayout(view).lines[view.cur.row]?.details;
    if (!summary) return false;
    this.setOpen(view.buf, summary.from, !summary.open);
    return true;
  }

  /** Expand every disclosure containing the original target line, before placing the cursor. */
  reveal(view: View, line: number): void {
    this.revealIn(view.buf, line);
    view.layoutKey = "";
  }

  revealIn(buf: NoteBuffer, line: number): void {
    if (buf.parseAhead()) {
      const version = buf.version;
      void buf.parsing?.then(() => {
        if (buf.version !== version || this.app.quitting) return;
        this.revealIn(buf, line);
        for (const view of this.app.allViews()) if (view.buf === buf) view.layoutKey = "";
        this.app.host.requestRender();
      });
      return;
    }
    const tree = adaptHtml(buf.parsed.tree, this.app.theme.kind);
    if (tree === buf.parsed.tree) return;
    const details = this.stateOf(buf);
    const starts = buf.lineStarts();
    const visit = (node: Nodes) => {
      if (
        node.type === "htmlDetails" &&
        line >= (node.position?.start.line ?? 0) &&
        line <= (node.position?.end.line ?? 0)
      )
        details.set(starts[node.position!.start.line - 1] ?? 0, true);
      if ("children" in node) for (const child of node.children) visit(child);
    };
    visit(tree);
  }
}

/** The line (1-based) an offset is on, by the lines' starts. */
function lineAt(starts: readonly number[], offset: number): number {
  let [lo, hi] = [0, starts.length - 1];
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid]! <= offset) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}
