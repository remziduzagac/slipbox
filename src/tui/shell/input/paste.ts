// Pasted text anywhere but the text being typed (bracketed paste, docs/manual/keys.md): the note in normal mode, the
// git panel's message box, a side pane's filter, the open list or prompt. Input (input.ts) takes a paste in turn with
// the keys, and typing's own paste there.

import { sanitize } from "../../../core/foundation/text/sanitize.ts";
import type { App } from "../../app/runtime/app.ts";
import { editable } from "../../documents/editing/editable.ts";
import * as R from "../../documents/search/replacing.ts";
import { refilter } from "../overlays/overlays.ts";
import { PASTE, put } from "./vim.ts";

/** Pasted text, not into the text being typed: after the cursor in normal mode (as p), the git panel's message box
 *  (every line), the open list's filter or prompt and a side pane's filter (first line only, sanitized); reading,
 *  nowhere. */
export async function pasteOutsideTyping(app: App, text: string): Promise<void> {
  const o = app.overlay;
  const iv = app.view;
  // In normal mode where the text is editable: put after the cursor, as p does — and, as p is,
  // a change `.` repeats (the paste a key of its own).
  if (!o && app.region === "content" && iv && editable(iv)) {
    const before = iv.buf.version;
    await put(app, iv, true, text.replace(/\r\n?/g, "\n"));
    const s = app.vim;
    if (!s.replaying && iv.buf.version !== before) {
      s.seq = [`${PASTE}${text}`];
      s.seqVersion = before;
      s.undoing = false;
      s.inInsert = false;
      s.lastChange = [...s.seq];
    }
    return;
  }
  // Into the git panel's message box, while it's typed in: every line of it.
  if (!o && app.region === "sidebar" && app.leftView === "git" && app.gitPanel.typing) {
    app.gitPanel.message += sanitize(text.replace(/\r\n?/g, "\n"));
    return;
  }
  const line = sanitize(text.replace(/\r\n?/g, "\n").split("\n")[0] ?? "");
  if (!line) return;
  if (!o) {
    // A side pane's filter being typed in: its first line, as typed.
    if (app.region === "sidebar" && app.panels.sidebarShown && app.sidebar.filtering) {
      app.sidebar.filter = (app.sidebar.filter ?? "") + line;
      app.panels.sidebarRefiltered();
    } else if (app.region === "outline" && app.panels.outlineShown && app.outline.filtering) {
      app.outline.filter = (app.outline.filter ?? "") + line;
      app.panels.outlineRefiltered();
    } else if (app.region === "problems" && app.problems.list().filtering) {
      app.problems.list().filter += line;
      app.problems.refiltered();
    }
    return;
  }
  // A dialog has nothing to type into.
  if (o.kind === "dialog") return;
  if (o.kind === "prompt") {
    // Into the field being typed in: the replace field when it has focus; none in a yes/no
    // question or while each match is confirmed (keys there are answers, not text).
    if (o.confirm || o.replace?.confirm) return;
    if (o.replace?.focus) {
      o.replace.text += line;
      return;
    }
    o.text += line;
    o.change?.(o.text);
    if (o.replace && o.view) R.refresh(app, o, o.view);
  } else if (o.kind === "saveas") {
    // Into the name, or the new folder's.
    if (o.creating !== null) o.creating += line;
    else {
      o.name += line;
      o.focus = "name";
    }
  } else if (o.filterable) {
    o.input += line;
    refilter(o);
    const item = o.filtered[o.selected];
    if (item) o.move?.(item.item);
  }
}
