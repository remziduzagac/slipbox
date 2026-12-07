// The which-key panels' layer (PNL-T1): a panel opened, stepped with, the chip and the popup's border in its colour, a
// key outside it said, `escape` back to READ. On the test panel, which `f9` opens while SLIPBOX_TEST_PANEL is set
// (src/core/application/commands/panels.ts): the three panels' own checks come with their rows.

import { CHIP, type Check, mode } from "../check.ts";
import type { Session } from "../session.ts";

/** The cursor's line on the status line (`L12:1`). */
const lineOf = (s: Session) => Number(/ L(\d+):/.exec(s.statusLine())?.[1] ?? 0);
/** How many times the command `id` has run (the trace's commands). */
const ran = (s: Session, id: string) => s.commands().filter((c) => c === id).length;

export const KEY_PANELS: Check[] = [
  {
    area: "navigating",
    name: "which-key panels: one opens on its chord, steps and counts with its keys, its level in the popup; chip and border in its colour; another key said; escape back to READ",
    covers: { cases: ["which-key"], commands: ["cursor.down", "cursor.heading_next"] },
    options: { env: { SLIPBOX_TEST_PANEL: "1" }, size: { cols: 120, rows: 34 } },
    run: async (s) => {
      await s.status(CHIP.read);
      await s.keys("f9");
      await s.see("f9 › test");
      await s.status(/^ RENDER [│|] TEST /);
      // The chip and the popup's border in the panel's colour, not READ's.
      const chip = s.styleOf(" TEST ")?.bg;
      s.expect(!!chip && s.styleOf("─ f9 › test")?.fg === chip, `the border in the chip's colour: ${chip}`);
      // Steps: each key acts and the panel stays; the list shrinks to the chip after the first, ? shows it again.
      const start = lineOf(s);
      await s.keys("j", "j", "j"); // the title's rows first, in RENDER view
      await s.until(() => lineOf(s) > start, undefined, "j moving down");
      await s.notSee("f9 › test");
      await s.status(/^ RENDER [│|] TEST /);
      // A count: the entry run five times, not once.
      const downs = ran(s, "cursor.down");
      await s.keys("5");
      await s.status(/^ RENDER [│|] TEST +5 /);
      await s.keys("j");
      await s.until(() => ran(s, "cursor.down") - downs === 5, undefined, "5 j running j five times");
      await s.keys("?");
      await s.see("f9 › test");
      // A subgroup: its level in the title, the hint saying the top keys still work.
      await s.keys("g");
      await s.see("f9 › g › go to");
      await s.see("top keys work");
      const before = lineOf(s);
      await s.keys("h");
      await s.until(() => lineOf(s) > before, undefined, "g h going to the next heading");
      // A key outside the panel: said, nothing done.
      await s.keys("x");
      await s.message("test panel open: escape leaves");
      await s.status(/^ RENDER [│|] TEST /);
      await s.keys("escape");
      await s.until(() => mode(s) === "READ", undefined, "escape back to READ");
      await s.notSee("f9 › g");
    },
  },
];
