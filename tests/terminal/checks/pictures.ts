// Pictures sized to their window, shown at their own size on a click (issue #52), read off the screen as Kitty's
// Unicode placeholders: each cell names the picture's row and column it shows, so a check sees how big a picture is
// drawn, which part of it shows, and where. In the reading area.

import { stringWidth } from "../../../src/core/foundation/text/width.ts";
import { placeholderCell } from "../../../src/tui/shell/terminal/placeholders.ts";
import { type Check, leader, find } from "../check.ts";
import type { Session } from "../session.ts";

const NOTES = "home/work/product/releases/2.3-notes.md";
const PLAN = "home/work/product/releases/2.3-plan.md";

/** A picture as it shows: where its cells start on screen, and which of its rows and columns they are. */
interface Shown {
  x: number;
  y: number;
  rows: number[];
  cols: number[];
}

/** The pictures on screen, a run of rows of placeholder cells each: the topmost first. */
function pictures(s: Session): Shown[] {
  const out: Shown[] = [];
  let cur: Shown | null = null;
  s.term.cells().forEach((line, y) => {
    let x = 0;
    let any = false;
    for (const cell of line) {
      const at = placeholderCell(cell.text);
      if (at) {
        if (!cur) {
          cur = { x, y, rows: [], cols: [] };
          out.push(cur);
        }
        if (!any) cur.x = Math.min(cur.x, x);
        any = true;
        if (!cur.rows.includes(at.row)) cur.rows.push(at.row);
        if (!cur.cols.includes(at.col)) cur.cols.push(at.col);
      }
      x += cell.width;
    }
    if (!any) cur = null;
  });
  return out;
}

const first = (s: Session) => pictures(s)[0] ?? null;
const width = (p: Shown) => p.cols.length;
const left = (p: Shown) => Math.min(...p.cols);

/** Until the first picture on screen is as `ok` says. */
async function drawn(s: Session, ok: (p: Shown) => boolean, what: string): Promise<Shown> {
  await s.until(
    () => {
      const p = first(s);
      return !!p && ok(p);
    },
    undefined,
    what,
  );
  return first(s)!;
}

/** A click (SGR's press and release) on the screen's cell (x, y), counted from 0. */
async function click(s: Session, x: number, y: number): Promise<void> {
  await s.send(`\x1b[<0;${x + 1};${y + 1}M`);
  await s.send(`\x1b[<0;${x + 1};${y + 1}m`);
}

/** From the caption, up reaches the first image row; put it at the window's top (FIND's scroll, again: the top). */
async function toPicture(s: Session, alt: string): Promise<void> {
  await s.keys("ctrl+f", "f");
  await s.type(alt);
  await s.keys("enter", "escape", "up");
  // The cursor's line to the top, from the palette: `ctrl+f space z` cycles middle, top, bottom from where it last left
  // this window and line, so twice lands elsewhere the second time.
  await s.keys("f1");
  await s.type("Cursor's line to the top");
  await s.keys("enter");
  await s.settle();
}

const ALT = "The route planner on a laptop";

export const PICTURES: Check[] = [
  ...(["bottom", "top"] as const).map(
    (caption): Check => ({
      area: "reading",
      name: `picture caption placement: ${caption}, one row of space`,
      covers: { cases: ["inline"] },
      options: {
        home: true,
        startAt: "home/notes/caption-placement.md",
        graphics: true,
        config: `[render]\ncaption = "${caption}"\n`,
        setup: (s) => s.write("~/notes/caption-placement.md", "![Placement](../hobbies/cooking/attachments/dal.png)\n"),
      },
      run: async (s) => {
        await s.see("Placement");
        await s.until(() => pictures(s).length === 1, 10000, "picture drawn beside its caption");
        const cells = s.term.cells();
        const ys = cells.flatMap((line, y) => (line.some((cell) => !!placeholderCell(cell.text)) ? [y] : []));
        const text = cells.map((line) => line.map((cell) => cell.text).join(""));
        const label = text.findIndex((line) => line.includes("Placement"));
        const gap = caption === "top" ? Math.min(...ys) - 1 : Math.max(...ys) + 1;
        s.expect(caption === "top" ? label < gap : label > gap, "caption on its configured side");
        s.expect(!/Placement|[┌┐└┘]/.test(text[gap] ?? ""), "blank gap between picture and caption box");
      },
    }),
  ),

  {
    area: "reading",
    name: "picture captions: boxed, multiline alt flattened, separate copy buttons without image support",
    covers: { cases: ["inline"], commands: ["picture.copy_path", "picture.copy_caption", "picture.copy_image"] },
    options: {
      home: true,
      startAt: "home/notes/caption-probe.md",
      setup: (s) => {
        s.write(
          "~/notes/caption-probe.md",
          "![First caption line\nsecond caption line](caption.png)\n\nInline ![small](caption.png) stays inline.\n",
        );
      },
    },
    run: async (s) => {
      await s.see("First caption line second caption line");
      await s.see("⧉p");
      await s.see("⧉a");
      await s.see("⧉i");
      const button = async (label: string) => {
        await s.see(label);
        const row = s.rowOf(label);
        const text = s.screen()[row]!;
        await click(s, stringWidth(text.slice(0, text.indexOf(label))), row);
      };
      await button("⧉a");
      await s.until(() => s.clipboard() === "First caption line second caption line", 3000, "alt text copied");
      await button("⧉p");
      await s.until(() => s.clipboard() === s.path("~/notes/caption.png"), 3000, "picture path copied");
      await button("⧉i");
      await s.message("image not copied");
    },
  },
  {
    area: "reading",
    name: "pictures: fitted to the window; a click or z p shows one at its own size, z h, z l and the wheel scroll it, a click fits it again; one not there says why",
    covers: { cases: ["inline"], commands: ["picture.size", "picture.scroll_left", "picture.scroll_right"] },
    options: { home: true, startAt: NOTES, size: { cols: 100, rows: 40 }, graphics: true },
    run: async (s) => {
      await s.see("Plan on a laptop");
      await toPicture(s, ALT);
      // Fitted: whole, from its first row and column, as wide as the text and no wider than its own 169 columns.
      const fitted = await drawn(s, (p) => p.rows.includes(0) && left(p) === 0, "the screenshot drawn");
      s.expect(width(fitted) < 169 && width(fitted) > 40, `fitted to the window: ${width(fitted)} columns`);
      const rows = fitted.rows.length;
      // A click on it: at its own size — taller, its columns from 0 still, more of them than fit.
      await click(s, fitted.x + 3, fitted.y + 2);
      await s.message(/own size/);
      const own = await drawn(s, (p) => p.rows.length > rows, "the screenshot at its own size, taller");
      const room = width(own);
      s.expect(left(own) === 0 && room >= width(fitted), `its first columns, as many as the window has: ${room}`);
      // z l: a quarter of the window to the right; z h back.
      await s.keys("ctrl+k", "v", "right", "escape");
      await drawn(s, (p) => left(p) === Math.floor(room / 4), "scrolled a quarter of the window right");
      await s.keys("ctrl+k", "v", "left", "escape");
      await drawn(s, (p) => left(p) === 0, "scrolled back to its left edge");
      // The wheel sideways over it: 6 columns a notch.
      await s.send(`\x1b[<67;${own.x + 4};${own.y + 3}M`);
      await drawn(s, (p) => left(p) === 6, "the wheel's notch, 6 columns");
      // Clicked again: fitted, as before.
      await click(s, own.x + 3, own.y + 2);
      await s.message(/fitted/);
      await drawn(s, (p) => p.rows.length === rows && left(p) === 0 && width(p) === width(fitted), "fitted again");
      // From its ▣ line, where the click left the cursor: z p, both ways; z l, fitted, says how.
      await s.keys("ctrl+k", "v", "right", "escape");
      await s.message(/ctrl\+k v s shows/);
      await s.keys("ctrl+k", "v", "s", "escape");
      await drawn(s, (p) => p.rows.length > rows, "z p: at its own size");
      await s.keys("ctrl+k", "v", "s", "escape");
      await drawn(s, (p) => p.rows.length === rows, "z p again: fitted");
      // ctrl+k v s with a selection, from its ▣ line: the selection ends, the picture at its own size.
      await s.keys("shift+right");
      await s.until(() => / selected /.test(s.statusLine()), undefined, "a selection");
      await s.keys("ctrl+k", "v", "s", "escape");
      await drawn(s, (p) => p.rows.length > rows, "ctrl+k v s with a selection: at its own size");
      await s.until(() => !/ selected /.test(s.statusLine()), undefined, "the selection ended");
      // On the ▣ line of a picture that isn't there: why it isn't drawn.
      await s.keys("ctrl+f", "f");
      await s.type("The offline banner");
      await s.keys("enter", "escape", "ctrl+k", "v", "s", "escape");
      await s.message(/isn't drawn/);
    },
  },
  {
    area: "reading",
    name: "pictures: they follow the window — narrower, shorter down to the floor, a stacked split, wrapping off",
    covers: { cases: ["inline"] },
    options: { home: true, startAt: NOTES, size: { cols: 120, rows: 40 }, graphics: true },
    run: async (s) => {
      await s.see("Plan on a laptop");
      await toPicture(s, ALT);
      const wide = await drawn(s, (p) => p.rows.includes(0), "the screenshot drawn");
      // Narrower: drawn narrower, once the size has rested.
      await s.resize(90, 40);
      const narrow = await drawn(s, (p) => width(p) < width(wide), "narrower with the window");
      // Shorter than 12 rows for it: the floor's 12 rows, 43 columns at 8 × 16 cells — taller than the window.
      await s.resize(90, 16);
      await drawn(s, (p) => width(p) < width(narrow) && width(p) === 43, "the floor's size in a short window");
      // A stacked split: each window's half the height, the picture fitted to it.
      await s.resize(120, 40);
      await drawn(s, (p) => width(p) === width(wide), "as wide as before");
      await s.keys("ctrl+w", "s");
      await drawn(s, (p) => width(p) < width(wide), "fitted to the split's shorter window");
      await s.keys("ctrl+w", "o");
      await drawn(s, (p) => width(p) === width(wide), "one window again");
      // Wrapping off: fitted to the window still; at its own size, the window scrolls over it.
      await s.keys("alt+z");
      await s.message(/wrap/i);
      // (The window's text columns whole: wrapped text keeps an inset, a picture with wrapping off doesn't.)
      const fitted = await drawn(
        s,
        (p) => p.rows.includes(0) && left(p) === 0 && width(p) < 169,
        "fitted, wrapping off",
      );
      await click(s, fitted.x + 3, fitted.y + 2);
      await s.message(/own size/);
      const own = await drawn(s, (p) => p.rows.length > fitted.rows.length, "at its own size, wrapping off");
      await s.keys("ctrl+k", "v", "right", "escape");
      await drawn(s, (p) => left(p) === Math.floor(width(own) / 4), "the window scrolled a quarter to the right");
    },
  },
  {
    area: "reading",
    name: "pictures: one in an embedded note is fitted inside its frame, and a click shows it at its own size",
    covers: { cases: ["inline", "embeds"] },
    options: { home: true, startAt: PLAN, size: { cols: 120, rows: 40 }, graphics: true },
    run: async (s) => {
      await s.see("What the notes say of the planner");
      await s.keys("ctrl+f", "f");
      await s.type("Plan on a laptop");
      await s.keys("enter", "escape", "ctrl+f", "space", "z", "z", "escape"); // to the window's top
      const framed = await drawn(s, (p) => p.rows.includes(0), "the screenshot in the embedded note");
      const row = s.screen()[framed.y - 1] ?? "";
      s.expect(framed.x >= 2, `past the frame's bar: at column ${framed.x}\n${row}`);
      await click(s, framed.x + 3, framed.y + 2);
      await s.message(/own size/);
      await drawn(s, (p) => p.rows.length > framed.rows.length, "at its own size, in its frame");
      await s.keys("ctrl+k", "v", "right", "escape");
      await drawn(s, (p) => left(p) > 0, "scrolled inside its frame");
    },
  },
  {
    area: "reading",
    name: "pictures: where the terminal draws none, z p on a ▣ line says why",
    covers: { cases: ["inline"] },
    options: { home: true, startAt: NOTES, size: { cols: 100, rows: 40 } },
    run: async (s) => {
      await s.see("Plan on a laptop");
      await toPicture(s, ALT);
      await s.keys("ctrl+k", "v", "s", "escape");
      await s.message(/no pictures drawn/);
    },
  },
  {
    area: "reading",
    name: "pictures: opening find leaves one its size; a click on one with a selection ends it",
    covers: { cases: ["inline"] },
    options: { home: true, startAt: NOTES, size: { cols: 120, rows: 24 }, graphics: true },
    run: async (s) => {
      await s.status("2.3-notes.md");
      await toPicture(s, ALT);
      // A short window: the picture fitted to its height.
      const fitted = await drawn(s, (p) => p.rows.includes(0) && left(p) === 0, "the screenshot drawn");
      await s.keys("ctrl+f", "f");
      await s.settle();
      const shown = first(s);
      s.expect(!!shown && width(shown) === width(fitted), `find open, the picture as wide as before\n${s.dump()}`);
      await s.keys("escape");
      // A selection, then a click on the picture: the selection ends, the picture at its own size.
      await s.keys("shift+down");
      await s.until(() => / selected /.test(s.statusLine()), undefined, "a selection");
      await click(s, fitted.x + 3, fitted.y + 2);
      await s.message(/own size/);
      await s.until(() => !/ selected /.test(s.statusLine()), undefined, "the selection ended");
    },
  },
  {
    area: "reading",
    name: "pictures: a file shown as its source between, opened or by history, fits one at its own size again",
    covers: { cases: ["inline"] },
    options: { home: true, startAt: NOTES, size: { cols: 120, rows: 40 }, graphics: true },
    run: async (s) => {
      await s.see("Plan on a laptop");
      await toPicture(s, ALT);
      const fitted = await drawn(s, (p) => p.rows.includes(0), "the screenshot drawn");
      await click(s, fitted.x + 3, fitted.y + 2);
      await s.message(/own size/);
      await drawn(s, (p) => p.rows.length > fitted.rows.length, "at its own size");
      // A text file shown as its source in the window, then the note opened again: fitted again.
      await s.ex("e prd/plan");
      await s.status(/prd\/plan|plan ›/);
      await s.ex("e releases/2.3-notes.md");
      await s.status("2.3-notes.md");
      await toPicture(s, ALT);
      const again = await drawn(s, (p) => p.rows.length === fitted.rows.length && width(p) === width(fitted), "fitted");
      // At its own size again; back to the text file, and forward, by the window's history alone: fitted again.
      await click(s, again.x + 3, again.y + 2);
      await drawn(s, (p) => p.rows.length > fitted.rows.length, "at its own size again");
      await find(s, "b");
      await s.status(/prd\/plan|plan ›/);
      await find(s, "shift+b");
      await s.status("2.3-notes.md");
      await toPicture(s, ALT);
      await drawn(s, (p) => p.rows.length === fitted.rows.length && width(p) === width(fitted), "fitted, forward");
    },
  },
  {
    area: "reading",
    name: "pictures: wrapping off and the lens open, the window still scrolls to a picture's right edge",
    covers: { cases: ["inline"] },
    options: { home: true, startAt: NOTES, size: { cols: 120, rows: 40 }, graphics: true },
    run: async (s) => {
      await s.see("Plan on a laptop");
      await s.keys("alt+z");
      await s.message(/wrap/i);
      await toPicture(s, ALT);
      const fitted = await drawn(s, (p) => p.rows.includes(0) && left(p) === 0, "the screenshot drawn");
      await click(s, fitted.x + 3, fitted.y + 2);
      await s.message(/own size/);
      await drawn(s, (p) => p.rows.length > fitted.rows.length, "at its own size");
      // The lens open on the paragraph below it; the palette's picture size says a click does it there (z p types in
      // the lens); the wheel sideways over the picture, to the window's end.
      // (Below the picture: the lens grows downward first, and the picture above stays drawn.)
      await s.keys("ctrl+f", "f");
      await s.type("When you have no signal");
      await s.keys("enter", "escape");
      await leader(s, "n", "l");
      await s.keys("f1");
      await s.type("Picture at its own size");
      await s.keys("enter");
      await s.message(/no picture here/);
      const shown = await drawn(s, (p) => p.rows.length > 0, "the picture still drawn above the lens");
      // A notch at a time: the window may go on past it (the lens's own rows can be wider).
      let edge = false;
      for (let k = 0; k < 40 && !edge; k++) {
        await s.send(`\x1b[<67;${shown.x + 4};${shown.y + 1}M`);
        await s.settle();
        const p = first(s);
        edge = !!p && Math.max(...p.cols) === 168;
      }
      s.expect(edge, `the picture's last column in sight\n${s.dump()}`);
    },
  },
];
