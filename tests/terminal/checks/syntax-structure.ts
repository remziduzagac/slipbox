// The structure of what's edited: text objects by a note's tree and a fenced block's language, the syntax jumps, and
// growing the selection — in a note of the reference set with sections, lists, links and fenced TypeScript and Python.

import { type Check, pos } from "../check.ts";
import type { Session } from "../session.ts";
import { at, findText, ready } from "./editing.ts";

const NOTE = "~/notes/projects/sync-rewrite.md";

/** To line `n` by the command line (`:42`), at its start. */
async function line(s: Session, n: number): Promise<void> {
  await s.ex(String(n));
  await s.until(() => pos(s).line === n, 3000, `the cursor on line ${n}`);
}

/** Keys, then the cursor waited for at a line (a jump into a fenced block asks the syntax thread first). */
async function jump(s: Session, keys: string[], n: number, what: string): Promise<void> {
  await s.keys(...keys);
  await s.until(() => pos(s).line === n, 5000, `${what}: on line ${n}, not ${s.statusLine()}`);
}

/** Copied, as `ctrl+c` copies (the selection kept, PNL-D34): what the clipboard holds after, waited for; then escape
 *  lets the selection go. */
async function copied(s: Session, ok: (text: string) => boolean, what: string): Promise<void> {
  await s.keys("ctrl+c");
  await s.until(() => ok(s.clipboard()), 3000, `${what}: copied ${JSON.stringify(s.clipboard().slice(0, 80))}`);
  await s.keys("escape");
  await s.until(() => !/ selected /.test(s.statusLine()), 3000, `${what}: the selection gone`);
}

/** A selection on the status line: its words said, READ's chip kept. */
const selecting = (s: Session) => s.status(/^ SOURCE [│|] READ .* \d+ words? selected /);

export const SYNTAX_STRUCTURE: Check[] = [
  {
    area: "editing",
    name: "structure: ctrl+f g o, g m, g a and back in a note's fenced blocks; alt+o grows a word to its section, alt+i back; SELECT's i k, o l, o h, i o, o f select and c copies, changing nothing",
    covers: {
      cases: ["editing", "cursor", "selection"],
      commands: [
        "cursor.block_next",
        "cursor.block_prev",
        "cursor.function_next",
        "cursor.function_prev",
        "cursor.argument_next",
        "cursor.argument_prev",
        "visual.grow",
        "visual.shrink",
        "view.source",
      ],
    },
    options: at(NOTE),
    run: async (s) => {
      await ready(s);
      await s.keys("ctrl+k", "k");
      await s.status("SOURCE");

      // The fenced blocks, from the top: the file tree's (31), RetryPolicy's TypeScript (50), and back.
      await s.keys("ctrl+home");
      await jump(s, ["ctrl+f", "g", "o", "escape"], 31, "] o to the first fenced block");
      await jump(s, ["ctrl+f", "g", "o", "escape"], 50, "] o to the TypeScript");
      await jump(s, ["ctrl+f", "g", "shift+o", "escape"], 31, "[ o back");
      // Inside them, by their language: the constructor is the first function, its parameters the arguments.
      await jump(s, ["ctrl+f", "g", "m", "escape"], 52, "] f to the constructor");
      await jump(s, ["ctrl+f", "g", "a", "escape"], 53, "] a to maxAttempts");
      await jump(s, ["ctrl+f", "g", "a", "escape"], 54, "] a to baseMs");
      await jump(s, ["ctrl+f", "g", "shift+a", "escape"], 53, "[ a back to maxAttempts");
      await jump(s, ["ctrl+f", "g", "shift+m", "escape"], 52, "[ f back to the constructor");

      // alt+o from a word: the paragraph, the item, the list, the section; y copies the section.
      await line(s, 176);
      await findText(s, "branch");
      await s.until(() => pos(s).line === 176 && pos(s).col === 15, 3000, "the cursor on branch");
      await s.keys("alt+o");
      await selecting(s);
      await s.keys("alt+o", "alt+o", "alt+o", "alt+o");
      await copied(
        s,
        (t) => t.startsWith("## Ledger\n") && t.endsWith("on for everyone since 2026-09-30."),
        "alt+o five times from branch: the Ledger section",
      );
      // Grown as far, then alt+i back step by step to the word.
      await line(s, 176);
      await findText(s, "branch");
      await s.keys("alt+o", "alt+o", "alt+o", "alt+o", "alt+o", "alt+i", "alt+i", "alt+i", "alt+i");
      await copied(s, (t) => t === "branch", "alt+o five times, alt+i four: the word again");
      // And from the word, alt+i: the cursor alone, where it was.
      await line(s, 176);
      await findText(s, "branch");
      await s.keys("alt+o");
      await selecting(s);
      await s.keys("alt+i");
      await s.until(
        () => !/ selected /.test(s.statusLine()) && pos(s).line === 176 && pos(s).col === 15,
        3000,
        `alt+i from the word: no selection, the cursor on branch (${s.statusLine()})`,
      );

      // The text objects select in SELECT (ctrl+l), and c copies and leaves it: nothing written.
      const before = s.read(NOTE);
      const yanked = async (keys: string[], ok: (t: string) => boolean, what: string) => {
        await s.keys(...keys);
        await s.until(() => ok(s.clipboard()), 3000, `${what}: copied ${JSON.stringify(s.clipboard().slice(0, 80))}`);
      };
      // i k: the link's text.
      await line(s, 182);
      await yanked(["ctrl+l", "i", "k", "c"], (t) => t === "Aiko's page", "ctrl+l i k c to copy the link's text");
      await s.keys("escape");
      // o l: a list item, its whole line, its text alone (a selection by characters).
      await line(s, 177);
      await yanked(
        ["ctrl+l", "o", "l", "c"],
        (t) => t === '- Bramble the dashboard: "Bramble queue", owned by Malik.',
        "ctrl+l o l c to copy the item's line",
      );
      await s.keys("escape");
      // o h: the Queue states section, its heading to the next of its level.
      await line(s, 131);
      await yanked(
        ["ctrl+l", "o", "h", "c"],
        (t) => t.startsWith("## Queue states\n") && t.includes("The columns are all unbreakable tokens"),
        "ctrl+l o h c to copy the section",
      );
      await s.keys("escape");
      // i o: the Python's lines, as rows; c copies them.
      await line(s, 75);
      await yanked(
        ["ctrl+l", "i", "o", "c"],
        (t) => t.startsWith("async def apply_batch(") && !t.includes("```"),
        "ctrl+l i o c: the Python's lines",
      );
      await s.keys("escape");
      // o f: the TypeScript's delay method, by the fence's language.
      await line(s, 59);
      await yanked(
        ["ctrl+l", "o", "f", "c"],
        (t) => t.includes("delay(attempt: number): number {") && t.includes("Math.random") && !t.includes("shouldPark"),
        "ctrl+l o f c to copy the delay method",
      );
      await s.keys("escape");
      s.expect(s.read(NOTE) === before, "nothing written: the text objects only copied");
      await s.status("SOURCE │ READ");
    },
  },
];
