// Editing: SOURCE view, READ's vim grammar, motions, visual, typing, the lens, tasks, copy, create,
// save and quit, pinned tabs, conflicts, reload, autosave, the scratch, the hand-off to an editor (TT-T4).

import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { dictionaryFiles } from "../../../src/core/documents/diagnostics/spell.ts";
import {
  type Check,
  follow,
  HANDBOOK,
  type LeftOut,
  leader,
  MEETING,
  moveTo,
  open,
  opened,
  pos,
  SCRATCH_FLOATING,
  find,
} from "../check.ts";
import { REPO, type Session, type SessionOptions, WAIT } from "../session.ts";

/** The reference set, slipbox started on one of its files (`~/notes/…`, as the checks name it). */
export const at = (rel: string): SessionOptions => ({ home: true, startAt: `home/${rel.slice(2)}` });

/**
 * Slipbox taking keys: at start it can still be reading the vault for a moment after its first frame, the keys
 * waiting their turn. An escape (harmless while reading) is seen run before the check's own keys go.
 */
export async function ready(s: Session): Promise<void> {
  await s.keys("escape");
  await s.until(() => s.commands().includes("app.escape"), 15000, "slipbox to take keys");
}

/**
 * Holding slipbox's spell checker's thread before it builds the dictionary whose words are `dic`, until the check lets
 * it go: a script of the tests' preloaded into slipbox (`tests/terminal/spell-hold.ts`), told by its environment.
 */
const holdingSpell = (dic: string): Pick<SessionOptions, "env" | "preload"> => ({
  preload: join(REPO, "tests", "terminal", "spell-hold.ts"),
  env: { SPELL_HOLD_DIC: dic, SPELL_HOLD_GO: "{dir}/hold-go", SPELL_HOLD_STATE: "{dir}/hold-state" },
});
/** Where the hold is (`HOLD_STATES`); empty before the script says. */
const holdState = (s: Session) =>
  existsSync(join(s.dir, "hold-state")) ? readFileSync(join(s.dir, "hold-state"), "utf8") : "";
/** The thread at the hold: waiting there, not still set, nor spent on words built already. */
async function heldSpell(s: Session, what: string): Promise<void> {
  await s.until(() => !["", "set"].includes(holdState(s)), WAIT, what);
  s.expect(holdState(s) === "waiting", `${what}: ${holdState(s)}, not waiting`);
}
/** The hold let go, by the check: not its wait run out, nor dropped with a thread stopped at a request's deadline. */
async function letGoSpell(s: Session): Promise<void> {
  writeFileSync(join(s.dir, "hold-go"), "");
  await s.until(
    () => !["", "waiting"].includes(holdState(s)),
    WAIT,
    "the thread let go (still waiting: was it stopped?)",
  );
  s.expect(holdState(s) === "let go", `the thread ${holdState(s)}, not let go`);
}
/** A bundled dictionary copied under the check's folder (`dict/<lang>.aff`, `.dic`): built when asked, as yours. */
function ownDictionary(s: Session, lang: string): void {
  const files = dictionaryFiles(lang, {})!;
  mkdirSync(join(s.dir, "dict"), { recursive: true });
  cpSync(files.aff, join(s.dir, "dict", `${lang}.aff`));
  cpSync(files.dic, join(s.dir, "dict", `${lang}.dic`));
}
/** The cursor onto the first match of `text` below it: found, the find row closed. */
export async function findText(s: Session, text: string): Promise<void> {
  await s.keys("/");
  await s.type(text);
  await s.keys("enter", "escape");
}

/** To line `n` by the command line (`:42`). */
async function line(s: Session, n: number): Promise<void> {
  await s.ex(String(n));
  await s.until(() => pos(s).line === n, 3000, `the cursor on line ${n}`);
}

/** Source mode, by its key (`ctrl+k`, which toggles it): a note opened in a window keeps the window's mode. */
async function source(s: Session): Promise<void> {
  if (!s.statusLine().includes("SOURCE")) await s.keys("ctrl+k", "k");
  await s.status("SOURCE");
}

/** The note's text with its 1-based line `n` replaced. */
const withLine = (text: string, n: number, to: string) => {
  const lines = text.split("\n");
  lines[n - 1] = to;
  return lines.join("\n");
};

const ORDER = ["Morning: brainstorm", "Lunch: walk", "Afternoon: write it up", "Evening: put the list", "Tomorrow:"];
/** The "Order of the day" list of 2026-09-01, as the screen shows it: its items' first words, top to bottom. */
const order = (s: Session) =>
  ORDER.filter((t) => s.rowOf(t) >= 0)
    .sort((a, b) => s.rowOf(a) - s.rowOf(b))
    .map((t) => t.split(":")[0]!);

export const SEPT1 = "~/notes/daily/2026-09-01.md";

const OCT5 = "~/notes/daily/2026-10-05.md";

export const EDITING: Check[] = [
  ...(["kitty", "legacy"] as const).map(
    (keyboard): Check => ({
      area: "editing",
      name: `source Escape: EDIT, VISUAL and READ act without another key (${keyboard})`,
      covers: {
        cases: ["source-mode", "editing", "selection"],
        commands: ["view.source", "edit.insert", "visual.char", "visual.exit"],
      },
      options: { open: MEETING, keyboard },
      run: async (s) => {
        await ready(s);
        await source(s);
        await s.keys("i");
        await s.status("SOURCE │ EDIT");
        await s.type("escape probe");
        await s.send("\x1b");
        await s.until(() => !s.statusLine().includes("EDIT"), 1500, "raw Escape leaves EDIT before another key");
        await s.status("SOURCE │ READ");
        await s.keys("v");
        await s.status("SOURCE │ VISUAL");
        await s.keys("escape");
        s.expect(!s.statusLine().includes("VISUAL"), "Escape leaves VISUAL before another key");
        await s.keys("escape");
        await s.status("SOURCE │ READ");
        s.expect(!/EDIT|VISUAL/.test(s.statusLine()), "Escape in READ keeps SOURCE view, reading");
      },
    }),
  ),
  {
    area: "editing",
    name: "source editor: the terminal's bar while typing, its own cursor again for the outside editor and at quit",
    covers: { cases: ["source-mode", "editing"], commands: ["view.source", "edit.insert", "note.edit"] },
    options: {
      open: MEETING,
      config: "[editor]\ncommand = \"sh -c 'echo CURSOR-EDITOR-PROBE'\"\n",
    },
    run: async (s) => {
      await ready(s);
      await source(s);
      await s.keys("j", "j", "i");
      await s.status("EDIT");
      s.expect(s.term.output.includes("\x1b[6 q"), "typing uses a steady terminal bar");
      await s.keys("escape");
      s.expect(!s.statusLine().includes("EDIT"), "Escape: READ again");
      const start = s.term.output.length;
      await find(s, "p", "shift+e");
      await s.until(
        () => s.term.output.slice(start).includes("CURSOR-EDITOR-PROBE"),
        3000,
        "editor ran while renderer suspended",
      );
      const beforeEditor = s.term.output.slice(start).split("CURSOR-EDITOR-PROBE")[0]!;
      s.expect(/\x1b\[(?:0)? q/.test(beforeEditor), "suspend restores cursor before the outside editor");
      await s.status("SOURCE │ READ");
      await s.quit();
      s.expect(/\x1b\[(?:0)? q/.test(s.term.output), "quit restores the terminal cursor style");
    },
  },
  // --- motions --------------------------------------------------------------------------------
  {
    area: "editing",
    name: "motions: j k h l, words, row ends, top and bottom, headings, paragraphs, pages; the ctrl and alt arrows",
    covers: {
      cases: ["cursor"],
      commands: [
        "cursor.down",
        "cursor.up",
        "cursor.right",
        "cursor.left",
        "cursor.line_start",
        "cursor.word_next",
        "cursor.word_end",
        "cursor.word_prev",
        "cursor.line_end",
        "cursor.first_nonblank",
        "cursor.bottom",
        "cursor.top",
        "cursor.heading_next",
        "cursor.heading_prev",
        "cursor.paragraph_next",
        "cursor.paragraph_prev",
        "cursor.half_down",
        "cursor.half_up",
        "cursor.page_down",
        "cursor.page_up",
      ],
    },
    options: { open: HANDBOOK },
    run: async (s) => {
      await ready(s);
      await moveTo(s, ["j", "j", "j", "j", "j", "j"], (l) => l > 3, "j to move down");
      const down = pos(s).line;
      await moveTo(s, ["k", "k", "k"], (l) => l < down, "k to move up");
      await s.keys("g", "g", "]", "]", "j", "j"); // a body row, with words on it
      // Each key must move the right way from where the cursor was (strictly: not a check that passes when nothing
      // happened).
      const col = () => pos(s).col;
      await moveTo(s, ["l", "l", "l"], (_, c) => c === 4, "l to move right three");
      await moveTo(s, ["h"], (_, c) => c === 3, "h to move left one");
      await moveTo(s, ["0"], (_, c) => c === 1, "0 to go to the row start");
      await moveTo(s, ["w"], (_, c) => c > 1, "w to the next word");
      const w1 = col();
      await moveTo(s, ["e"], (_, c) => c > w1, "e to that word's end");
      const e1 = col();
      await moveTo(s, ["b"], (_, c) => c < e1, "b back a word");
      await moveTo(s, ["$"], (_, c) => c > 5, "$ to the row end");
      await moveTo(s, ["^"], (_, c) => c === 1, "^ back to the first non-blank");
      await moveTo(s, ["ctrl+right"], (_, c) => c > 5, "ctrl+right to the row's end (KEY-D6)");
      await moveTo(s, ["ctrl+left"], (_, c) => c === 1, "ctrl+left to the row's start");
      await moveTo(s, ["shift+g"], (l) => l > 1100, "G to the bottom");
      await moveTo(s, ["g", "g"], (l) => l === 1, "gg to the top");
      await moveTo(s, ["]", "]"], (l) => l >= 6, "]] to the next heading");
      const h = pos(s).line;
      await moveTo(s, ["]", "]"], (l) => l > h, "]] again");
      await moveTo(s, ["[", "["], (l) => l === h, "[[ back a heading");
      await moveTo(s, ["}", "}"], (l) => l > h, "} to the next paragraph");
      const p = pos(s).line;
      await moveTo(s, ["{"], (l) => l < p, "{ back a paragraph");
      await moveTo(s, ["ctrl+d"], (l) => l > p, "ctrl+d half a page down");
      const d = pos(s).line;
      await moveTo(s, ["ctrl+u"], (l) => l < d, "ctrl+u half a page up");
      await moveTo(s, ["pagedown"], (l) => l > d, "pagedown");
      const pd = pos(s).line;
      await moveTo(s, ["pageup"], (l) => l < pd, "pageup");
      await moveTo(s, ["ctrl+end"], (l) => l > 1100, "ctrl+end");
      await moveTo(s, ["ctrl+home"], (l) => l === 1, "ctrl+home");
      // By paragraph, as } and { (KEY-D6): the first stop is the blank row under the title, on its line still.
      await moveTo(s, ["alt+down", "alt+down"], (l) => l > 1, "alt+down twice: two paragraphs on");
      const ap = pos(s).line;
      await moveTo(s, ["alt+up"], (l) => l < ap, "alt+up: back a paragraph");
      await moveTo(s, ["ctrl+down"], (l) => l > 1100, "ctrl+down: the bottom");
      await moveTo(s, ["ctrl+up"], (l) => l === 1, "ctrl+up: the top");
      await moveTo(s, ["alt+pagedown"], (l) => l > 1, "alt+pagedown: half a page down");
      const hp = pos(s).line;
      await moveTo(s, ["alt+pageup"], (l) => l < hp, "alt+pageup: half a page up");
    },
  },
  {
    area: "editing",
    name: "motions: f F t T ; , on the line; % to the matching bracket, in the render and in source mode",
    covers: {
      cases: ["cursor"],
      commands: ["cursor.find_char", "cursor.find_repeat", "cursor.line_end", "view.source", "cursor.match_bracket"],
    },
    options: { open: HANDBOOK },
    run: async (s) => {
      await ready(s);
      await s.keys("]", "]", "j", "j", "0"); // onto the O1 decision line
      await s.until(() => pos(s).line > 6, 3000, "a body line");
      await moveTo(s, ["f", "e"], (_, c) => c > 1, "fe to an e");
      const c1 = pos(s).col;
      await moveTo(s, [";"], (_, c) => c > c1, "; to the next e");
      const c2 = pos(s).col;
      await moveTo(s, [","], (_, c) => c < c2, ", back to the previous e");
      const before = pos(s).col;
      await moveTo(s, ["t", "s"], (_, c) => c > before, "ts to just before the next s");
      // From the row's end, backwards: F onto an e, T to just after the D of "Decision", the row's first word.
      await moveTo(s, ["$"], (_, c) => c > 20, "$ to the row's end");
      const end = pos(s).col;
      await moveTo(s, ["shift+f", "e"], (_, c) => c < end && c > 2, "Fe back to an e");
      await moveTo(s, ["shift+t", "D"], (_, c) => c === 2, "TD back to just after the D");
      // The O1 heading's date, in brackets: % to the other one by the text (KEY-D5), in the render as in source mode;
      // ctrl+\ back.
      await moveTo(s, ["g", "g", "]", "]", "f", "("], (l, c) => l === 6 && c > 20, "]] f ( onto O1's date");
      const date = pos(s).col;
      await moveTo(s, ["%"], (_, c) => c === date + "(2025-02".length, "% in the render to the closing bracket");
      await moveTo(s, ["ctrl+\\"], (_, c) => c === date, "ctrl+\\ back to the opening one");
      await source(s);
      await moveTo(s, ["0", "f", "("], (_, c) => c > 1, "f( onto the bracket");
      const open = pos(s).col;
      await moveTo(s, ["%"], (_, c) => c === open + "(2025-02".length, "% to the closing bracket");
      await moveTo(s, ["%"], (_, c) => c === open, "% back to the opening one");
    },
  },
  {
    area: "editing",
    name: "screen and lines: ctrl+g and :120 go to a line; H M L; zz zt zb move the view, never the cursor",
    covers: {
      cases: ["cursor"],
      commands: [
        "cursor.goto_line",
        "cursor.screen_top",
        "cursor.screen_bottom",
        "cursor.screen_middle",
        "scroll.top",
        "scroll.bottom",
        "scroll.center",
      ],
    },
    options: { open: HANDBOOK },
    run: async (s) => {
      await ready(s);
      await moveTo(s, ["ctrl+g"], () => true, "the line prompt");
      await s.type("300");
      await moveTo(s, ["enter"], (l) => l === 300, "ctrl+g 300 to line 300");
      await s.keys(":");
      await s.type("120");
      await moveTo(s, ["enter"], (l) => l === 120, ":120 to line 120");
      await s.keys("shift+h");
      const top = pos(s).line;
      await s.keys("shift+l");
      await s.until(() => pos(s).line > top + 20, 3000, "L a screen below H");
      const bottom = pos(s).line;
      await s.keys("shift+m");
      await s.until(() => pos(s).line > top && pos(s).line < bottom, 3000, "M between H and L");
      // zt, zb and zz put the cursor's line where H, L and M land: each pair agrees, so a scroll that went nowhere
      // (or anywhere else) moves the cursor on the second key.
      const here = pos(s).line;
      for (const [z, key, what] of [
        ["t", "shift+h", "zt then H"],
        ["b", "shift+l", "zb then L"],
        ["z", "shift+m", "zz then M"],
      ] as const) {
        await s.keys("z", z);
        s.expect(pos(s).line === here, `z${z} moves the view, never the cursor`);
        await s.keys(key);
        s.expect(pos(s).line === here, `${what}: the same line`);
      }
    },
  },

  // --- selection and copy ---------------------------------------------------------------------
  {
    area: "editing",
    name: "visual: v and V select, o swaps ends, y copies, esc leaves",
    covers: {
      cases: ["selection"],
      commands: ["visual.char", "visual.swap", "visual.yank", "visual.line", "copy.selection", "visual.exit"],
    },
    options: { open: HANDBOOK },
    run: async (s) => {
      await ready(s);
      await s.keys("]", "]", "j", "j");
      await s.until(() => pos(s).line > 6, 3000, "a body line");
      const c0 = pos(s).col;
      await s.keys("v");
      await s.status("VISUAL");
      await moveTo(s, ["l", "l", "l"], (_, c) => c === c0 + 3, "v l l l: three columns on");
      await moveTo(s, ["o"], (_, c) => c === c0, "o to the selection's other end");
      await s.keys("y");
      await s.message(/copied 4 characters/);
      await s.until(() => [...s.clipboard()].length === 4, 3000, "v l l l y to copy four characters");
      await s.keys("shift+v");
      await s.status("V-LINE");
      await s.keys("j", "ctrl+c");
      await s.until(() => s.clipboard().split("\n").length === 2, 3000, "V j ctrl+c to copy two whole rows");
      await s.keys("v", "l");
      await s.status("VISUAL");
      await s.keys("escape");
      await s.status("READ");
    },
  },
  {
    area: "editing",
    name: "copy: yy the row, yp the path, yr a reference, yl a link",
    covers: { cases: ["copy"], commands: ["copy.path", "copy.ref", "copy.smart", "copy.link"] },
    options: { open: HANDBOOK },
    run: async (s) => {
      await ready(s);
      // What each copied, read back from the clipboard file (SLIPBOX_CLIPBOARD=file).
      const copied = async (keys: string[], ok: (text: string) => boolean, what: string) => {
        await s.keys(...keys);
        await s.until(() => ok(s.clipboard()), 3000, what);
      };
      await s.keys("]", "]", "j", "j");
      await copied(["y", "p"], (t) => t.endsWith("handbook/operations-handbook.md"), "yp to copy the note's path");
      await copied(["y", "r"], (t) => /^handbook\/operations-handbook\.md:\d+$/.test(t), "yr to copy path:line");
      await copied(["y", "y"], (t) => t.includes("Decision"), "yy to copy the row");
      await s.keys("g", "g");
      await find(s, "g", "k"); // onto a link (the handbook has one)
      await copied(["y", "l"], (t) => /^https:\/\/example\.org\//.test(t), "yl to copy the link's target");
    },
  },
  {
    area: "editing",
    name: "typing: as in a desktop editor — shift+arrows select, typing replaces, ctrl+z and ctrl+y while typing, pagedown; in READ shift+right selects, d changes nothing (DF-D15)",
    covers: {
      cases: ["selection", "editing"],
      commands: ["view.source", "edit.insert", "cursor.right", "file.save"],
    },
    options: at("~/notes/projects/kestrel-v2-3.md"),
    run: async (s) => {
      const NOTE = "~/notes/projects/kestrel-v2-3.md";
      await ready(s);
      await source(s);
      await line(s, 19); // "Two things carried the release, …"
      await s.keys("0", "i");
      await s.status("EDIT");
      // shift+right three times, as a terminal sends it: "Two" selected; typing replaces it.
      for (let i = 0; i < 3; i++) await s.keys("shift+right");
      await s.type("TWO");
      await s.see("TWO things carried");
      await s.notSee("TWOTwo");
      // ctrl+z undoes while typing, and typing goes on; ctrl+y redoes.
      await s.keys("ctrl+z");
      await s.see("Two things carried");
      await s.notSee("TWO things carried");
      await s.status("EDIT");
      await s.keys("ctrl+y");
      await s.see("TWO things carried");
      await s.status("EDIT");
      // pagedown moves a page while typing, still typing: what's typed lands there.
      await moveTo(s, ["pagedown"], (l) => l > 39, "pagedown a page down while typing");
      await s.status("EDIT");
      const paged = pos(s).line;
      await s.keys("home");
      await s.type("PAGED ");
      await s.keys("escape");
      await s.status("SOURCE");
      // Not typing: shift+right selects (a visual selection), and d changes nothing (KEY-D17); typing, delete deletes it.
      await line(s, 19);
      await s.keys("0", "w");
      await moveTo(
        s,
        ["shift+right", "shift+right", "shift+right", "shift+right", "shift+right"],
        (l, c) => l === 19 && c === 10,
        "shift+right over things",
      );
      await s.status("VISUAL");
      await s.keys("d", "escape");
      await s.status("SOURCE │ READ");
      await s.see("TWO things carried");
      await line(s, 19);
      await s.keys("0", "w", "i", ..."things".split("").map(() => "shift+right"), "delete", "escape");
      await s.see("TWO  carried the release");
      await s.keys("ctrl+s");
      await s.file(
        NOTE,
        (t) => t.split("\n")[18] === "TWO  carried the release, and everything else was small enough to ignore.",
        "TWO typed over Two, things deleted, written",
      );
      const lines = s.read(NOTE).split("\n");
      s.expect(
        lines[paged - 1]?.startsWith("PAGED ") === true,
        `PAGED typed on line ${paged}, where pagedown went:\n${lines.slice(paged - 3, paged + 2).join("\n")}`,
      );
      s.expect(lines.filter((l) => l.includes("PAGED")).length === 1, "PAGED typed once");
    },
  },

  // --- SOURCE view, READ's vim grammar ------------------------------------------------------------
  {
    area: "editing",
    name: "source mode: i a I A o O type; esc; u, ctrl+y, U; ctrl+z, ctrl+y while typing; ctrl+s writes",
    covers: {
      cases: ["source-mode", "editing", "save"],
      commands: [
        "view.source",
        "edit.insert",
        "edit.append",
        "edit.insert_line_start",
        "edit.append_line_end",
        "edit.open_below",
        "edit.open_above",
        "file.save",
        "edit.undo",
        "edit.redo",
      ],
    },
    options: { open: MEETING },
    run: async (s) => {
      await ready(s);
      await s.keys("ctrl+k", "k");
      await s.status("SOURCE");
      await s.keys("i");
      await s.status("EDIT");
      await s.type("[i]");
      await s.keys("escape");
      await s.keys("a");
      await s.type("[a]");
      await s.keys("escape", "shift+i");
      await s.type("[I]");
      await s.keys("escape", "shift+a");
      await s.type("[A]");
      await s.keys("escape", "o");
      await s.type("[o]");
      await s.keys("escape", "shift+o");
      await s.type("[O]");
      await s.keys("escape");
      await s.status("• unsaved");
      await s.keys("ctrl+s");
      await s.file(
        MEETING,
        (t) => ["[i]", "[a]", "[I]", "[A]", "[o]", "[O]"].every((x) => t.includes(x)),
        "all six inserts saved",
      );
      // u takes the last insert away, ctrl+y and U bring it back (ctrl+r finds and replaces: KEY-D6).
      await s.keys("u");
      await s.notSee("[O]");
      await s.keys("ctrl+y");
      await s.see("[O]");
      await s.keys("u");
      await s.notSee("[O]");
      await s.keys("shift+u");
      await s.see("[O]");
      await s.ex("w");
      await s.file(MEETING, (t) => t.includes("[O]"), "the redone insert saved");
      // The desktop's undo and redo, ctrl+z and ctrl+y, not typing.
      await s.keys("shift+a");
      await s.type(" (undo me)");
      await s.keys("escape", "ctrl+z");
      await s.notSee("(undo me)");
      await s.keys("ctrl+y");
      await s.see("(undo me)");
    },
  },
  {
    area: "editing",
    name: "no Normal mode: x d d p in READ change nothing; typing deletes, replaces and copies a selection, ctrl+d, Join and Toggle case",
    covers: {
      cases: ["editing", "source-mode"],
      commands: ["cursor.bottom", "edit.open_below", "palette.open", "edit.join", "edit.toggle_case", "file.save"],
    },
    options: { open: MEETING },
    run: async (s) => {
      await ready(s);
      const before = s.read(MEETING);
      await s.keys("ctrl+k", "k");
      await s.status("SOURCE │ READ");
      // Normal mode's editing keys, gone with it (KEY-D2, KEY-D17): in READ they change nothing (the text at the end).
      await s.keys("shift+g", "x", "d", "d", "p", "shift+p");
      /** A command of the palette's (f1), picked, typing on. */
      const pick = async (name: string) => {
        await s.keys("f1");
        await s.type(name);
        await s.keys("enter");
        await s.status("SOURCE │ EDIT");
      };
      // What each did, while typing (the design's list): a selection deleted, typed over; the line copied and put
      // above; to the line's end deleted; the next line joined; the selection's case toggled.
      await s.keys("o");
      await s.status("SOURCE │ EDIT");
      await s.type("alpha beta gamma delta");
      await s.keys("home", ..."alpha ".split("").map(() => "shift+right"), "delete"); // beta gamma delta
      await s.keys(..."beta".split("").map(() => "shift+right"));
      await s.type("BETA"); // BETA gamma delta
      await s.keys("ctrl+c", "ctrl+v", "up"); // the line again above it, the cursor on it
      await s.keys("home", ..."BETA ".split("").map(() => "right"), "ctrl+d"); // "BETA ", its space kept
      await pick("Join lines"); // after its own space, no other
      await s.keys("home", ..."BETA".split("").map(() => "shift+right"));
      await pick("Toggle case");
      await s.keys("escape", "escape", "ctrl+s");
      await s.file(MEETING, (t) => t === `${before}beta BETA gamma delta\n`, "the exact result of those keys");
    },
  },
  {
    area: "editing",
    name: "selecting in SOURCE view: in READ, V and d change nothing; while typing, ctrl+l's lines indented, outdented, deleted",
    covers: {
      cases: ["selection", "source-mode"],
      commands: ["visual.line", "file.save"],
    },
    options: { open: MEETING },
    run: async (s) => {
      await ready(s);
      const before = s.read(MEETING);
      const lines = before.split("\n"); // its last element is the empty string after the last line break
      const last = lines.length - 2; // the last line's index
      await s.keys("ctrl+k", "k");
      await s.status("SOURCE │ READ");
      // Visual mode selects and copies, and changes nothing (KEY-D17).
      await s.keys("shift+g", "shift+v", "k");
      await s.status("SOURCE │ V-LINE");
      await s.keys("d", "x", ">", "escape"); // nothing changed: the lines compared below
      await s.status("SOURCE │ READ");
      // Typing: ctrl+l l l, the last two lines; tab indents them, kept selected, shift+tab outdents, delete deletes.
      await s.keys("shift+g", "i", "up", "ctrl+l", "l", "l", "escape", "tab", "ctrl+s");
      await s.file(
        MEETING,
        (t) => {
          const l = t.split("\n");
          return [last - 1, last].every((i) => l[i] !== lines[i] && /^\s/.test(l[i]!) && l[i]!.trim() === lines[i]);
        },
        "tab indenting the two lines ctrl+l l l selected",
      );
      await s.keys("shift+tab", "ctrl+s");
      await s.file(MEETING, (t) => t === before, "shift+tab outdenting them again, still selected");
      // The last line has no line after it for ctrl+l to reach: its text goes, the line left empty, as in a desktop editor.
      await s.keys("delete", "escape", "ctrl+s");
      const expected = [...lines.slice(0, last - 1), "", ""].join("\n");
      await s.file(MEETING, (t) => t === expected, "delete taking the two lines away");
    },
  },
  {
    area: "editing",
    name: "READ's vim grammar in SOURCE view: counts, F, v i ( and v i W copied, *; typing's alt+backspace and ctrl+u",
    covers: {
      cases: ["editing"],
      commands: [
        "view.source",
        "cursor.word_next",
        "cursor.find_char",
        "visual.char",
        "visual.yank",
        "find.word_next",
        "edit.open_below",
        "file.save",
      ],
    },
    options: at(OCT5),
    run: async (s) => {
      await ready(s);
      const before = s.read(OCT5);
      await source(s);
      // "Mon, Tue, Wed, …": 4w onto Wed, F back to the comma before it, v y copies it.
      await line(s, 16);
      await s.keys("0", "4", "w"); // each comma a word of its own, as in vim
      await s.until(() => pos(s).col === "Mon, Tue, ".length + 1, 3000, "4w onto Wed");
      await s.keys("shift+f", ",", "v", "y");
      await s.until(() => s.clipboard() === ",", 3000, "F, then v y: the comma copied");
      // "`queue.drain(batch)`": v i ( selects inside the brackets, v i W the whole of it; y copies each.
      await line(s, 37);
      await s.keys("0", "f", "(", "v", "i", "(", "y");
      await s.until(() => s.clipboard() === "batch", 3000, "v i ( y: inside the brackets copied");
      await s.keys("v", "i", "shift+w", "y");
      await s.until(() => s.clipboard() === "`queue.drain(batch)`", 3000, "v i W y: the whole of it copied");
      // "The retry change is in. The retry ceiling …": * to the second.
      await line(s, 48);
      await s.keys("0", "w");
      const first = pos(s).col;
      await s.keys("*");
      await s.until(() => pos(s).line === 48 && pos(s).col > first, 3000, "* to the next retry on the line");
      // A line typed, its last word taken by alt+backspace (ctrl+w: the window keys), the rest by ctrl+u.
      await s.keys("o");
      await s.type("typo word");
      await s.keys("alt+backspace"); // typo
      await s.type("fixed");
      await s.keys("ctrl+u"); // what was typed on the line
      await s.type("final");
      await s.keys("escape", "ctrl+s");
      // Nothing changed but the line typed: READ's keys only moved, selected and copied.
      const expected = withLine(
        before,
        48,
        "The retry change is in. The retry ceiling is in. The retry alert is not, and I keep forgetting that.\nfinal",
      );
      await s.file(OCT5, (t) => t === expected, "the exact result of those keys");
    },
  },
  {
    area: "editing",
    name: "o in the render types a line under the cursor's at once, in the lens; a terminal's paste goes nowhere in READ, types in EDIT",
    covers: {
      cases: ["editing", "lens"],
      commands: ["edit.open_below", "edit.append_line_end", "view.source", "file.save"],
    },
    options: at(OCT5),
    run: async (s) => {
      await ready(s);
      const before = s.read(OCT5);
      await s.status("RENDER │ READ");
      await findText(s, "Ask Aiko to look");
      // One o: the lens, a line under the cursor's, typed into (KEY-D3).
      await s.keys("o");
      await s.status("RENDER │ EDIT");
      await s.type("xy");
      await s.keys("escape", "ctrl+s");
      await s.status("RENDER │ READ");
      const typed = before.replace(
        "Ask Aiko to look at the preview image.\n",
        "Ask Aiko to look at the preview image.\nxy\n",
      );
      await s.file(OCT5, (t) => t === typed, "a line typed under Aiko's, the lens closed");
      await s.notSee("editing · line");
      // A paste as the terminal sends it (bracketed): in READ, nowhere (KEY-D17); typing, at the cursor.
      await source(s);
      await moveTo(s, ["shift+g"], (l) => l > 70, "the last line");
      await s.paste("ZZ"); // nowhere: the line's start has no ZZ at the end
      await s.keys("shift+a");
      await s.paste("ZZ");
      await s.keys("escape", "ctrl+s");
      await s.file(OCT5, (t) => t === typed.replace("That is the day.", "That is the day.ZZ"), "the paste typed");
    },
  },

  // --- lines, changes, cut, comments, spelling --------------------------------------------------
  {
    area: "editing",
    name: "moving lines: from the palette, from the render; ctrl+l's lines together, one undo step",
    covers: {
      cases: ["editing"],
      commands: ["edit.move_line_down", "edit.move_line_up", "palette.open", "edit.undo", "file.save"],
    },
    options: at(SEPT1),
    run: async (s) => {
      await ready(s);
      const before = s.read(SEPT1);
      await findText(s, "Lunch: walk");
      // From the render, the command starts typing in the lens (editor.edit_in) and moves the line at once (KEY-D10).
      // Its keys went: alt+shift+up and down select by paragraph (KEY-D6, KEY-D10).
      await s.ex("Move line down");
      await s.status("RENDER │ EDIT");
      const is =
        (...want: string[]) =>
        () =>
          order(s).join(" ") === want.join(" ");
      await s.until(is("Morning", "Afternoon", "Lunch", "Evening", "Tomorrow"), 3000, "Lunch moved below Afternoon");
      await s.keys("ctrl+l", "l", "l", "escape");
      // From a selection the palette has its lines' range typed ('<,'>), and a command's name after it is matched.
      await s.keys("f1");
      await s.type("Move line up");
      await s.keys("enter");
      await s.until(is("Morning", "Lunch", "Evening", "Afternoon", "Tomorrow"), 3000, "ctrl+l l l: two lines moved up");
      // escape lets the selection go, then closes the lens; u in READ undoes the two lines' move, a step of its own.
      await s.keys("escape", "escape");
      await s.status("RENDER │ READ");
      await s.keys("u");
      await s.until(is("Morning", "Afternoon", "Lunch", "Evening", "Tomorrow"), 3000, "u: the two lines' move undone");
      await s.keys("ctrl+s");
      await s.file(
        SEPT1,
        (t) =>
          t ===
          before.replace("- Lunch: walk\n- Afternoon: write it up\n", "- Afternoon: write it up\n- Lunch: walk\n"),
        "the moved line saved",
      );
    },
  },
  {
    area: "editing",
    name: "the change list: g ; and g , walk the places changed; g i types where it last stopped",
    covers: {
      cases: ["changes"],
      commands: ["view.source", "edit.append_line_end", "change.prev", "change.next", "edit.insert_last", "file.save"],
    },
    options: at("~/notes/daily/2026-08-17.md"),
    run: async (s) => {
      const NOTE = "~/notes/daily/2026-08-17.md";
      await ready(s);
      await source(s);
      await line(s, 31); // "Wrong for a road bike."
      await s.keys("shift+a");
      await s.type(" Very.");
      await s.keys("escape");
      await line(s, 73); // "Ride tomorrow if the rain holds."
      await s.keys("shift+a");
      await s.type(" Or not.");
      await s.keys("escape");
      await moveTo(s, ["g", "g"], (l) => l === 1, "gg to the top");
      await moveTo(s, ["g", ";"], (l) => l === 73, "g; to the newest change");
      await moveTo(s, ["g", ";"], (l) => l === 31, "g; to the one before");
      await moveTo(s, ["g", ","], (l) => l === 73, "g, to the newer one again");
      await s.keys("g", ",");
      await s.message(/newest change/);
      // gi: typing again where it last stopped — the end of line 73, wherever the cursor is now.
      const end = "Ride tomorrow if the rain holds. Or not.".length + 1;
      await s.keys("g", "g", "g", "i");
      await s.status("EDIT");
      await moveTo(s, [], (l, c) => l === 73 && c === end, "gi at the end of the last change");
      await s.type("!");
      await s.keys("escape", "ctrl+s");
      await s.file(
        NOTE,
        (t) =>
          t.split("\n")[30] === "Wrong for a road bike. Very." &&
          t.split("\n")[72] === "Ride tomorrow if the rain holds. Or not.!",
        "both changes and gi's saved",
      );
    },
  },
  {
    area: "editing",
    name: "cut and paste: in READ ctrl+x and ctrl+v change nothing; typing, ctrl+x cuts the cursor's line and ctrl+v puts it above the cursor's",
    covers: { cases: ["copy", "editing"], commands: ["edit.cut", "edit.paste", "file.save"] },
    options: at(SEPT1),
    run: async (s) => {
      await ready(s);
      const before = s.read(SEPT1);
      await findText(s, "Lunch: walk");
      // In READ a cut and a paste change nothing, and say so (KEY-D17).
      await s.keys("ctrl+x", "ctrl+v");
      await s.message("READ types nothing — i, a or o types here");
      await s.status("RENDER │ READ");
      // Typing: the cursor's line cut whole; a line down, put above it, as a line.
      await s.keys("i", "ctrl+x");
      await s.notSee("Lunch: walk");
      await s.until(() => s.clipboard().includes("- Lunch: walk"), 3000, "the cut line on the clipboard");
      await s.keys("down", "ctrl+v");
      await s.until(
        () => order(s).join(" ") === "Morning Afternoon Lunch Evening Tomorrow",
        3000,
        "the line put above Evening",
      );
      await s.keys("ctrl+s");
      await s.file(
        SEPT1,
        (t) =>
          t ===
          before.replace("- Lunch: walk\n- Afternoon: write it up\n", "- Afternoon: write it up\n- Lunch: walk\n"),
        "the line moved by cut and paste, saved",
      );
    },
  },
  {
    area: "editing",
    name: "comments: ctrl+/ comments a line out and back in, and ctrl+l's lines together, while typing",
    covers: {
      cases: ["editing"],
      commands: ["view.live", "file.save"],
    },
    options: at(SEPT1),
    run: async (s) => {
      await ready(s);
      const before = s.read(SEPT1);
      await findText(s, "Lunch: walk");
      await leader(s, "n", "l");
      await s.status("RENDER │ EDIT");
      // A note's comments are HTML's.
      await s.keys("ctrl+/");
      await s.see("<!-- - Lunch: walk -->");
      await s.keys("ctrl+/");
      await s.notSee("<!-- - Lunch: walk -->");
      await s.see("- Lunch: walk");
      // ctrl+l l l, the line and the next: both out, then both in.
      await s.keys("ctrl+l", "l", "l", "escape", "ctrl+/");
      await s.see("<!-- - Lunch: walk -->");
      await s.see("<!-- - Afternoon: write it up -->");
      await s.keys("ctrl+/");
      await s.notSee("<!-- - Afternoon: write it up -->");
      await s.notSee("<!-- - Lunch: walk -->");
      // The selection let go, the lens closed; on Lunch again, one line out.
      await s.keys("escape", "escape");
      await s.status("RENDER │ READ");
      await findText(s, "Lunch: walk");
      await s.keys("i", "ctrl+/", "ctrl+s");
      await s.file(
        SEPT1,
        (t) => t === before.replace("- Lunch: walk\n", "<!-- - Lunch: walk -->\n"),
        "one line commented",
      );
      // Rendered again, the comment isn't drawn.
      await s.keys("escape");
      await s.notSee("editing · line");
      await s.notSee("Lunch: walk");
      await s.see("Afternoon: write it up");
    },
  },
  {
    area: "editing",
    name: "spelling: ] s and [ s go to a misspelt word, z = puts a suggestion in, z g adds it to your words",
    covers: {
      cases: ["editing", "ui"],
      commands: ["ui.spell", "spell.next", "spell.prev", "spell.suggest", "spell.add", "edit.undo"],
    },
    options: at("~/notes/reading/okuma-notlari.md"),
    run: async (s) => {
      const misspelt = () => s.cliIn("~/notes", "spell", "reading/okuma-notlari.md").out;
      s.expect(misspelt().includes("kitpa"), `the CLI finds kitpa misspelt:\n${misspelt()}`);
      await ready(s);
      await s.keys("ctrl+k", "s", "o", "escape");
      await s.message("Spelling: on");
      // "Bu hafta iki kitpa okudum": the note's one misspelt word (its code span's isn't).
      // The dictionaries load in the background: [ s from the end, until it lands.
      await s.retry(
        () => s.keys("shift+g", "[", "s"),
        () => pos(s).line === 8,
        "[ s back to kitpa",
        1000,
        20000,
      );
      await moveTo(s, ["g", "g", "]", "s"], (l, c) => l === 8 && c === 14, "] s onto kitpa");
      await s.keys("z", "=");
      await s.see("kitap");
      await s.keys("enter");
      await s.see("iki kitap okudum");
      await s.status("unsaved");
      await s.keys("u");
      await s.see("iki kitpa okudum");
      await s.keys("z", "g");
      await s.message('"kitpa" added to your words');
      // Your words are the CLI's too.
      await s.until(() => !misspelt().includes("kitpa"), 3000, "kitpa no longer misspelt for the CLI");
    },
  },
  {
    area: "editing",
    name: "spelling: while a dictionary loads, keys are answered and ] s says so; let go, ] s goes to the misspelt",
    covers: { cases: ["ui"], commands: ["ui.spell", "spell.next"] },
    options: {
      ...at("~/notes/reading/okuma-notlari.md"),
      // Turkish as your own dictionary, its words at a path of the check's, held before they're built.
      config: '[spell]\ndictionaries = { tr = "{dir}/dict/tr.dic" }\n',
      ...holdingSpell("{dir}/dict/tr.dic"),
      setup: (s) => ownDictionary(s, "tr"),
    },
    run: async (s) => {
      await ready(s);
      await s.keys("ctrl+k", "s", "o", "escape");
      await s.message("Spelling: on");
      await heldSpell(s, "the spell checker's thread waiting before it builds Turkish");
      // Held: keys answered, and ] s says the dictionaries are loading.
      await moveTo(s, ["g", "g", "j", "j", "j"], (l) => l > 1, "j answered while the dictionary loads");
      await s.keys("]", "s");
      await s.message("spelling: its dictionaries are loading");
      s.expect(holdState(s) === "waiting", `the thread still held, not ${holdState(s)}`);
      // Let go: built, and ] s goes to the note's one misspelt word, "kitpa" (column 14), not its code span's.
      await letGoSpell(s);
      const there = () => pos(s).line === 8 && pos(s).col === 14;
      await s.retry(() => s.keys("g", "g", "]", "s"), there, "] s onto kitpa", 1000, 20000);
    },
  },
  // typos: off
  {
    area: "editing",
    name: "spelling: a dictionary that won't load is said once; the note's other languages still check it",
    covers: { cases: ["ui"], commands: ["ui.spell", "spell.next"] },
    options: {
      ...at("~/notes/reading/two-languages.md"),
      // zz's words a folder: there, but nothing to read. English as your own, held before it's built: frames drawn
      // after zz failed, while English still loads, each ask about zz again.
      config: '[spell]\ndictionaries = { zz = "{dir}/dict/zz.dic", en = "{dir}/dict/en.dic" }\n',
      ...holdingSpell("{dir}/dict/en.dic"),
      setup: (s) => {
        mkdirSync(join(s.dir, "dict", "zz.dic"), { recursive: true });
        writeFileSync(join(s.dir, "dict", "zz.aff"), "SET UTF-8\n");
        ownDictionary(s, "en");
        s.write("~/notes/reading/two-languages.md", "---\nlang: [zz, en]\n---\nThis has a recieve.\n");
      },
    },
    run: async (s) => {
      const said = /spelling: zz's dictionary didn't load \(/;
      await ready(s);
      await s.keys("ctrl+k", "s", "o", "escape");
      await s.message("Spelling: on");
      await s.message(said);
      await heldSpell(s, "English held before it's built");
      // Frames drawn while English waits, each asking about zz again; then English let go, held no longer than that.
      await s.keys("j", "k", "j", "k");
      await letGoSpell(s);
      // English checks the note: ] s onto its typo.
      const there = () => pos(s).line === 4 && pos(s).col === 12;
      await s.retry(() => s.keys("g", "g", "]", "s"), there, "] s onto recieve", 1000, 20000);
      // zz said once, all those frames since, as the messages list has it (its floating box gone first).
      await s.notSee(said);
      await s.ex("messages");
      await s.see("Spelling: on");
      const lines = s.screen().filter((row) => said.test(row));
      s.expect(lines.length === 1, `said once, not ${lines.length} times:\n${lines.join("\n")}`);
    },
  },
  // typos: on

  // --- tabs, saving, quitting -----------------------------------------------------------------
  {
    area: "editing",
    name: "pinned tabs: a link from a pinned tab opens in a new one; close all keeps the pinned",
    covers: { cases: ["tabs"], commands: ["tab.pin", "link.follow", "tab.close_all"] },
    options: at(SEPT1),
    run: async (s) => {
      await ready(s);
      await s.keys("ctrl+t", "m");
      await s.see(/1 \S+ 2026-09-01\.md/);
      await follow(s, "Q4 OKRs");
      await opened(s, "projects/q4-okrs.md");
      await s.see(/2 q4-okrs\.md/);
      await s.see(/1 \S+ 2026-09-01\.md/);
      await s.keys("ctrl+t", "shift+q");
      await s.notSee(/2 q4-okrs\.md/);
      await s.see(/1 \S+ 2026-09-01\.md/);
      await opened(s, "daily/2026-09-01.md");
    },
  },
  {
    area: "editing",
    name: "save all: :wa writes every changed note, on screen or not; the word count follows the typing",
    covers: {
      cases: ["save", "words"],
      commands: ["view.source", "edit.open_below", "switcher.open", "file.save_all"],
    },
    options: at(SEPT1),
    run: async (s) => {
      const AUG17 = "~/notes/daily/2026-08-17.md";
      await ready(s);
      const words = () => Number(/([\d,]+) words/.exec(s.statusLine())?.[1]?.replaceAll(",", "") ?? Number.NaN);
      await s.until(() => words() > 100, 3000, "the note's word count");
      const w0 = words();
      await source(s);
      await s.keys("shift+g", "o");
      await s.type("Three more words");
      await s.keys("escape");
      await s.until(() => words() === w0 + 3, 3000, `the word count from ${w0} to ${w0 + 3}`);
      await s.status("unsaved");
      // Another note in its place, changed too: both unsaved, one of them off the screen.
      await open(s, "2026-08-17");
      await source(s);
      await s.keys("shift+g", "o");
      await s.type("Another line");
      await s.keys("escape");
      await s.status("unsaved");
      await s.ex("wa");
      await s.file(
        SEPT1,
        (t) => t.endsWith("Tomorrow: the all-hands\n- Three more words\n"), // o goes on with the list
        "the note off the screen saved",
      );
      await s.file(AUG17, (t) => t.endsWith("rain holds.\nAnother line\n"), "the note on the screen saved");
      await s.until(() => !s.statusLine().includes("unsaved"), 3000, "nothing unsaved");
    },
  },
  {
    area: "editing",
    name: "save and quit: :wq writes and exits",
    covers: { cases: ["save"], commands: ["view.source", "app.save_quit"] },
    options: { open: MEETING },
    run: async (s) => {
      await ready(s);
      await s.keys("ctrl+k", "k");
      await s.status("SOURCE");
      await s.keys("shift+g", "o");
      await s.type("last words");
      await s.keys("escape");
      await s.ex("wq");
      await s.until(() => s.exited(), 5000, "slipbox to exit");
      s.expect(s.exitCode() === 0, `exit 0, not ${s.exitCode()}`);
      s.expect(s.read(MEETING).includes("last words"), ":wq wrote the note");
    },
  },
  {
    area: "editing",
    name: "quitting: q closes a split; on the last window it says ctrl+q, and :q quits",
    covers: { cases: ["save", "windows"], commands: ["window.split_side", "window.close", "window.close_or_quit"] },
    options: { open: HANDBOOK },
    run: async (s) => {
      await ready(s);
      const windows = () => s.text().split("§ ").length - 1;
      await s.until(() => windows() === 1, 3000, "one window");
      await s.keys("ctrl+w", "v");
      await s.until(() => windows() === 2, 3000, "two windows");
      await s.keys("q");
      await s.until(() => windows() === 1, 3000, "q closed one");
      await s.keys("q");
      await s.message(/ctrl\+q/);
      await s.ex("q");
      await s.until(() => s.exited(), 5000, ":q on the last window quits");
      s.expect(s.exitCode() === 0, `exit 0, not ${s.exitCode()}`);
    },
  },
  {
    area: "editing",
    name: "find: N from the bottom finds the match above; ctrl+f shift+f opens a note at a match in the vault",
    covers: { cases: ["find", "vault-find"], commands: ["find.open", "cursor.bottom", "find.prev", "find.vault"] },
    options: { open: HANDBOOK },
    run: async (s) => {
      await ready(s);
      await s.keys("/");
      await s.type("Weather");
      await s.keys("enter", "shift+g", "shift+n");
      await s.until(() => pos(s).line < 1200 && pos(s).line > 1, 3000, "N found a match above");
      await find(s, "shift+f");
      await s.type("Tomasz: book the courier");
      await s.keys("enter");
      await s.see(/match(es)? in 1 file/);
      await s.keys("enter");
      await opened(s, MEETING);
      await s.until(() => pos(s).line === 17, 3000, "the cursor on the match's line");
    },
  },

  // --- outside changes, reload, autosave -------------------------------------------------------
  {
    area: "editing",
    name: "conflict: an agent writes while you have changes; the prompt; :w! and :e!",
    covers: {
      cases: ["conflict"],
      commands: ["view.source", "note.resolve", "file.save_force", "file.revert"],
    },
    options: { open: MEETING },
    run: async (s) => {
      await ready(s);
      await s.keys("ctrl+k", "k");
      await s.status("SOURCE");
      await s.keys("shift+g", "o");
      await s.type("mine");
      await s.keys("escape");
      await s.status("unsaved");
      s.write(MEETING, `${s.read(MEETING)}\ntheirs\n`);
      await s.see("(l) Load theirs", 5000);
      await s.keys("escape");
      await s.notSee("(l) Load theirs");
      // ctrl+f p c brings the prompt back: its choices again (the toast alone would say "changed on disk").
      await find(s, "p", "c");
      await s.see("(l) Load theirs");
      await s.keys("escape");
      await s.ex("w!");
      await s.file(MEETING, (t) => t.includes("mine") && !t.includes("theirs"), "yours written over theirs");
      await s.keys("o");
      await s.type("unsaved");
      await s.keys("escape");
      await s.status("• unsaved");
      const typed = () => s.screen().some((r) => /\s\d+\s+unsaved(\s|$)/.test(r));
      s.expect(typed(), "the typed line on screen");
      await s.ex("e!");
      await s.until(() => !s.statusLine().includes("unsaved"), 3000, "the changes dropped");
      await s.until(() => !typed(), 3000, "the typed line gone from the screen, not just the marker");
      s.expect(!s.read(MEETING).includes("unsaved"), "e! wrote nothing");
    },
  },
  {
    area: "editing",
    name: "reload: ctrl+f p shift+r on a note with unsaved changes, the file as it was — asks to discard; n keeps them, autosave still on; y reloads, u brings them back (DF-D6)",
    covers: {
      cases: ["autosave", "reload"],
      commands: ["view.source", "file.reload", "edit.undo"],
    },
    options: { open: MEETING, config: "[editor]\nautosave_ms = 6000\n" },
    run: async (s) => {
      await ready(s);
      const before = s.read(MEETING);
      await s.keys("ctrl+k", "k");
      await s.status("SOURCE");
      await s.keys("shift+g", "o");
      await s.type("kept after n");
      await s.keys("escape");
      await s.status("unsaved");
      await find(s, "p", "shift+r");
      await s.see("Discard your changes to meetings/2026-09-14-weekly.md?");
      s.expect(s.rowOf("(l) Load theirs") < 0, "not the conflict prompt: the file hasn't changed");
      await s.keys("n");
      await s.notSee("Discard your changes");
      await s.see("kept after n");
      await s.status("unsaved");
      s.expect(
        !s.statusLine().includes("differs from disk"),
        `kept as an edit, not a conflict kept (autosave off):\n${s.statusLine()}`,
      );
      // Autosave was left on: with no key pressed, it writes the text kept.
      await s.file(MEETING, (t) => t.includes("kept after n"), "autosave to write the text kept", 15000);
      await s.message("autosaved");
      // Again, and y: the file as it is on disk; u brings the changes back.
      await s.keys("o");
      await s.type("dropped by y");
      await s.keys("escape");
      await s.status("unsaved");
      await find(s, "p", "shift+r");
      await s.see("Discard your changes to meetings/2026-09-14-weekly.md?");
      await s.keys("y");
      await s.notSee("dropped by y");
      await s.until(() => !s.statusLine().includes("unsaved"), 3000, "the note as saved");
      await s.see("kept after n");
      s.expect(!s.read(MEETING).includes("dropped by y") && s.read(MEETING) !== before, "the file as autosave left it");
      await s.keys("u");
      await s.see("dropped by y");
    },
  },

  // --- the lens -------------------------------------------------------------------------------
  {
    area: "editing",
    name: "lens: space n l types in place; the palette grows, shrinks and resizes it; esc closes it",
    covers: {
      cases: ["lens"],
      commands: ["view.live", "palette.open", "lens.grow", "lens.shrink", "lens.reset", "file.save"],
    },
    options: { open: HANDBOOK },
    run: async (s) => {
      await ready(s);
      await s.keys("]", "]", "j", "j");
      await leader(s, "n", "l");
      await s.status("RENDER │ EDIT");
      await s.see("editing · line");
      // Its size by hand, from the palette (KEY-D10): a block more, one less, its own size; typing all along.
      const lines = () => /editing · lines? (\d+)(?:–(\d+))?/.exec(s.text())?.slice(1).map(Number) ?? [];
      const size = () => {
        const [a, b] = lines();
        return (b ?? a!) - a! + 1;
      };
      const pick = async (name: string) => {
        await s.keys("f1");
        await s.type(name);
        await s.keys("enter");
      };
      const before = size();
      await pick("Grow the lens");
      await s.until(() => size() > before, 3000, "Grow the lens");
      const grown = size();
      await pick("Shrink the lens");
      await s.until(() => size() < grown, 3000, "Shrink the lens");
      await pick("Shrink the lens");
      await s.until(() => size() < before, 3000, "Shrink the lens again, smaller than it opened");
      await pick("Lens to its own size");
      await s.until(() => size() === before, 3000, "Lens to its own size");
      await s.status("RENDER │ EDIT");
      await s.keys("end");
      await s.type(" (lens)");
      await s.keys("ctrl+s");
      await s.file(HANDBOOK, (t) => t.includes(" (lens)"), "the lens edit saved");
      await s.keys("escape");
      await s.notSee("editing · line");
      await s.status("RENDER │ READ");
    },
  },
  {
    area: "editing",
    name: "lens: a link followed from it opens the new note in READ — its text drawn, i types there; ctrl+f b back to the first",
    covers: {
      cases: ["lens"],
      commands: ["palette.open", "link.follow", "edit.insert", "file.save", "history.back"],
    },
    options: at(OCT5),
    run: async (s) => {
      const W41 = "~/notes/weekly/2026-W41.md";
      await ready(s);
      const before = { oct5: s.read(OCT5), w41: s.read(W41) };
      // Onto the link's text in the render, then the lens there, typing.
      await findText(s, "is due by Friday noon");
      await s.keys("0", "f", "w", "i");
      await s.status("RENDER │ EDIT");
      await s.see("The [week's review](../weekly/2026-W41.md) is due by Friday noon");
      await s.until(() => pos(s).line === 73 && pos(s).col === 6, 3000, "the cursor on the link's text");
      // Followed from the palette (enter types a line break here): the weekly note in READ (KEY-D25).
      await s.keys("f1");
      await s.type("Follow link");
      await s.keys("enter");
      await s.see("Week 41, 5 October onwards");
      await s.notSee("Wrote  it  down  twice");
      await opened(s, "weekly/2026-W41.md");
      await s.status("RENDER │ READ");
      // Typing on its line 9 changes that line. Down to it by j, a row at a time (:9 would be a jump, which ctrl+f b goes
      // back from first); a blank row between blocks says the line above it.
      await s.retry(
        () => s.keys("j"),
        () => pos(s).line >= 9,
        "j down to line 9",
        500,
      );
      s.expect(pos(s).line === 9, `j onto line 9, not ${pos(s).line}`);
      await s.keys("0", "i", "Z", "escape", "ctrl+s");
      await s.file(
        W41,
        (t) => t === withLine(before.w41, 9, `Z${before.w41.split("\n")[8]}`),
        "Z typed at its line 9's start",
      );
      s.expect(s.read(OCT5) === before.oct5, "the daily note untouched");
      // Back: the daily note's own text again.
      await find(s, "b");
      await opened(s, "daily/2026-10-05.md");
      await s.see("The week's review is due by Friday noon");
      await s.notSee("Week 41, 5 October onwards");
    },
  },

  // --- tasks ----------------------------------------------------------------------------------
  {
    area: "editing",
    name: "tasks: ctrl+k t ticks a checkbox in the render and writes it — the innermost of nested ones; in source mode with unsaved changes, in the text",
    covers: { cases: ["tasks"], commands: ["task.toggle", "view.source", "edit.open_below"] },
    options: at("~/notes/daily/2026-08-21.md"),
    run: async (s) => {
      const NOTE = "~/notes/daily/2026-08-21.md";
      await ready(s);
      const before = s.read(NOTE);
      await findText(s, "Look in the other bag");
      await s.keys("ctrl+k", "t");
      await s.message("done ✓");
      // Only that one character, of the innermost task: its parents keep theirs.
      const ticked = before.replace("    - [ ] Look in the other bag", "    - [x] Look in the other bag");
      await s.file(NOTE, (t) => t === ticked, "the innermost task ticked on disk, nothing else");
      // With unsaved changes, the tick is in the text, as an edit: the file waits for a save.
      await source(s);
      await s.keys("shift+g", "o");
      await s.type("one more");
      await s.keys("escape");
      await findText(s, "Charger and the adapter");
      await s.keys("ctrl+k", "t");
      await s.message("done ✓ (unsaved)");
      await s.see("- [x] Charger and the adapter");
      s.expect(s.read(NOTE) === ticked, "the file untouched while unsaved");
    },
  },
  {
    area: "editing",
    name: "tasks: none in a data file — ctrl+k t on a `- [ ]` in a YAML string changes nothing",
    covers: { cases: ["tasks-tags"], commands: ["task.toggle"] },
    options: at("~/work/kestrel/config/base.yaml"),
    run: async (s) => {
      const FILE = "~/work/kestrel/config/base.yaml";
      await ready(s);
      const before = s.read(FILE);
      await findText(s, "bump tiles");
      await s.keys("ctrl+k", "t");
      await s.message("no task here");
      s.expect(s.read(FILE) === before, "the file untouched");
      s.expect(!s.statusLine().includes("unsaved"), "nothing changed in the text either");
    },
  },

  // --- new notes ------------------------------------------------------------------------------
  {
    area: "editing",
    name: "create: ctrl+f p n a note, typed and saved; the explorer's N a folder and n a note in it; :mkdir",
    covers: { cases: ["new-note"], commands: ["file.create", "file.save", "explorer.cycle", "folder.create"] },
    options: { open: HANDBOOK },
    run: async (s) => {
      await ready(s);
      await find(s, "p", "n");
      await s.see("new note in handbook/");
      await s.type("checklist");
      await s.keys("enter");
      await s.status("EDIT");
      await s.type("First item");
      await s.keys("escape", "ctrl+s");
      await s.file("handbook/checklist.md", (t) => t === "# checklist\n\nFirst item\n", "the new note saved");
      // In the explorer: a folder, then a note in it.
      // space e goes around the explorer: open, focused, closed.
      for (let i = 0; i < 3; i++) {
        await leader(s, "e");
        if (
          await s.status("FILES", 1000).then(
            () => true,
            () => false,
          )
        )
          break;
      }
      await s.status("FILES");
      await s.keys("shift+n");
      await s.see("new folder in");
      await s.type("ideas");
      await s.keys("enter");
      await s.see("ideas");
      await s.keys("n");
      await s.type("spark");
      await s.keys("enter");
      await s.status("ideas/spark.md");
      s.expect(s.exists("handbook/ideas/spark.md") || s.exists("ideas/spark.md"), "the note made in the new folder");
      await s.keys("escape"); // the new note opened typing
      await s.ex("mkdir /archive/2026");
      await s.until(() => s.exists("archive/2026"), 3000, ":mkdir from the vault's root");
    },
  },

  // --- the scratch, the context, the hand-off ---------------------------------------------------
  {
    area: "editing",
    name: "scratch: add, shown floating at once, typing a note; esc then q closes it; open, copy, an entry, clear",
    covers: {
      cases: ["scratch"],
      commands: [
        "scratch.add",
        "scratch.open",
        "scratch.copy",
        "scratch.copy_entry",
        "scratch.delete_entry",
        "scratch.clear",
      ],
    },
    run: async (s) => {
      await ready(s);
      await s.keys("j", "j");
      // What's added shows at once, the scratch floating over the note, typing a note after it (D229); esc then q,
      // back in the note.
      await leader(s, "s", "a");
      await s.see(SCRATCH_FLOATING);
      await s.status(/EDIT .*scratch/);
      await s.type("check the date");
      await s.keys("escape", "q");
      await s.notSee(SCRATCH_FLOATING);
      await s.status(/home\.md/);
      await leader(s, "s", "s");
      await s.see(SCRATCH_FLOATING);
      await s.keys("escape"); // it opens typing (KEY-D25): READ, for the keys
      await s.keys("ctrl+l", "y", "s");
      await s.message("copied");
      // What space s a added: when, home's third row, with its path and line, and the note on it (D268).
      const entry =
        /^\*\*When:\*\* [\d-]+ [\d:]+ UTC[+-][\d:]+\\\n\*\*At:\*\* `home\.md:\d+`\\\n\*\*Note:\*\* check the date\n$/;
      await s.until(() => entry.test(s.clipboard()), 3000, "the scratch holding home.md:line and its note");
      // An entry of its own: copied, deleted — esc never closes the scratch, q does.
      await s.keys("escape");
      await s.keys("ctrl+l", "y", "shift+s");
      await s.message("copied the entry");
      await leader(s, "s", "x");
      await s.message("entry deleted");
      await s.see(SCRATCH_FLOATING);
      await s.keys("u", "q");
      await s.notSee(SCRATCH_FLOATING);
      await leader(s, "s", "d");
      await s.see("Clear the scratch?"); // a question: its own window
      await s.type("y");
      await s.keys("ctrl+l", "y", "s");
      await s.message("the scratch is empty");
    },
  },
  {
    area: "editing",
    name: "scratch: on the right — space s r; the UI settings make it where it opens; a capture goes there, typing a note",
    covers: { cases: ["scratch"], commands: ["scratch.open_right", "ui.scratch_in"] },
    run: async (s) => {
      await ready(s);
      await leader(s, "s", "r");
      await s.status(/scratch/);
      await s.see(/[┃│] scratch\s/); // the window on the right, its title
      await s.keys("q");
      await s.notSee(/[┃│] scratch\s/);
      await s.status(/home\.md/);
      // On the right from now on: picked in the UI settings.
      await leader(s, "u", "u");
      await s.see("UI settings");
      await s.type("Scratch opens");
      await s.keys("enter");
      await s.message("Scratch opens: on the right");
      await leader(s, "s", "s");
      await s.see(/[┃│] scratch\s/);
      s.expect(s.rowOf(SCRATCH_FLOATING) < 0, "not floating");
      // Back in the note, a capture: the cursor in the scratch beside it, typing its note.
      await s.keys("ctrl+w", "w");
      await s.status(/home\.md/);
      await s.keys("j", "j");
      await leader(s, "s", "a");
      await s.message("added to the scratch");
      await s.see(/home\.md:\d+/);
      await s.status(/EDIT .*scratch/);
      await s.type("ask why");
      await s.keys("escape");
      await s.see("ask why");
      s.expect(s.rowOf(SCRATCH_FLOATING) < 0, "on the right, not floating");
    },
  },
  {
    area: "editing",
    name: "context: a note's context copied for an agent — what it links to, what links to it",
    covers: { cases: ["scratch"], commands: ["switcher.open", "context.copy"] },
    run: async (s) => {
      await ready(s);
      await open(s, "kenji-mori");
      await s.keys("ctrl+l", "y", "a");
      await s.message("copied the context of people/kenji-mori.md");
      await s.until(() => s.clipboard().startsWith("# Context: people/kenji-mori.md\n"), 3000, "the bundle copied");
      s.expect(s.clipboard().includes("`projects/variable-star-survey.md:1-"), "what it links to, with its lines");
      s.expect(/`home\.md:1-\d+` — links to people\/kenji-mori\.md/.test(s.clipboard()), "what links to it");
    },
  },
  {
    area: "editing",
    name: "hand-off: ctrl+f p shift+e runs the editor and comes back; send to a remote editor",
    covers: { cases: ["editing"], commands: ["note.edit", "file.send", "file.send_pick"] },
    // Each editor leaves a file behind, so the check is that it really ran, with the note's path.
    options: {
      config: `[editor]\ncommand = "sh -c 'echo $0 > $1' {file} {dir}/ran-edit"\nremote = ["sh -c 'echo $0 > $1' {file} {dir}/ran-send"]\n`,
    },
    run: async (s) => {
      const ran = (what: string) => join(s.dir, what);
      await ready(s);
      await find(s, "p", "shift+e");
      await s.until(() => existsSync(ran("ran-edit")), 5000, "the editor to run");
      await s.status("home.md", 5000);
      s.expect(readFileSync(ran("ran-edit"), "utf8").trim().endsWith("home.md"), "the editor got the note");
      await find(s, "p", "s");
      await s.until(() => existsSync(ran("ran-send")), 5000, "the remote editor to run");
      s.expect(readFileSync(ran("ran-send"), "utf8").trim().endsWith("home.md"), "the remote editor got the note");
      await find(s, "p", "shift+s");
      await s.keys("escape");
    },
  },

  // --- safety ---------------------------------------------------------------------------------
  {
    area: "editing",
    name: "safety: a note's control sequences, read, in source mode and edited in the lens, never reach the terminal",
    covers: { cases: ["safety"], commands: ["view.source", "view.live"] },
    options: at("~/notes/research/terminal-escapes-in-logs.md"),
    run: async (s) => {
      await ready(s);
      const title = s.title();
      /** What the note holds, as a terminal would act on it: never sent. */
      const leaked = () =>
        ["\x1b]0;you have been pwned", "\x1b]52;c;SGVsbG8=", "\x1b[2J\x1b[Hcleared", "\x1b]8;;https://evil"].filter(
          (x) => s.term.output.includes(x),
        );
      await s.see("Terminal escapes in logs");
      await source(s);
      await s.see("sets the window title");
      await findText(s, "sets the window title");
      await leader(s, "n", "l");
      await s.status("RENDER │ EDIT");
      await s.keys("end");
      await s.type(" (seen)");
      await s.keys("escape");
      await s.see("(seen)");
      s.expect(leaked().length === 0, `sent to the terminal: ${JSON.stringify(leaked())}`);
      s.expect(s.osc52().length === 0, `a copy made: ${JSON.stringify(s.osc52())}`);
      s.expect(!/pwned/.test(s.title()) && s.title() === title, `the title changed: ${JSON.stringify(s.title())}`);
      s.expect(s.topBar().includes("slipbox"), "the top bar still drawn: the screen never cleared");
    },
  },
];

export const LEFT_OUT_EDITING: LeftOut = {};
