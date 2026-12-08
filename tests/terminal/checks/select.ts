// SELECT, `ctrl+l` (PNL-T3): its which-key panel on the reference set's retro and incident week — moves extending a
// selection, a copy leaving; a paragraph reflowed by `i p t w`; a row cut from READ, in EDIT after; a mark changed by
// `t b`, `t` open after; brackets and what's in them deleted by `o (` and `d`; opened while typing, `escape` back to it
// with the selection, typed over.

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
      await s.keys("ctrl+k");
      await s.status(CHIP.sourceRead);
      // Opened: its chip and its list; a move extends from the cursor; c copies, leaving it, in READ.
      await findText(s, "Pasted from");
      await s.keys("ctrl+l");
      await s.status(SELECT);
      await s.see("C-l › select");
      await s.keys("right", "right", "right", "right", "right");
      await s.keys("c");
      await s.until(() => s.clipboard() === "Pasted", 3000, "ctrl+l, five rights, c: the word copied");
      await s.status(/^ SOURCE [│|] VISUAL /); // the selection kept, a visual one in READ
      await s.keys("escape");
      await s.status(CHIP.sourceRead);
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
      await s.keys("ctrl+k");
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
];
