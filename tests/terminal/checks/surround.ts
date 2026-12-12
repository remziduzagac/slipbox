// Surround: pairs of marks taken out and changed from the palette, in READ and while typing, the mark read after; and a
// mark typed over a selection while typing, closing pairs on — on the reference set's incident week, whose numbers have
// italic in bold and whose decisions have brackets around quotes.

import type { Check } from "../check.ts";
import type { Session } from "../session.ts";
import { at, findText, ready } from "./editing.ts";

const WEEK = "~/notes/weekly/2026-W39.md";

/** Saved, then the note on disk as `want`. */
async function saved(s: Session, want: string, what: string): Promise<void> {
  await s.keys("ctrl+s");
  await s.file(WEEK, (t) => t === want, what);
}

/** Into typing at `word`, and the word selected with shift+right, as a terminal sends it. */
async function selectTyping(s: Session, word: string): Promise<void> {
  await findText(s, word);
  await s.keys("i");
  await s.status("EDIT");
  for (const _ of word) await s.keys("shift+right");
}

export const SURROUND: Check[] = [
  {
    area: "editing",
    name: "surround: c s and d s from the palette in SOURCE · READ, typing after; a quote, * twice, ~ twice typed over a selection",
    covers: {
      cases: ["editing"],
      commands: ["palette.open", "edit.surround_change", "edit.surround_delete", "file.save"],
    },
    options: { ...at(WEEK), config: "[editor]\nauto_pairs = true\n" },
    run: async (s) => {
      const before = s.read(WEEK);
      const steps: [string, string][] = [
        ["**a *really* poisonous", "**a `really` poisonous"],
        ['(Malik, correctly: "a coin flip on a schedule")', 'Malik, correctly: "a coin flip on a schedule"'],
        ["at sixty seconds", 'at "sixty" seconds'],
        ["the oldest message", "the **oldest** message"],
        ["- Q4 OKR comments", "- ~~Q4 OKR comments~~"],
      ];
      for (const [was] of steps) s.expect(before.includes(was), `the week has "${was}"`);
      /** The note with the first `n` steps made. */
      const after = (n: number) => steps.slice(0, n).reduce((t, [was, now]) => t.replace(was, now), before);
      await ready(s);
      await s.keys("ctrl+k", "k");
      await s.status("SOURCE │ READ");
      /** From READ: the palette (f1), the command picked; it starts typing at the cursor, then asks for the mark. */
      const pick = async (name: string) => {
        await s.keys("f1");
        await s.type(name);
        await s.keys("enter");
      };

      // Change the surrounding marks, * then a backtick: the italic in the bold turned into code, the bold kept.
      await findText(s, "really");
      await pick("Change the surrounding marks");
      await s.keys("*", "`");
      await s.status("SOURCE │ EDIT");
      await s.keys("escape");
      await saved(s, after(1), "* then ` inside the bold");
      // Delete the surrounding marks, (: the brackets around the quote taken out, the quote kept.
      await findText(s, "correctly");
      await pick("Delete the surrounding marks");
      await s.keys("(");
      await s.keys("escape");
      await saved(s, after(2), "( around the quote");
      // While typing, closing pairs on: a quote typed over a selection wraps it; so does * twice, making it bold, and
      // ~ twice, striking it through.
      await selectTyping(s, "sixty");
      await s.keys('"', "escape", "escape"); // the selection, kept on the text inside, let go; then READ
      await selectTyping(s, "oldest");
      await s.keys("*", "*", "escape", "escape");
      await selectTyping(s, "Q4 OKR comments");
      await s.keys("~", "~", "escape", "escape");
      await s.status("SOURCE │ READ");
      await saved(s, after(5), "a quote, * twice and ~ twice, typed over a selection");
    },
  },
  {
    area: "editing",
    name: "surround while typing, from the palette: the mark read after, escape cancelling; a selection's case toggled",
    covers: {
      cases: ["editing"],
      commands: ["edit.insert", "palette.open", "edit.surround_delete", "edit.toggle_case", "file.save"],
    },
    options: at(WEEK),
    run: async (s) => {
      const before = s.read(WEEK);
      const was = "(Priya: later, if the cap is not enough)";
      s.expect(before.includes(was), `the week has "${was}"`);
      await ready(s);
      await s.keys("ctrl+k", "k");
      await s.status("SOURCE");
      await findText(s, "Priya");
      await s.keys("i");
      await s.status("EDIT");
      /** The palette (f1), a command's name typed after what it has, picked. */
      const pick = async (name: string) => {
        await s.keys("f1");
        await s.type(name);
        await s.keys("enter");
      };
      // The mark is asked for (KEY-D10): escape cancels it, the text as it was, typing going on.
      await pick("Delete the surrounding marks");
      await s.see("mark to delete?");
      await s.keys("escape");
      await s.until(() => !s.statusLine().includes("mark to delete?"), 3000, "escape: the mark no longer asked for");
      await s.status("EDIT");
      // Then the mark: the brackets go, and typing goes on where it was.
      await pick("Delete the surrounding marks");
      await s.keys("(");
      await s.type("said ");
      // A selection made with shift+right: the palette has '<,'> typed, the name after it; its case toggled whole.
      for (const _ of "Priya") await s.keys("shift+right");
      await pick("Toggle case");
      await s.status("EDIT");
      await s.keys("ctrl+s");
      await s.file(
        WEEK,
        (t) => t === before.replace(was, "said pRIYA: later, if the cap is not enough"),
        "the brackets taken out, then the selection's case toggled, typing all along",
      );
    },
  },
];
