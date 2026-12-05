// The read view's keys by the note's text (KEY-D5): a count before a move, the matching bracket, growing and shrinking
// the selection, a text object after `v`. The editing area's, in a file of its own.

import { type Check, HANDBOOK, moveTo, pos } from "../check.ts";
import type { Session } from "../session.ts";
import { findText, ready } from "./editing.ts";

/** Copied with `y`, as visual mode copies and leaves: what the clipboard holds after, waited for. */
async function copied(s: Session, want: (text: string) => boolean, what: string): Promise<void> {
  await s.keys("y");
  await s.until(() => want(s.clipboard()), 3000, `${what}: copied ${JSON.stringify(s.clipboard().slice(0, 80))}`);
  await s.until(() => !s.statusLine().includes("VISUAL"), 3000, `${what}: out of visual mode`);
}

export const READING_KEYS: Check[] = [
  {
    area: "editing",
    name: "read view: 3 j and 4 g g; %, ctrl+shift+\\ to the matching bracket; alt+o and alt+i; v i ( by the text",
    covers: {
      cases: ["cursor", "selection"],
      commands: ["cursor.down", "cursor.top", "cursor.match_bracket", "visual.grow", "visual.shrink", "visual.char"],
    },
    options: { open: HANDBOOK },
    run: async (s) => {
      await ready(s);
      s.expect(!s.statusLine().includes("SOURCE"), "the note opens in the read view");
      // A count: 3 j where j j j goes, and back with 3 k; 4 g g onto the note's fourth line.
      await moveTo(s, ["]", "]"], (l) => l === 6, "]] onto O1's heading");
      const start = pos(s);
      await moveTo(s, ["3", "j"], (l) => l > start.line, "3 j down");
      const three = pos(s);
      await moveTo(s, ["3", "k"], (l, c) => l === start.line && c === start.col, "3 k back up");
      await s.keys("j", "j", "j");
      await s.until(() => pos(s).line === three.line && pos(s).col === three.col, 3000, "j j j where 3 j went");
      await moveTo(s, ["4", "g", "g"], (l) => l === 4, "4 g g onto line 4");
      // The heading's date in brackets: % from the opening one to the closing one, ctrl+shift+\ back. (From the
      // heading's marker, which maps to no character, % does nothing.)
      await moveTo(s, ["g", "g", "]", "]", "f", "("], (l, c) => l === 6 && c > 20, "]] f ( onto O1's date");
      const open = pos(s).col;
      await moveTo(s, ["%"], (_, c) => c === open + "(2025-02".length, "% to the closing bracket");
      await moveTo(s, ["ctrl+shift+\\"], (_, c) => c === open, "ctrl+shift+\\ back to the opening one");
      // v i ( from the opening bracket: the date alone.
      await s.keys("v", "i", "(");
      await s.status("VISUAL");
      await copied(s, (t) => t === "2025-02", "v i ( on the heading's date");
      // alt+o from a word: the word, then its paragraph; alt+i back to the word.
      await findText(s, "operational decision lives");
      await s.keys("alt+o");
      await s.status("VISUAL");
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
];
