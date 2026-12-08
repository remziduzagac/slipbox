// The window header (HDR, #24): its Render, Lens and Source buttons driven by the mouse in a terminal, the modes a file
// can't be shown in, a split narrowed, hover and which-key over them; in the editing area, where `view.*` is, in a file
// of its own, editing.ts being near the size limit.

import { CHIP, type Check, explorerOpen, follow, leader, open, opened, find } from "../check.ts";
import { type Session, type StyledRun, WAIT } from "../session.ts";
import { at, findText, ready, SEPT1 } from "./editing.ts";

// The window header's mode buttons (HDR-D2, KEY-D23): ` R  L  S `, Render, Lens and Source, on the row atop each window.
const MODE_GROUPS = [{ re: /\bR {2}L {2}S\b/g, at: { Render: 0, Lens: 3, Source: 6 } }] as const;
type ModeLabel = "Render" | "Lens" | "Source";

/** The style of the character at index `at` of screen row `y`, and its column. */
function cellAt(s: Session, y: number, at: number): { x: number; y: number; style: StyledRun } | null {
  const row = s.screen()[y]!;
  let n = 0;
  for (const r of s.runs()[y]!) {
    if (at < n + r.text.length) return { x: Bun.stringWidth(row.slice(0, at)), y, style: r };
    n += r.text.length;
  }
  return null;
}

/**
 * Window `nth`'s mode button `label`, as the screen shows it, counting the headers' button groups from the top left
 * (windows side by side share a row, stacked ones don't): its cell and style, and the header's background (the cell
 * before the first button's, whose label starts with a space), or null when it isn't drawn.
 */
function modeButton(
  s: Session,
  label: ModeLabel,
  nth = 0,
): { x: number; y: number; style: StyledRun; band: string | null } | null {
  const rows = s.screen();
  const groups = rows
    .slice(0, -1)
    .flatMap((r, y) =>
      MODE_GROUPS.flatMap((g) =>
        [...r.matchAll(g.re)].map((m) => ({ y, start: m.index!, at: m.index! + g.at[label] })),
      ),
    )
    .sort((a, b) => a.y - b.y || a.at - b.at);
  const g = groups[nth];
  const cell = g ? cellAt(s, g.y, g.at) : null;
  return g && cell ? { ...cell, band: cellAt(s, g.y, g.start - 2)?.style.bg ?? null } : null;
}

/** Whether row `y` shows, between indexes `from` and `to`, a mode button's selected letter drawn alone: bold, no other. */
function selectedLetterAlone(s: Session, y: number, from: number, to: number, letter: "R" | "L" | "S"): boolean {
  const part = s.screen()[y]!.slice(from, to);
  if (/\bR {2}L {2}S\b/.test(part)) return false;
  const at = part.lastIndexOf(` ${letter} `);
  return at >= 0 && !!cellAt(s, y, from + at + 1)?.style.bold;
}

/** A click (SGR's reports, as a terminal sends them) on window `nth`'s mode button. */
async function clickMode(s: Session, label: ModeLabel, nth = 0): Promise<void> {
  const b = modeButton(s, label, nth);
  s.expect(!!b, `window ${nth}'s ${label} button on screen to click`);
  await s.send(`\x1b[<0;${b!.x + 1};${b!.y + 1}M`);
  await s.send(`\x1b[<0;${b!.x + 1};${b!.y + 1}m`);
}

/** Typing's colour (`mode_insert`) as the status line's EDIT is drawn in it, or null when the chip says no EDIT. */
function typingBg(s: Session): string | null {
  const y = s.screen().length - 1;
  const at = s.screen()[y]!.indexOf(" EDIT ");
  return at < 0 ? null : (cellAt(s, y, at + 1)?.style.bg ?? null);
}

/**
 * Window `nth`'s selected buttons: each drawn bold on the header's own background, but Lens, selected, in typing's
 * colour (KEY-D20), as the focused window's EDIT is. The hovered one is bold too, lit: the pointer stays where it
 * clicked, and a button it rests on lights once a click there would switch.
 */
const selectedMode = (s: Session, nth = 0) =>
  (["Render", "Lens", "Source"] as const).filter((l) => {
    const b = modeButton(s, l, nth);
    if (!b?.style.bold) return false;
    return b.style.bg === b.band || (l === "Lens" && b.style.bg !== null && b.style.bg === typingBg(s));
  });

export const WINDOW_HEADER: Check[] = [
  {
    area: "editing",
    name: "window header: Render · Lens · Source follow the view; a click switches straight there, the chip agreeing",
    covers: {
      cases: ["window-header", "mouse"],
      commands: ["view.mode_read", "view.mode_lens", "view.mode_source", "view.source", "view.live"],
    },
    options: at("~/notes/meetings/all-hands-archive.md"),
    run: async (s) => {
      await ready(s);
      await s.until(() => selectedMode(s).join() === "Render", WAIT, "Render selected on opening");
      // The keys move the selection.
      await s.keys("ctrl+k", "k");
      await s.status(CHIP.sourceRead);
      await s.until(() => selectedMode(s).join() === "Source", WAIT, "Source selected after ctrl+k");
      // Source to Lens in one click, never through Render: the lens, typing (KEY-D23); the chip agrees.
      await clickMode(s, "Lens");
      await s.status(CHIP.lens);
      await s.until(() => selectedMode(s).join() === "Render,Lens", WAIT, "Lens selected after its click");
      await s.keys("escape"); // esc closes the lens
      await s.status(CHIP.read);
      await s.until(() => selectedMode(s).join() === "Render", WAIT, "Render selected after esc");
      await clickMode(s, "Source");
      await s.status(CHIP.sourceRead);
      await clickMode(s, "Render");
      await s.status(CHIP.read);
      // The selected one: nothing changes.
      await clickMode(s, "Render");
      await s.status(CHIP.read);
      await leader(s, "n", "l");
      await s.status(CHIP.lens);
      await s.until(() => selectedMode(s).join() === "Render,Lens", WAIT, "Lens selected after space n l");
    },
  },
  {
    area: "editing",
    name: "window header: clicks while typing — Source keeps typing, Render from there opens the lens and in it ends typing, the unsaved text kept; Lens selected changes nothing",
    covers: { cases: ["window-header", "mouse"], commands: ["view.mode_source", "view.mode_read", "view.live"] },
    options: at(SEPT1),
    run: async (s) => {
      await ready(s);
      await findText(s, "Lunch: walk");
      await leader(s, "n", "l");
      await s.status(CHIP.lens);
      await s.type("Zq");
      // The lens is RENDER in EDIT: Render and Lens selected; Lens clicked again changes nothing, typing goes on.
      s.expect(selectedMode(s).join() === "Render,Lens", `Render and Lens selected while typing: ${selectedMode(s)}`);
      await clickMode(s, "Lens");
      await s.settle();
      await s.status(CHIP.lens);
      // Source keeps the mode (KEY-D21): SOURCE · EDIT, typing on where it was.
      await clickMode(s, "Source");
      await s.status(CHIP.sourceEdit);
      await s.type("Wx");
      // Render from SOURCE · EDIT opens the lens; Render clicked in the lens closes it to RENDER · READ (KEY-D23).
      await clickMode(s, "Render");
      await s.status(CHIP.lens);
      await clickMode(s, "Render");
      await s.status(CHIP.read);
      await clickMode(s, "Source");
      await s.status(CHIP.sourceRead);
      // Both edits kept through every switch, unsaved.
      await s.see("ZqWxLunch");
      await s.see(/\d+ 2026-09-01\.md •/); // the tab: unsaved
      s.expect(!s.read(SEPT1).includes("Wx"), "nothing written to the file");
    },
  },
  {
    area: "editing",
    name: "window header: a text file and broken data have Source alone, the others disabled and saying why",
    covers: { cases: ["window-header", "text-files", "data"], commands: ["view.mode_read", "view.mode_lens"] },
    options: at("~/work/kestrel/tools/greeter/greeter.py"),
    run: async (s) => {
      await ready(s);
      // Code as a document: all three, Render selected; an enabled button's colour, to tell a disabled one by.
      await s.until(() => selectedMode(s).join() === "Render", WAIT, "Render selected in a code document");
      const enabled = modeButton(s, "Lens")!.style.fg;
      await clickMode(s, "Lens");
      await s.status(CHIP.lens);
      await clickMode(s, "Render");
      await s.status(CHIP.read);
      // A text file: Source alone.
      await s.restart({ startAt: "home/work/kestrel/api/requirements.txt" });
      await ready(s);
      await s.status("SOURCE");
      await s.until(() => selectedMode(s).join() === "Source", WAIT, "Source selected in a text file");
      for (const l of ["Render", "Lens"] as const)
        s.expect(modeButton(s, l)!.style.fg !== enabled, `${l} disabled in a text file: drawn as an enabled one`);
      await clickMode(s, "Render");
      await s.message("requirements.txt has no rendered view: source mode");
      await s.status("SOURCE");
      // Data that doesn't parse: Source alone, a click warning why.
      await s.restart({ startAt: "home/work/infra/k8s/broken-ingress.yaml" });
      await ready(s);
      await s.status("SOURCE");
      await s.until(() => selectedMode(s).join() === "Source", WAIT, "Source selected in broken data");
      s.expect(modeButton(s, "Lens")!.style.fg !== enabled, "Lens disabled in broken data");
      await clickMode(s, "Lens");
      await s.message("broken-ingress.yaml doesn't parse"); // the parser's words after it wrap in the box
      await s.status("SOURCE");
    },
  },
  {
    area: "editing",
    name: "window header: a split narrowed, its buttons shorten to R L S, then the selected letter; each its own",
    covers: { cases: ["window-header", "windows"], commands: ["window.split_side", "view.mode_source"] },
    options: { ...at("~/notes/meetings/all-hands-archive.md"), size: { cols: 160, rows: 34 } },
    run: async (s) => {
      await ready(s);
      await s.keys("ctrl+w", "v");
      await s.until(() => modeButton(s, "Render", 1) !== null, WAIT, "two headers, side by side");
      // The right window, Source; the left still Render: each window its own.
      await clickMode(s, "Source", 1);
      await s.status("SOURCE");
      s.expect(selectedMode(s, 0).join() === "Render", `the left window still Render: ${selectedMode(s, 0)}`);
      // Narrowed by resize mode: the right window's buttons shorten, then only its selected letter is left.
      await leader(s, "w", "r");
      await s.status("RESIZE");
      const shown = () => s.screen().join("\n");
      await s.retry(
        () => s.keys("l"),
        () => /\bR {2}L {2}S\b/.test(shown()),
        "the letters, as the window narrows",
        50,
      );
      // Narrower still: the narrow window's selected letter alone, bold, in its own columns — the left's Render before
      // the wide one's buttons, or the right's Source after them, whichever the resize narrowed.
      const lone = () => {
        const y = s.screen().findIndex((r) => /\bR {2}L {2}S\b/.test(r));
        if (y < 0) return false;
        const row = s.screen()[y]!;
        const at = row.search(/\bR {2}L {2}S\b/);
        return selectedLetterAlone(s, y, 0, at, "R") || selectedLetterAlone(s, y, at + 7, row.length, "S");
      };
      await s.retry(() => s.keys("l"), lone, "the selected letter alone, bold, narrower still", 50);
      // Both windows still name their file first on the header.
      const row = s.screen().find((r) => /\bR {2}L {2}S\b/.test(r))!;
      s.expect((row.match(/meetings/g) ?? []).length === 2, `both windows' names on the header row: ${row}`);
      await s.keys("escape");
    },
  },
  {
    area: "editing",
    name: "window header: data broken while typed in the lens, Render clicked — source mode, said once; broken on disk, Source at once",
    covers: {
      cases: ["window-header", "data", "watching"],
      commands: ["view.live", "view.mode_read", "messages.open"],
    },
    options: at("~/work/kestrel/config/regions.yaml"),
    run: async (s) => {
      const FILE = "~/work/kestrel/config/regions.yaml";
      const BROKEN = "regions.yaml doesn't parse";
      await ready(s);
      await s.until(() => selectedMode(s).join() === "Render", WAIT, "Render selected on a YAML file that parses");
      const enabled = modeButton(s, "Lens")!.style.fg;
      await leader(s, "n", "l");
      await s.status(CHIP.lens);
      await s.type(": [x");
      // Render clicked: typing ends, the window goes to source mode, and that it doesn't parse is said once.
      await clickMode(s, "Render");
      await s.status("SOURCE");
      await s.message(BROKEN);
      await s.ex("messages");
      await s.see("Messages");
      // The list's entries (each with its level and time), not the floating box that says it too.
      const said = () => s.screen().filter((r) => r.includes(BROKEN) && /warn \d\d:\d\d:\d\d/.test(r)).length;
      s.expect(said() === 1, `said once in the messages list, not ${said()} times:\n${s.text()}`);
      await s.keys("escape");
      // Undone, it parses again; Render. Then broken on disk, with the breadcrumb hidden: Source, the others disabled.
      await s.keys("ctrl+z");
      await clickMode(s, "Render");
      await s.status(CHIP.read);
      await s.keys(":");
      await s.type("Breadcrumb");
      await s.keys("enter");
      await s.message("Breadcrumb: off");
      s.write(FILE, "regions: [eu, us\n");
      await s.status("SOURCE");
      await s.until(() => selectedMode(s).join() === "Source", WAIT, "Source selected once the file stopped parsing");
      for (const label of ["Render", "Lens"] as const)
        s.expect(modeButton(s, label)!.style.fg !== enabled, `${label} disabled: drawn as an enabled one`);
    },
  },
  {
    area: "editing",
    name: "window header: code as source by [render] code, Source alone; a window given a note has Render again, and back",
    covers: { cases: ["window-header", "code-files", "history"], commands: ["view.mode_read", "history.back"] },
    options: { ...at("~/work/kestrel/tools/greeter/greeter.py"), config: '[render]\ncode = "source"\n' },
    run: async (s) => {
      await ready(s);
      await s.status("SOURCE");
      await s.until(() => selectedMode(s).join() === "Source", WAIT, "Source selected: code shown as source");
      await clickMode(s, "Render");
      await s.status(CHIP.read);
      // A note in the same window: Render again; the enabled buttons' colour, to tell the disabled ones by.
      await open(s, "README.md");
      await s.until(() => selectedMode(s).join() === "Render", WAIT, "Render selected on a note");
      const enabled = modeButton(s, "Lens")!.style.fg;
      await find(s, "b");
      await opened(s, "tools/greeter/greeter.py");
      await s.until(() => selectedMode(s).join() === "Source", WAIT, "Source default restored on the code again");
      s.expect(modeButton(s, "Lens")!.style.fg === enabled, "lens remains available on code opened in SOURCE");
    },
  },
  {
    area: "editing",
    name: "window header: the scratch on the right and a stacked split's lower window, each with buttons of its own",
    covers: {
      cases: ["window-header", "scratch", "windows"],
      commands: ["scratch.open", "window.split_stacked", "view.mode_source", "view.mode_lens", "window.close"],
    },
    options: { ...at("~/notes/meetings/all-hands-archive.md"), config: '[capture]\nopen_in = "right"\n' },
    run: async (s) => {
      await ready(s);
      await leader(s, "s", "s");
      await s.until(() => modeButton(s, "Render", 1) !== null, WAIT, "the scratch on the right, its header's buttons");
      await clickMode(s, "Source", 1);
      await s.status("SOURCE");
      s.expect(selectedMode(s, 0).join() === "Render", `the note still Render: ${selectedMode(s, 0)}`);
      s.expect(selectedMode(s, 1).join() === "Source", `the scratch in Source: ${selectedMode(s, 1)}`);
      await s.keys("escape", "ctrl+w", "q"); // the scratch opened typing (KEY-D25): to READ, then its window closed
      await s.until(() => modeButton(s, "Render", 1) === null, WAIT, "one window again");
      // Stacked: the lower window's header has its own.
      await s.keys("ctrl+w", "s");
      await s.until(() => modeButton(s, "Render", 1) !== null, WAIT, "two headers, stacked");
      const [upper, lower] = [modeButton(s, "Render", 0)!, modeButton(s, "Render", 1)!];
      s.expect(lower.y > upper.y, `the second header below the first (rows ${upper.y}, ${lower.y})`);
      await clickMode(s, "Lens", 1);
      await s.status(CHIP.lens);
      s.expect(selectedMode(s, 0).join() === "Render", `the upper window still Render: ${selectedMode(s, 0)}`);
      s.expect(selectedMode(s, 1).join() === "Render,Lens", `the lower window in the lens: ${selectedMode(s, 1)}`);
    },
  },
  {
    area: "editing",
    name: "window header: hover lights a button a click switches to, never the selected or a disabled one; under which-key, nothing",
    covers: { cases: ["window-header", "mouse", "which-key"] },
    options: { ...at("~/notes/meetings/all-hands-archive.md"), size: { cols: 120, rows: 14 } },
    run: async (s) => {
      await ready(s);
      await s.until(() => selectedMode(s).join() === "Render", WAIT, "Render selected");
      /** The pointer moved over window 0's `label` (SGR's motion report), and that button's background then. */
      const hoverOver = async (label: ModeLabel) => {
        const b = modeButton(s, label)!;
        await s.send(`\x1b[<35;${b.x + 1};${b.y + 1}M`);
        return () => modeButton(s, label)!.style.bg;
      };
      const band = modeButton(s, "Lens")!.style.bg;
      const lens = await hoverOver("Lens");
      await s.until(() => lens() !== band, WAIT, "Lens lit under the pointer");
      const read = await hoverOver("Render");
      await s.until(() => lens() === band, WAIT, "Lens unlit once the pointer left it");
      s.expect(read() === band, "the selected Render never lit");
      // Which-key over the header: a click where Lens is goes nowhere.
      const at = modeButton(s, "Lens")!;
      await s.keys("space");
      await s.until(() => /(?:␣|SPC)/.test(s.statusLine()), WAIT, "the leader pending beside the view and mode");
      await s.send(`\x1b[<0;${at.x + 1};${at.y + 1}M`);
      await s.send(`\x1b[<0;${at.x + 1};${at.y + 1}m`);
      await s.settle();
      s.expect(!s.statusLine().includes("EDIT"), "the click under the popup opened the lens");
      // Nor said it had: no message floats up saying so (the messages list has no room in 14 rows).
      s.expect(!s.text().includes("the lens:"), "the click under the popup said it opened the lens");
      await s.keys("escape");
      await s.status(CHIP.read);
      // A text file: its disabled Render never lit.
      await s.restart({ startAt: "home/work/kestrel/api/requirements.txt" });
      await ready(s);
      await s.until(() => selectedMode(s).join() === "Source", WAIT, "Source selected in a text file");
      const textBand = modeButton(s, "Source")!.style.bg;
      const disabled = await hoverOver("Render");
      await s.settle();
      s.expect(disabled() === textBand, "the disabled Render never lit");
    },
  },
  {
    area: "editing",
    name: "window header: a split on one data file, typing in one — neither header dims mid-typing; Render clicked in the other, said once",
    covers: {
      cases: ["window-header", "data", "windows"],
      commands: ["window.split_side", "view.mode_source", "view.mode_lens"],
    },
    options: at("~/work/kestrel/config/regions.yaml"),
    run: async (s) => {
      const BROKEN = "regions.yaml doesn't parse";
      await ready(s);
      await s.keys("ctrl+w", "v");
      await s.until(() => modeButton(s, "Render", 1) !== null, WAIT, "two headers, side by side");
      const enabled = modeButton(s, "Lens", 0)!.style.fg;
      // The left in source mode; the right types in the lens until the data no longer parses.
      await clickMode(s, "Source", 0);
      await s.status("SOURCE");
      await clickMode(s, "Lens", 1);
      await s.status(CHIP.lens);
      await s.type(":[x");
      await s.settle();
      // Mid-typing, neither header judges it: Render lit in both.
      s.expect(modeButton(s, "Render", 0)!.style.fg === enabled, "left Render stays available mid-typing");
      s.expect(modeButton(s, "Render", 1)!.style.bold, "right Render stays selected alongside Lens mid-typing");
      // The left's Render: ending the right's typing says the file doesn't parse; the click says it no more.
      await clickMode(s, "Render", 0);
      await s.message(BROKEN);
      await s.ex("messages");
      await s.see("Messages");
      const said = () => s.screen().filter((r) => r.includes(BROKEN) && /warn \d\d:\d\d:\d\d/.test(r)).length;
      s.expect(said() === 1, `said once in the messages list, not ${said()} times`);
      await s.keys("escape");
    },
  },
  {
    area: "editing",
    name: "window header: a button clicked while the explorer has the keys — the window and its note take them",
    covers: { cases: ["window-header", "explorer"], commands: ["view.mode_source"] },
    options: at("~/notes/meetings/all-hands-archive.md"),
    run: async (s) => {
      await ready(s);
      await explorerOpen(s);
      await clickMode(s, "Source");
      await s.status("SOURCE");
      await explorerOpen(s);
      await clickMode(s, "Source"); // the selected one: the keys back all the same
      await s.status("SOURCE");
    },
  },
  {
    area: "editing",
    name: "window header: [colors] breadcrumb_band still colours the row",
    covers: { cases: ["window-header", "colors"] },
    options: {
      ...at("~/notes/meetings/all-hands-archive.md"),
      config: '[colors]\nbreadcrumb_band = { bg = "#123456" }\n',
    },
    run: async (s) => {
      await ready(s);
      await s.until(() => modeButton(s, "Lens")?.style.bg === "#123456", WAIT, "the header on #123456");
    },
  },
  {
    area: "editing",
    name: "window header: a big data file opened broken, fixed in source mode — Render and Lens lit again; Render renders it",
    covers: { cases: ["window-header", "data", "large"], commands: ["view.mode_read"] },
    options: at("~/notes/meetings/all-hands-archive.md"),
    run: async (s) => {
      const body = Array.from({ length: 9000 }, (_, i) => `key${i}: "value number ${i} of a big file"`).join("\n");
      s.write("~/notes/big.yaml", `a: : [x\n${body}\n`);
      await s.restart({ startAt: "home/notes/big.yaml" });
      await ready(s);
      await s.status("SOURCE");
      await s.until(() => selectedMode(s).join() === "Source", WAIT, "Source selected: the file doesn't parse");
      const dimmed = modeButton(s, "Render")!.style.fg;
      // READ changes no text (KEY-D17): the first line cut while typing.
      await s.keys("ctrl+home", "i", "ctrl+x", "escape");
      await s.until(() => modeButton(s, "Render")!.style.fg !== dimmed, WAIT, "Render lit once the broken line went");
      await clickMode(s, "Render");
      await s.status(CHIP.read);
    },
  },
  {
    area: "editing",
    name: "window header: a narrow window's buttons keep their form as its cursor goes from the top to a nested heading",
    covers: { cases: ["window-header", "windows"], commands: ["window.split_side", "cursor.top", "cursor.bottom"] },
    options: { ...at("~/notes/meetings/all-hands-archive.md"), size: { cols: 160, rows: 34 } },
    run: async (s) => {
      await ready(s);
      await s.keys("ctrl+w", "v");
      await s.until(() => modeButton(s, "Render", 1) !== null, WAIT, "two headers, side by side");
      // Narrowed just until one window's buttons are letters: the edge where the form would flip.
      await leader(s, "w", "r");
      await s.status("RESIZE");
      const letters = () => s.screen().some((r) => /\bR {2}L {2}S\b/.test(r));
      await s.retry(() => s.keys("l"), letters, "the letters, as a window narrows", 50);
      await s.keys("escape");
      // That window focused: to the top (no heading over the cursor) and the bottom (under nested ones), the letters
      // stay — the room the breadcrumb keeps is the file's, not the cursor's (HDR-D7).
      const row = s.screen().find((r) => /\bR {2}L {2}S\b/.test(r))!;
      const narrowLeft = [...row.matchAll(/\bR {2}L {2}S\b/g)].length > 1;
      await clickMode(s, "Render", narrowLeft ? 0 : 1); // its own selected Render: the narrow window focused, nothing else
      for (const keys of [["ctrl+home"], ["ctrl+end"], ["ctrl+home"]]) {
        await s.keys(...keys);
        await s.settle();
        s.expect(letters(), `the narrow window's buttons changed form after ${keys.join(" ")}`);
      }
    },
  },
  {
    area: "editing",
    name: "window header: a peek filling the screen over the header — a click where Source was moves nothing under it",
    covers: { cases: ["window-header", "mouse", "vault"] },
    options: { ...at("~/notes/index.md"), config: "[ui]\nsidebar = false\n" },
    run: async (s) => {
      await ready(s);
      await s.until(() => selectedMode(s).join() === "Render", WAIT, "Render selected on the note");
      const at = modeButton(s, "Source")!;
      // A link into kestrel, read in a peek; z fills the screen with it, over the header's row.
      await follow(s, "architecture. The");
      await s.see("o go there · t keep as a tab", 5000);
      await s.keys("z");
      await s.until(() => modeButton(s, "Source") === null, WAIT, "the header's buttons under the peek");
      await s.send(`\x1b[<0;${at.x + 1};${at.y + 1}M`);
      await s.send(`\x1b[<0;${at.x + 1};${at.y + 1}m`);
      await s.settle();
      s.expect(!s.statusLine().includes("SOURCE"), "the click under the peek switched a window to source mode");
      s.expect(!s.text().includes("source —"), "the click under the peek said a window went to source mode");
      await s.see("o go there · t keep as a tab");
    },
  },
  {
    area: "editing",
    name: "window header: a narrow window on a data file keeps its buttons' form as it goes from Render to Source and back",
    covers: { cases: ["window-header", "data", "windows"], commands: ["window.split_side", "view.source"] },
    // The demo vault's targets.yaml: rendered, it has the parse's headings; as written, none.
    options: { open: "software/halley/targets.yaml", size: { cols: 160, rows: 34 } },
    run: async (s) => {
      await ready(s);
      await s.keys("ctrl+w", "v");
      await s.until(() => modeButton(s, "Render", 1) !== null, WAIT, "two headers, side by side");
      await leader(s, "w", "r");
      await s.status("RESIZE");
      const letters = () => s.screen().some((r) => /\bR {2}L {2}S\b/.test(r));
      await s.retry(() => s.keys("l"), letters, "the letters, as a window narrows", 50);
      await s.keys("escape");
      const row = s.screen().find((r) => /\bR {2}L {2}S\b/.test(r))!;
      const narrowLeft = [...row.matchAll(/\bR {2}L {2}S\b/g)].length > 1;
      await clickMode(s, "Render", narrowLeft ? 0 : 1); // its own selected Render: the narrow window focused, nothing else
      // Its source has no headings where its rendered view has the parse's: the room the breadcrumb keeps is its own
      // (HDR-D8), so the letters stay.
      for (const mode of ["SOURCE", "RENDER"]) {
        await s.keys("ctrl+k", "k");
        await s.status(mode);
        await s.settle();
        s.expect(letters(), `the narrow window's buttons changed form in ${mode}`);
      }
    },
  },
  {
    area: "editing",
    name: "window header: completion's popup over a stacked split's lower header — a click there switches nothing under it",
    covers: {
      cases: ["window-header", "windows", "editing"],
      commands: ["window.split_stacked", "cursor.screen_bottom"],
    },
    options: { ...at("~/notes/meetings/all-hands-archive.md"), size: { cols: 100, rows: 40 } },
    run: async (s) => {
      await ready(s);
      await s.keys("ctrl+w", "s");
      await s.until(() => modeButton(s, "Render", 1) !== null, WAIT, "two headers, stacked");
      await clickMode(s, "Render", 0); // the upper window focused, by its own selected Render
      await s.until(() => modeButton(s, "Source", 1) !== null, WAIT, "the lower SOURCE target visible before typing");
      const lower = modeButton(s, "Source", 1)!;
      // At the end of the upper window's last row, a link begun: its popup hangs below, over the lower header.
      await s.keys("ctrl+f", "space", "shift+l", "escape", "end", "a");
      await s.status("EDIT");
      await s.type("[[");
      await s.until(() => modeButton(s, "Source", 1) === null, WAIT, "the popup over the lower header's Source");
      await s.send(`\x1b[<0;${lower.x + 1};${lower.y + 1}M`);
      await s.send(`\x1b[<0;${lower.x + 1};${lower.y + 1}m`);
      await s.settle();
      await s.until(() => modeButton(s, "Source", 1) !== null, WAIT, "the lower header seen again, typing ended");
      s.expect(selectedMode(s, 1).join() === "Render", `the lower window switched: ${selectedMode(s, 1)}`);
    },
  },
];
