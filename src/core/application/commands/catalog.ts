// The named command list (0.8) as data, with each command's CLI parity (plan "Principles").
//
// The TUI binds implementations to these ids; the CLI lists them (`slipbox commands`). Every
// command either names the CLI invocation that reaches the same state change, or is marked an
// interaction — cursor, scroll, selection, focus, panes, overlays — the one stated exception
// class. A test enforces that nothing is left undeclared, so parity cannot quietly decay.
//
// The specs and their independent contract live in src/core/application/commands/; this file composes the one list,
// built from them in registration order.

import type { CommandSpec } from "./contracts";
import { MOTION_SPECS } from "./areas/motion";
import { WINDOW_SPECS } from "./areas/windows";
import { GIT_SPECS } from "./areas/git";
import { EDITING_SPECS } from "./areas/editing";
import { UI_SPECS } from "./areas/ui";
import { FILE_SPECS } from "./areas/files";

export const COMMAND_SPECS: CommandSpec[] = [
  ...MOTION_SPECS,
  ...WINDOW_SPECS,
  ...GIT_SPECS,
  ...EDITING_SPECS,
  ...UI_SPECS,
  ...FILE_SPECS,
];

/**
 * Commands that went with READ's vim keys (PNL-T6), each with where its work is now: a binding or an alias naming one is
 * reported with it, not as an unknown command.
 */
export const GONE_COMMANDS: ReadonlyMap<string, string> = new Map([
  ["visual.char", "ctrl+l selects (SELECT), and shift with a move"],
  ["visual.line", "ctrl+l l selects the row"],
  ["visual.exit", "esc drops the selection"],
  ["visual.yank", "ctrl+c copies the selection"],
  ["copy.smart", "ctrl+c copies the selection, or the row"],
  ["cursor.find_char", "ctrl+f j jumps to a place on the screen; ctrl+f f finds"],
  ["cursor.find_repeat", "ctrl+f n finds the next match, as f3 does"],
  ["edit.insert_line_start", "home, then i"],
  ["edit.append_line_end", "end, then a"],
  ["edit.insert_last", "ctrl+f v c steps back to the last change; then a"],
]);

/** What a config says of a binding or an alias naming no command (`spec`, as written): where its work is, for one
 *  gone with READ's vim keys; else that it's unknown. */
export function unknownCommand(id: string, spec = id): string {
  const now = GONE_COMMANDS.get(id);
  return now ? `"${id}", which went with READ's vim keys: ${now}` : `unknown command "${spec}"`;
}

/** A command's former id → its id now (D274): `note.rename` → `file.rename`. */
export const FORMER_IDS: ReadonlyMap<string, string> = new Map(
  COMMAND_SPECS.flatMap((c) => (c.formerly ?? []).map((old): [string, string] => [old, c.id])),
);

/** A command spec (`id` or `id argument`) under its id now: a former id, as a config or a script may still name it,
 *  read as the command's current one (D274); anything else as it is. */
export function currentCommand(spec: string): string {
  const space = spec.indexOf(" ");
  const id = space < 0 ? spec : spec.slice(0, space);
  const now = FORMER_IDS.get(id);
  return now ? now + spec.slice(id.length) : spec;
}

/**
 * The groups commands are listed under in help and the palette: the sections of
 * docs/manual/keys.md, in its order. The first group whose pattern matches an id wins.
 */
export const COMMAND_GROUPS: { title: string; ids: RegExp }[] = [
  { title: "Cursor", ids: /^(cursor|scroll|picture)\./ },
  {
    title: "Selection & copy",
    ids: /^(visual\.(char|line|select_line|swap|yank|exit|grow|shrink)$|select\.|panel\.select$|copy\.|app\.escape$)/,
  },
  { title: "Links & history", ids: /^(link\.|links\.|backlinks\.|peek\.|history\.|change\.|lsp\.)/ },
  { title: "Windows", ids: /^window\./ },
  { title: "Tabs", ids: /^tab\./ },
  { title: "Explorer", ids: /^explorer\./ },
  { title: "Outline", ids: /^(outline\.(cycle|toggle)$|footnotes?\.)/ },
  {
    title: "Find",
    ids: /^(find\.|list\.|search\.|tag\.list$|type\.|outline\.pick$|breadcrumb\.path$|panel\.find$)/,
  },
  {
    title: "Editing",
    ids: /^(task\.|edit\.|spell\.|shell\.|visual\.(delete|change|indent|outdent|comment|reflow|unwrap|surround)$|view\.(source|live|mode_read|mode_lens|mode_source)$|lens\.|file\.(save|save_all|save_force|revert)$|note\.resolve$|app\.(save_quit|quit_force)$)/,
  },
  // `ctrl+k`'s (PNL-T5), its code cells after it, as the keys chapter has them.
  { title: "Content", ids: /^(panel\.content|fold\.here)$/ },
  { title: "Code cells", ids: /^cell\./ },
  { title: "UI", ids: /^(ui\.|theme\.|glyphs\.|background\.|html\.)/ },
  { title: "Scratch", ids: /^(scratch\.|context\.copy$)/ },
  { title: "Git", ids: /^git\./ },
  {
    title: "Note, file, folder, app",
    ids: /^(note\.|file\.|switcher\.|folder\.|root\.|heading\.|rename\.|trash\.|problems?\.|info\.|vault\.|config\.|messages\.|help\.|palette\.|app\.)/,
  },
];

export function commandGroup(id: string): string {
  return COMMAND_GROUPS.find((g) => g.ids.test(id))?.title ?? "Other";
}
