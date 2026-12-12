// The commands that edit (`edit.*`, `task.*`, `spell.*`, saving): READ's keys into EDIT, the palette's editing commands,
// undo and redo, spelling's fixes; a note saved, reverted, resolved, or handed to an editor.

import { type Run, withView } from "../actions.ts";
import { spellStep, spellSuggest, spellAdd } from "../../documents/diagnostics/spelling.ts";
import { carrySelection } from "../../documents/editing/carry.ts";
import { typeKey } from "../../documents/editing/cursor-keys.ts";
import * as E from "../../documents/editing/editing.ts";
import type { App, View } from "../../app/runtime/app.ts";
import { endSnippet } from "../../documents/editing/snippets.ts";
import { reflowCommand } from "../../documents/editing/reflow.ts";
import { changeSurround, deleteSurround } from "../../documents/editing/surround.ts";

/** Editing: into EDIT, the palette's editing commands, undo, spelling; saving, and hand-offs to an editor. */
export function editActions(): Record<string, Run> {
  return {
    "spell.next": (a) => withView(a, (v) => spellStep(a, v, 1)),
    "spell.prev": (a) => withView(a, (v) => spellStep(a, v, -1)),
    "spell.suggest": (a) => withView(a, (v) => spellSuggest(a, v)),
    "spell.add": (a) => withView(a, (v) => spellAdd(a, v)),
    // history
    // From READ's selection (the palette's '<,'>): its lines, as typing would have selected them (KEY-D10).
    "edit.move_line_up": (a) => selectionEdit(a, (v) => E.moveLines(a, v, -1)),
    "edit.move_line_down": (a) => selectionEdit(a, (v) => E.moveLines(a, v, 1)),
    "edit.insert_last": (a) =>
      withView(a, (v) => {
        const at = v.buf.lastInsert;
        if (at === null) return a.message("info", "no insert yet in this note");
        a.history.push(v);
        E.startInsert(a, v, () => Math.min(at, v.buf.source.length));
      }),
    "task.toggle": (a) => withView(a, (v) => a.views.toggleTaskAt(v)),
    "note.edit": (a) => withView(a, (v) => a.handoff.editInEditor(v)),
    // READ's keys into EDIT (KEY-D19), in either view: from RENDER the lens opens (or SOURCE view, by edit_in), typing at
    // once where each says.
    "edit.insert": (a) => withView(a, (v) => E.startInsert(a, v, (w) => E.offsetOf(a, w))),
    "edit.append": (a) =>
      withView(a, (v) =>
        E.startInsert(a, v, (w) => {
          const at = E.offsetOf(a, w);
          return Math.min(E.nextBoundary(w.buf.source, at), E.lineEnd(w, at));
        }),
      ),
    "edit.insert_line_start": (a) =>
      withView(a, (v) =>
        E.startInsert(a, v, (w) => {
          const src = E.lineOf(w, E.offsetOf(a, w));
          return (w.buf.lineStarts()[src - 1] ?? 0) + /^\s*/.exec(E.lineText(w, src))![0].length;
        }),
      ),
    "edit.append_line_end": (a) => withView(a, (v) => E.startInsert(a, v, (w) => E.lineEnd(w, E.offsetOf(a, w)))),
    // `o` / `O`: typing on a line opened below or above, as ctrl+enter / ctrl+shift+enter open it while typing.
    "edit.open_below": (a) =>
      withView(a, (v) => {
        E.startInsert(a, v, (w) => E.lineEnd(w, E.offsetOf(a, w)));
        if (v.insert) E.openLine(a, v, true);
      }),
    "edit.open_above": (a) =>
      withView(a, (v) => {
        E.startInsert(a, v, (w) => E.lineStart(w, E.offsetOf(a, w)));
        if (v.insert) E.openLine(a, v, false);
      }),
    // Reflow (EG-D12): :reflow [width] and :unwrap on a range, else the cursor's paragraph.
    "edit.reflow": (a, arg) => reflowCommand(a, "wrap", arg),
    "edit.unwrap": (a, arg) => reflowCommand(a, "join", arg),
    // Surround (EG-D8): the mark asked for next; adding one is typing it over a selection.
    "edit.surround_delete": (a) => selectionEdit(a, (v) => deleteSurround(a, v)),
    "edit.surround_change": (a) => selectionEdit(a, (v) => changeSurround(a, v)),
    // With a selection, made while typing or carried in from READ (KEY-D10): the lines it covers, the selection gone once
    // they're joined.
    "edit.join": (a) =>
      selectionEdit(a, (v) => {
        const lines = E.selectionLines(a, v);
        const n = Math.max(2, lines ? lines[1] - lines[0] + 1 : 2);
        if (!joinLines(a, v, n, lines?.[0])) return a.message("info", "no line below to join");
        if (lines) v.sel = null;
      }),
    // ctrl+x / ctrl+v (as every editor's), typing's own keys in EDIT: from the palette while typing, as they are typed.
    // READ types nothing (KEY-D17): there they do nothing to the text, and say how to type.
    "edit.cut": (a) => withView(a, (v) => (v.insert ? typeKey(a, v, "ctrl+x") : readTypesNothing(a))),
    "edit.paste": (a) => withView(a, (v) => (v.insert ? typeKey(a, v, "ctrl+v") : readTypesNothing(a))),
    // SELECT's `d` (PNL-D9): the selection taken out, as delete takes it while typing; with none, the character after.
    "edit.delete": (a) => withView(a, (v) => (v.insert ? typeKey(a, v, "delete") : readTypesNothing(a))),
    // Picked while typing (KEY-D10): the selection whole, kept; else the character after the cursor, typing on past it.
    "edit.toggle_case": (a) =>
      selectionEdit(a, (v) => {
        const sel = E.typedSelection(a, v);
        const r = sel ? { from: sel[0], to: sel[1] } : charAfter(a, v);
        if (!r || r.to <= r.from) return;
        const t = v.buf.source.slice(r.from, r.to);
        // Each letter on its own; one whose other case has another length (ß → SS, İ → i̇) stays.
        const flipped = [...t]
          .map((c) => {
            const f = c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase();
            return f.length === c.length ? f : c;
          })
          .join("");
        if (flipped !== t) v.buf.edit(r.from, t.length, flipped, r.from);
        if (sel) return; // the selection stays on its text: a flip keeps each letter's length
        E.placeAt(a, v, r.to, true);
      }),
    "edit.undo": (a) => withView(a, (v) => undoRedo(a, v, "undo")),
    "edit.redo": (a) => withView(a, (v) => undoRedo(a, v, "redo")),
    "file.save": (a) =>
      withView(a, (v) => {
        // The commit editor's ctrl+s commits, its message changed or not: a commit git refused is tried again (26.3).
        // The merge screen's saves the file as settled, as its `w` does (GIT-D5): its own text never changes. A
        // report's opens its menu, changed or not (RPT-D1): `help.report_send`.
        const k = a.floating?.kind;
        if (k === "report" && a.floating?.view === v) return a.run("help.report_send");
        if ((k === "commit" || k === "merge") && a.floating?.view === v && v.buf.virtual)
          return void v.buf.virtual.save(v.buf.source);
        if (!v.buf.newFile && !v.buf.dirty && !v.buf.changedOnDisk())
          return a.message("info", `${a.displayName(v.buf)} has no changes to save`);
        if (a.saving.save(v.buf)) a.message("info", `saved ${a.displayName(v.buf)}${a.files.notIndexed(v.buf.abs)}`);
      }),
    "file.save_force": (a) =>
      withView(a, (v) => {
        // A virtual buffer (the floating window's: a commit's message, a report) has no file to force: `:w!` is `:w`.
        if (v.buf.virtual || v.buf.newFile) return a.run("file.save");
        if (a.writeBuffer(v.buf, v.buf.contentToSave(), true))
          a.message("info", `saved ${a.displayName(v.buf)}${a.files.notIndexed(v.buf.abs)} over the file on disk`);
      }),
    "file.revert": (a) => withView(a, (v) => revert(a, v.buf)),
    "note.resolve": (a) =>
      withView(a, (v) => {
        if ((!v.buf.newFile && !v.buf.dirty) || !v.buf.changedOnDisk())
          return a.message("info", `${a.displayName(v.buf)} has no conflict with the file on disk`);
        a.saving.conflictPrompt(v.buf);
      }),
    // Typing goes on, as ctrl+s saves while typing: ctrl+shift+s reaches here while typing (KEY-D6).
    "file.save_all": (a) => {
      // The properties editor's changes too: written into their note (which it saves), the editor kept open.
      const f = a.floating?.kind === "properties" && a.floating.view.buf.dirty ? a.floating : null;
      const dirty = [...(f ? [f.view.buf] : []), ...a.dirtyBuffers().filter((b) => b !== f?.note)];
      if (!dirty.length) return a.message("info", "nothing to save");
      const done = dirty.filter((b) => a.saving.save(b, true));
      const saved = done.length;
      // Those the vault never indexes (D246): the one named, or how many.
      const left = done.filter((b) => a.files.leftOut(b.abs));
      const said = left.length
        ? ` (${left.length === 1 ? a.displayName(left[0]!) : left.length} not indexed: ${a.files.leftOut(left[0]!.abs)})`
        : "";
      if (saved === dirty.length) a.message("info", `saved ${saved} note${saved === 1 ? "" : "s"}${said}`);
      else a.message("warn", `saved ${saved} of ${dirty.length} — the others say why above`);
    },
    "file.send": (a) => withView(a, (v) => a.handoff.sendToEditor(v)),
    "file.send_pick": (a) => withView(a, (v) => a.handoff.sendToEditor(v, true)),
  };
}

/** u / shift+u: the cursor goes back to where the change was. While typing (ctrl+z, ctrl+y), typing goes on. */
function undoRedo(a: App, v: View, which: "undo" | "redo"): void {
  const typing = !!v.insert;
  if (typing) {
    // As a desktop editor's (DF-D15): what was typed so far becomes a step of its own, and the next keys a new one.
    v.sel = null;
    a.completion = null;
    a.signature = null;
    endSnippet(a);
    v.buf.endStep(E.offsetOf(a, v));
  }
  const at = which === "undo" ? v.buf.undo() : v.buf.redo();
  if (at !== null) for (const w of a.allViews()) if (w.buf === v.buf) w.layoutKey = "";
  if (typing) {
    if (at !== null) E.placeAt(a, v, at, true);
    const here = E.offsetOf(a, v);
    v.buf.beginStep(here);
    v.insertFrom = here;
  }
  if (at === null) return a.message("info", which === "undo" ? "nothing to undo" : "nothing to redo");
  if (!typing && v.source) E.placeAt(a, v, at);
  a.message(
    "info",
    v.buf.dirty ? (which === "undo" ? "undone" : "redone") : `${which === "undo" ? "undone" : "redone"} — as saved`,
  );
}

/** `:e!`, and `ctrl+f p shift+r`'s discard once asked: the file loaded again over unsaved changes, one `u` away. */
export function revert(a: App, buf: View["buf"]): Promise<void> | void {
  for (const w of a.allViews()) if (w.buf === buf) w.insert = false;
  // Out of insert so, a snippet being typed in it is over too (25.8).
  if (a.snippet?.view.buf === buf) endSnippet(a);
  // Read on a disk thread, a key's own (SD-T5): the keys after it wait for it.
  return a.reads.reload(buf, (there) => {
    if (!there) return a.message("warn", `${buf.key} is gone from disk`);
    for (const w of a.allViews()) if (w.buf === buf) w.layoutKey = "";
    a.message("info", `${a.displayName(buf)} reloaded from disk — u brings your changes back`);
  });
}

/** In READ an editing key does nothing to the text (KEY-D17): said, with the keys that type. */
function readTypesNothing(a: App): void {
  a.message("info", "READ types nothing — i, a or o types here");
}

/**
 * An editing command run from the palette (KEY-D10): it types, so it runs in EDIT, typing going on after it, its edits a
 * step of their own (`editingFor`). From READ, in either view, the window goes into EDIT first, at the cursor: a
 * selection made there carried in as typing selects it (`carrySelection`), for a command that acts on one; else let go
 * as typing starts.
 */
function sourceEdit(
  a: App,
  run: (v: View) => void | Promise<void>,
  { carry = false }: { carry?: boolean } = {},
): Promise<void> | void {
  return withView(a, (v) => {
    const why = E.cannotEdit(v);
    if (why) return a.message("warn", `${why} — not editing`);
    // Carried, or its switch refused and said: not tried again.
    const carried = carry ? carrySelection(a, v) : null;
    if (carried === false || !E.editingFor(a, v)) return;
    return run(v);
  });
}

/**
 * An editing command that acts on a selection made while typing (KEY-D10): from a selection in READ (the palette's
 * `'<,'>`), on that text, selected in EDIT as typing selects it. The others act at the cursor.
 */
function selectionEdit(a: App, run: (v: View) => void | Promise<void>): Promise<void> | void {
  return sourceEdit(a, run, { carry: true });
}

/** The character after the cursor, on its line; null at its end. */
function charAfter(a: App, v: View): { from: number; to: number } | null {
  const at = E.offsetOf(a, v);
  return at < E.lineEnd(v, at) ? { from: at, to: E.nextBoundary(v.buf.source, at) } : null;
}

/** J: `n` lines into one from `first` (the cursor's), each break and the next line's indentation becoming a space.
 *  False, nothing done, from the last line. */
function joinLines(a: App, v: View, n: number, first = E.lineOf(v, E.offsetOf(a, v))): boolean {
  const buf = v.buf;
  const lines = buf.lineStarts().length - (buf.source.endsWith("\n") ? 1 : 0);
  if (first >= lines) return false;
  buf.beginStep(E.offsetOf(a, v));
  let at = 0;
  for (let k = 1; k < n && first < lines - (k - 1); k++) {
    const end = (buf.lineStarts()[first - 1] ?? 0) + E.lineText(v, first).length;
    const next = buf.lineStarts()[first];
    if (next === undefined) break;
    const lead = /^\s*/.exec(E.lineText(v, first + 1))![0].length;
    // No space after one already, into an empty line, before an empty one, or before a closing ) (vim).
    const here = E.lineText(v, first);
    const after = E.lineText(v, first + 1).trimStart();
    const sep = here.endsWith(" ") || !here.trim() || !after || after.startsWith(")") ? "" : " ";
    buf.edit(end, next + lead - end, sep);
    at = end;
  }
  buf.endStep(at);
  E.placeAt(a, v, at);
  return true;
}
