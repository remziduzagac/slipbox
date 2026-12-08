// SELECT, `ctrl+l` (PNL-T3): its which-key panel on the reference set's retro and incident week — moves extending a
// selection, a copy leaving; a paragraph reflowed by `i p t w`; a row cut from READ, in EDIT after; a mark changed by
// `t b`, `t` open after; brackets and what's in them deleted by `o (` and `d`; opened while typing, `escape` back to it
// with the selection, typed over; several cursors (PNL-T4), `m n` putting one on each match, typing at the three, one
// undo.

import { type Check, CHIP } from "../check.ts";
import type { Session } from "../session.ts";
import { at, findText, ready } from "./editing.ts";
import { AT_120, wrapped } from "./reflow.ts";

const RETRO = "~/work/product/drafts/2.3-retro.md";
const WEEK = "~/notes/weekly/2026-W39.md";
/** The chip while it's open, in SOURCE view. */
const SELECT = /^ SOURCE [│|] SELECT /;

/** Saved, then the note on disk as `want`. */
async function saved(s: Session, file: string, want: string, what: string): Promise<void> {
  await s.keys("ctrl+s");
  await s.file(file, (t) => t === want, what);
}

export const SELECT_CHECKS: Check[] = [
  {
    area: "editing",
    name: "select: ctrl+l in SOURCE · READ — moves extend, c copies and leaves; i p t w reflows a paragraph; l x cuts the row, typing after",
    covers: {
      cases: ["editing"],
      commands: ["panel.select", "select.inside", "edit.reflow", "copy.selection", "visual.select_line", "edit.cut"],
    },
    options: { ...at(RETRO), size: { cols: 160, rows: 40 } },
    run: async (s) => {
      const before = s.read(RETRO);
      const jo = "- [ ] Jo: the expiry banner copy, a little softer\n";
      s.expect(before.includes(jo), "the retro has Jo's item");
      await ready(s);
      await s.keys("ctrl+k", "k");
      await s.status(CHIP.sourceRead);
      // Opened: its chip and its list; a move extends from the cursor; c copies, leaving it, in READ.
      await findText(s, "Pasted from");
      await s.keys("ctrl+l");
      await s.status(SELECT);
      await s.see("C-l › select");
      await s.keys("right", "right", "right", "right", "right");
      await s.keys("c");
      await s.until(() => s.clipboard() === "Pasted", 3000, "ctrl+l, five rights, c: the word copied");
      // The selection kept, typing's in READ (PNL-D34): its words said; escape lets it go.
      await s.status(/^ SOURCE [│|] READ .* \d+ words? selected /);
      await s.keys("escape");
      await s.status(CHIP.sourceRead);
      await s.until(() => !/ selected /.test(s.statusLine()), 3000, "the selection gone");
      // The paragraph, inside: reflowed to the repository's width, into EDIT with it; t still open; escape, READ.
      await findText(s, "What went well");
      await s.keys("ctrl+l", "i", "p", "t", "w");
      await s.message("120 columns");
      await s.status(SELECT);
      await s.keys("escape");
      await s.status(CHIP.sourceRead);
      const reflowed = wrapped(before, [AT_120[0]!]);
      await saved(s, RETRO, reflowed, "ctrl+l i p t w: the paragraph wrapped at 120");
      // A row, cut from READ: carried into EDIT, cut, the panel left, typing.
      await findText(s, "Jo: the expiry");
      await s.keys("ctrl+l", "l", "x");
      await s.status(CHIP.sourceEdit);
      await s.until(() => s.clipboard() === jo, 3000, "ctrl+l l x: Jo's item cut");
      await saved(s, RETRO, reflowed.replace(jo, ""), "Jo's item gone");
    },
  },
  {
    area: "editing",
    name: "select: ctrl+l t b changes a mark, t open after; o ( then d deletes the brackets; from EDIT, escape keeps the selection to type over",
    covers: {
      cases: ["editing"],
      commands: ["panel.select", "edit.surround_change", "select.around", "edit.delete"],
    },
    options: at(WEEK),
    run: async (s) => {
      const before = s.read(WEEK);
      const steps: [string, string][] = [
        ["**a *really* poisonous", "**a `really` poisonous"],
        [' (Malik, correctly: "a coin flip on a schedule")', " "],
        ["at sixty seconds", "at 60 seconds"],
      ];
      for (const [was] of steps) s.expect(before.includes(was), `the week has "${was}"`);
      const after = (n: number) => steps.slice(0, n).reduce((t, [was, now]) => t.replace(was, now), before);
      await ready(s);
      await s.keys("ctrl+k", "k");
      await s.status(CHIP.sourceRead);
      // t b: the mark asked for, read before the panel's keys; t stays open after; escape, back to READ.
      await findText(s, "really");
      await s.keys("ctrl+l", "t", "b", "*", "`");
      await s.status(SELECT);
      await s.keys("?"); // the list again, shrunk to the chip after an entry: t's
      await s.see("C-l › t › transform");
      await s.keys("escape");
      await s.status(CHIP.sourceRead);
      await saved(s, WEEK, after(1), "ctrl+l t b * `: the italic turned into code");
      // Around the brackets, then d: deleted, nothing copied, the panel left in EDIT.
      await findText(s, "correctly");
      await s.keys("ctrl+l", "o", "(", "d");
      await s.status(CHIP.sourceEdit);
      await s.keys("escape");
      await saved(s, WEEK, after(1).replace('(Malik, correctly: "a coin flip on a schedule")', ""), "ctrl+l o ( d");
      // From EDIT: five rights select "sixty"; escape leaves the panel, the selection kept, typing; 60 types over it.
      await findText(s, "sixty");
      await s.keys("i");
      await s.status(CHIP.sourceEdit);
      await s.keys("ctrl+l", "right", "right", "right", "right", "right", "escape");
      await s.status(CHIP.sourceEdit);
      await s.type("60");
      await saved(
        s,
        WEEK,
        after(1).replace('(Malik, correctly: "a coin flip on a schedule")', "").replace("sixty", "60"),
        "sixty typed over",
      );
    },
  },
  {
    area: "editing",
    name: "select: several cursors — from EDIT, ctrl+l m n n n on each release, the chip says 3; escape, typing changes the three; one undo takes them back",
    covers: { cases: ["editing"], commands: ["panel.select", "select.add_next"] },
    options: at(WEEK),
    run: async (s) => {
      const before = s.read(WEEK);
      s.expect(before.split("release").length === 4, "the week says release three times");
      await ready(s);
      await s.keys("ctrl+k", "k");
      await s.status(CHIP.sourceRead);
      await findText(s, "release");
      await s.keys("i");
      await s.status(CHIP.sourceEdit);
      // m n takes the word, then the next two; the panel stays open in m, its chip counting them.
      await s.keys("ctrl+l", "m", "n", "n", "n");
      await s.status(/^ SOURCE [│|] SELECT · 3 cursors /);
      // escape: back to EDIT, the three selected, the third segment saying so; typing changes each.
      await s.keys("escape");
      await s.status(/^ SOURCE [│|] EDIT +3 cursors /);
      await s.type("launch");
      await saved(s, WEEK, before.replaceAll("release", "launch"), "launch typed at the three");
      await s.keys("ctrl+z");
      await saved(s, WEEK, before, "one undo: the three back as they were");
    },
  },
  {
    area: "editing",
    name: "select: several cursors on rows — m down and m up add them, m u takes one away, typing at two; ctrl+l l l m r, typing at the rows' ends",
    covers: {
      cases: ["editing"],
      commands: ["select.add_below", "select.add_above", "select.remove_cursor", "select.row_ends"],
    },
    options: at(RETRO),
    run: async (s) => {
      const before = s.read(RETRO);
      const [write, jo] = ["- [ ] Write up the retry budget", "- [ ] Jo: the expiry"];
      s.expect(before.includes(`${write}`) && before.includes(jo), "the retro has its two items");
      await ready(s);
      await s.keys("ctrl+k", "k");
      await s.status(CHIP.sourceRead);
      // A cursor on the row below, one on the row above, that one taken away: two, typed at.
      await findText(s, "Write up");
      await s.keys("i", "ctrl+l", "m", "down", "up");
      await s.status(/^ SOURCE [│|] SELECT · 3 cursors /);
      await s.keys("u", "escape");
      await s.status(/^ SOURCE [│|] EDIT +2 cursors /);
      await s.type("NB ");
      const typed = before.replace(write, "- [ ] NB Write up the retry budget").replace(jo, "- [ ] NB Jo: the expiry");
      await saved(s, RETRO, typed, "NB typed at the two items");
      // escape leaves the first; a second, READ. The two rows selected, a cursor at each one's end, typing.
      await s.keys("escape", "escape");
      await s.status(CHIP.sourceRead);
      await findText(s, "NB Write");
      await s.keys("ctrl+l", "l", "l", "m", "r");
      await s.status(/^ SOURCE [│|] EDIT +2 cursors /);
      await s.type(" (2.4)");
      const ended = typed.replace("settled on\n", "settled on (2.4)\n").replace("softer\n", "softer (2.4)\n");
      await saved(s, RETRO, ended, "(2.4) typed at the two rows' ends");
    },
  },
  {
    area: "editing",
    name: "select: several cursors on matches — m * on a word, the find box's ctrl+l, ctrl+f f then m f; m shift+n and m j",
    covers: {
      cases: ["editing"],
      commands: ["select.every_match", "select.search_matches", "select.add_previous", "select.skip_match"],
    },
    options: at(RETRO),
    run: async (s) => {
      const before = s.read(RETRO);
      const count = (word: string) => before.split(word).length - 1;
      s.expect(
        count("banner") === 2 && count("retry") === 3 && count("copy") === 2 && count("before") === 5,
        "the retro's words, as many times as the check takes them",
      );
      await ready(s);
      await s.keys("ctrl+k", "k");
      await s.status(CHIP.sourceRead);
      // m * from READ: every banner, into EDIT, typed over.
      await findText(s, "banner");
      await s.keys("ctrl+l", "m", "*");
      await s.status(/^ SOURCE [│|] EDIT +2 cursors /);
      await s.type("notice");
      let want = before.replaceAll("banner", "notice");
      await saved(s, RETRO, want, "m *: both banners changed");
      // The find box's ctrl+l: a cursor on every retry, the box closed, typing.
      await s.keys("escape", "escape");
      await s.status(CHIP.sourceRead);
      await s.keys("ctrl+f", "f");
      await s.type("retry");
      await s.keys("ctrl+l");
      await s.status(/^ SOURCE [│|] EDIT +3 cursors /);
      await s.type("RETRY");
      want = want.replaceAll("retry", "RETRY");
      await saved(s, RETRO, want, "the find box's ctrl+l: every retry changed");
      // A search, then m f: every copy. (escape leaves the first cursor, a second the search's highlights, the third
      // goes to READ.)
      await s.keys("escape", "escape", "escape");
      await s.status(CHIP.sourceRead);
      await s.keys("ctrl+f", "f");
      await s.type("copy");
      await s.keys("enter");
      await s.keys("ctrl+l", "m", "f");
      await s.status(/^ SOURCE [│|] EDIT +2 cursors /);
      await s.type("text");
      want = want.replaceAll("copy", "text");
      await saved(s, RETRO, want, "m f: every copy changed");
      // From the third before: the previous added, then skipped for the next; the third and fourth typed over.
      await s.keys("escape", "escape", "escape");
      await s.status(CHIP.sourceRead);
      await findText(s, "before any rider");
      await s.keys("i", "ctrl+l", "m", "n", "shift+n", "j", "escape");
      await s.status(/^ SOURCE [│|] EDIT +2 cursors /);
      await s.type("ahead of");
      const parts = want.split("before");
      want = parts.map((p, i) => (i === 0 ? p : `${i === 3 || i === 4 ? "ahead of" : "before"}${p}`)).join("");
      await saved(s, RETRO, want, "m n, shift+n, j: the third and fourth before changed");
    },
  },
];
