// The read view's cursor on a character (KEY-D14): `i` and `a` open the lens with its cursor on the character the read
// view's was on, across the kinds of text a note draws; the key again types before it (`i`) or after it (`a`). The
// editing area's, in a file of its own.

import { CHIP, type Check } from "../check.ts";
import { findText, ready } from "./editing.ts";

const SHOWCASE = "~/work/kestrel/docs/qa/theme-showcase.md";

/** A text of each kind, top to bottom, each once in the note: a heading's, struck through, inline code, a link's, a
 *  task's, a footnote's, a callout's body, a code block's. */
const ON = [
  "H3 band",
  "struck through",
  "code with",
  "resolved link",
  "open task",
  "A named footnote",
  "Until the sync queue",
  "const route",
];

export const READ_CURSOR: Check[] = [
  {
    area: "editing",
    name: "read view: i and a type in the lens on the cursor's character, on each kind of text, before or after it",
    covers: { cases: ["editing", "lens"], commands: ["edit.insert", "edit.append", "file.save"] },
    options: { home: true, startAt: "home/work/kestrel/docs/qa/theme-showcase.md", size: { cols: 120, rows: 40 } },
    run: async (s) => {
      const before = s.read(SHOWCASE);
      await ready(s);
      s.expect(!s.statusLine().includes("SOURCE"), "the note opens in the read view");
      for (const text of ON)
        for (const [key, mark] of [
          ["i", "QI"],
          ["a", "QA"],
        ] as const) {
          await s.keys("ctrl+home");
          await findText(s, text);
          // One press: the lens, typing (KEY-D3).
          await s.keys(key);
          await s.status(CHIP.lens);
          await s.type(mark);
          await s.keys("escape");
          await s.status(CHIP.read, 3000);
        }
      await s.keys("ctrl+s");
      // Before its first character, then after it: `QI` and `QA` either side of it.
      const want = ON.reduce((t, x) => t.replace(x, `QI${x[0]}QA${x.slice(1)}`), before);
      await s.file(SHOWCASE, (t) => t === want, "each text's first character with QI before it and QA after it");
    },
  },
];
