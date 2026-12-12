// Typing's keys as a desktop editor's, and the read view taking their meanings: a line cut and pasted back as a line,
// a row selected and copied by its key, the window keys reaching through typing — on the reference set's "Order of the
// day" list, whose lines are moved about.

import { CHIP, type Check } from "../check.ts";
import { toSource, windows } from "../support/navigation.ts";
import { at, findText, ready, SEPT1 } from "./editing.ts";

const LUNCH = "- Lunch: walk";
const AFTERNOON = "- Afternoon: write it up";

export const TYPING_KEYS: Check[] = [
  {
    area: "editing",
    name: "typing keys: ctrl+x cuts the line, ctrl+v puts it back as a line, ctrl+l l selects it and ctrl+c copies; ctrl+w v reaches the windows",
    covers: {
      cases: ["editing", "keys", "selection"],
      commands: [
        "view.source",
        "edit.insert",
        "visual.select_line",
        "copy.selection",
        "file.save",
        "window.split_side",
        "window.close",
      ],
    },
    options: at(SEPT1),
    run: async (s) => {
      await ready(s);
      const before = s.read(SEPT1);
      const evening = before.split("\n").find((l) => l.startsWith("- Evening: put the list"))!;
      await toSource(s);
      await findText(s, "Lunch: walk");
      await s.keys("i");
      await s.status("EDIT");
      // Nothing selected: ctrl+x takes the whole line; a line down, ctrl+v puts it above, as a line.
      await s.keys("ctrl+x");
      await s.until(() => s.clipboard() === `${LUNCH}\n`, 3000, "ctrl+x: the line cut, its break with it");
      await s.notSee("Lunch: walk");
      await s.keys("down", "ctrl+v", "ctrl+s");
      await s.file(
        SEPT1,
        (t) => t === before.replace(`${LUNCH}\n${AFTERNOON}\n`, `${AFTERNOON}\n${LUNCH}\n`),
        "ctrl+x, down, ctrl+v: Lunch moved below Afternoon, saved",
      );
      await s.status("EDIT");
      // ctrl+l l selects the cursor's line, its break with it; ctrl+c copies the selection, leaving SELECT.
      await s.keys("ctrl+l", "l", "ctrl+c");
      await s.until(() => s.clipboard() === `${evening}\n`, 3000, "ctrl+l l, ctrl+c: the Evening line copied");
      // The window keys aren't typing's: ctrl+w v splits, typing stopped in the window left.
      await s.keys("ctrl+w", "v");
      await s.until(() => windows(s) === 2, 3000, "ctrl+w v while typing: two windows");
      await s.keys("ctrl+w", "q");
      await s.until(() => windows(s) === 1, 3000, "ctrl+w q: one again");
      // In the read view, ctrl+l l selects the row, ctrl+l again the next one too; ctrl+c copies them, kept.
      await s.keys("ctrl+k", "k");
      await s.status(CHIP.read);
      await findText(s, "Afternoon: write");
      await s.keys("ctrl+l", "l");
      await s.status("SELECT");
      await s.keys("ctrl+l", "ctrl+c");
      await s.until(
        () => /Afternoon: write it up\n.*Lunch: walk/.test(s.clipboard()),
        3000,
        "ctrl+l l ctrl+l, ctrl+c: the two rows copied",
      );
      await s.status(/^ RENDER [│|] READ .* \d+ words? selected /); // ctrl+c copies and leaves SELECT, the rows kept
    },
  },
];
