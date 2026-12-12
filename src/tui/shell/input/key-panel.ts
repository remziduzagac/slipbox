// A which-key panel open (PNL-T1; design: blueprint/workstreams/key-panels/design.md § How a panel behaves): a which-key
// popup that stays open as a mode, its tree's keys running its entries until `escape`. Input hands it each key while it's
// open, after a key awaited as a character and the jump labels; its trees are data
// (src/core/application/commands/panels.ts), the user's remapping merged in by Settings.

import { type PanelDef, type PanelRow, PANELS, rowAt, TEST_PANEL } from "../../../core/application/commands/panels.ts";
import type { App } from "../../app/runtime/app.ts";
import { afterPaste } from "../../documents/editing/completion.ts";
import { carrySelection } from "../../documents/editing/carry.ts";
import {
  cannotEdit,
  deleteTypedSelection,
  editingFor,
  insertText,
  offsetOf,
  startInsert,
  stopInsert,
} from "../../documents/editing/editing.ts";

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

  /** Opens a panel, or switches to it from the one open, keeping the cursors and the selection (PNL-D5). */
  open(def: PanelDef): void {
    const switching = !!this.def;
    Object.assign(this, { def, level: [], count: "", shown: true, under: null });
    this.app.vim.count = "";
    this.window();
    if (!switching) this.from = this.app.view?.insert ? "edit" : "read";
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
    const row = this.find(key) ?? this.rows(def).find((r) => r.run && r.also?.includes(key));
    if (row?.group) {
      this.level = row.path.split(" ");
      this.shown = true;
      return;
    }
    if (row) return this.run(row);
    const other = this.panels.find((p) => p.chord === key);
    if (other) return this.open(other);
    this.count = "";
    this.app.message("info", `${def.name.toLowerCase()} panel open: escape leaves`);
  }

  /** A paste while it's open (PNL-D18): SELECT's pastes over the selection as its `v` does, then leaves; the others'
   *  is ignored, with the panel's line. */
  paste(text: string): void {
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
    if (from === "read" && v.insert) stopInsert(this.app, v);
    else if (from === "edit" && !v.insert) startInsert(this.app, v, (w) => offsetOf(this.app, w));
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
        return { key, label: cmd?.title ?? r.run!, desc: cmd?.description ?? "", group: false, spec: r.run! };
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
    // A list that waits for a read (the notes, off the screen's thread) opens when it's done: the panel waits for it,
    // so it leaves as for one opened at once; `esc` meanwhile gives the read up and keeps it.
    const settled = async () => app.reads.busy && (await app.reads.settled());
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
      if (app.overlay.kind === "list" && group?.stays) this.under = { overlay: app.overlay, level: [...this.level] };
      else this.leave(false);
      return;
    }
    if (row.leaves || app.region !== "content") return this.leave(false);
    while (this.level.length && !rowAt(this.rows(this.def), this.level.join(" "))?.stays) this.level.pop();
  }
}
