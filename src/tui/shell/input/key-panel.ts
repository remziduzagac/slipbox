// A which-key panel open (PNL-T1; design: blueprint/workstreams/key-panels/design.md § How a panel behaves): a which-key
// popup that stays open as a mode, its tree's keys running its entries until `escape`. Input hands it each key while it's
// open, after a key awaited as a character and the jump labels; its trees are data
// (src/core/application/commands/panels.ts), the user's remapping merged in by Settings.

import {
  FIND_PANEL,
  type PanelDef,
  type PanelRow,
  PANELS,
  rowAt,
  SELECT_PANEL,
  TEST_PANEL,
} from "../../../core/application/commands/panels.ts";
import { canonKey } from "../../../core/application/commands/registry.ts";
import type { App } from "../../app/runtime/app.ts";
import { afterPaste } from "../../documents/editing/completion.ts";
import { carrySelection } from "../../documents/editing/carry.ts";
import { editable } from "../../documents/editing/editable.ts";
import {
  cannotEdit,
  deleteTypedSelection,
  editingFor,
  insertText,
  offsetAtPos,
  offsetOf,
  selectTyped,
  startInsert,
  stopInsert,
  typedSelection,
  typingOwns,
} from "../../documents/editing/editing.ts";
import { selectInRead } from "../../documents/editing/objects.ts";
import { several } from "../../documents/editing/cursors.ts";
import { pasteAtEach, typeKey } from "../../documents/editing/cursor-keys.ts";
import { keyChar } from "./keys/decoding.ts";

/** Floating windows that only show something: a panel closes one and acts on the note beneath (PNL-D7). */
const READ_ONLY_POPUPS = new Set(["hover", "problem", "peek"]);

/** An entry of the popup's list: `mergeSameAction`'s shape. */
export interface PanelEntry {
  key: string;
  label: string;
  desc: string;
  group: boolean;
  spec: string | null;
}

/** The parent path of a row's: `g` for `g h`, `""` for `g`. */
const parentOf = (path: string) => path.split(" ").slice(0, -1).join(" ");

/** A shifted mark as the character it types (`shift+9` is `(`), as the trees name it; any other key as it is. */
const asTyped = (key: string) => {
  const ch = /^shift\+[^a-z]$/.test(key) ? keyChar(key) : null;
  return ch && ch.length === 1 ? ch : key;
};

/** The word moves a Mac's terminal sends for option+← / option+→ (meta-b, meta-f): selecting, it sends them as
 *  alt+shift+arrows, which select by words. */
const EXTEND_AS: Record<string, string> = { "alt+b": "alt+shift+left", "alt+f": "alt+shift+right" };

export class KeyPanel {
  constructor(private readonly app: App) {}

  /** The panel open, or null. */
  def: PanelDef | null = null;
  /** The subgroup you're in, as its path's keys; empty at the top (PNL-D4). */
  level: string[] = [];
  /** Digits typed before an entry (PNL-D5): the chip shows them as typed. */
  count = "";
  /** The list showing: it shrinks to the chip after the first action, and `?` shows it again (PNL-D6). */
  shown = true;
  /** The mode it was opened from, which `escape` goes back to (PNL-D18): the first panel's, after a switch. */
  private from: "read" | "edit" = "read";
  /** A list opened while in a subgroup that stays (PNL-D6): the panel waits under it, back at that level when it
   *  closes by a pick. */
  private under: { overlay: object; level: string[] } | null = null;

  /** The panels a chord reaches, the test panel among them while `SLIPBOX_TEST_PANEL` is set. */
  get panels(): readonly PanelDef[] {
    return process.env.SLIPBOX_TEST_PANEL ? [...PANELS, TEST_PANEL] : PANELS;
  }

  /** A panel's tree, the user's `[keys.<id>]` merged in (`Settings`). */
  rows(def: PanelDef): readonly PanelRow[] {
    return this.app.settings.panelRows.get(def.id) ?? def.rows;
  }

  /** Open, with its keys its own: not waiting under a list. A list it waited under closed by a pick: back at the
   *  subgroup; something else open in its place (a prompt), it's gone. */
  get active(): boolean {
    const u = this.under;
    if (u && this.app.overlay !== u.overlay) {
      this.under = null;
      if (this.app.overlay) this.leave(false);
      else this.level = u.level;
    }
    return !!this.def && !this.under;
  }

  /** Opens a panel, or switches to it from the one open, keeping the cursors and the selection (PNL-D5): from FIND to
   *  SELECT, the match you're on is the selection. */
  open(def: PanelDef): void {
    const was = this.def;
    Object.assign(this, { def, level: [], count: "", shown: true, under: null });
    this.window();
    if (!was) this.from = this.app.view?.insert ? "edit" : "read";
    if (was === FIND_PANEL && def === SELECT_PANEL) this.takeMatch();
  }

  /** The test panel's chord (`f9`), only while `SLIPBOX_TEST_PANEL` is set: the terminal check's way in, no user's. */
  testChord(key: string): boolean {
    if (!process.env.SLIPBOX_TEST_PANEL || key !== TEST_PANEL.chord) return false;
    this.open(TEST_PANEL);
    return true;
  }

  /**
   * A key while it's open (design.md § MODIFIED § Modes and dispatch): `escape` leaves; a digit is a count; `?` the list;
   * `backspace` a digit, else up a level; undo and redo; the tree at the level you're in, then each level above; an
   * entry's direct key; another panel's chord switches; any other key is said and does nothing.
   */
  async key(key: string): Promise<void> {
    const def = this.def!;
    if (key === "escape" || key === "ctrl+[") return this.leave(true);
    if (/^[0-9]$/.test(key)) {
      this.count += key;
      return;
    }
    if (key === "?") {
      this.shown = !this.shown;
      return;
    }
    if (key === "backspace") {
      if (this.count) this.count = this.count.slice(0, -1);
      else this.level.pop();
      return;
    }
    if (key === "ctrl+z" || key === "ctrl+y") {
      this.count = "";
      this.shown = false; // an action like any: the list shrinks (PNL-D6)
      this.window();
      return void (await this.app.run(key === "ctrl+z" ? "edit.undo" : "edit.redo"));
    }
    const row = this.find(asTyped(key)) ?? this.direct(key);
    if (row?.group) {
      this.level = row.path.split(" ");
      this.shown = true;
      return;
    }
    if (row) return this.run(row);
    if (key === def.chord && def.again) {
      const again = rowAt(this.rows(def), def.again);
      if (again) return this.run(again);
    }
    if (def.extends && (await this.extend(key))) return;
    const other = this.panels.find((p) => p.chord === key);
    if (other) return this.open(other);
    this.count = "";
    this.app.message("info", `${def.name.toLowerCase()} panel open: escape leaves`);
  }

  /** A paste while it's open (PNL-D18): SELECT's pastes over the selection as its `v` does, then leaves; the others'
   *  is ignored, with the panel's line. */
  async paste(text: string): Promise<void> {
    const def = this.def!;
    const app = this.app;
    if (def.paste !== "paste") return app.message("info", `${def.name.toLowerCase()} panel open: escape leaves`);
    this.window();
    const v = app.view;
    if (!v) return this.leave(false);
    const why = cannotEdit(v);
    if (why) return app.message("warn", why);
    // A selection made in READ goes into EDIT selected (KEY-D10); else typing starts at the cursor.
    if (carrySelection(app, v) === false || !editingFor(app, v)) return;
    // Its lines one at each of several cursors (PNL-T4).
    if (several(v)) return void (await pasteAtEach(app, v, text), this.leave(false));
    deleteTypedSelection(app, v);
    insertText(app, v, text.replace(/\r\n?/g, "\n").replaceAll("\n", v.buf.eol));
    afterPaste(app);
    this.leave(false);
  }

  /** After a key in a list it waits under: `escape` closing it leaves the panel too (PNL-D6). */
  afterOverlayKey(key: string): void {
    if (this.under && key === "escape" && this.app.overlay !== this.under.overlay) this.leave(true);
  }

  /** Closes it: on `escape`, back to the mode it was opened from (PNL-D18); an entry closing it leaves the mode as the
   *  entry left it (a copy in READ, a paste in EDIT). */
  leave(escape: boolean): void {
    const from = this.from;
    Object.assign(this, { def: null, level: [], count: "", shown: true, under: null });
    const v = this.app.region === "content" ? this.app.view : null;
    if (!escape || !v) return;
    if (from === "read" && v.insert) {
      // An edit carried the selection into EDIT (PNL-D21): back in READ, it stays selected until the next escape.
      const r = typedSelection(this.app, v);
      stopInsert(this.app, v);
      if (r && r[1] > r[0]) selectInRead(this.app, v, r[0], r[1], false);
    } else if (from === "edit" && !v.insert) startInsert(this.app, v, (w) => offsetOf(this.app, w));
  }

  /** The popup's list: the level you're in (the levels above work too, as its hint says). */
  entries(): PanelEntry[] {
    const prefix = this.level.join(" ");
    return this.rows(this.def!)
      .filter((r) => parentOf(r.path) === prefix)
      .map((r) => {
        const key = r.path.split(" ").at(-1)!;
        if (r.group) return { key, label: `+${r.group}`, desc: "", group: true, spec: null };
        const cmd = this.app.registry.get(r.run!.split(" ")[0]!);
        return {
          key,
          label: r.label ?? cmd?.title ?? r.run!,
          desc: cmd?.description ?? "",
          group: false,
          spec: r.run!,
        };
      });
  }

  /** The popup's title: the chord, the level's keys and its name (`ctrl+f › g › go to`). */
  title(shown: (key: string) => string): string {
    const def = this.def!;
    const name = this.level.length ? rowAt(this.rows(def), this.level.join(" "))?.group : def.title;
    return ` ${[def.chord, ...this.level].map(shown).join(" › ")} › ${name ?? ""} `;
  }

  /** The popup's hint: in a subgroup, that the levels above still work. */
  hint(): string {
    return `${this.level.length ? "top keys work · backspace up · " : ""}esc leaves · ? list`;
  }

  /** A command's keys in the panels (help, `?`): the chord and the entry's path, `ctrl+f g h`. */
  keysFor(command: string): string[] {
    return this.panels.flatMap((p) => this.rows(p).flatMap((r) => (r.run === command ? [`${p.chord} ${r.path}`] : [])));
  }

  /** An entry by its direct key (PNL-D3): one of its "also" keys; else a chord the keymap binds to its command, the
   *  keyboard's own among them (`ctrl+a` selecting all with a PC's, PNL-D9). */
  private direct(key: string): PanelRow | undefined {
    const rows = this.rows(this.def!);
    const also = rows.find((r) => r.run && r.also?.includes(key));
    if (also || !/(^|\+)(ctrl|alt|cmd)\+/.test(key)) return also;
    const spec = this.app.keymap.lookup(key);
    return spec ? rows.find((r) => r.run === spec) : undefined;
  }

  /**
   * A move in SELECT (PNL-D9): it extends the selection from its anchor, at the cursor; `shift` + a move as well. The
   * key's `shift` form is run as the mode runs it: typing's own while typing, else the keymap's `cursor.… extend`. False
   * for a key that isn't a move that selects.
   */
  private async extend(key: string): Promise<boolean> {
    const app = this.app;
    const v = app.region === "content" ? app.view : null;
    if (!v) return false;
    const shifted = EXTEND_AS[key] ?? (/(^|\+)shift\+/.test(key) ? key : canonKey(`shift+${key}`));
    const spec = app.keymap.lookup(shifted);
    if (!spec?.startsWith("cursor.") || !spec.endsWith(" extend")) return false;
    // A count before a move repeats it, as an entry's (PNL-D5): `ctrl+l 3 down` selects three rows on.
    const times = Math.min(Number(this.count) || 1, 10000);
    this.count = "";
    this.shown = false;
    for (let i = 0; i < times; i++)
      if (v.insert && typingOwns(shifted, app.settings.keyboard)) await typeKey(app, v, shifted);
      else await app.run(spec);
    return true;
  }

  /** From FIND to SELECT (PNL-D5): the match the cursor is on selected, as the view and mode select it. */
  private takeMatch(): void {
    const app = this.app;
    const v = app.view;
    const f = v?.find;
    const m = f && !f.pending ? f.matches[f.current] : undefined;
    if (!v || !m || v.cur.row !== m.row || v.cur.col < m.col || v.cur.col >= m.col + Math.max(1, m.len)) return;
    const end = { row: m.row, col: m.col + Math.max(1, m.len) - 1 };
    if (v.insert)
      return selectTyped(
        app,
        v,
        offsetAtPos(app, v, { row: m.row, col: m.col }),
        offsetAtPos(app, v, { ...end, col: end.col + 1 }),
      );
    app.views.select(v, { row: m.row, col: m.col }, false);
    app.moveCursor(v, end, { extend: true });
    if (editable(v)) v.visual = "char";
  }

  /** An entry at the level you're in, then at each level above it (PNL-D4). */
  private find(key: string): PanelRow | undefined {
    const rows = this.rows(this.def!);
    for (let n = this.level.length; n >= 0; n--) {
      const row = rowAt(rows, [...this.level.slice(0, n), key].join(" "));
      if (row) return row;
    }
    return undefined;
  }

  /** The window a panel acts on (PNL-D7): the note's, focus moving there from a side pane; a read-only popup closed
   *  first. An editing floating window (the scratch, the properties) is the one acted on. */
  private window(): void {
    const f = this.app.floating;
    if (f && READ_ONLY_POPUPS.has(f.kind)) this.app.overlays.closeFloating();
    if (this.app.region !== "content") this.app.region = "content";
  }

  /**
   * Runs an entry: an editing one refused first on a file that can't be edited, with the reason (PNL-D7); a count
   * repeating it or given as its number (PNL-D5), else ignored. Then the panel stays; leaves after an entry that does,
   * or one that opened a box, a list or a prompt, or took the focus out of the view (PNL-D3) — a list opened in a
   * subgroup that stays comes back to it (PNL-D6); and a subgroup you pick from goes back up (PNL-D4).
   */
  private async run(row: PanelRow): Promise<void> {
    const app = this.app;
    const count = Number(this.count);
    this.count = "";
    this.window();
    const why = row.edits && app.view ? cannotEdit(app.view) : null;
    if (why) return app.message("warn", why);
    // From READ, SELECT's editing entries carry the selection into EDIT first, then act (PNL-D21).
    const v = app.view;
    if (row.edits && this.def?.carries && v && !v.insert && (carrySelection(app, v) === false || !editingFor(app, v)))
      return;
    // A list that waits for a read (the notes, off the screen's thread) opens when it's done: the panel waits for it,
    // so it leaves as for one opened at once; `esc` meanwhile gives the read up and keeps it.
    const settled = async () => app.reads.busy && (await app.reads.settled());
    const floating = app.floating;
    if (row.count === "number" && count) await app.run(`${row.run} ${count}`).then(settled);
    else
      for (let i = 0; i < (row.count === "repeat" && count ? Math.min(count, 10000) : 1); i++) {
        await app.run(row.run!);
        await settled();
        if (app.overlay || this.def === null) break;
      }
    this.shown = false;
    if (!this.def) return;
    if (app.overlay) {
      const group = rowAt(this.rows(this.def), this.level.join(" "));
      // A prompt you type into (the `:` line `t !` opens, a path asked for: its items come from what's typed) leaves the
      // panel, as a box does (design.md § Which-key panels); a list to pick from returns to a subgroup that stays.
      const prompt = app.overlay.kind === "list" && !!app.overlay.source;
      if (app.overlay.kind === "list" && group?.stays && !prompt)
        this.under = { overlay: app.overlay, level: [...this.level] };
      else this.leave(false);
      return;
    }
    // A popup it opened (what's under the cursor, the problem in full): from a subgroup that stays, the panel waits at
    // it, the next key closing the popup (PNL-D6); else it leaves, as for a box.
    // A floating window it opened to type in (the scratch, after adding to it): it leaves, as for a box.
    const opened = app.floating !== floating && !!app.floating;
    const popup = opened && READ_ONLY_POPUPS.has(app.floating!.kind);
    const stays = !!rowAt(this.rows(this.def), this.level.join(" "))?.stays;
    if (row.leaves || app.region !== "content" || (opened && !popup) || (popup && !stays)) return this.leave(false);
    while (this.level.length && !rowAt(this.rows(this.def), this.level.join(" "))?.stays) this.level.pop();
  }
}
