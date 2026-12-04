// Completion while typing (plan 19.16): a code file's language server offers what can go at the
// cursor — at once after one of its trigger characters (`.`), else once a word is begun, after a
// pause — narrowed as typing goes on, asked again only when the server said its list was partial.
// And signature help after `(` and `,`. A popup under the cursor; the keys are vim's and blink's.
// In a note, a link's target is slipbox's own to complete (20.13): the files it could reach, by
// their path as shown (21.9) and their full path; the one picked written as the root's convention writes it
// (21.5) — a markdown link's path as its path and extension say, a wikilink's (`[[`) by name or path.
// ctrl+n / alt+/ with no popup open the list that opens by itself there, or else a word from the open files' words,
// no server asked (25.5, KEY-D6); where a server answers them with nothing, the open files' words.

import { pathToFileURL } from "node:url";
import type { CompletionItem, CompletionList, SignatureHelp, TextEdit } from "vscode-languageserver-protocol";
import { conventionOf, type LinkStyle } from "../../../core/workspace/links/convention.ts";
import { linkDestination } from "../../../core/workspace/links/write-link.ts";
import type { App, View } from "../../app/runtime/app.ts";
import { offsetOf, placeAt, prevBoundary } from "./editing.ts";
import { keyChar } from "../../shell/input/keys.ts";
import { RANKED, rank } from "../../shell/overlays/match.ts";
import { PASTE } from "../../shell/input/vim.ts";
import { startSnippet } from "./snippets.ts";
import { expandSnippet } from "../../../core/documents/editing/snippet.ts";

import type { CompletionState } from "./completion/contracts.ts";
import { WORD, wordStart, linkTargetStart, wikiTargetStart, snippetContext } from "./completion/context.ts";
import { linkItems, inOrder } from "./completion/items.ts";
export type { CompletionState, SignatureState } from "./completion/contracts.ts";
export { wordStart, linkTargetStart, wikiTargetStart } from "./completion/context.ts";

/** A key in insert mode while the popup shows: true when it's the popup's — moving, accepting, closing. */
export function completionKey(app: App, view: View, key: string): boolean {
  const c = app.completion;
  if (!c || c.view !== view || !c.shown.length) return false;
  switch (key) {
    // The arrows, and ctrl+n / alt+/ on to the next, back to the first after the last (KEY-D6).
    case "ctrl+n":
    case "alt+/":
    case "down":
      c.selected = (c.selected + 1) % c.shown.length;
      return true;
    case "up":
      c.selected = (c.selected - 1 + c.shown.length) % c.shown.length;
      return true;
    case "tab":
    case "enter":
      accept(app, c);
      return true;
    case "ctrl+e":
      app.completion = null;
      return true;
    case "escape":
      // Closes it, and insert too, as vim's escape does.
      app.completion = null;
      app.signature = null;
      return false;
  }
  return false;
}

let timer: ReturnType<typeof setTimeout> | null = null;
/** Each ask's number: an answer to an older one than the last is dropped. */
let asked = 0;
/** ctrl+n / alt+/'s ask under way: its number, and the word it was made for. */
let keysAsk: { mine: number; view: View; from: number } | null = null;
/** Each signature help ask's number, likewise — and `)` closing it drops the answer on its way. An answer for an
 *  older text stands (the server's for the text at the `(`, the argument typed since): only the last ask's counts. */
let signatureAsked = 0;

/** A server's ask waiting on a pause, or its answer on the way, dropped: what's shown stays. */
function dropAsk(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  asked++;
}

/** A word of the open files, to complete one with (25.5): two of a word's characters or more. */
const WORDS = /[\p{L}\p{N}_$]{2,}/gu;

/**
 * ctrl+n / alt+/ with no popup where no list opens by itself (25.5, KEY-D6), as vim's ctrl+n: the words of the open
 * files that start as the one before the cursor does — this file's first, from the cursor on and around from the top,
 * then the other open files', each named. The popup is completion's, its keys too; typing narrows it, and a character
 * no word has closes it.
 */
function completeWords(app: App, view: View): void {
  const src = view.buf.source;
  const at = offsetOf(app, view);
  const from = wordStart(src, at);
  const items: CompletionItem[] = [];
  const seen = new Set<string>();
  const add = (word: string, detail?: string) => {
    if (seen.has(word)) return;
    seen.add(word);
    items.push(detail ? { label: word, detail } : { label: word });
  };
  // Not the word the cursor is in: it's the one being completed.
  const here = [...src.matchAll(WORDS)].filter((m) => !(m.index <= from && m.index + m[0].length >= at));
  const after = here.filter((m) => m.index >= at);
  const before = here.filter((m) => m.index < at);
  for (const m of [...after, ...before]) add(m[0]);
  for (const b of app.buffers.values()) {
    if (b === view.buf) continue;
    const name = app.displayName(b);
    for (const m of b.source.matchAll(WORDS)) add(m[0], name);
  }
  const c: CompletionState = { view, from, items, shown: [], selected: 0, incomplete: false, words: true };
  app.completion = c;
  narrow(app, c);
  // Shown: a server's ask waiting on a pause, or its answer on the way, would put its own in their place. None: a
  // server's answer still to come is still welcome (ctrl+n's after its second's wait).
  if (app.completion) dropAsk();
  else
    app.message(
      "info",
      from < at ? `no word in the open files starts with ${src.slice(from, at)}` : "no words in the open files",
    );
}

/** After a key typed in insert mode: the popup narrowed, asked for or closed; signature help on `(` and `,`. */
export function afterInsertKey(app: App, view: View, key: string): void {
  // Words completed (25.5): narrowed while the word goes on, closed when it ends.
  const w = app.completion;
  if (w?.words) {
    const typed = keyChar(key);
    const going = key === "backspace" || (typed !== null && WORD.test(typed));
    if (w.view === view && view.insert && going && wordStart(view.buf.source, offsetOf(app, view)) === w.from)
      return narrow(app, w);
    app.completion = null;
  }
  // A link's target in a note (20.13): from just after `](` or `[[` (21.5), narrowed as it's typed.
  if (view.insert && view.buf.kind.group === "note") {
    if (linkList(app, view)) return;
    if (app.completion?.links) app.completion = null;
  }
  const s = app.languages.servers;
  if (!s?.isOpen(view.buf.abs) || !view.insert) {
    app.completion = null;
    app.signature = null;
    return;
  }
  const typed = keyChar(key);
  const at = offsetOf(app, view);
  const from = wordStart(view.buf.source, at);
  const t = app.languages.triggers(view.buf.abs);
  if (typed !== null && t.signature.includes(typed)) void signature(app, view);
  if (typed === ")") {
    signatureAsked++;
    app.signature = null;
  }
  if (typed !== null && t.completion.includes(typed)) return void ask(app, view, typed);
  const c = app.completion;
  if (key === "backspace" || (typed !== null && WORD.test(typed))) {
    if (from === at) {
      app.completion = null;
      return;
    }
    if (c && c.view === view && c.from === from && !c.incomplete) return narrow(app, c);
    // ctrl+n's ask under way for this word answers for what's typed since, or its words do: a pause's ask in its place
    // would close silently on nothing.
    if (keysAsk?.mine === asked && keysAsk.view === view && keysAsk.from === from) return;
    // A word begun: asked once typing pauses, not per key.
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      if (view.insert) void ask(app, view, null);
    }, 100);
    (timer as { unref?: () => void }).unref?.();
    return;
  }
  // Anything else typed — a space, an operator — ends the word, and the ask its pause was to make, or made (#37):
  // else a slow answer (signature help's, at `(`) lets the pause pass, and the popup opens after the `(`.
  dropAsk();
  app.completion = null;
}

/** A link's target list, where the cursor is in one in a note (20.13): made, or the same target's narrowed. False
 *  where the cursor is in none. */
function linkList(app: App, view: View): boolean {
  if (view.buf.kind.group !== "note") return false;
  const at = offsetOf(app, view);
  const md = linkTargetStart(view.buf.source, at);
  const wiki = md === null ? wikiTargetStart(view.buf.source, at) : null;
  const from = md ?? wiki;
  if (from === null) return false;
  const c = app.completion;
  // Slipbox's own list, server or not: an ask its first `[` (or `]`, `(`) made would put the server's in its place.
  dropAsk();
  const style: LinkStyle = md !== null ? "markdown" : "wiki";
  const start = view.buf.source.lastIndexOf("\n", from - 1) + 1;
  const before = view.buf.source.slice(start, from).trimStart();
  // The same target's list: on its line, what's before it unchanged but for the indent, as typing into it or an
  // indent leaves it. Another target, on this line or another, gets its own.
  const same = c?.lineStart === start && c.before === before;
  if (c?.links === style && c.view === view && same) {
    c.from = from;
    narrow(app, c);
    return true;
  }
  const made: CompletionState = {
    view,
    from,
    items: [],
    shown: [],
    selected: 0,
    incomplete: false,
    links: style,
    lineStart: start,
    before,
  };
  made.items = inOrder(linkItems(app, view, style, (others) => moreLinks(app, made, others)));
  app.completion = made;
  narrow(app, made);
  return true;
}

/**
 * ctrl+n / alt+/ while typing with no popup (KEY-D6): the list that opens by itself, opened now — a link's targets in
 * a note, the language server's in a file one serves, the open files' words where it offers nothing — else the open
 * files' words (25.5).
 */
export function openSuggestions(app: App, view: View): void {
  view.sel = null;
  if (linkList(app, view)) {
    if (!app.completion?.shown.length) app.message("info", "no file to link to starts so");
    return;
  }
  if (app.languages.servers?.isOpen(view.buf.abs)) return void ask(app, view, null, true);
  completeWords(app, view);
}

/**
 * A paste while typing: the popup closed and a pending ask dropped, as a word ended does, so the next `tab` or `enter`
 * never writes over what was pasted; the next key typed in a link's target makes its list again.
 */
export function afterPaste(app: App): void {
  dropAsk();
  app.completion = null;
}

/** How long ctrl+n / alt+/ wait for a server's answer before the open files' words (a request may take ten seconds). */
const KEYS_WAIT_MS = 1000;

/**
 * Asked of the file's servers: what goes at the cursor (`trigger`, the character that asked). `byKeys`: asked for with
 * ctrl+n / alt+/, where nothing offered (no answer, no items, none the word typed keeps) gives the open files' words in
 * its place, as VS Code falls back to its word list, and so does no answer within a second, the late one then dropped
 * where they opened (none for the word typed, its answer is still awaited, and the words not offered twice); an ask
 * that opened by itself waits for its answer, and closes on nothing, saying nothing.
 */
async function ask(app: App, view: View, trigger: string | null, byKeys = false): Promise<void> {
  const s = app.languages.servers!;
  // This ask stands for any waiting: a word's pause then a `.` asks once, for the `.`.
  if (timer) clearTimeout(timer);
  timer = null;
  const mine = ++asked;
  // The keys' ask stands while typing is in the word it was made for: not after `esc`, a move and typing again.
  const from = wordStart(view.buf.source, offsetOf(app, view));
  const stands = () =>
    view.insert &&
    app.view === view &&
    mine === asked &&
    (!byKeys || wordStart(view.buf.source, offsetOf(app, view)) === from);
  if (byKeys) keysAsk = { mine, view, from };
  app.languages.sync(view.buf);
  const params = {
    textDocument: { uri: pathToFileURL(view.buf.abs).href },
    position: app.languages.position(view),
    context: trigger ? { triggerKind: 2, triggerCharacter: trigger } : { triggerKind: 1 },
  };
  // The keys' ask waits a second: then the words, which drop the answer on its way where they open (it never replaces
  // them); where they don't, it's still awaited.
  let tried = false;
  const wait = byKeys
    ? setTimeout(() => {
        if (!stands()) return;
        tried = true;
        completeWords(app, view);
        app.host.requestRender();
      }, KEYS_WAIT_MS)
    : null;
  (wait as { unref?: () => void } | null)?.unref?.();
  const r = await s.request<CompletionItem[] | CompletionList>(
    view.buf.abs,
    "textDocument/completion",
    params,
    "completionProvider",
    "completion",
  );
  if (wait) clearTimeout(wait);
  if (keysAsk?.mine === mine) keysAsk = null;
  if (!stands()) return;
  const list = r ? (Array.isArray(r.result) ? { items: r.result, isIncomplete: false } : r.result) : null;
  app.completion = null;
  if (list?.items.length) {
    const at = offsetOf(app, view);
    app.completion = {
      view,
      from: wordStart(view.buf.source, at),
      items: list.items,
      shown: [],
      selected: 0,
      incomplete: list.isIncomplete,
    };
    narrow(app, app.completion);
  }
  if (!app.completion && byKeys && !tried) completeWords(app, view);
  app.host.requestRender();
}

/**
 * The items the word typed so far keeps, best first: by match, then the server's order. The open files' words (25.5)
 * by how they start — any case while it's typed in lower case, as find's smart case — in the order found.
 */
function narrow(app: App, c: CompletionState): void {
  const word = c.view.buf.source.slice(c.from, offsetOf(app, c.view));
  if (c.words) {
    const fold = !/\p{Lu}/u.test(word);
    const start = fold ? word.toLowerCase() : word;
    c.shown = c.items.filter((i) => i.label !== word && (fold ? i.label.toLowerCase() : i.label).startsWith(start));
    c.selected = 0;
    if (!c.shown.length) app.completion = null;
    return;
  }
  const key = (i: CompletionItem) => i.filterText ?? i.label;
  if (c.links) {
    // A word typed on from another matches only what that one did: each word is matched whole (3.16), and a capital
    // only makes it match as typed. So a key ranks only the matches of the longest word typed before that it types
    // on from, the last key's or, after a backspace, a shorter one's: none past a non-match, however many notes the
    // list holds. The list is in order since it was built.
    const steps = (c.steps ??= []);
    while (steps.length && !word.startsWith(steps.at(-1)!.typed)) steps.pop();
    const among = steps.at(-1)?.matched ?? c.items;
    const hits = word ? rank(word, among, key, Number.POSITIVE_INFINITY) : null;
    const kept = hits && new Set(hits.map((h) => h.item));
    if (kept && steps.at(-1)?.typed !== word) steps.push({ typed: word, matched: among.filter((i) => kept.has(i)) });
    c.shown = hits ? hits.slice(0, RANKED).map((h) => h.item) : c.items;
    c.selected = 0;
    // Kept while nothing matches, showing nothing, until its target ends: built again per key, it would read every
    // vault's index each time. A backspace back to a match shows it again.
    return;
  }
  const byServer = inOrder(c.items);
  c.shown = word ? rank(word, byServer, key).map((r) => r.item) : byServer;
  c.selected = 0;
  if (!c.shown.length) app.completion = null;
}

/** Other vaults' notes as a disk thread read them (SD-T9), in place of those offered so far, while the list `c` is open
 *  (SD-D5) — built only then: narrowed by what's typed, the item selected kept. Whether it was. */
function moreLinks(app: App, c: CompletionState, others: () => CompletionItem[]): boolean {
  if (app.completion !== c) return false;
  const was = c.shown[c.selected];
  c.items = inOrder([...c.items.filter((i) => !i.sortText?.startsWith("1")), ...others()]);
  c.steps = undefined;
  narrow(app, c);
  const at = was ? c.shown.findIndex((i) => i.filterText === was.filterText) : -1;
  if (at >= 0) c.selected = at;
  app.host.requestRender();
  return true;
}

/** The chosen item put in: its edit (from where it starts to the cursor), else its text over the word; then its other edits (an import). */
function accept(app: App, c: CompletionState): void {
  const item = c.shown[c.selected]!;
  const pointer = c.links ? (item.data as { pointerTo?: string; style?: LinkStyle } | undefined) : undefined;
  if (pointer?.pointerTo) return acceptPointer(app, c, pointer.pointerTo, pointer.style ?? "markdown");
  const view = c.view;
  const buf = view.buf;
  const at = offsetOf(app, view);
  const starts = buf.lineStarts();
  const offset = (p: { line: number; character: number }) => (starts[p.line] ?? buf.source.length) + p.character;
  const edit = item.textEdit;
  const from = edit ? offset("range" in edit ? edit.range.start : edit.insert.start) : c.from;
  const raw = edit ? edit.newText : (item.insertText ?? item.label);
  // A snippet (25.8): expanded, its stops to tab through.
  const snippet = item.insertTextFormat === 2 ? expandSnippet(raw, snippetContext(app, view, from)) : null;
  const text = snippet ? snippet.text : raw;
  const stops = snippet && snippet.stops.length > 1;
  // For `.`: the accept as the keys that make the same text — a backspace per character it
  // replaced, then the rest as a paste (a key of its own, insertRecord). Edits elsewhere (an
  // import added) can't be said in keys: then the change isn't repeated at all, never wrongly.
  const s = app.vim;
  if (s.inInsert && !s.replaying) {
    // Its stops typed into can't be said in keys either.
    if (item.additionalTextEdits?.length || from > at || stops) {
      s.inInsert = false;
      s.lastChange = null;
    } else {
      for (let k = at; k > from; k = prevBoundary(buf.source, k)) s.seq.push("backspace");
      s.seq.push(`${PASTE}${text}`);
    }
  }
  buf.edit(from, at - from, text);
  placeAt(app, view, from + text.length, true);
  // Followed before the other edits, which move its stops along.
  if (snippet) startSnippet(app, view, from, snippet);
  if (item.additionalTextEdits?.length) applyElsewhere(app, view, item.additionalTextEdits);
  app.completion = null;
}

/**
 * A pointer picked (21.7): written once its name is settled (`writeLinkAsked`) — a name different folders share asks
 * first, a private one is said (D74, D83). Asked, it's written when answered, if the note hasn't changed meanwhile,
 * and isn't repeated by `.`: the keys that answered weren't the note's.
 */
function acceptPointer(app: App, c: CompletionState, to: string, style: LinkStyle): void {
  const view = c.view;
  const at = offsetOf(app, view);
  const version = view.buf.version;
  app.completion = null;
  let now = true;
  app.linking.writeLinkAsked(view.buf.abs, to, (ends) => {
    if (view.buf.version !== version)
      return app.message("warn", "the note changed while you picked: complete the link again");
    const text = linkDestination(
      app.graph.texts.partially(() =>
        conventionOf(app.graph, app.config, app.settings.origins, style, app.settings.tool()),
      ),
      style,
      ends,
    );
    const s = app.vim;
    if (s.inInsert && !s.replaying) {
      if (now) {
        for (let k = at; k > c.from; k = prevBoundary(view.buf.source, k)) s.seq.push("backspace");
        s.seq.push(`${PASTE}${text}`);
      } else {
        s.inInsert = false;
        s.lastChange = null;
      }
    }
    view.buf.edit(c.from, at - c.from, text);
    placeAt(app, view, c.from + text.length, true);
  });
  now = false;
}

/** An item's other edits (an import at the top), the cursor kept on its text. */
function applyElsewhere(app: App, view: View, edits: TextEdit[]): void {
  const before = view.buf.source.length;
  const at = offsetOf(app, view);
  app.languages.applyWorkspaceEdit({ changes: { [pathToFileURL(view.buf.abs).href]: edits } });
  const starts = view.buf.lineStarts();
  // Edits above the cursor moved it on by what they added.
  const above = edits.filter((e) => (starts[e.range.start.line] ?? 0) + e.range.start.character <= at);
  if (above.length) placeAt(app, view, at + (view.buf.source.length - before), true);
}

/** The signature being typed, from the file's servers: its label, its active parameter marked. */
async function signature(app: App, view: View): Promise<void> {
  const s = app.languages.servers!;
  const mine = ++signatureAsked;
  app.languages.sync(view.buf);
  const r = await s.request<SignatureHelp>(
    view.buf.abs,
    "textDocument/signatureHelp",
    { textDocument: { uri: pathToFileURL(view.buf.abs).href }, position: app.languages.position(view) },
    "signatureHelpProvider",
    "signature-help",
  );
  if (mine !== signatureAsked) return;
  const help = r?.result;
  const sig = help?.signatures[help.activeSignature ?? 0];
  if (!sig || !view.insert) {
    app.signature = null;
    return app.host.requestRender();
  }
  const param = sig.parameters?.[sig.activeParameter ?? help!.activeParameter ?? 0];
  let active: [number, number] | null = null;
  if (param) {
    if (Array.isArray(param.label)) active = param.label as [number, number];
    else {
      const i = sig.label.indexOf(param.label);
      if (i >= 0) active = [i, i + param.label.length];
    }
  }
  app.signature = { view, label: sig.label, active };
  app.host.requestRender();
}
