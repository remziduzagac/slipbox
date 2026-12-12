// Keys and pastes (docs/manual/keys.md): handled one at a time, in order, through typing's own keys in EDIT, else the
// focused pane's keys → visual mode's → the normal keymap; a sequence pending shows the which-key popup.

import {
  deleteTypedSelection,
  insertKey,
  insertText,
  offsetOf,
  restartStep,
  stopInsert,
  typingOwns,
} from "../../documents/editing/editing.ts";
import { countKey, PASTE, visualKey } from "./vim.ts";
import { pasteOutsideTyping } from "./paste.ts";
import { KeyPanel } from "./key-panel.ts";
import { escapeCursors, settleCursors, several } from "../../documents/editing/cursors.ts";
import { pasteAtEach, typeKey } from "../../documents/editing/cursor-keys.ts";
import type { Keymap } from "../../../core/application/commands/registry.ts";
import { afterSnippetKey, snippetKey } from "../../documents/editing/snippets.ts";
import { afterInsertKey, afterPaste, completionKey, openSuggestions } from "../../documents/editing/completion.ts";
import {
  EXPLORER_ACTION_INFO,
  HISTORY_ACTION_INFO,
  GIT_ACTION_INFO,
  PROBLEMS_ACTION_INFO,
  OUTLINE_ACTION_INFO,
  FOOTNOTE_ACTION_INFO,
  INFO_ACTION_INFO,
  RESIZE_ACTIONS,
  ctrlTwin,
  keyChar,
  prettyKey,
} from "./keys.ts";
import type { App, View } from "../../app/runtime/app.ts";
import { notBoundHelp } from "../../app/notifications/first-steps.ts";
import { PROBLEM_KEYMAP } from "../../documents/diagnostics/problems/at-cursor.ts";

/** The keys that quit while the vault is first read (SD-D9): `q`, `ctrl+c`, and `ctrl+q`, which always quits. */
const QUITS = new Set(["q", "ctrl+c", "ctrl+q"]);

/** Keys and pastes: dispatch, sequences, the which-key popup. */
export class Input {
  /** A which-key panel open (PNL-T1): its keys are its own, after a character awaited and the jump labels. */
  readonly panel: KeyPanel;
  constructor(readonly app: App) {
    this.panel = new KeyPanel(app);
  }

  private pendingTimer: ReturnType<typeof setTimeout> | null = null;
  /** The which-key popup is showing for `pending`. */
  whichKey = false;
  private whichKeyTimer: ReturnType<typeof setTimeout> | null = null;
  /** The view typed in as the last key left it, and where (`settleTyping`); null while nothing is typed in. */
  private typing: { view: View; at: number; version: number } | null = null;
  /** The key being handled is typing's own (a paste while typing too): what it does to the text is typing. */
  private ownKey = false;

  // -------------------------------------------------------------------------------------------
  // Input. Dispatch order (decision 3.11, KEY-D7, KEY-D17): a paste → overlay → a pane's filter → (a `cmd` key with
  // nothing of its own here taken as its `ctrl` twin, KEY-D11) → a character awaited (f, t; a surrounding mark while
  // typing) → jump labels (labels.ts) → in EDIT, typing's own keys (the completion popup's and a snippet's first; with no
  // sequence pending), a key typing doesn't own going on to resize mode, a pending sequence and the keymaps → in READ,
  // in either view: visual mode's text objects and counts, else a count before a move (vim.ts) → resize mode → pending
  // sequence → the focused pane's keys → visual mode's → the normal keymap. A which-key panel open (PNL-T1) takes every
  // key after the jump labels, and a paste. The which-key popup shows while a sequence is pending, and while a panel is
  // open.

  /**
   * Pasted text (bracketed paste): into the text in EDIT, into the open list's filter or prompt (first line only,
   * sanitized); in READ, in either view, nowhere.
   */
  paste(text: string): Promise<void> {
    // In turn with the keys, never between two of them.
    return this.handleKey(`${PASTE}${text}`);
  }

  private async pasteNow(text: string): Promise<void> {
    const o = this.app.overlay;
    const iv = this.app.view;
    // A which-key panel open: SELECT's paste, or the panel's line (PNL-D18).
    if (!o && this.panel.active) return this.panel.paste(text);
    if (!o && this.app.region === "content" && iv?.insert) {
      // Into the text, its line breaks the note's own (over a selection made while typing).
      this.ownKey = true;
      if (several(iv)) return pasteAtEach(this.app, iv, text); // its lines one at each cursor (PNL-T4)
      deleteTypedSelection(this.app, iv);
      insertText(this.app, iv, text.replace(/\r\n?/g, "\n").replaceAll("\n", iv.buf.eol));
      return afterPaste(this.app);
    }
    return pasteOutsideTyping(this.app, text);
  }

  /**
   * A key from the terminal. Keys are handled one at a time, in order: a key arriving while
   * another is still being handled (a fast typist, a paste, a command that awaits) waits its turn.
   * But `esc` while a key's read is out (SD-D4): taken at once, out of turn, it gives the read up. And `q` and `ctrl+c`
   * while the vault's first read is out, every key waiting for it (SD-D9): taken at once, they quit.
   */
  handleKey(key: string): Promise<void> {
    // When it arrived, not when its turn comes: a dialog that opens on its own drops what arrived as it opened.
    const arrived = this.app.now();
    this.app.lastInputAt = arrived;
    this.app.notifications.dropHint(); // the first steps' hint is gone at the first key (FR1)
    const at = ++this.keysSeen;
    if (key === "escape" && this.app.reads.giveUp()) return Promise.resolve();
    if (QUITS.has(key) && this.app.watch.builds.unbuilt) return Promise.resolve(this.app.saving.requestQuit());
    const start = () => {
      this.keysInFlight++;
      this.keyAt = at;
      return this.processKey(key, arrived, at).finally(() => this.keysInFlight--);
    };
    // Nothing in flight: start now (a click's key acts at once); else after the ones before it.
    this.keyQueue = this.keysInFlight === 0 ? start() : this.keyQueue.then(start);
    return this.keyQueue;
  }

  private keyQueue: Promise<void> = Promise.resolve();
  /** Keys taken so far: a question asked after a wait opens only if none came meanwhile (a report's gh). */
  keysSeen = 0;
  /** Which of them is being handled, or was last: "meanwhile" starts there, not at `keysSeen`, so a key that came
   *  while the one asking waited its turn counts too (sent at once, a fast typist). */
  keyAt = 0;
  private keysInFlight = 0;

  /** A key being handled, or waiting its turn (one waiting on a note's parse counts). */
  get busy(): boolean {
    return this.keysInFlight > 0;
  }

  /** Handle a key now, in its turn. `at`: when it arrived; `seen`: which key it is (`keysSeen`), dropped once its turn
   *  comes if a read it was typed for gave up. */
  async processKey(key: string, at = this.app.now(), seen?: number): Promise<void> {
    // A report waiting for its frame (`space r`): the keys after it are its (RPT-D2). Else no wait: a key acts at once.
    const report = this.app.report.waitForWindow();
    if (report) await report;
    // A big note still parsing (15.1): the key acts on it once it's there, not on its placeholder. A key's read
    // (SD-D4) the same: on the note it opens — or, given up or opening nothing, the key typed for it dropped.
    while (this.app.views.parses.size) await Promise.all(this.app.views.parses);
    if (this.app.reads.busy) await this.app.reads.settled();
    if (seen !== undefined && seen <= this.app.reads.droppedThrough) return;
    this.app.panels.fixRegion();
    this.settleTyping();
    settleCursors(this.app); // a click, or anything between keys, that moved the cursor leaves one (PNL-T4)
    this.ownKey = false;
    try {
      await this.dispatchKey(key, at);
    } catch (err) {
      this.app.message("error", (err as Error).message);
    }
    settleCursors(this.app);
    this.settleTyping(this.ownKey);
    this.app.saving.scheduleAutosave(); // the idle clock starts again at each key
    this.app.session.publishDirty();
    this.app.session.publishState();
    // A conflict that arrived while typing: its prompt now that typing stopped — not on the esc that
    // stopped it, since a second esc would dismiss it unread.
    if (!this.app.overlay && key !== "escape" && !this.app.allViews().some((v) => v.insert)) {
      const waiting = this.app.allViews().find((v) => v.buf.conflictWaiting)?.buf;
      if (waiting) {
        if (waiting.dirty && waiting.changedOnDisk()) this.app.saving.conflictPrompt(waiting);
        else waiting.conflictWaiting = false;
      }
    }
    // A root's trust, asked while something else was open or someone typed: now, the same way.
    if (key !== "escape") this.app.languages.askTrustNow();
    this.app.host.requestRender();
  }

  /** The keymaps consulted in the current state, in priority order, with how to run a hit. */
  private maps(): {
    map: Keymap;
    run: (spec: string) => Promise<void> | void;
    info?: Record<string, { title: string; desc: string }>;
  }[] {
    const out: {
      map: Keymap;
      run: (spec: string) => Promise<void> | void;
      info?: Record<string, { title: string; desc: string }>;
    }[] = [];
    // A pane's own actions carry their titles (which-key says "New note here", as help does).
    if (this.app.region === "sidebar" && this.app.panels.sidebarShown)
      out.push(
        // The git panel's own keys (GIT-D12); the history takes the explorer's, read its way.
        this.app.leftView === "git"
          ? { map: this.app.gitKeys, run: (a) => this.app.gitPanel.action(a), info: GIT_ACTION_INFO }
          : {
              map: this.app.explorerKeys,
              run: (a) => this.app.explorer.action(a),
              info: this.app.leftView === "history" ? HISTORY_ACTION_INFO : EXPLORER_ACTION_INFO,
            },
      );
    if (this.app.region === "problems" && this.app.problems.panel.shown)
      out.push({
        map: this.app.problemsKeys,
        run: (a) => this.app.problems.panelAction(a),
        info: PROBLEMS_ACTION_INFO,
      });
    if (this.app.region === "outline" && this.app.panels.outlineShown) {
      out.push(
        this.app.rightView === "footnotes"
          ? { map: this.app.footnoteKeys, run: (a) => this.app.footnotes.action(a), info: FOOTNOTE_ACTION_INFO }
          : this.app.rightView === "info"
            ? { map: this.app.infoKeys, run: (a) => this.app.info.action(a), info: INFO_ACTION_INFO }
            : { map: this.app.outlineKeys, run: (a) => this.app.outlineView.action(a), info: OUTLINE_ACTION_INFO },
      );
    }
    if (this.app.view?.visual) out.push({ map: this.app.visualKeys, run: (s) => this.app.run(s) });
    // A peek's own keys (VV-D7) over the note's: o goes there, t keeps it as a tab, z fills the screen.
    else if (this.app.region === "content" && this.app.floating?.kind === "peek")
      out.push({ map: this.app.peekKeys, run: (s) => this.app.run(s) });
    // A review's (GIT-D3) and the merge screen's (GIT-D5): y, x, c; o, t, b and the rest.
    else if (this.app.region === "content" && this.app.floating?.kind === "review")
      out.push({ map: this.app.reviewKeys, run: (s) => this.app.run(s) });
    else if (this.app.region === "content" && this.app.floating?.kind === "merge")
      out.push({ map: this.app.mergeKeys, run: (s) => this.app.run(s) });
    // A diff window's (GIT-D2): tab switches a note's between its blocks and its lines.
    else if (this.app.region === "content" && this.app.floating?.kind === "diff")
      out.push({ map: this.app.diffKeys, run: (s) => this.app.run(s) });
    // The problem window's (EG-D5): y copies, s adds to the scratch.
    else if (this.app.region === "content" && this.app.floating?.kind === "problem")
      out.push({ map: PROBLEM_KEYMAP, run: (s) => this.app.run(s) });
    out.push({ map: this.app.keymap, run: (s) => this.app.run(s) });
    return out;
  }

  /** A command's keys to name in a message: its own, then its path in a panel (`ctrl+f p c`, PNL-T2). */
  keysFor(command: string): string[] {
    return [...this.app.keymap.keysFor(command), ...this.panel.keysFor(command)];
  }

  /** which-key entries one level below the pending prefix, across the active keymaps. */
  whichKeyEntries(): { key: string; label: string; desc: string; group: boolean }[] {
    if (this.panel.active && !this.app.pending.length) return mergeSameAction(this.panel.entries());
    if (this.app.panels.resizeMode && !this.app.pending.length) {
      return mergeSameAction(
        this.app.resizeKeys.children("").map((c) => {
          const a = RESIZE_ACTIONS[c.spec ?? ""];
          return { key: c.key, label: a?.title ?? c.spec ?? "", desc: a?.desc ?? "", group: false, spec: c.spec };
        }),
      );
    }
    const prefix = this.app.pending.join(" ");
    const seen = new Map<string, { key: string; label: string; desc: string; group: boolean }>();
    const specs = new Map<string, string>();
    for (const { map, info } of this.maps()) {
      for (const c of map.children(prefix)) {
        if (seen.has(c.key)) continue;
        if (c.spec && !(c.group && !c.spec)) specs.set(c.key, c.spec);
        const full = prefix ? `${prefix} ${c.key}` : c.key;
        const group = c.group && !c.spec;
        if (group) {
          const g = this.app.groups.get(full);
          seen.set(c.key, { key: c.key, label: `+${g?.name ?? "more"}`, desc: g?.desc ?? "", group });
          continue;
        }
        const id = c.spec?.split(" ")[0] ?? "";
        const cmd = this.app.registry.get(id);
        const action = info?.[c.spec ?? ""];
        seen.set(c.key, {
          key: c.key,
          label: action?.title ?? cmd?.title ?? c.spec?.replace(/_/g, " ") ?? "",
          desc: action?.desc ?? cmd?.description ?? "",
          group,
        });
      }
    }
    return mergeSameAction([...seen.values()].map((e) => ({ ...e, spec: specs.get(e.key) ?? null })));
  }

  groupName(prefix: string[]): string {
    if (this.app.panels.resizeMode && !prefix.length) return "resize";
    const seq = prefix.join(" ");
    if (seq === this.app.leader) return "leader";
    return this.app.groups.get(seq)?.name ?? "";
  }

  /**
   * A top-level prefix's explanation (`z`, `[`, `]`, `g`…), for its popup's title (DF-D31): no popup above it lists
   * its group with it, as the leader's lists `+links`. Empty for any other.
   */
  groupExplanation(prefix: string[]): string {
    return prefix.length === 1 ? (this.app.groups.get(prefix[0]!)?.desc ?? "") : "";
  }

  clearPending(): void {
    this.app.pending = [];
    this.whichKey = false;
    if (this.pendingTimer) clearTimeout(this.pendingTimer);
    if (this.whichKeyTimer) clearTimeout(this.whichKeyTimer);
    this.pendingTimer = null;
    this.whichKeyTimer = null;
  }

  private startPending(key: string): void {
    this.app.pending.push(key);
    if (!this.app.config.input.which_key) return;
    if (this.app.pending[0] === this.app.leader) this.whichKey = true;
    else if (!this.whichKey && !this.whichKeyTimer) {
      this.whichKeyTimer = setTimeout(() => {
        this.whichKeyTimer = null;
        if (this.app.pending.length) {
          this.whichKey = true;
          this.app.host.requestRender();
        }
      }, this.app.config.input.which_key_delay_ms);
      (this.whichKeyTimer as { unref?: () => void }).unref?.();
    }
  }

  private async dispatchKey(key: string, at: number): Promise<void> {
    if (key.startsWith(PASTE)) return this.pasteNow(key.slice(PASTE.length));
    if (this.app.overlay) {
      await this.app.overlays.key(this.app.overlay, key, at);
      return this.panel.afterOverlayKey(key);
    }
    if (
      this.app.region === "sidebar" &&
      this.app.panels.sidebarShown &&
      this.app.sidebar.filtering &&
      !this.app.pending.length
    )
      return this.app.panels.filterKey(key);
    // The git panel's message box, typed in (GIT-D8).
    if (
      this.app.region === "sidebar" &&
      this.app.panels.sidebarShown &&
      this.app.leftView === "git" &&
      this.app.gitPanel.typing &&
      !this.app.pending.length
    )
      return this.app.gitPanel.messageKey(key);
    if (
      this.app.region === "outline" &&
      this.app.panels.outlineShown &&
      this.app.outline.filtering &&
      !this.app.pending.length
    )
      return this.app.panels.outlineFilterKey(key);
    if (
      this.app.region === "problems" &&
      this.app.problems.panel.shown &&
      this.app.problems.list().filtering &&
      !this.app.pending.length
    )
      return this.app.problems.filterKey(key);
    // A `cmd` key with nothing of its own here: its `ctrl` twin's (KEY-D11).
    key = this.twinned(key);
    const iv = this.app.view;
    // A command waiting for one character: f, t in READ; the surrounding marks picked while typing (KEY-D10), escape
    // cancelling, typing going on, and any other key cancelling and doing what it does (ctrl+s saves).
    if (this.app.region === "content" && this.app.vim.awaitChar) {
      const f = this.app.vim.awaitChar;
      this.app.vim.awaitChar = null;
      const ch = keyChar(key);
      if (ch !== null) return f(ch);
      if (!iv?.insert || key === "escape" || key === "ctrl+[") return;
    }
    // Jump labels showing (EG-D3): the key is the labels', in every view and mode — run from the palette while typing,
    // the lens's rows among them, a label isn't text.
    if (this.app.labels.shown) return this.app.labels.key(key);
    // A which-key panel open (PNL-T1): every key is its own, or said and ignored.
    if (this.panel.active) return this.panel.key(key);
    if (!this.app.pending.length && this.panel.testChord(key)) return;
    // Several cursors (PNL-T4): `escape` outside a panel leaves the first, where you started.
    const escape = key === "escape" || key === "ctrl+[";
    if (escape && this.app.region === "content" && iv && !this.app.pending.length && escapeCursors(this.app, iv))
      return;
    // Typing: keys are text, or typing's own (editing.ts); a key it doesn't own goes on to the keymaps (KEY-D7).
    if (this.app.region === "content" && iv?.insert) {
      if (this.typingTakes(key)) {
        this.ownKey = true;
        if (key === "ctrl+s") return void this.app.run("file.save");
        // Undo and redo as a desktop editor has them (DF-D15): typing goes on after them.
        if (key === "ctrl+z" || key === "ctrl+y")
          return void this.app.run(key === "ctrl+z" ? "edit.undo" : "edit.redo");
        // escape closes typing's undo step, whatever it ends (KEY-D26): the popup, the snippet's stops (here), the
        // selection, find's highlights or typing (insertKey).
        const escaping = key === "escape" || key === "ctrl+[";
        const from = escaping ? offsetOf(this.app, iv) : 0;
        const closed = () => void (escaping && iv.insert && restartStep(this.app, iv, from));
        // The completion popup's keys first (19.16): moving in it, accepting, closing (escape: the popup alone).
        if (completionKey(this.app, iv, key)) return closed();
        // None showing: the list that opens by itself, or the open files' words (25.5, KEY-D6).
        if (key === "ctrl+n" || key === "alt+/")
          return several(iv) // it would complete at one (PNL-D32)
            ? this.app.message("info", "no completion with several cursors: escape leaves one")
            : openSuggestions(this.app, iv);
        // A snippet's stops (25.8): tab and shift+tab between them, escape ending them; the first key at one replacing
        // its placeholder.
        if (snippetKey(this.app, iv, key)) return closed();
        // At each of several cursors (PNL-T4), no popup: it would complete at one.
        if (several(iv)) return typeKey(this.app, iv, key);
        await insertKey(this.app, iv, key);
        afterInsertKey(this.app, iv, key);
        return afterSnippetKey(this.app, iv);
      }
      // A key typing doesn't own, or the next key of a sequence begun while typing (KEY-D7): the keymaps', as in READ
      // (`ctrl+w h`, `ctrl+t n`, `ctrl+q`, the F-keys), with no count around it. What it does to typing is settled once
      // it has acted (`settleTyping`).
      return this.dispatchMapped(key);
    }
    // What a key after a count runs, by the keymaps in force: the same in every view (a floating window's own first).
    const binding = (k: string) => this.bindingOf(k);
    // READ, in either view (KEY-D22): visual mode's counts and text objects; else a count, digits before a move, which
    // runs that many times (KEY-D5).
    if (this.app.region === "content" && iv?.visual && !this.app.panels.resizeMode)
      return visualKey(this.app, iv, key, () => this.dispatchMapped(key), binding);
    const reading = this.app.region === "content" && iv && !this.app.panels.resizeMode;
    const counted = reading ? countKey(this.app, key, binding) : null;
    if (counted) return counted;
    await this.dispatchMapped(key);
    // A count read by the command (`4 g g`), or not used: gone once a command has run.
    if (reading && !this.app.pending.length && !this.app.vim.awaitChar) this.app.vim.count = "";
  }

  /**
   * A `cmd` key as its `ctrl` twin (KEY-D11, `ctrlTwin`) when it does nothing of its own here and the twin does: in
   * typing, resize mode, or the keymaps consulted (a pane's, visual mode's, the normal one), on its own or
   * after the sequence pending. `cmd+left` and every `cmd` key bound, by default or in the config, keep theirs. A key
   * awaited as a character and a jump label take neither.
   */
  private twinned(key: string): string {
    const twin = ctrlTwin(key);
    if (!twin) return key;
    const maps = this.maps();
    return !this.acts(key, maps) && this.acts(twin, maps) ? twin : key;
  }

  /** Whether a key does something here: typing's own while typing, resize mode's, or what the keymaps run or wait on
   *  (`resolve`, as `dispatchMapped` has it). */
  private acts(key: string, maps: ReturnType<Input["maps"]>): boolean {
    if (this.typingTakes(key)) return true;
    if (this.app.panels.resizeMode && !this.app.pending.length && this.app.resizeKeys.lookup(key)) return true;
    const { hit, prefixAt } = this.resolve([...this.app.pending, key].join(" "), maps);
    return !!hit || prefixAt >= 0;
  }

  /** Whether typing takes a key as its own: typing, with no sequence pending, a key it owns (KEY-D7). */
  private typingTakes(key: string): boolean {
    const typing = this.app.region === "content" && !!this.app.view?.insert && !this.app.pending.length;
    return typing && typingOwns(key, this.app.settings.keyboard);
  }

  /**
   * What the keymaps do with a sequence: the binding they run, and the first keymap it's a prefix in. Only keymaps at or
   * above the one holding the binding may turn the key into a prefix: visual mode's `y` must not wait for the normal
   * keymap's `y y`; and a prefix in a keymap above the binding's is that keymap's own: the explorer's `n n` isn't the
   * note's `n` (find next) after a pause.
   */
  private resolve(seq: string, maps: ReturnType<Input["maps"]>) {
    const at = maps.findIndex((m) => m.map.lookup(seq) !== undefined);
    const prefixAt = maps.slice(0, at >= 0 ? at + 1 : maps.length).findIndex((m) => m.map.isPrefix(seq));
    const hit =
      at >= 0 && !(prefixAt >= 0 && prefixAt < at) ? { ...maps[at]!, spec: maps[at]!.map.lookup(seq) } : undefined;
    return { hit, prefixAt };
  }

  /**
   * Typing after a key has acted, and before the next (KEY-D7): whatever moved it — the key, a palette's command run as
   * it closes, a binding run once its pause passed, a reply that jumped, a click. Typing ends in a view the focus left
   * (another window, a tab, a side pane, the floating editor) or that closed: back to READ (KEY-D19), the lens closing.
   * In the view typed in, a cursor moved or text changed by anything but typing's own keys (`own`) is a move: typing's
   * undo step closes (KEY-D26), the insert starts again there, so `ctrl+u` stops at it, and the popup and a snippet's
   * stops go as a move takes them. Resize mode, which a window key starts, ends at once: its keys are typing's. An
   * overlay open (the palette, find) waits: typing goes on when it closes.
   */
  private settleTyping(own = false): void {
    const app = this.app;
    if (app.overlay) return;
    const was = this.typing;
    const focused = app.region === "content" ? app.view : null;
    for (const v of new Set([...app.allViews(), ...(was ? [was.view] : [])]))
      if (v.insert && v !== focused) stopInsert(app, v);
    this.typing = null;
    const v = focused?.insert ? focused : null;
    if (!v) return;
    if (app.panels.resizeMode) app.panels.resizeMode = false;
    const at = offsetOf(app, v);
    const moved = !own && was?.view === v && (at !== was.at || v.buf.version !== was.version);
    if (moved) v.buf.endStep(was.at);
    // A command that closed typing's undo step (its `endStep`, or `App.run`'s): typing goes on in a step again, as after
    // `ctrl+z`.
    v.buf.beginStep(at);
    if (moved) {
      v.insertFrom = at;
      afterInsertKey(app, v, "");
      afterSnippetKey(app, v);
    }
    this.typing = { view: v, at, version: v.buf.version };
  }

  /** What `key` alone runs: the first keymap in force that binds it (a floating window's over the note's). */
  private bindingOf(key: string): string | null | undefined {
    for (const m of this.maps()) {
      const spec = m.map.lookup(key);
      if (spec !== undefined) return spec;
    }
    return undefined;
  }

  /** A key through the keymaps: resize mode's, then pending sequences, then the bindings. */
  private async dispatchMapped(key: string): Promise<void> {
    if (this.app.panels.resizeMode && !this.app.pending.length) {
      const action = this.app.resizeKeys.lookup(key);
      if (action) return this.app.panels.resizeAction(action);
      // Any other key leaves resize mode and does what it normally does.
      this.app.panels.resizeMode = false;
    }
    if (this.pendingTimer) {
      clearTimeout(this.pendingTimer);
      this.pendingTimer = null;
    }
    if (this.app.pending.length && key === "escape") return this.clearPending();
    if (this.app.pending.length && key === "backspace") {
      this.app.pending.pop();
      if (!this.app.pending.length) this.clearPending();
      return;
    }
    const seq = [...this.app.pending, key].join(" ");
    const { hit, prefixAt } = this.resolve(seq, this.maps());
    if (prefixAt >= 0) {
      this.startPending(key);
      if (hit) {
        // Both a binding and a prefix: run it unless another key follows promptly.
        this.pendingTimer = setTimeout(() => {
          this.pendingTimer = null;
          this.clearPending();
          void Promise.resolve(hit.run(hit.spec!)).then(() => {
            this.settleTyping();
            this.app.host.requestRender();
          });
        }, this.app.config.input.which_key_delay_ms);
      }
      return;
    }
    this.clearPending();
    if (hit) return hit.run(hit.spec!);
    if (key !== "escape")
      this.app.message("info", `${prettyKey(seq, this.app.leader)} is not bound — ${notBoundHelp(this.app)}`);
  }
}

// ---------------------------------------------------------------------------------------------

/** Keys that run the same action share one which-key entry: `h left → Narrower`. */
export function mergeSameAction(
  entries: { key: string; label: string; desc: string; group: boolean; spec: string | null }[],
): { key: string; label: string; desc: string; group: boolean }[] {
  const out: { key: string; label: string; desc: string; group: boolean; spec: string | null }[] = [];
  for (const e of entries.sort((a, b) => Number(b.group) - Number(a.group) || a.key.localeCompare(b.key))) {
    const same = !e.group && e.spec ? out.find((o) => !o.group && o.spec === e.spec) : undefined;
    if (same) same.key = `${same.key} ${e.key}`;
    else out.push({ ...e });
  }
  // Within an entry, letters before named keys (`j down`, `q enter escape`); entries by first key.
  const order = (a: string, b: string) => a.length - b.length || a.localeCompare(b);
  for (const o of out) o.key = o.key.split(" ").sort(order).join(" ");
  out.sort((a, b) => Number(b.group) - Number(a.group) || order(a.key.split(" ")[0]!, b.key.split(" ")[0]!));
  return out.map(({ spec: _, ...rest }) => rest);
}
