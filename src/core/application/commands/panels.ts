// The which-key panels' trees, as data (PNL-T1; design: blueprint/workstreams/key-panels/design.md § Built from data): a
// table per panel, a row per entry. The panel layer (src/tui/shell/input/key-panel.ts), the which-key popup, help and
// the keys manual's test read them, so a letter changed is a row changed. A user's config remaps an entry by its path,
// in a table per panel: `[keys.find]`, `[keys.select]`, `[keys.content]` (PNL-D23).

import { canonSeq } from "./registry.ts";

/** An entry of a panel's tree: a command it runs, or a subgroup it opens. */
export interface PanelRow {
  /** Its keys from the panel's top level, as the config writes them: `g h`. */
  path: string;
  /** The command it runs, with its arguments; none for a subgroup. */
  run?: string;
  /** A subgroup's name, for the popup's title and its row: `go to`. */
  group?: string;
  /** A subgroup whose actions repeat, which stays after one (`ctrl+f g`); else one you pick from, which goes back to the
   *  top after the pick (PNL-D4). */
  stays?: boolean;
  /** An entry that closes the panel once it has run: it finishes the job (a copy) or takes you out of the view
   *  (PNL-D3). One that opens a box, a list or a prompt closes it anyway. */
  leaves?: boolean;
  /** What a count before it does (PNL-D5): runs it that many times, or gives it its number as its argument
   *  (`ctrl+f 42 l`). Without, a count means nothing to it and is ignored. */
  count?: "repeat" | "number";
  /** It edits the file: refused first, with the reason, on one that can't be edited (PNL-D7). */
  edits?: boolean;
  /** Its direct keys: the same command bound to them in the normal keymap. They work inside the panel too (PNL-D3). */
  also?: string[];
  /** Its name in the popup where its command's title doesn't say it: `ctrl+l i w`, "a word". */
  label?: string;
}

/** A which-key panel: a which-key popup that stays open as a mode (PNL-D3). */
export interface PanelDef {
  /** Its id, and its key table's name: `[keys.<id>]`. */
  id: string;
  /** The mode's name on the status chip: `FIND`. */
  name: string;
  /** Its chord, which opens it from READ and EDIT: in the popup's title. */
  chord: string;
  /** What the popup's title calls its top level. */
  title: string;
  /** Its colour role, for the chip and the popup's border. */
  role: "panel_find" | "panel_select" | "panel_content";
  /** Top-level letters no subgroup that stays may take, so they work from anywhere in the panel (PNL-D4's letter
   *  rule). */
  anywhere: string[];
  /** The letter rule holds in subgroups you pick from too (`ctrl+k`). */
  strict?: boolean;
  /** A paste while it's open (PNL-D18): `"paste"` pastes as its `v` does, then leaves; without, it's ignored with the
   *  panel's line. */
  paste?: "paste";
  /** The entry its own chord runs inside it: `ctrl+l` again selects the next row, as `ctrl+l l` (PNL-D9). */
  again?: string;
  /** Every move extends the selection from its anchor, `shift` + a move too (SELECT, PNL-D9). */
  extends?: boolean;
  /** Its editing entries opened from READ carry the selection into EDIT first, then act (SELECT, PNL-D21). */
  carries?: boolean;
  rows: PanelRow[];
}

/** Keys the panel layer keeps for itself: no entry may take one. Digits are a count (PNL-D5); `ctrl+[` is `escape`. */
const RESERVED = new Set(["?", "backspace", "escape", "ctrl+[", "ctrl+z", "ctrl+y"]);
const isDigit = (key: string) => /^[0-9]$/.test(key);

/** The letter rule (PNL-D4), by the subgroup a key is in: one that stays — in a strict panel, any — may not take a
 *  top-level letter that works from anywhere. One you pick from may, inside one that stays too: after the pick you're
 *  back where the letter works. */
const takesAnywhere = (def: PanelDef, group: PanelRow, key: string) =>
  (!!group.stays || !!def.strict) && def.anywhere.includes(key);

/** `ctrl+f`, finding and going (PNL-D8): design.md § `ctrl+f`'s tree (PNL-T2). */
export const FIND_PANEL: PanelDef = {
  id: "find",
  name: "FIND",
  chord: "ctrl+f",
  title: "find and go",
  role: "panel_find",
  anywhere: ["f", "n", "r", "b", "l"],
  rows: [
    { path: "f", run: "find.open" },
    { path: "n", run: "find.next", count: "repeat", also: ["f3"] },
    { path: "shift+n", run: "find.prev", count: "repeat", also: ["shift+f3"] },
    { path: "shift+f", run: "find.vault", also: ["ctrl+shift+f"] },
    { path: "r", run: "find.replace", edits: true },
    { path: "shift+r", run: "find.replace_vault", also: ["ctrl+shift+h"] },
    { path: "shift+s", run: "find.substitute", edits: true },
    { path: "s", run: "search.open" },
    { path: "w", run: "find.word_next", count: "repeat" },
    { path: "shift+w", run: "find.word_prev", count: "repeat" },
    { path: "i", run: "find.in_selection" },
    { path: "h", run: "outline.pick", also: ["ctrl+shift+o"] },
    { path: "l", run: "cursor.goto_line", count: "number", also: ["ctrl+g"] },
    { path: "o", run: "switcher.open", also: ["ctrl+p"] },
    { path: "j", run: "cursor.jump" },
    { path: "b", run: "history.back", count: "repeat" },
    { path: "shift+b", run: "history.forward", count: "repeat" },
    { path: "t", run: "tag.list" },
    { path: "d", run: "type.list" },
    // Reading with one hand on plain keys, the read view's vim keys' job, in both views (PNL-D8).
    { path: "space", group: "reading", stays: true },
    { path: "space space", run: "cursor.page_down", count: "repeat", also: ["pagedown"] },
    { path: "space shift+space", run: "cursor.page_up", count: "repeat", also: ["pageup"] },
    { path: "space d", run: "cursor.half_down", count: "repeat", also: ["alt+pagedown"] },
    { path: "space u", run: "cursor.half_up", count: "repeat", also: ["alt+pageup"] },
    { path: "space j", run: "cursor.down", count: "repeat", also: ["down"] },
    { path: "space k", run: "cursor.up", count: "repeat", also: ["up"] },
    { path: "space g", run: "cursor.top", also: ["ctrl+home"] },
    { path: "space shift+g", run: "cursor.bottom", also: ["ctrl+end"] },
    { path: "space shift+h", run: "cursor.screen_top" },
    { path: "space shift+m", run: "cursor.screen_middle" },
    { path: "space shift+l", run: "cursor.screen_bottom" },
    { path: "space z", run: "scroll.cycle" },
    { path: "g", group: "go to", stays: true },
    { path: "g d", run: "lsp.definition", also: ["f12"] },
    { path: "g y", run: "lsp.type_definition" },
    { path: "g i", run: "lsp.implementation" },
    { path: "g u", run: "lsp.references", also: ["shift+f12"] },
    { path: "g m", run: "cursor.function_next", count: "repeat" },
    { path: "g shift+m", run: "cursor.function_prev", count: "repeat" },
    { path: "g a", run: "cursor.argument_next", count: "repeat" },
    { path: "g shift+a", run: "cursor.argument_prev", count: "repeat" },
    { path: "g o", run: "cursor.block_next", count: "repeat" },
    { path: "g shift+o", run: "cursor.block_prev", count: "repeat" },
    { path: "g h", run: "cursor.heading_next", count: "repeat" },
    { path: "g shift+h", run: "cursor.heading_prev", count: "repeat" },
    { path: "g t", run: "type.next", count: "repeat" },
    { path: "g shift+t", run: "type.prev", count: "repeat" },
    { path: "g s", run: "spell.next", count: "repeat" },
    { path: "g shift+s", run: "spell.prev", count: "repeat" },
    { path: "g e", run: "problem.next", count: "repeat", also: ["f8"] },
    { path: "g shift+e", run: "problem.prev", count: "repeat", also: ["shift+f8"] },
    { path: "g g", run: "git.change_next", count: "repeat" },
    { path: "g shift+g", run: "git.change_prev", count: "repeat" },
    { path: "g k", run: "link.next", count: "repeat" },
    { path: "g shift+k", run: "link.prev", count: "repeat" },
    { path: "g p", run: "breadcrumb.path" },
    { path: "v", group: "history", stays: true },
    { path: "v v", run: "history.list" },
    { path: "v c", run: "change.prev", count: "repeat" },
    { path: "v shift+c", run: "change.next", count: "repeat" },
    { path: "v '", run: "list.resume" },
    { path: "k", group: "links" },
    { path: "k f", run: "link.follow", also: ["enter"] },
    { path: "k t", run: "link.follow_tab" },
    { path: "k s", run: "link.follow_split" },
    { path: "k g", run: "link.go" },
    { path: "k l", run: "links.open" },
    { path: "k b", run: "backlinks.open" },
    { path: "k i", run: "link.insert", edits: true },
    { path: "k y", run: "copy.link", leaves: true },
    { path: "k r", run: "link.relink", edits: true },
    { path: "k c", run: "link.convert", edits: true },
    { path: "k u", run: "ui.urls" },
    { path: "p", group: "files and paths" },
    { path: "p e", run: "file.open_path" },
    { path: "p shift+e", run: "note.edit" },
    { path: "p n", run: "file.create" },
    { path: "p r", run: "file.rename" },
    { path: "p m", run: "file.move" },
    { path: "p shift+y", run: "file.copy" },
    { path: "p d", run: "file.delete" },
    { path: "p u", run: "trash.restore" },
    { path: "p t", run: "trash.open" },
    { path: "p shift+u", run: "rename.undo" },
    { path: "p y", run: "file.yank", leaves: true },
    { path: "p x", run: "file.cut", leaves: true },
    { path: "p i", run: "file.info" },
    { path: "p v", run: "explorer.reveal" },
    { path: "p shift+v", run: "vault.open" },
    { path: "p shift+r", run: "file.reload" },
    { path: "p z", run: "file.revert" },
    { path: "p o", run: "file.save_force" },
    { path: "p c", run: "note.resolve" },
    { path: "p s", run: "file.send" },
    { path: "p shift+s", run: "file.send_pick" },
    { path: "p w", run: "note.export" },
    { path: "p shift+w", run: "note.export_many" },
    { path: "p f", group: "folders" },
    { path: "p f n", run: "folder.create" },
    { path: "p f r", run: "folder.rename" },
    { path: "p f m", run: "folder.move" },
    { path: "p f d", run: "folder.delete" },
    { path: "p f y", run: "folder.yank", leaves: true },
    { path: "p f x", run: "folder.cut", leaves: true },
    { path: "p f p", run: "folder.paste" },
  ],
};

/** What `ctrl+l i` and `ctrl+l o` select (PNL-D9): visual mode's text objects by their letter or mark, and their names. */
const OBJECTS: [string, string][] = [
  ["w", "a word"],
  ['"', "double quotes"],
  ["'", "single quotes"],
  ["`", "backticks"],
  ["(", "parentheses"],
  ["[", "square brackets"],
  ["{", "braces"],
  ["<", "angle brackets"],
  ["p", "a paragraph"],
  ["h", "a section"],
  ["l", "a list item"],
  ["k", "a link"],
  ["o", "a block"],
  ["f", "a function"],
  ["c", "a class"],
  ["a", "an argument"],
];

/** `ctrl+l`, SELECT (PNL-D9): design.md § `ctrl+l`'s tree, `m` several cursors (PNL-T4). Moves extend the selection;
 *  a paste while it's open pastes as `v` does (PNL-D18). */
export const SELECT_PANEL: PanelDef = {
  id: "select",
  name: "SELECT",
  chord: "ctrl+l",
  title: "select",
  role: "panel_select",
  anywhere: ["l", "g", "c", "x", "v", "d"],
  paste: "paste",
  again: "l",
  extends: true,
  carries: true,
  rows: [
    { path: "l", run: "visual.select_line", count: "repeat" },
    { path: "a", run: "edit.select_all", also: ["cmd+a"] },
    { path: "g", run: "visual.grow", count: "repeat", also: ["alt+o"] },
    { path: "shift+g", run: "visual.shrink", count: "repeat", also: ["alt+i"] },
    { path: "s", run: "visual.swap" },
    { path: "c", run: "copy.selection", leaves: true, also: ["ctrl+c"] },
    { path: "x", run: "edit.cut", leaves: true, edits: true, also: ["ctrl+x"] },
    { path: "v", run: "edit.paste", leaves: true, edits: true, also: ["ctrl+v"] },
    { path: "d", run: "edit.delete", leaves: true, edits: true, also: ["delete"] },
    // Several cursors (PNL-T4): adding them stays open; those putting a cursor on many leave, typing at them.
    { path: "m", group: "cursors", stays: true },
    { path: "m n", run: "select.add_next", count: "repeat" },
    { path: "m shift+n", run: "select.add_previous", count: "repeat" },
    { path: "m j", run: "select.skip_match" },
    { path: "m u", run: "select.remove_cursor", count: "repeat" },
    { path: "m up", run: "select.add_above", count: "repeat" },
    { path: "m down", run: "select.add_below", count: "repeat" },
    { path: "m r", run: "select.row_ends", leaves: true },
    { path: "m *", run: "select.every_match", leaves: true },
    { path: "m f", run: "select.search_matches", leaves: true },
    // Back to the top after the pick (PNL-D4): `ctrl+l i w c` selects the word, then copies it.
    { path: "i", group: "inside" },
    ...OBJECTS.map(
      ([ch, label]): PanelRow => ({ path: `i ${ch}`, run: `select.inside ${ch}`, count: "number", label }),
    ),
    { path: "o", group: "around" },
    ...OBJECTS.map(
      ([ch, label]): PanelRow => ({ path: `o ${ch}`, run: `select.around ${ch}`, count: "number", label }),
    ),
    // Each copy leaves (PNL-D3); `y m`, as Markdown, isn't in slipbox yet.
    { path: "y", group: "copy" },
    { path: "y p", run: "copy.path", leaves: true },
    { path: "y r", run: "copy.ref", leaves: true },
    { path: "y k", run: "copy.link", leaves: true },
    { path: "y e", run: "problem.copy", leaves: true },
    { path: "y w", run: "git.web_copy", leaves: true },
    { path: "y c", run: "cell.copy", leaves: true },
    { path: "y v", group: "picture" },
    { path: "y v p", run: "picture.copy_path", leaves: true },
    { path: "y v c", run: "picture.copy_caption", leaves: true },
    { path: "y v i", run: "picture.copy_image", leaves: true },
    { path: "y s", run: "scratch.copy", leaves: true },
    { path: "y shift+s", run: "scratch.copy_entry", leaves: true },
    { path: "y a", run: "context.copy", leaves: true },
    { path: "y n", run: "app.release_notes", leaves: true },
    // Changing the selected text, open after each (PNL-D16): KEY-D10's palette commands.
    { path: "t", group: "transform", stays: true },
    { path: "t j", run: "edit.join", edits: true, count: "repeat" },
    { path: "t u", run: "edit.toggle_case", edits: true },
    { path: "t w", run: "edit.reflow", edits: true },
    { path: "t shift+w", run: "edit.unwrap", edits: true },
    { path: "t b", run: "edit.surround_change", edits: true },
    { path: "t shift+b", run: "edit.surround_delete", edits: true },
    { path: "t alt+up", run: "edit.move_line_up", edits: true, count: "repeat" },
    { path: "t alt+down", run: "edit.move_line_down", edits: true, count: "repeat" },
    { path: "t !", run: "shell.filter", edits: true },
  ],
};

/** `ctrl+k`, CONTENT (PNL-D10): design.md § `ctrl+k`'s tree. No subgroup reuses `k`, `t`, `r` or `f`, one you pick from
 *  included; only stepping takes a count; `ctrl+k` again switches the view, as `k`. */
export const CONTENT_PANEL: PanelDef = {
  id: "content",
  name: "CONTENT",
  chord: "ctrl+k",
  title: "content",
  role: "panel_content",
  anywhere: ["k", "t", "r", "f"],
  strict: true,
  again: "k",
  rows: [
    // After these you'll move or type: they leave (PNL-D3). Those opening a box, a list or a prompt leave anyway.
    { path: "k", run: "view.source", leaves: true },
    { path: "t", run: "task.toggle", leaves: true, edits: true },
    { path: "r", run: "lsp.rename", edits: true, also: ["f2"] },
    { path: "f", run: "fold.here", leaves: true },
    { path: "h", run: "lsp.hover" },
    { path: "a", run: "lsp.code_action", edits: true, also: ["alt+."] },
    { path: "shift+f", run: "lsp.format", leaves: true, edits: true, also: ["alt+shift+f"] },
    { path: "i", run: "link.insert", edits: true },
    { path: "n", run: "footnote.add", leaves: true, edits: true },
    { path: "p", run: "note.properties", leaves: true },
    { path: "e", group: "problems", stays: true },
    { path: "e e", run: "problem.next", count: "repeat", also: ["f8"] },
    { path: "e shift+e", run: "problem.prev", count: "repeat", also: ["shift+f8"] },
    { path: "e d", run: "problem.show" },
    { path: "e y", run: "problem.copy", leaves: true },
    { path: "e s", run: "problem.scratch" },
    { path: "s", group: "spelling", stays: true },
    { path: "s s", run: "spell.next", count: "repeat" },
    { path: "s shift+s", run: "spell.prev", count: "repeat" },
    { path: "s c", run: "spell.suggest", edits: true },
    { path: "s a", run: "spell.add" },
    { path: "s o", run: "ui.spell" },
    // Back to the top after the pick (PNL-D4).
    { path: "c", group: "code cells" },
    { path: "c y", run: "cell.copy", leaves: true },
    { path: "c u", run: "cell.references" },
    { path: "c p", run: "cell.problems" },
    { path: "c s", run: "cell.scratch" },
    { path: "c d", run: "cell.fold_unchanged", leaves: true },
    { path: "c b", run: "ui.code_cells" },
    { path: "v", group: "picture", stays: true },
    { path: "v s", run: "picture.size" },
    { path: "v left", run: "picture.scroll_left", count: "repeat" },
    { path: "v right", run: "picture.scroll_right", count: "repeat" },
    { path: "v p", run: "picture.copy_path", leaves: true },
    { path: "v c", run: "picture.copy_caption", leaves: true },
    { path: "v i", run: "picture.copy_image", leaves: true },
  ],
};

export const PANELS: readonly PanelDef[] = [FIND_PANEL, SELECT_PANEL, CONTENT_PANEL];

/**
 * A small panel for the tests (unit and terminal: `SLIPBOX_TEST_PANEL`, on `f9`), on today's commands: a move that
 * repeats, one that takes its number, a copy that leaves, an editing entry with a prompt, a subgroup that stays (with a
 * list and a one-key mark in its kin), one you pick from. No user reaches it.
 */
export const TEST_PANEL: PanelDef = {
  id: "test",
  name: "TEST",
  chord: "f9",
  title: "test",
  role: "panel_find",
  anywhere: ["j", "k"],
  rows: [
    { path: "j", run: "cursor.down", count: "repeat" },
    { path: "k", run: "cursor.up", count: "repeat" },
    { path: "h", run: "cursor.left", count: "repeat" },
    { path: "l", run: "cursor.goto_line", count: "number" },
    { path: "c", run: "copy.selection", leaves: true, also: ["ctrl+c"] },
    { path: "r", run: "find.replace", edits: true },
    { path: "g", group: "go to", stays: true },
    { path: "g h", run: "cursor.heading_next", count: "repeat" },
    { path: "g shift+h", run: "cursor.heading_prev", count: "repeat" },
    { path: "g o", run: "outline.pick" },
    { path: "t", group: "text", stays: true },
    { path: "t d", run: "edit.surround_delete", edits: true },
    { path: "p", group: "pick" },
    { path: "p t", run: "cursor.top" },
    { path: "p b", run: "cursor.bottom" },
  ],
};

/** The row at `path`, a subgroup's or an entry's. */
export function rowAt(rows: readonly PanelRow[], path: string): PanelRow | undefined {
  return rows.find((r) => r.path === path);
}

/**
 * What's wrong with a panel's tree (design.md § Built from data): a key bound twice at a level; a key the layer keeps
 * (a digit, `?`, `backspace`, `escape`, undo, redo); an entry under no subgroup; a subgroup that stays — or, in a strict
 * panel, any subgroup — taking one of the top level's letters that work from anywhere; a command that isn't one; an
 * "also" key the normal keymap doesn't bind to the same command. Empty when it's sound.
 */
export function checkPanel(
  def: PanelDef,
  rows: readonly PanelRow[],
  commands: ReadonlySet<string>,
  boundTo: (key: string) => string | undefined,
): string[] {
  const out: string[] = [];
  const say = (path: string, what: string) => out.push(`${def.id}: ${path}: ${what}`);
  const seen = new Set<string>();
  for (const r of rows) {
    const keys = r.path.split(" ");
    const last = keys[keys.length - 1]!;
    if (seen.has(r.path)) say(r.path, "bound twice at its level");
    seen.add(r.path);
    if (isDigit(last) || RESERVED.has(last)) say(r.path, `${last} is the panel's own key`);
    if (!r.run === !r.group) say(r.path, "runs a command or opens a subgroup, not both or neither");
    const parents = keys.slice(0, -1).map((_, i) => keys.slice(0, i + 1).join(" "));
    const groups = parents.map((p) => rowAt(rows, p));
    if (groups.some((g) => !g?.group)) say(r.path, "is under no subgroup");
    else if (groups.length && takesAnywhere(def, groups.at(-1)!, last))
      say(r.path, `takes ${last}, a top-level letter that works from anywhere`);
    const id = r.run?.split(" ")[0];
    if (id && !commands.has(id)) say(r.path, `runs ${id}, which isn't a command`);
    for (const k of r.also ?? [])
      if (boundTo(k) !== r.run) say(r.path, `also ${k}, which the keymap binds to ${boundTo(k) ?? "nothing"}`);
  }
  return out;
}

/**
 * A panel's tree with a user's table merged, by an entry's path (`[keys.find]`): a path bound to a command runs it,
 * keeping the entry's way (whether it stays, leaves, counts); a new path is a new entry, which stays; `""` takes the
 * entry out, a subgroup with what's under it. A path under no subgroup, ending in a key the panel keeps, or breaking the
 * letter rule (`takesAnywhere`), is reported and left out.
 */
export function mergePanelRows(
  def: PanelDef,
  user: Record<string, string>,
  leader = "space",
): { rows: PanelRow[]; problems: string[] } {
  let rows = def.rows.map((r) => ({ ...r }));
  const problems: string[] = [];
  for (const [k, v] of Object.entries(user)) {
    const path = canonSeq(k, leader);
    const keys = path.split(" ");
    const last = keys[keys.length - 1]!;
    if (v === "") {
      rows = rows.filter((r) => r.path !== path && !r.path.startsWith(`${path} `));
      continue;
    }
    if (isDigit(last) || RESERVED.has(last)) {
      problems.push(`[keys.${def.id}] ${k}: ${last} is the panel's own key`);
      continue;
    }
    const parent = keys.slice(0, -1).join(" ");
    const group = parent ? rowAt(rows, parent) : undefined;
    if (parent && !group?.group) {
      problems.push(`[keys.${def.id}] ${k}: ${parent} isn't a subgroup of the panel`);
      continue;
    }
    if (group && takesAnywhere(def, group, last)) {
      problems.push(`[keys.${def.id}] ${k}: takes ${last}, a top-level letter that works from anywhere`);
      continue;
    }
    const at = rowAt(rows, path);
    if (at?.group) {
      problems.push(`[keys.${def.id}] ${k}: a subgroup, not an entry`);
      continue;
    }
    if (at) at.run = v;
    else rows.push({ path, run: v });
  }
  return { rows, problems };
}
