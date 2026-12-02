// Reading movement and command bindings; window/tab additions retain their original ordered mutations.
import { overSsh } from "../../../../core/application/distribution/report.ts";

/** Movement commands: bound plain to move, and with `shift+` (or in visual mode) to extend. */
const MOVES: [id: string, keys: string[], extendKeys: string[]][] = [
  ["cursor.left", ["h", "left"], ["shift+left"]],
  ["cursor.right", ["l", "right"], ["shift+right"]],
  ["cursor.up", ["k", "up"], ["shift+up"]],
  ["cursor.down", ["j", "down"], ["shift+down"]],
  // alt+← / alt+→ by words, as macOS's option+arrows — and alt+b / alt+f, what its terminals send for them (meta-b
  // and meta-f, readline's word back and forward). ctrl+← / ctrl+→ are the row's ends, as while typing (KEY-D6).
  ["cursor.word_prev", ["b", "alt+left", "alt+b"], ["shift+alt+left"]],
  ["cursor.word_next", ["w", "alt+right", "alt+f"], ["shift+alt+right"]],
  ["cursor.word_end", ["e"], []],
  // macOS's cmd+← / cmd+→ to the line's start and end — and ctrl+a / ctrl+e, what its terminals send for them (the
  // shell's start and end of line); ctrl+← / ctrl+→ beside them, as a desktop editor's home and end (KEY-D6); cmd+↑ /
  // cmd+↓ to the top and bottom, where a terminal reports cmd, and ctrl+↑ / ctrl+↓ beside them.
  [
    "cursor.line_start",
    ["0", "home", "cmd+left", "ctrl+a", "ctrl+left"],
    ["shift+home", "shift+cmd+left", "shift+ctrl+a", "shift+ctrl+left"],
  ],
  [
    "cursor.line_end",
    ["$", "end", "cmd+right", "ctrl+e", "ctrl+right"],
    ["shift+end", "shift+cmd+right", "shift+ctrl+e", "shift+ctrl+right"],
  ],
  ["cursor.first_nonblank", ["^"], []],
  // alt+shift+home / end select to them too: Windows Terminal keeps ctrl+shift+home / end for its scrolling (KEY-D6).
  [
    "cursor.top",
    ["g g", "ctrl+home", "cmd+up", "ctrl+up"],
    ["shift+ctrl+home", "shift+alt+home", "shift+cmd+up", "shift+ctrl+up"],
  ],
  [
    "cursor.bottom",
    ["shift+g", "ctrl+end", "cmd+down", "ctrl+down"],
    ["shift+ctrl+end", "shift+alt+end", "shift+cmd+down", "shift+ctrl+down"],
  ],
  ["cursor.heading_prev", ["[ ["], []],
  ["cursor.heading_next", ["] ]"], []],
  ["cursor.paragraph_prev", ["{", "alt+up"], ["shift+alt+up"]],
  ["cursor.paragraph_next", ["}", "alt+down"], ["shift+alt+down"]],
  // Half a page: alt+page keys in every view (KEY-D6); ctrl+d / ctrl+u while reading, until the second phase.
  ["cursor.half_down", ["ctrl+d", "alt+pagedown"], []],
  ["cursor.half_up", ["ctrl+u", "alt+pageup"], []],
  ["cursor.page_down", ["pagedown"], ["shift+pagedown"]],
  ["cursor.page_up", ["pageup"], ["shift+pageup"]],
  ["cursor.screen_top", ["shift+h"], []],
  ["cursor.screen_middle", ["shift+m"], []],
  ["cursor.screen_bottom", ["shift+l"], []],
  // The matching bracket (KEY-D6): `ctrl+\` and `ctrl+shift+\` as the desktop editors have it, beside vim's `%`.
  ["cursor.match_bracket", ["%", "ctrl+\\", "ctrl+shift+\\"], []],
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
  // selection and copy
  v: "visual.char",
  "shift+v": "visual.line",
  // Growing the selection by the text's structure, from the cursor's word (EG-D7, KEY-D5); `alt+i` back, in visual mode.
  "alt+o": "visual.grow",
  escape: "app.escape",
  "y y": "copy.smart",
  // ctrl+c copies the selection, or with none the row (the line while editing), as while typing (KEY-D6); ctrl+l
  // selects the row, then the next too.
  "ctrl+c": "copy.selection",
  "ctrl+l": "visual.select_line",
  // Cut and paste, as every editor has them beside ctrl+c (vim's ctrl+v and ctrl+x, block selection and a number less,
  // slipbox hasn't).
  "ctrl+x": "edit.cut",
  "ctrl+v": "edit.paste",
  "y p": "copy.path",
  "y r": "copy.ref",
  "y l": "copy.link",
  // links (tab and shift+tab no longer step through them: typing's indent, KEY-D6)
  "] l": "link.next",
  "] s": "spell.next",
  "] t": "type.next",
  "[ t": "type.prev",
  "] c": "git.change_next",
  "[ c": "git.change_prev",
  // Syntax jumps (EG-D6): a function, an argument, a block; in a note, `] o` the next fenced block.
  "] f": "cursor.function_next",
  "[ f": "cursor.function_prev",
  "] a": "cursor.argument_next",
  "[ a": "cursor.argument_prev",
  "] o": "cursor.block_next",
  "[ o": "cursor.block_prev",
  "[ s": "spell.prev",
  "z =": "spell.suggest",
  "z g": "spell.add",
  "[ l": "link.prev",
  enter: "link.follow",
  "g f": "link.follow",
  "g x": "link.follow",
  "leader l n": "link.next",
  "leader l p": "link.prev",
  "leader l f": "link.follow",
  "leader l s": "link.follow_split",
  "leader l t": "link.follow_tab",
  "leader l y": "copy.link",
  "leader l i": "link.insert",
  "leader l l": "links.open",
  "leader l b": "backlinks.open",
  "leader l r": "link.relink",
  // history
  "ctrl+o": "history.back",
  "leader h p": "history.back",
  "leader h n": "history.forward",
  "leader h h": "history.list",
  // windows (focus and move are added below, for letters and arrows)
  "ctrl+w v": "window.split_side",
  "ctrl+w s": "window.split_stacked",
  "ctrl+w w": "window.other",
  "ctrl+w x": "window.swap",
  "ctrl+w q": "window.close",
  "ctrl+w f": "link.follow_split",
  "leader w f": "link.follow_split",
  q: "window.close",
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
  "g t": "tab.next",
  "ctrl+t p": "tab.prev",
  "ctrl+t left": "tab.prev",
  "ctrl+pageup": "tab.prev",
  "ctrl+shift+tab": "tab.prev",
  "g shift+t": "tab.prev",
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
  "leader shift+e": "explorer.reveal",
  "leader o": "outline.cycle",
  // find
  "ctrl+f": "find.open",
  "/": "find.open",
  n: "find.next",
  "shift+n": "find.prev",
  // F3 and shift+F3, as a desktop editor's (KEY-D6).
  f3: "find.next",
  "shift+f3": "find.prev",
  "leader n t": "task.toggle",
  // scrolling the cursor's line to the middle, top or bottom (vim's z commands)
  "z z": "scroll.center",
  "z t": "scroll.top",
  "z b": "scroll.bottom",
  // a picture at its own size, and scrolled sideways (PIC-D3; vim's zh and zl scroll sideways)
  "z p": "picture.size",
  "z h": "picture.scroll_left",
  "z l": "picture.scroll_right",
  "ctrl+g": "cursor.goto_line",
  "leader / l": "cursor.goto_line",
  // Jump labels (EG-D3): `s` while reading, where it's free; `g w` there and in SOURCE view, where `s` substitutes.
  s: "cursor.jump",
  "g w": "cursor.jump",
  // the change list (vim's)
  "g ;": "change.prev",
  "g ,": "change.next",
  "g i": "edit.insert_last",
  // What's under the cursor (19.12, 19.13), as vim and LazyVim have it.
  "shift+k": "lsp.hover",
  "g d": "lsp.definition",
  "g y": "lsp.type_definition",
  "g shift+i": "lsp.implementation",
  "g r": "lsp.references",
  // What the code's language server changes (19.15), as LazyVim has them.
  "leader c r": "lsp.rename",
  "leader c a": "lsp.code_action",
  "leader c f": "lsp.format",
  // The same as a desktop editor has them (KEY-D6): F12, shift+F12, F2, ctrl+. and alt+., alt+shift+f.
  f12: "lsp.definition",
  "shift+f12": "lsp.references",
  f2: "lsp.rename",
  "ctrl+.": "lsp.code_action",
  "alt+.": "lsp.code_action",
  "alt+shift+f": "lsp.format",
  // Problems where they are (EG-D5), as LazyVim and Helix step through them; F8 and shift+F8 as a desktop editor.
  "] d": "problem.next",
  "[ d": "problem.prev",
  f8: "problem.next",
  "shift+f8": "problem.prev",
  "leader c d": "problem.show",
  // the lens's size, by hand
  "+": "lens.grow",
  "-": "lens.shrink",
  "=": "lens.reset",
  // editing (source mode; from the render they switch the window to source first)
  i: "edit.insert",
  a: "edit.append",
  "shift+i": "edit.insert_line_start",
  "shift+a": "edit.append_line_end",
  o: "edit.open_below",
  "shift+o": "edit.open_above",
  u: "edit.undo",
  "ctrl+z": "edit.undo",
  "shift+u": "edit.redo",
  "ctrl+y": "edit.redo",
  "ctrl+s": "file.save",
  // Select all (KEY-D12): cmd+a where the terminal passes it on, and ctrl+a with a PC's keyboard (`defaultKeysFor`).
  "cmd+a": "edit.select_all",
  "*": "find.word_next",
  f: "cursor.find_char f",
  "shift+f": "cursor.find_char F",
  t: "cursor.find_char t",
  "shift+t": "cursor.find_char T",
  ";": "cursor.find_repeat",
  ",": "cursor.find_repeat back",
  "#": "find.word_prev",
  // Find (D274): `space /`, as `/` finds in the note; ctrl+r replaces, as while typing (KEY-D6).
  "leader / /": "find.open",
  "ctrl+r": "find.replace",
  "ctrl+shift+f": "find.vault",
  "leader / g": "find.vault",
  "leader / s": "search.open",
  "leader / r": "find.replace",
  "ctrl+shift+h": "find.replace_vault",
  "leader / shift+r": "find.replace_vault",
  "ctrl+p": "switcher.open",
  "leader f f": "switcher.open",
  // A file by its path (`e` as in `:e`): asked for, completed as it's typed.
  "leader f e": "file.open_path",
  // Lists of places (EG-D2): the last one again; in one, alt+enter asks where its pick opens.
  "leader '": "list.resume",
  "alt+enter": "list.open_where",
  "leader / o": "outline.pick",
  "leader / t": "tag.list",
  "leader / d": "type.list",
  "leader / b": "breadcrumb.path",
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
  "leader u s": "ui.spell",
  "leader u w": "ui.wrap",
  "alt+z": "ui.wrap",
  "leader u r": "ui.urls",
  "leader u m": "ui.mouse",
  "leader u d": "ui.problems_bar",
  "leader u shift+d": "ui.problem_marks",
  "leader u c": "ui.code_cells",
  // The code view's cell at the cursor (24.13), as its header's buttons; `z a` folds it, as vim folds.
  "leader k f": "cell.fold",
  "z a": "cell.fold",
  "leader k e": "cell.edit",
  "leader k y": "cell.copy",
  "leader k r": "cell.references",
  "leader k p": "cell.problems",
  "leader k s": "cell.scratch",
  "leader k d": "cell.fold_unchanged",
  // scratch
  "leader s s": "scratch.open",
  "leader s r": "scratch.open_right",
  "leader s a": "scratch.add",
  "leader s y": "scratch.copy",
  "leader s e": "scratch.copy_entry",
  "leader s x": "scratch.delete_entry",
  "leader s c": "context.copy",
  "leader s d": "scratch.clear",
  // The git panel (GIT-D12): open, focus, close, as space e the explorer; its own keys act there ([keys.git]).
  // `space g`, a group (EG-D15): the panel; the note's change and file; the branch's commits; the line's web link.
  "leader g g": "git.view",
  "leader g s": "git.change_stage",
  "leader g u": "git.file_unstage",
  "leader g d": "git.change_undo",
  "leader g enter": "git.change_preview",
  "leader g l": "git.log",
  "leader g y": "git.web_copy",
  "leader g w": "git.web_open",
  // The note (D274): what only a note has — its tasks, headings, footnotes and properties, its views, a conflict
  // resolved, an export, the editor it's handed to.
  "leader n e": "note.edit",
  "leader n v": "view.source",
  "ctrl+k": "view.source",
  "leader n l": "view.live",
  "leader n c": "note.resolve",
  "leader n o": "note.export",
  "leader n shift+o": "note.export_many",
  "leader n h": "heading.rename",
  "leader n f": "footnotes.cycle",
  "leader n shift+f": "footnote.add",
  "leader n shift+p": "note.properties",
  // Any file (D274): each key the letter it had under `space n`; the explorer's selected file when it has focus.
  "leader f n": "file.create",
  "leader f m": "file.rename",
  "leader f shift+m": "file.move",
  "leader f d": "file.delete",
  "leader f y": "file.yank",
  "leader f x": "file.cut",
  "leader f shift+y": "file.copy",
  "leader f w": "file.save",
  "leader f shift+w": "file.save_all",
  "ctrl+shift+s": "file.save_all",
  "leader f r": "file.reload",
  "leader f i": "file.info",
  "leader f s": "file.send",
  "leader f p": "file.send_pick",
  "leader f q": "problems.file",
  "leader f shift+e": "explorer.reveal",
  "ctrl+shift+n": "folder.create",
  "leader v r": "vault.reindex",
  "leader v l": "vault.links",
  "leader v i": "vault.info",
  "leader v c": "config.reload",
  "leader v v": "vault.open",
  "leader v n": "vault.name",
  "leader v shift+v": "vault.default",
  "leader v m": "vault.init",
  "leader v t": "trash.open",
  "leader v p": "problems.open",
  // Folders (18.13): the explorer's selected one when it has focus, else this note's.
  "leader d n": "folder.create",
  "leader d r": "folder.rename",
  "leader d m": "folder.move",
  "leader d d": "folder.delete",
  "leader d y": "folder.yank",
  "leader d x": "folder.cut",
  "leader d p": "folder.paste",
  "leader v shift+m": "vault.unmake",
  "leader v u": "trash.restore",
  "leader v shift+u": "rename.undo",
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

/** The normal keymap's defaults for a keyboard: on a PC's, `ctrl+a` selects all, and its `shift` pair is no move's; on a
 *  Mac's both stay the line's start, as Cmd+Left arrives from many Mac terminals (D128). */
export function defaultKeysFor(keyboard: "mac" | "pc"): Record<string, string> {
  if (keyboard === "mac") return DEFAULT_KEYS;
  const { "shift+ctrl+a": _, ...keys } = DEFAULT_KEYS;
  return { ...keys, "ctrl+a": "edit.select_all" };
}
