// Reflow: the palette's Reflow paragraphs and Unwrap paragraphs on the reference set's unwrapped retro, to the product
// repository's markdownlint width (`MD013`'s `line_length`, 120); a selection's lines; `:reflow [width]` and
// `:unwrap`, a range typed or not.

import type { Check } from "../check.ts";
import type { Session } from "../session.ts";
import { findText, ready } from "./editing.ts";

const RETRO = "~/work/product/drafts/2.3-retro.md";

/** Its paragraph, task item and quote at 120 columns: each one line in the note, two here, the link kept whole. */
export const AT_120: [string, string][] = [
  [
    "What went well: the [staged rollout](../releases/2.3-plan.md) held at 10% until the stalled-queue rate fell under 0.1%,",
    "and `sync_queue_stalled_total` told us before any rider did.",
  ],
  [
    "- [ ] Write up the retry budget for the sync worker, with the numbers from the",
    "  [September synthesis](../research/synthesis-2026-09.md) and the `retry_after_ms` defaults we settled on",
  ],
  [
    "> Malik: next time the status page text is written before the release, not during the incident, and `status.kestrel.dev`",
    "> is linked from [the product README](../README.md) as well.",
  ],
];

/** The paragraph and the quote at 40 columns: a link longer than that on a line of its own, unbroken. */
const PARAGRAPH_AT_40 = [
  "What went well: the",
  "[staged rollout](../releases/2.3-plan.md)",
  "held at 10% until the stalled-queue rate",
  "fell under 0.1%, and",
  "`sync_queue_stalled_total` told us",
  "before any rider did.",
];
const QUOTE_AT_40 = [
  "> Malik: next time the status page text",
  "> is written before the release, not",
  "> during the incident, and",
  "> `status.kestrel.dev` is linked from",
  "> [the product README](../README.md) as",
  "> well.",
];

/** A block's lines as the note keeps them: one, its continuations' quote marks and indents gone. */
const oneLine = (lines: string[]) => lines.map((l, i) => (i ? l.replace(/^(?:> |\s+)/, "") : l)).join(" ");

/** The note with these blocks' lines in place of each one line. */
export const wrapped = (text: string, blocks: string[][]) =>
  blocks.reduce((t, b) => t.replace(oneLine(b), b.join("\n")), text);

/** SOURCE view, by its key (`ctrl+k`, which toggles it). */
async function source(s: Session): Promise<void> {
  if (!s.statusLine().includes("SOURCE")) await s.keys("ctrl+k", "k");
  await s.status("SOURCE");
}

/** Saved, then the note on disk as `want`. */
async function saved(s: Session, want: string, what: string): Promise<void> {
  await s.keys("ctrl+s");
  await s.file(RETRO, (t) => t === want, what);
}

/** From SOURCE · READ, a command of the palette's (f1) on the cursor's paragraph or the selection's lines: it types
 *  after (KEY-D10), and escape goes back to READ. */
async function palette(s: Session, name: string): Promise<void> {
  await s.keys("f1");
  await s.type(name);
  await s.keys("enter");
  await s.status("SOURCE │ EDIT");
  await s.keys("escape");
  await s.status("SOURCE │ READ");
}

/** `:reflow` or `:unwrap` from READ: it types after, as a filter does; escape back to READ. */
async function ex(s: Session, command: string): Promise<void> {
  await s.ex(command);
  await s.status("SOURCE │ EDIT");
  await s.keys("escape");
  await s.status("SOURCE │ READ");
}

export const REFLOW: Check[] = [
  {
    area: "editing",
    name: "reflow: Reflow paragraphs wraps an item, a quote and a paragraph to markdownlint's width; Unwrap paragraphs joins each back",
    covers: {
      cases: ["editing"],
      commands: ["palette.open", "edit.reflow", "edit.unwrap", "file.save"],
    },
    options: { home: true, startAt: "home/work/product/drafts/2.3-retro.md", size: { cols: 160, rows: 40 } },
    run: async (s) => {
      const before = s.read(RETRO);
      for (const b of [...AT_120, PARAGRAPH_AT_40, QUOTE_AT_40])
        s.expect(before.includes(`\n${oneLine(b)}\n`), `the retro has "${b[0]!.slice(0, 30)}…" on one line`);
      const at120 = wrapped(before, AT_120);
      await ready(s);
      await source(s);
      // Each to 120 columns, the width said with where it's from; the link that would cross it goes down whole.
      await findText(s, "What went well");
      await palette(s, "Reflow paragraphs");
      await s.message("120 columns");
      await s.message("MD013 in");
      for (const at of ["Write up the retry", "Malik: next time"]) {
        await findText(s, at);
        await palette(s, "Reflow paragraphs");
      }
      await saved(s, at120, "the paragraph, the item and the quote wrapped at 120");
      // Unwrap paragraphs: each back to one line, from the quote, where the reflow left the cursor.
      await palette(s, "Unwrap paragraphs");
      await s.message("unwrapped 1 paragraph");
      for (const at of ["Write up the retry", "What went well"]) {
        await s.keys("ctrl+home");
        await findText(s, at);
        await palette(s, "Unwrap paragraphs");
      }
      await saved(s, before, "each joined back to one line");
      // A selection's lines: from the paragraph to the end wrapped together, then the whole note's joined back; the
      // palette has '<,'> typed, the command's name after it.
      await s.keys("ctrl+home");
      await findText(s, "What went well");
      await s.keys("ctrl+left", "shift+ctrl+end"); // from the row's start to the note's end
      await palette(s, "Reflow paragraphs");
      await s.message("wrapped 4 paragraphs");
      await saved(s, at120, "the selection's paragraphs wrapped at 120");
      await s.keys("ctrl+home", "shift+ctrl+end");
      await palette(s, "Unwrap paragraphs");
      await s.message("unwrapped 5 paragraphs");
      await saved(s, before, "the selection's paragraphs joined back");
      // :reflow 40 at the cursor; from a selection, its lines typed for you; :%unwrap, the whole note.
      await s.keys("ctrl+home");
      await findText(s, "What went well");
      await ex(s, "reflow 40");
      await s.message("40 columns");
      await s.keys("ctrl+home");
      await findText(s, "Malik: next time");
      await s.keys("ctrl+l", "l", "escape"); // SELECT's row, kept as it's left
      await ex(s, "reflow 40");
      await saved(s, wrapped(before, [PARAGRAPH_AT_40, QUOTE_AT_40]), "the paragraph and the quote wrapped at 40");
      await ex(s, "%unwrap");
      await s.message("unwrapped 5 paragraphs");
      await saved(s, before, "the note joined back by :%unwrap");
    },
  },
];
