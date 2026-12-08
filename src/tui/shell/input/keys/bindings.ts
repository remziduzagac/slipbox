// Reading movement and command bindings; window/tab additions retain their original ordered mutations.
import { overSsh } from "../../../../core/application/distribution/report.ts";

/** Movement commands: bound plain to move, and with `shift+` to extend. READ's are typing's moves that don't edit
 *  (KEY-D6); vim's letters went with its other keys (PNL-D12), their work in the panels. */
const MOVES: [id: string, keys: string[], extendKeys: string[]][] = [
  ["cursor.left", ["left"], ["shift+left"]],
  ["cursor.right", ["right"], ["shift+right"]],
  ["cursor.up", ["up"], ["shift+up"]],
  ["cursor.down", ["down"], ["shift+down"]],
  // alt+← / alt+→ by words, as macOS's option+arrows — and alt+b / alt+f, what its terminals send for them (meta-b
  // and meta-f, readline's word back and forward). ctrl+← / ctrl+→ are the row's ends, as while typing (KEY-D6). With
  // a Mac keyboard alt+→ stops at a word's end instead (PNL-D15, `defaultKeysFor`).
  ["cursor.word_prev", ["alt+left", "alt+b"], ["shift+alt+left"]],
  ["cursor.word_next", ["alt+right", "alt+f"], ["shift+alt+right"]],
  ["cursor.word_end", [], []],
  // macOS's cmd+← / cmd+→ to the line's start and end — and ctrl+a / ctrl+e, what its terminals send for them (the
  // shell's start and end of line); ctrl+← / ctrl+→ beside them, as a desktop editor's home and end (KEY-D6); cmd+↑ /
  // cmd+↓ to the top and bottom, where a terminal reports cmd, and ctrl+↑ / ctrl+↓ beside them.
  ["cursor.line_start", ["cmd+left", "ctrl+a", "ctrl+left"], ["shift+cmd+left", "shift+ctrl+a", "shift+ctrl+left"]],
  // home: the row's first non-blank character, then its start, as VS Code's (PNL-D8).
  ["cursor.home", ["home"], ["shift+home"]],
  [
    "cursor.line_end",
    ["end", "cmd+right", "ctrl+e", "ctrl+right"],
    ["shift+end", "shift+cmd+right", "shift+ctrl+e", "shift+ctrl+right"],
  ],
  ["cursor.first_nonblank", [], []],
  // alt+shift+home / end select to them too: Windows Terminal keeps ctrl+shift+home / end for its scrolling (KEY-D6).
  [
    "cursor.top",
    ["ctrl+home", "cmd+up", "ctrl+up"],
    ["shift+ctrl+home", "shift+alt+home", "shift+cmd+up", "shift+ctrl+up"],
  ],
  [
    "cursor.bottom",
    ["ctrl+end", "cmd+down", "ctrl+down"],
    ["shift+ctrl+end", "shift+alt+end", "shift+cmd+down", "shift+ctrl+down"],
  ],
  ["cursor.heading_prev", [], []],
  ["cursor.heading_next", [], []],
  ["cursor.paragraph_prev", ["alt+up"], ["shift+alt+up"]],
  ["cursor.paragraph_next", ["alt+down"], ["shift+alt+down"]],
  // Half a page: the alt+page keys, in every view (KEY-D6); ctrl+d and ctrl+u went with READ's vim keys (PNL-D12).
  ["cursor.half_down", ["alt+pagedown"], []],
  ["cursor.half_up", ["alt+pageup"], []],
  ["cursor.page_down", ["pagedown"], ["shift+pagedown"]],
  ["cursor.page_up", ["pageup"], ["shift+pageup"]],
  ["cursor.screen_top", [], []],
  ["cursor.screen_middle", [], []],
  ["cursor.screen_bottom", [], []],
  // The matching bracket (KEY-D6): `ctrl+\` and `ctrl+shift+\` as the desktop editors have it, by typing's rule
  // (PNL-D20).
  ["cursor.match_bracket", ["ctrl+\\", "ctrl+shift+\\"], []],
];

export const MOVE_COMMANDS = new Set(MOVES.map((m) => m[0]));

function movementBindings(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [id, keys, ext] of MOVES) {
    for (const k of keys) out[k] = id;
    for (const k of ext) out[k] = `${id} extend`;
  }
  return out;
}

export const DEFAULT_KEYS: Record<string, string> = {
  ...movementBindings(),
  // Selection and copy. Selecting is SELECT's (`ctrl+l`, PNL-D9), and `shift` with a move, in every view and mode.
  // Growing the selection by the text's structure, from the cursor's word (EG-D7, KEY-D5); `alt+i` back, `ctrl+l g` and
  // `ctrl+l shift+g` beside them (PNL-D9).
  "alt+o": "visual.grow",
  "alt+i": "visual.shrink",
  escape: "app.escape",
  // ctrl+c copies the selection, or with none the row (the line while editing), as while typing (KEY-D6); ctrl+l opens
  // SELECT, where `l` selects the row, then the next too (PNL-D9).
  "ctrl+c": "copy.selection",
  "ctrl+l": "panel.select",
  // Cut, paste and delete, as every editor has them beside ctrl+c (vim's ctrl+v and ctrl+x, block selection and a
  // number less, slipbox hasn't): SELECT's `x`, `v` and `d` (PNL-D9). While typing they're typing's own.
  "ctrl+x": "edit.cut",
  "ctrl+v": "edit.paste",
  delete: "edit.delete",
  // The link under the cursor followed, in RENDER · READ and SOURCE · READ (PNL-D20); stepping through links is
  // `ctrl+f g k`, tab and shift+tab typing's indent (KEY-D6).
  enter: "link.follow",
  // Links, history, finding, files and folders: the find-and-go panel's (`ctrl+f`, PNL-D8), their `space` chords gone
  // with it (PNL-D19); `ctrl+o` and `ctrl+shift+n` free (PNL-D2).
  // windows (focus and move are added below, for letters and arrows)
  "ctrl+w v": "window.split_side",
  "ctrl+w s": "window.split_stacked",
  "ctrl+w w": "window.other",
  "ctrl+w x": "window.swap",
  "ctrl+w q": "window.close",
  "ctrl+w f": "link.follow_split",
  "ctrl+w o": "window.only",
  "leader w v": "window.split_side",
  "leader w s": "window.split_stacked",
  "leader w w": "window.other",
  "leader w x": "window.swap",
  "leader w q": "window.close",
  "leader w o": "window.only",
  // tabs (1..9 added below)
  "ctrl+t c": "tab.new",
  "ctrl+t t": "tab.list",
  "ctrl+t n": "tab.next",
  "ctrl+t right": "tab.next",
  "ctrl+pagedown": "tab.next",
  "ctrl+tab": "tab.next",
  "ctrl+t p": "tab.prev",
  "ctrl+t left": "tab.prev",
  "ctrl+pageup": "tab.prev",
  "ctrl+shift+tab": "tab.prev",
  "ctrl+t shift+h": "tab.move_left",
  "ctrl+t shift+left": "tab.move_left",
  "ctrl+t shift+l": "tab.move_right",
  "ctrl+t shift+right": "tab.move_right",
  "ctrl+shift+pageup": "tab.move_left",
  "ctrl+shift+pagedown": "tab.move_right",
  "ctrl+t q": "tab.close",
  "ctrl+t o": "tab.close_others",
  "ctrl+t m": "tab.pin",
  "ctrl+t shift+q": "tab.close_all",
  "leader t c": "tab.new",
  "leader t t": "tab.list",
  "leader t n": "tab.next",
  "leader t right": "tab.next",
  "leader t p": "tab.prev",
  "leader t left": "tab.prev",
  "leader t shift+h": "tab.move_left",
  "leader t shift+left": "tab.move_left",
  "leader t shift+l": "tab.move_right",
  "leader t shift+right": "tab.move_right",
  "leader t q": "tab.close",
  "leader t o": "tab.close_others",
  "leader t m": "tab.pin",
  "leader t shift+q": "tab.close_all",
  // explorer and outline
  "leader e": "explorer.cycle",
  "leader o": "outline.cycle",
  // find: the find-and-go panel (PNL-D8), finding its `f`
  "ctrl+f": "panel.find",
  // F3 and shift+F3, as a desktop editor's (KEY-D6).
  f3: "find.next",
  "shift+f3": "find.prev",
  "ctrl+g": "cursor.goto_line",
  // What the code's language server changes (19.15): ctrl+k r, a and shift+f (PNL-D10), and as a desktop editor has
  // them (KEY-D6): F12, shift+F12, F2, ctrl+. and alt+., alt+shift+f.
  f12: "lsp.definition",
  "shift+f12": "lsp.references",
  f2: "lsp.rename",
  "ctrl+.": "lsp.code_action",
  "alt+.": "lsp.code_action",
  "alt+shift+f": "lsp.format",
  // Problems where they are (EG-D5): F8 and shift+F8, as a desktop editor steps through them; `ctrl+f g e` too.
  f8: "problem.next",
  "shift+f8": "problem.prev",
  // Into EDIT, READ's only plain letters (PNL-D12, KEY-D19); from RENDER the lens opens.
  i: "edit.insert",
  a: "edit.append",
  o: "edit.open_below",
  "shift+o": "edit.open_above",
  "ctrl+z": "edit.undo",
  "ctrl+y": "edit.redo",
  "ctrl+s": "file.save",
  // Select all (KEY-D12): cmd+a where the terminal passes it on, and ctrl+a with a PC's keyboard (`defaultKeysFor`).
  "cmd+a": "edit.select_all",
  // ctrl+r replaces, as while typing (KEY-D6); the keys a VS Code user expects stay beside the panel (PNL-D2).
  "ctrl+r": "find.replace",
  "ctrl+shift+f": "find.vault",
  "ctrl+shift+h": "find.replace_vault",
  "ctrl+p": "switcher.open",
  // Lists of places (EG-D2): in one, alt+enter asks where its pick opens.
  "alt+enter": "list.open_where",
  // The palette: `:`, and `ctrl+shift+p` and F1 as VS Code has it; no leader key, since it finds nothing (D274).
  ":": "palette.open",
  "ctrl+shift+p": "palette.open",
  f1: "palette.open",
  // A heading of the note, as VS Code's ctrl+shift+o picks a symbol (KEY-D6).
  "ctrl+shift+o": "outline.pick",
  // ui
  "leader b": "background.open",
  "leader a": "app.about",
  "leader u u": "ui.list",
  "leader u t": "theme.pick",
  "leader u g": "glyphs.pick",
  "leader u shift+w": "ui.readable",
  "leader u z": "ui.zen",
  "leader u l": "ui.cursorline",
  "leader u n": "ui.line_numbers",
  "leader u w": "ui.wrap",
  "alt+z": "ui.wrap",
  "leader u m": "ui.mouse",
  "leader u d": "ui.problems_bar",
  "leader u shift+d": "ui.problem_marks",
  // scratch
  "leader s s": "scratch.open",
  "leader s r": "scratch.open_right",
  "leader s a": "scratch.add",
  "leader s x": "scratch.delete_entry",
  "leader s d": "scratch.clear",
  // The git panel (GIT-D12): open, focus, close, as space e the explorer; its own keys act there ([keys.git]).
  // `space g`, a group (EG-D15): the panel; the note's change and file; the branch's commits; the line's web link.
  "leader g g": "git.view",
  "leader g s": "git.change_stage",
  "leader g u": "git.file_unstage",
  "leader g d": "git.change_undo",
  "leader g enter": "git.change_preview",
  "leader g l": "git.log",
  "leader g w": "git.web_open",
  // ctrl+k: the content panel (PNL-D10), the note's parts among its entries; its k, or ctrl+k again, switches the view.
  "ctrl+k": "panel.content",
  // The note (D274): the lens and the footnotes pane, until their panels (PNL-D13).
  "leader n l": "view.live",
  "leader n f": "footnotes.cycle",
  // Any file (D274): saving, and its problems.
  "leader f w": "file.save",
  "leader f shift+w": "file.save_all",
  "ctrl+shift+s": "file.save_all",
  "leader f q": "problems.file",
  "leader v r": "vault.reindex",
  "leader v l": "vault.links",
  "leader v i": "vault.info",
  "leader v c": "config.reload",
  "leader v n": "vault.name",
  "leader v shift+v": "vault.default",
  "leader v m": "vault.init",
  "leader v p": "problems.open",
  "leader v shift+m": "vault.unmake",
  "leader m": "messages.open",
  "leader r": "help.report",
  "?": "help.open",
  "leader ?": "help.open",
  "leader q q": "app.quit",
  "ctrl+q": "app.quit",
  // resizing: a mode, entered with one chord, left with esc
  "leader w r": "window.resize_mode",
  "ctrl+w =": "window.equalize",
  "leader w =": "window.equalize",
  // One step each, as in vim, then resize mode so the key repeats on its own.
  "ctrl+w >": "window.wider",
  "ctrl+w <": "window.narrower",
  "ctrl+w +": "window.taller",
  "ctrl+w -": "window.shorter",
  "leader w >": "window.wider",
  "leader w <": "window.narrower",
  "leader w +": "window.taller",
  "leader w -": "window.shorter",
};
for (const prefix of ["ctrl+w", "leader w"]) {
  for (const [dir, letter] of [
    ["left", "h"],
    ["down", "j"],
    ["up", "k"],
    ["right", "l"],
  ] as const) {
    DEFAULT_KEYS[`${prefix} ${letter}`] = `window.focus_${dir}`;
    DEFAULT_KEYS[`${prefix} ${dir}`] = `window.focus_${dir}`;
    DEFAULT_KEYS[`${prefix} shift+${letter}`] = `window.move_${dir}`;
    DEFAULT_KEYS[`${prefix} shift+${dir}`] = `window.move_${dir}`;
  }
}
for (let i = 1; i <= 9; i++) {
  DEFAULT_KEYS[`ctrl+t ${i}`] = `tab.goto ${i}`;
  DEFAULT_KEYS[`leader t ${i}`] = `tab.goto ${i}`;
  DEFAULT_KEYS[`alt+${i}`] = `tab.goto ${i}`; // VS Code's (and browsers' on Linux)
}

/**
 * The keyboard whose conventions the keys follow (KEY-D12): `[input] keyboard`, its "auto" a Mac's on macOS and over
 * SSH, where the host says nothing of the keyboard (`ctrl+a` the row's start then, until "pc" is set), a PC's elsewhere.
 */
export function keyboardOf(
  setting: string,
  platform: string = process.platform,
  env: Record<string, string | undefined> = process.env,
): "mac" | "pc" {
  if (setting === "mac" || setting === "pc") return setting;
  return platform === "darwin" || overSsh(env) ? "mac" : "pc";
}

/** A Mac's word keys (PNL-D15): `alt+right`, and `alt+f` that its terminals send for it, stop at a word's end, as Mac
 *  text fields do; their `shift` forms select to it. */
const MAC_WORD_END: Record<string, string> = {
  "alt+right": "cursor.word_end",
  "alt+f": "cursor.word_end",
  "shift+alt+right": "cursor.word_end extend",
};

/** The normal keymap's defaults for a keyboard: on a PC's, `ctrl+a` selects all, and its `shift` pair is no move's; on a
 *  Mac's both stay the line's start, as Cmd+Left arrives from many Mac terminals (D128), and `alt+right` goes to a
 *  word's end (PNL-D15). */
export function defaultKeysFor(keyboard: "mac" | "pc"): Record<string, string> {
  if (keyboard === "mac") return { ...DEFAULT_KEYS, ...MAC_WORD_END };
  const { "shift+ctrl+a": _, ...keys } = DEFAULT_KEYS;
  return { ...keys, "ctrl+a": "edit.select_all" };
}
