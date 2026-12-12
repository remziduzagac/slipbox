// CONTENT, `ctrl+k` (PNL-T5): its which-key panel on the reference set's HTML note — its chip; `f` opening the details
// from their summary, folding them from their body, the cursor to their summary; `k` switching the view with the
// selection kept, by its place in the file.

import { type Check, CHIP } from "../check.ts";
import { at, findText, ready } from "./editing.ts";

const HTML_NOTE = "~/notes/research/document-html.md";
/** The chip while it's open, in RENDER. */
const CONTENT = /^ RENDER [│|] CONTENT /;
const BODY = "The disclosure body is readable";

export const CONTENT_CHECKS: Check[] = [
  {
    area: "reading",
    name: "content: ctrl+k f opens the HTML details from their summary, folds them from their body, the cursor to the summary; ctrl+k k keeps the selection",
    covers: { cases: ["html"], commands: ["panel.content", "fold.here", "view.source"] },
    options: { ...at(HTML_NOTE), size: { cols: 120, rows: 40 } },
    run: async (s) => {
      await ready(s);
      await s.status(CHIP.read);
      await s.see("More about HTML");
      await s.notSee(BODY);
      // On the summary: the details open; the panel leaves.
      await findText(s, "More about HTML");
      await s.keys("ctrl+k");
      await s.status(CONTENT);
      await s.keys("f");
      await s.status(CHIP.read);
      await s.see(BODY);
      // From the body: folded, the cursor on the summary, so ctrl+k f opens them again.
      await findText(s, "disclosure body");
      await s.keys("ctrl+k", "f");
      await s.notSee(BODY);
      await s.keys("ctrl+k", "f");
      await s.see(BODY);
      // A word selected in RENDER, then SOURCE view: still selected, so SELECT's c copies it.
      await findText(s, "readable after");
      await s.keys("ctrl+l", "i", "w", "escape", "ctrl+k", "k");
      await s.status(/^ SOURCE [│|] VISUAL /);
      await s.see("1 word selected");
      await s.keys("ctrl+l", "c");
      await s.until(() => s.clipboard() === "readable", 3000, "the word kept selected in SOURCE view, copied");
      // ctrl+k twice: back to RENDER.
      await s.keys("ctrl+k", "ctrl+k");
      await s.status(/^ RENDER [│|] /);
    },
  },
];
