// The read view's keys by the note's text (KEY-D5): a count in FIND before a move, the matching bracket, growing and
// shrinking the selection, a text object in SELECT. The editing area's, in a file of its own.

import { CHIP, type Check, HANDBOOK, moveTo, pos } from "../check.ts";
import type { Session } from "../session.ts";
import { findText, ready, source } from "./editing.ts";

/** Copied with `key` (`ctrl+c`, or SELECT's `c`), the selection kept (PNL-D34): what the clipboard holds after, waited
 *  for; then escape lets the selection go. */
async function copied(s: Session, want: (text: string) => boolean, what: string, key = "ctrl+c"): Promise<void> {
  await s.keys(key);
  await s.until(() => want(s.clipboard()), 3000, `${what}: copied ${JSON.stringify(s.clipboard().slice(0, 80))}`);
  await s.keys("escape");
  await s.until(() => !/ selected /.test(s.statusLine()), 3000, `${what}: the selection gone`);
}

export const READING_KEYS: Check[] = [
  {
    area: "editing",
    name: "read view: ctrl+f 3 space j and ctrl+f 4 l; ctrl+\\, ctrl+shift+\\ to the matching bracket; alt+o and alt+i; ctrl+l i ( by the text",
    covers: {
      cases: ["cursor", "selection"],
      commands: ["cursor.down", "cursor.goto_line", "cursor.match_bracket", "visual.grow", "visual.shrink"],
    },
    options: { open: HANDBOOK },
    run: async (s) => {
      await ready(s);
      s.expect(!s.statusLine().includes("SOURCE"), "the note opens in the read view");
      // A count in FIND: 3 space j where down down down goes, and back with 3 space k; 4 l onto the note's fourth line.
      await moveTo(s, ["ctrl+f", "g", "h", "escape"], (l) => l === 6, "ctrl+f g h onto O1's heading");
      const start = pos(s);
      await moveTo(s, ["ctrl+f", "3", "space", "j", "escape"], (l) => l > start.line, "ctrl+f 3 space j down");
      const three = pos(s);
      await moveTo(
        s,
        ["ctrl+f", "3", "space", "k", "escape"],
        (l, c) => l === start.line && c === start.col,
        "ctrl+f 3 space k back up",
      );
      await s.keys("down", "down", "down");
      await s.until(() => pos(s).line === three.line && pos(s).col === three.col, 3000, "down ×3 where the count went");
      await moveTo(s, ["ctrl+f", "4", "l", "escape"], (l) => l === 4, "ctrl+f 4 l onto line 4");
      // The heading's date in brackets: ctrl+\ from the opening one to the closing one, ctrl+shift+\ back.
      await findText(s, "(2025-02");
      await s.until(() => pos(s).line === 6 && pos(s).col > 20, 3000, `found O1's date, not ${s.statusLine()}`);
      const open = pos(s).col;
      await moveTo(s, ["ctrl+\\"], (_, c) => c === open + "(2025-02".length, "ctrl+\\ to the closing bracket");
      await moveTo(s, ["ctrl+shift+\\"], (_, c) => c === open, "ctrl+shift+\\ back to the opening one");
      // ctrl+l i ( from the opening bracket: the date alone; SELECT's c copies, leaving it.
      await s.keys("ctrl+l", "i", "(");
      await s.status(/ selected /);
      await copied(s, (t) => t === "2025-02", "ctrl+l i ( on the heading's date", "c");
      // alt+o from a word: the word, then its paragraph; alt+i back to the word.
      await findText(s, "operational decision lives");
      await s.keys("alt+o");
      await s.status(/ selected /);
      await copied(s, (t) => t === "operational", "alt+o: the word");
      await findText(s, "operational decision lives");
      await s.keys("alt+o", "alt+o");
      await copied(
        s,
        (t) => t.startsWith("Decision: Every operational decision") && t.includes("(there are plenty)."),
        "alt+o twice: the paragraph, as drawn",
      );
      await findText(s, "operational decision lives");
      await s.keys("alt+o", "alt+o", "alt+i");
      await copied(s, (t) => t === "operational", "alt+o twice, alt+i: the word again");
    },
  },
  {
    area: "editing",
    name: "motions: ctrl+\\ to the matching bracket, in the render and in source mode",
    covers: {
      cases: ["cursor"],
      commands: ["view.source", "cursor.match_bracket"],
    },
    options: { open: HANDBOOK },
    run: async (s) => {
      await ready(s);
      // The O1 heading's date, in brackets: ctrl+\ to the other one by the text (KEY-D5), in the render as in source
      // mode; ctrl+\ back. (f, t and their repeats went with READ's vim keys, PNL-T6.)
      await findText(s, "(2025-02");
      await s.until(() => pos(s).line === 6 && pos(s).col > 20, 3000, `onto O1's date, not ${s.statusLine()}`);
      const date = pos(s).col;
      await moveTo(
        s,
        ["ctrl+\\"],
        (_, c) => c === date + "(2025-02".length,
        "ctrl+\\ in the render to the closing bracket",
      );
      await moveTo(s, ["ctrl+\\"], (_, c) => c === date, "ctrl+\\ back to the opening one");
      await source(s);
      await moveTo(s, ["ctrl+left"], (_, c) => c === 1, "ctrl+left to the line's start");
      await findText(s, "(2025-02");
      await s.until(() => pos(s).line === 6 && pos(s).col > 1, 3000, `onto the bracket, not ${s.statusLine()}`);
      const open = pos(s).col;
      await moveTo(s, ["ctrl+\\"], (_, c) => c === open + "(2025-02".length, "ctrl+\\ to the closing bracket");
      await moveTo(s, ["ctrl+\\"], (_, c) => c === open, "ctrl+\\ back to the opening one");
    },
  },
  {
    area: "editing",
    name: "selection: shift+right selects, SELECT's s swaps ends, ctrl+c copies and keeps it, ctrl+l l rows, esc lets it go",
    covers: {
      cases: ["selection"],
      commands: ["visual.swap", "copy.selection", "visual.select_line"],
    },
    options: { open: HANDBOOK },
    run: async (s) => {
      await ready(s);
      await s.keys("ctrl+f", "g", "h", "escape", "down", "down");
      await s.until(() => pos(s).line > 6, 3000, "a body line");
      const c0 = pos(s).col;
      // READ's selection is typing's (PNL-D34): shift with a move makes it, the chip still READ.
      await moveTo(s, ["shift+right", "shift+right", "shift+right"], (_, c) => c === c0 + 3, "three columns on");
      await s.status(/^ RENDER [│|] READ .* selected /);
      await moveTo(s, ["ctrl+l", "s", "escape"], (_, c) => c === c0, "SELECT's s to the selection's other end");
      await s.keys("ctrl+c");
      // Four: READ's cursor is a character's cell, and the selection takes it in, as Visual mode's did.
      await s.message(/copied 4 characters/);
      await s.until(() => [...s.clipboard()].length === 4, 3000, "shift+right ×3, ctrl+c to copy four characters");
      await s.status(/ selected /); // kept
      await s.keys("escape");
      await s.until(() => !/ selected /.test(s.statusLine()), 3000, "escape lets it go");
      await s.keys("ctrl+l", "l", "down", "ctrl+c");
      await s.until(() => s.clipboard().split("\n").length === 2, 3000, "ctrl+l l down ctrl+c to copy two whole rows");
      await s.status(/^ RENDER [│|] READ .* selected /); // SELECT left by its copy, the rows kept
      await s.keys("escape");
      await s.status(CHIP.read);
      await s.until(() => !/ selected /.test(s.statusLine()), 3000, "escape lets the rows go");
    },
  },
];
