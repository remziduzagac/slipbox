// Several cursors' keys (PNL-T4, design.md § Several cursors): typing's keys at each cursor; the clipboard's by line,
// a copy putting each cursor's text on its own line, a paste one line at each cursor when the counts match, else the
// whole at each. Its edits undo as one step.

import type { App, View } from "../../app/runtime/app.ts";
import { atEach, type Cursor, cursorCount, cursorsOf, ends, oneEachLine, several } from "./cursors.ts";
import * as E from "./editing.ts";
import { cutLine, pasteLine } from "./source/line-actions.ts";

/** A key typing owns (`insertKey`), at each cursor when there are several. */
export function typeKey(app: App, view: View, key: string): Promise<void> {
  if (!several(view)) return E.insertKey(app, view, key);
  if (key === "ctrl+c" || key === "ctrl+x") return copyAtEach(app, view, key === "ctrl+x");
  if (key === "ctrl+v") return pasteClipboard(app, view);
  // A move closes typing's undo step, as one cursor's does (KEY-D26); the rest go in it, as one cursor's typing does.
  return atEach(app, view, () => E.insertKey(app, view, key), E.typingMoves(key) ? "none" : "hold");
}

/** Each cursor's text on its own line, by their order in the text: its selection, or with none its line, a line once
 *  however many cursors are on it; when each is a line or rows whole, the copy is lines, as one line's is. `cut`: then
 *  taken out at each. */
export async function copyAtEach(app: App, view: View, cut: boolean): Promise<void> {
  const src = view.buf.source;
  const eol = view.buf.eol;
  const list = cursorsOf(app, view).sort((a, b) => ends(a)[0] - ends(b)[0]);
  const plain = (c: Cursor) => c.anchor === null || c.anchor === c.at;
  const rows = list.every((c) => plain(c) || c.line);
  const taken = new Set<number>();
  const texts = list.flatMap((c) => {
    const [from, to] = ends(c);
    if (!plain(c)) return [c.line && src.endsWith(eol, to) ? src.slice(from, to - eol.length) : src.slice(from, to)];
    const line = E.lineOf(view, from);
    if (taken.has(line)) return [];
    taken.add(line);
    return [E.lineText(view, line)];
  });
  const text = rows ? texts.map((t) => t + eol).join("") : texts.join(eol);
  if (cut) oneEachLine(app, view);
  if (cut)
    await atEach(
      app,
      view,
      () => {
        const r = E.typedSelection(app, view);
        if (r && r[1] > r[0]) E.deleteTypedSelection(app, view);
        else cutLine(app, view);
      },
      "step",
    );
  app.vim.register = { text, linewise: rows };
  await app.copy(text, true, `${list.length} cursors' text`);
}

/** The clipboard pasted at each cursor (`ctrl+v`, `v`), as `pasteAtEach` puts it. */
async function pasteClipboard(app: App, view: View): Promise<void> {
  const version = view.buf.version;
  const reg = await app.pasteText();
  if (!reg || app.quitting || app.view !== view || view.buf.version !== version) return;
  return pasteAtEach(app, view, reg.text, reg.linewise);
}

/** Text pasted at the cursors, over their selections: its lines one at each, by their order in the text, when there
 *  are as many; else the whole at each. Lines copied whole (`linewise`) go above a plain cursor's line, as one's do. */
export async function pasteAtEach(app: App, view: View, text: string, linewise = false): Promise<void> {
  const body = text.replace(/\r\n?/g, "\n");
  const lines = body.replace(/\n$/, "").split("\n");
  const each = lines.length === cursorCount(view) ? lines : null;
  await atEach(
    app,
    view,
    (i) => {
      const piece = (each ? each[i]! : body).replaceAll("\n", view.buf.eol);
      const r = E.typedSelection(app, view);
      if (linewise && !(r && r[1] > r[0])) {
        view.sel = null;
        return pasteLine(app, view, piece);
      }
      E.deleteTypedSelection(app, view);
      E.insertText(app, view, piece);
    },
    "step",
  );
}
