import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Config } from "../../../../src/core/application/config/config.ts";
import { stringWidth } from "../../../../src/core/foundation/text/width.ts";
import {
  offsetAtPos,
  offsetOf,
  placeAt,
  selectTyped,
  typedSelection,
} from "../../../../src/tui/documents/editing/editing.ts";
import { makeSandbox, makeVault, harness, lineText } from "../../../tui-harness.ts";

// The model harness applies the file-local timeout and sandbox policy.
makeSandbox();

// The commands without keys while typing, run from the palette (KEY-T3; KEY-D9, KEY-D10): on the selection made while
// typing, else the cursor's line, in the lens and SOURCE view alike, typing going on after.

const NOTE = [
  "# Title",
  "",
  "alpha beta (gamma) delta",
  "second line here",
  "third",
  "",
  "last para one",
  "last para two",
  "",
].join("\n");

type Mode = "source" | "lens";
const MODES: Mode[] = ["source", "lens"];

async function typing(mode: Mode, text = NOTE, config?: (c: Config) => void) {
  const root = makeVault();
  writeFileSync(join(root, "t.md"), text);
  const h = await harness({
    root,
    open: "t.md",
    width: 100,
    height: 30,
    config: (c) => {
      if (mode === "lens") c.editor.edit_in = "live";
      config?.(c);
    },
  });
  const v = h.app.view!;
  await h.keys("g", "g", "i");
  if (mode === "lens") await h.keys("i");
  expect(v.insert).toBe(true);
  expect(mode === "lens" ? v.live : v.source).toBe(true);
  const src = () => v.buf.source;
  const at = () => offsetOf(h.app, v);
  /** The cursor before the first `before` (an offset into it with `plus`). */
  const to = (before: string, plus = 0) => {
    v.sel = null;
    placeAt(h.app, v, src().indexOf(before) + plus, true);
  };
  /** A selection made while typing: from the start of `from` (anchor) to the end of `upTo` (cursor). */
  const select = (from: string, upTo: string) =>
    selectTyped(h.app, v, src().indexOf(from), src().indexOf(upTo) + upTo.length);
  const selected = () => {
    const r = typedSelection(h.app, v);
    return r ? src().slice(r[0], r[1]) : null;
  };
  const ran: string[] = [];
  const run = h.app.run.bind(h.app);
  h.app.run = async (spec: string) => {
    ran.push(spec);
    return run(spec);
  };
  /** The palette opened (from a selection, `'<,'>` already typed), `name` typed and picked. */
  const pick = async (name: string) => {
    await h.keys("ctrl+shift+p");
    for (const ch of name) await h.keys(ch === " " ? "space" : ch);
    await h.keys("enter");
    expect(h.app.overlay).toBeNull();
  };
  /** Still typing, at the cursor: a key typed lands there (a selection let go first, or it would be typed over). */
  const typesOn = async () => {
    v.sel = null;
    expect(v.insert).toBe(true);
    expect(mode === "lens" ? v.live : v.source).toBe(true);
    const was = at();
    await h.keys("z");
    expect(src()[was]).toBe("z");
    await h.keys("backspace");
  };
  return { h, v, src, at, to, select, selected, ran, pick, typesOn };
}

const line = (text: string, n: number) => text.split("\n")[n - 1];

describe.each(MODES)("from the palette while typing, %s", (mode) => {
  test("join lines: the cursor's line and the next; with a selection, the lines it covers", async () => {
    const t = await typing(mode);
    t.to("gamma");
    await t.pick("join lines");
    expect(t.ran.at(-1)).toBe("edit.join");
    expect(line(t.src(), 3)).toBe("alpha beta (gamma) delta second line here");
    expect(t.at()).toBe(t.src().indexOf(" second"));
    await t.typesOn();

    const s = await typing(mode);
    s.select("gamma", "third");
    await s.pick("join lines");
    expect(line(s.src(), 3)).toBe("alpha beta (gamma) delta second line here third");
    expect(line(s.src(), 4)).toBe("");
    expect(s.selected()).toBeNull();
    expect(s.at()).toBe(s.src().indexOf(" third"));
    await s.typesOn();

    // On the last line there's none below: said, and the text, the selection and the cursor as they were.
    const e = await typing(mode, "one\ntwo\n");
    e.select("tw", "tw");
    await e.pick("join lines");
    expect(e.src()).toBe("one\ntwo\n");
    expect(e.selected()).toBe("tw");
    expect(e.at()).toBe(6);
    expect(e.h.app.messages.at(-1)?.text).toBe("no line below to join");
  });

  test("reflow and unwrap: the cursor's paragraph; with a selection, the paragraphs it touches", async () => {
    const narrow = (c: Config) => {
      c.editor.text_width = 20;
    };
    const t = await typing(mode, NOTE, narrow);
    t.to("second");
    // The command's name, typed: not reflow's alias with a width ("paragraphs").
    await t.pick("reflow paragraphs");
    expect(t.ran.at(-1)).toBe("edit.reflow");
    expect(t.src()).toBe(
      NOTE.replace("(gamma) delta\nsecond line here\nthird", "(gamma)\ndelta second line\nhere third"),
    );
    expect(t.at()).toBe(t.src().indexOf("here third"));
    await t.typesOn();

    const s = await typing(mode, NOTE, narrow);
    s.select("beta", "last para");
    await s.pick("reflow paragraphs");
    expect(s.ran.at(-1)).toBe("edit.reflow");
    expect(s.src()).toContain("here third\n\nlast para one last\npara two\n");
    // The cursor on the last line reflowed, at its text.
    expect(s.at()).toBe(s.src().indexOf("para two"));
    await s.typesOn();

    const u = await typing(mode);
    u.to("third");
    await u.pick("unwrap paragraphs");
    expect(u.ran.at(-1)).toBe("edit.unwrap");
    expect(line(u.src(), 3)).toBe("alpha beta (gamma) delta second line here third");
    expect(u.src()).toContain("last para one\nlast para two");
    expect(u.at()).toBe(u.src().indexOf("alpha"));
    await u.typesOn();

    const w = await typing(mode);
    w.select("beta", "last para");
    await w.pick("unwrap paragraphs");
    expect(w.src()).toBe("# Title\n\nalpha beta (gamma) delta second line here third\n\nlast para one last para two\n");
    expect(w.at()).toBe(w.src().indexOf("last para one"));
    await w.typesOn();
  });

  test("toggle case: the character after the cursor, the cursor past it; a selection across lines, whole", async () => {
    const t = await typing(mode);
    t.to("gamma");
    await t.pick("toggle case");
    expect(t.ran.at(-1)).toBe("edit.toggle_case");
    expect(line(t.src(), 3)).toBe("alpha beta (Gamma) delta");
    expect(t.at()).toBe(t.src().indexOf("Gamma") + 1);
    // The line's last character: the cursor after it, at the line's end, as typing has it.
    t.to("a\nsecond");
    await t.pick("toggle case");
    expect(line(t.src(), 3)).toBe("alpha beta (Gamma) deltA"); // typos: ignore-line
    expect(t.at()).toBe(t.src().indexOf("\nsecond"));
    await t.typesOn();

    // Made backwards too (the cursor at its start): kept as it was, the cursor where it was.
    for (const back of [false, true]) {
      const s = await typing(mode, NOTE.replace("second", "Second"));
      const ends = [s.src().indexOf("amma"), s.src().indexOf("cond") + 4];
      selectTyped(s.h.app, s.v, ends[back ? 1 : 0]!, ends[back ? 0 : 1]!);
      await s.pick("toggle case");
      expect(s.src()).toBe(NOTE.replace("gamma) delta\nsecond", "gAMMA) DELTA\nsECOND"));
      expect(s.selected()).toBe("AMMA) DELTA\nsECOND");
      expect(s.at()).toBe(ends[back ? 0 : 1]!);
      await s.typesOn();
    }
  });

  test("move line up and down: the cursor's line; with a selection, its lines, the selection kept", async () => {
    const t = await typing(mode);
    t.to("second", 3);
    await t.pick("move line up");
    expect(t.ran.at(-1)).toBe("edit.move_line_up");
    expect(t.src()).toBe(
      NOTE.replace("alpha beta (gamma) delta\nsecond line here", "second line here\nalpha beta (gamma) delta"),
    );
    expect(t.at()).toBe(t.src().indexOf("second") + 3);
    await t.pick("move line down");
    expect(t.src()).toBe(NOTE);
    expect(t.at()).toBe(t.src().indexOf("second") + 3);
    await t.typesOn();

    const s = await typing(mode);
    s.select("amma", "sec");
    await s.pick("move line down");
    expect(s.ran.at(-1)).toBe("edit.move_line_down");
    expect(s.src()).toBe(
      NOTE.replace(
        "alpha beta (gamma) delta\nsecond line here\nthird",
        "third\nalpha beta (gamma) delta\nsecond line here",
      ),
    );
    expect(s.selected()).toBe("amma) delta\nsec");
    await s.pick("move line up");
    expect(s.src()).toBe(NOTE);
    expect(s.selected()).toBe("amma) delta\nsec");
    await s.typesOn();

    // A selection ending at a line's start: that line isn't one of its lines, and the end stays after them.
    const e = await typing(mode);
    e.select("alpha", "here\n");
    await e.pick("move line up");
    expect(e.src()).toBe(
      NOTE.replace("\nalpha beta (gamma) delta\nsecond line here\n", "alpha beta (gamma) delta\nsecond line here\n\n"),
    );
    expect(e.selected()).toBe("alpha beta (gamma) delta\nsecond line here\n");
  });

  test("the surrounding marks: asked for after the command, taken out or changed; around a selection too", async () => {
    const t = await typing(mode);
    t.to("gamma", 3);
    await t.pick("delete the surrounding marks");
    expect(t.ran.at(-1)).toBe("edit.surround_delete");
    // Asked for: the next key is the mark, read, not typed.
    expect(t.h.app.vim.awaitKey).toBe("mark to delete?");
    expect(t.src()).toBe(NOTE);
    await t.h.keys("(");
    expect(line(t.src(), 3)).toBe("alpha beta gamma delta");
    expect(t.at()).toBe(t.src().indexOf("gamma") + 3);
    await t.typesOn();

    const c = await typing(mode);
    c.to("gamma", 3);
    await c.pick("change the surrounding marks");
    expect(c.ran.at(-1)).toBe("edit.surround_change");
    expect(c.h.app.vim.awaitKey).toBe("mark to change?");
    await c.h.keys("(");
    expect(c.h.app.vim.awaitKey).toBe("( to what?");
    await c.h.keys("[");
    expect(line(c.src(), 3)).toBe("alpha beta [gamma] delta");
    expect(c.at()).toBe(c.src().indexOf("gamma") + 3);
    await c.typesOn();

    // With a selection: the pair around all of it, the next one out when the nearest doesn't hold it; kept on its text.
    const s = await typing(mode, "call (one (two) three) end\n");
    s.select("two", "three");
    await s.pick("delete the surrounding marks");
    await s.h.keys("(");
    expect(s.src()).toBe("call one (two) three end\n");
    expect(s.selected()).toBe("two) three");
    await s.pick("change the surrounding marks");
    await s.h.keys("(");
    expect(s.src()).toBe("call one (two) three end\n");
    expect(s.h.app.messages.at(-1)?.text).toBe("no ( ) around the selection");
    expect(s.h.app.vim.awaitChar).toBeNull();
    // The pair around the selection's start, holding all of it: not the nearest one around the cursor.
    const n = await typing(mode, "call (one (two) three) end\n");
    n.select("one", "(tw");
    await n.pick("delete the surrounding marks");
    await n.h.keys("(");
    expect(n.src()).toBe("call one (two) three end\n");
    expect(n.selected()).toBe("one (tw");
    // Quotes after the selection, as the cursor before them finds them, aren't around it.
    const q = await typing(mode, 'say "hi" now\n');
    q.select("say", "say");
    await q.pick("delete the surrounding marks");
    await q.h.keys('"');
    expect(q.src()).toBe('say "hi" now\n');
    expect(q.h.app.messages.at(-1)?.text).toMatch(/^no .* around the selection$/);
    expect(q.selected()).toBe("say");
  });

  test("the surrounding marks: escape cancels, leaving the text as it was, typing going on", async () => {
    for (const [name, keys] of [
      ["delete the surrounding marks", ["escape"]],
      ["change the surrounding marks", ["escape"]],
      ["change the surrounding marks", ["(", "escape"]],
    ] as const) {
      const t = await typing(mode);
      t.to("gamma", 3);
      await t.pick(name);
      await t.h.keys(...keys);
      expect(t.src()).toBe(NOTE);
      expect(t.h.app.vim.awaitChar).toBeNull();
      expect(t.at()).toBe(t.src().indexOf("gamma") + 3);
      await t.typesOn();
    }
  });

  test("the surrounding marks: another key cancels the mark and does what it does", async () => {
    const t = await typing(mode);
    t.to("gamma", 3);
    await t.pick("change the surrounding marks");
    await t.h.keys("left");
    expect(t.h.app.vim.awaitChar).toBeNull();
    expect(t.src()).toBe(NOTE);
    expect(t.at()).toBe(t.src().indexOf("gamma") + 2);
    // The next key is typed, not read as a mark.
    await t.h.keys("x");
    expect(line(t.src(), 3)).toBe("alpha beta (gaxmma) delta");
    await t.pick("delete the surrounding marks");
    await t.h.keys("ctrl+s");
    expect(t.h.app.vim.awaitChar).toBeNull();
    expect(t.ran.at(-1)).toBe("file.save");
    expect(t.v.buf.dirty).toBe(false);
    await t.typesOn();
  });
});

describe("the lens's size from the palette while typing", () => {
  const LONG = Array.from({ length: 12 }, (_, k) => `paragraph ${k + 1} line one\nparagraph ${k + 1} line two`).join(
    "\n\n",
  );

  test("grown, shrunk and reset in the lens, after typing too; in SOURCE view said, typing going on", async () => {
    const t = await typing("lens", `${LONG}\n`);
    t.to("paragraph 5");
    await t.h.keys("x");
    const lines = () => t.v.liveBase!.active[1] - t.v.liveBase!.active[0];
    const was = lines();
    await t.pick("grow the lens");
    expect(t.ran.at(-1)).toBe("lens.grow");
    expect(lines()).toBeGreaterThan(was);
    const grown = lines();
    await t.pick("shrink the lens");
    expect(lines()).toBeLessThan(grown);
    await t.pick("grow the lens");
    await t.pick("lens to its own size");
    expect(t.v.lensSize).toBeUndefined();
    expect(lines()).toBe(was);
    expect(t.src()[t.at() - 1]).toBe("x");
    // With a selection: the lens grows, the selection kept.
    t.select("graph 5 line one", "5 line two");
    await t.pick("grow the lens");
    expect(lines()).toBeGreaterThan(was);
    expect(t.selected()).toBe("graph 5 line one\nparagraph 5 line two");
    await t.typesOn();

    const s = await typing("source", `${LONG}\n`);
    await s.pick("grow the lens");
    expect(s.h.app.messages.at(-1)?.text).toBe("the lens isn't open — space n l opens it");
    await s.typesOn();
  });
});

describe("the palette opened from a selection while typing", () => {
  const TITLES: [string, string][] = [
    ["join lines", "edit.join"],
    ["reflow paragraphs", "edit.reflow"],
    ["unwrap paragraphs", "edit.unwrap"],
    ["toggle case", "edit.toggle_case"],
    ["delete the surrounding marks", "edit.surround_delete"],
    ["change the surrounding marks", "edit.surround_change"],
    ["move line up", "edit.move_line_up"],
    ["move line down", "edit.move_line_down"],
    ["grow the lens", "lens.grow"],
    ["shrink the lens", "lens.shrink"],
    ["lens to its own size", "lens.reset"],
  ];

  test("'<,'> is typed, and a command's name after it matches: each of the commands without keys", async () => {
    const t = await typing("source");
    t.select("gamma", "sec");
    for (const [name, id] of TITLES) {
      await t.h.keys("ctrl+shift+p");
      const o = t.h.app.overlay;
      expect(o?.kind === "list" ? o.input : null).toBe("'<,'>");
      for (const ch of name) await t.h.keys(ch === " " ? "space" : ch);
      expect(o?.kind === "list" ? o.filtered[0]?.item.data : null).toBe(id);
      await t.h.keys("escape");
      expect(t.selected()).toBe("gamma) delta\nsec");
    }
  });

  test("reflow's and unwrap's aliases take what they read: a range, a width; other words, they say why", async () => {
    /** The palette, `typed` after what it starts with, and enter. */
    const ex = async (t: Awaited<ReturnType<typeof typing>>, typed: string) => {
      await t.h.keys("ctrl+shift+p");
      for (const ch of typed) await t.h.keys(ch === " " ? "space" : ch);
      await t.h.keys("enter");
    };
    const narrow = (c: Config) => {
      c.editor.text_width = 20;
    };
    // A range in the argument, as :reflow reads one.
    const t = await typing("source", NOTE, narrow);
    await ex(t, "reflow % 20");
    expect(t.ran.at(-1)).toBe("edit.reflow % 20");
    expect(t.src()).toContain("(gamma)\ndelta second line\nhere third\n\nlast para one last\npara two\n");
    await ex(t, "unwrap 3,5");
    expect(t.ran.at(-1)).toBe("edit.unwrap 3,5");
    expect(line(t.src(), 3)).toBe("alpha beta (gamma) delta second line here third");
    // Words they don't take, after a range: the command says what it takes, nothing changes.
    const w = await typing("source");
    await ex(w, "%unwrap 80");
    expect(w.h.app.messages.at(-1)?.text).toBe(":unwrap takes no width (% 80)");
    await ex(w, "%reflow wide");
    expect(w.h.app.messages.at(-1)?.text).toMatch(/^:reflow takes a width of 1 to 1000 columns, .*\(not % wide\)$/);
    await ex(w, "unwrap 80");
    expect(w.h.app.messages.at(-1)?.text).toBe(":unwrap takes no width (80)");
    await ex(w, "reflow wide");
    expect(w.h.app.messages.at(-1)?.text).toMatch(/\(not wide\)$/);
    w.select("gamma", "sec");
    await ex(w, "reflow wide");
    expect(w.h.app.messages.at(-1)?.text).toMatch(/\(not '<,'> wide\)$/);
    expect(w.src()).toBe(NOTE);
  });

  test("reflow's alias still takes a range and a width; another word after it is a name", async () => {
    const t = await typing("source");
    t.select("gamma", "last");
    await t.h.keys("ctrl+shift+p");
    for (const ch of "reflow 20") await t.h.keys(ch === " " ? "space" : ch);
    await t.h.keys("enter");
    expect(t.ran.at(-1)).toBe("edit.reflow '<,'> 20");
    expect(t.src()).toContain("(gamma)\ndelta second line\nhere third\n\nlast para one last\npara two\n");
  });
});

describe.each(MODES)("typing's undo step around a palette command, %s", (mode) => {
  test("the keys typed after a command that ends a step are one step again, the command's before them", async () => {
    for (const [name, keys] of [
      ["delete the surrounding marks", ["("]],
      ["join lines", []],
      ["move line down", []],
      ["unwrap paragraphs", []],
    ] as const) {
      const t = await typing(mode);
      t.to("gamma", 3);
      await t.pick(name);
      if (keys.length) await t.h.keys(...keys);
      const after = t.src();
      expect(after).not.toBe(NOTE);
      await t.h.keys("x", "y", "z");
      await t.h.keys("ctrl+z");
      expect(t.src()).toBe(after);
      await t.h.keys("ctrl+z");
      expect(t.src()).toBe(NOTE);
      expect(t.v.insert).toBe(true);
    }
  });
});

describe("the palette opened from visual mode's selection: join, toggle case and move line on it", () => {
  /** SOURCE view out of typing (visual mode is there until KEY-T7), the cursor before `at`. */
  const visual = async (at: string) => {
    const t = await typing("source");
    await t.h.keys("escape");
    expect(t.v.insert).toBe(false);
    placeAt(t.h.app, t.v, t.src().indexOf(at));
    return t;
  };

  test("join lines: V's lines, then out of visual mode", async () => {
    const t = await visual("gamma");
    await t.h.keys("shift+v", "j", "j");
    await t.pick("join lines");
    expect(t.ran.at(-1)).toBe("edit.join");
    expect(line(t.src(), 3)).toBe("alpha beta (gamma) delta second line here third");
    expect(t.v.visual).toBeNull();
  });

  test("toggle case: v's text whole, the cursor at its start, out of visual mode", async () => {
    const t = await visual("gamma");
    await t.h.keys("v", "j");
    await t.pick("toggle case");
    expect(t.ran.at(-1)).toBe("edit.toggle_case");
    expect(t.src()).toBe(NOTE.replace("gamma) delta\nsecond line here", "GAMMA) DELTA\nSECOND LINE Here"));
    expect(t.v.visual).toBeNull();
    expect(t.at()).toBe(t.src().indexOf("GAMMA"));
  });

  test("move line down: v's lines, the selection going with them", async () => {
    const t = await visual("gamma");
    await t.h.keys("v", "j");
    await t.pick("move line down");
    expect(t.src()).toBe(
      NOTE.replace(
        "alpha beta (gamma) delta\nsecond line here\nthird",
        "third\nalpha beta (gamma) delta\nsecond line here",
      ),
    );
    expect(t.v.visual).toBe("char");
    expect(t.at()).toBe(t.src().indexOf("second line") + 12);
    expect(offsetAtPos(t.h.app, t.v, t.v.sel!.anchor)).toBe(t.src().indexOf("gamma"));
  });
});

// From a selection made in the read view, as the palette's '<,'> runs them (KEY-D10): the selection's text carried into
// the editing view (`edit_in`) as typing selects it, the command run on it, typing going on there.
describe.each(MODES)("from the palette on a selection in the read view, %s", (mode) => {
  async function reading(text: string) {
    const root = makeVault();
    writeFileSync(join(root, "r.md"), text);
    const h = await harness({
      root,
      open: "r.md",
      width: 100,
      height: 30,
      config: (c) => {
        c.editor.edit_in = mode === "lens" ? "live" : "source";
        c.input.keyboard = "pc";
      },
    });
    const v = h.app.view!;
    expect([!!v.source, !!v.live, !!v.insert]).toEqual([false, false, false]);
    const onText = (t: string) => {
      const rows = h.app.currentLayout(v).lines.map(lineText);
      const row = rows.findIndex((r) => r.includes(t));
      h.app.moveCursor(v, { row, col: stringWidth(rows[row]!.slice(0, rows[row]!.indexOf(t))) });
    };
    const pick = async (name: string) => {
      await h.keys("ctrl+shift+p");
      for (const ch of name) await h.keys(ch === " " ? "space" : ch);
      await h.keys("enter");
      expect(h.app.overlay).toBeNull();
    };
    const ran: string[] = [];
    const run = h.app.run.bind(h.app);
    h.app.run = async (spec: string) => {
      ran.push(spec);
      return run(spec);
    };
    /** Typing in the editing view `edit_in` names, the selection's text. */
    const typingOn = () => {
      expect([v.insert, mode === "lens" ? v.live : v.source]).toEqual([true, true]);
      const r = typedSelection(h.app, v);
      return r ? v.buf.source.slice(r[0], r[1]) : null;
    };
    return { h, v, onText, pick, typingOn, ran };
  }
  const LIST = "# Title\n\n- one\n- two\n- three\n- four\n";

  test("toggle case on alt+o's word: that word, still selected", async () => {
    const r = await reading(NOTE);
    r.onText("gamma");
    await r.h.keys("alt+o");
    expect(r.h.app.views.selectionText(r.v)).toBe("gamma");
    await r.pick("toggle case");
    expect(r.v.buf.source).toBe(NOTE.replace("gamma", "GAMMA"));
    expect(r.typingOn()).toBe("GAMMA");
  });

  test("join lines on ctrl+l's rows: the lines they show, the selection gone once joined", async () => {
    const r = await reading(LIST);
    r.onText("one");
    await r.h.keys("ctrl+l", "ctrl+l", "ctrl+l");
    await r.pick("join lines");
    expect(r.v.buf.source).toBe("# Title\n\n- one - two - three\n- four\n");
    expect(r.typingOn()).toBeNull();
  });

  test("move line down on ctrl+l's rows: their lines past the next, the selection going with them", async () => {
    const r = await reading(LIST);
    r.onText("one");
    await r.h.keys("ctrl+l", "ctrl+l");
    await r.pick("move line down");
    expect(r.v.buf.source).toBe("# Title\n\n- three\n- one\n- two\n- four\n");
    expect(r.typingOn()).toBe("one\n- two");
  });

  // typos: off
  test("the selection's last character drawn from several (an entity): carried whole, so typing over it leaves none", async () => {
    const text = "caf&Eacute; au lait &amp;\n";
    // By its range (v over "café"), and by its row (ctrl+l, ending on the drawn "&").
    for (const [keys, left] of [
      [["v", "l", "l", "l"], "x au lait &amp;\n"],
      [["ctrl+l"], "x\n"],
    ] as const) {
      const r = await reading(text);
      r.onText("caf");
      await r.h.keys(...keys);
      await r.pick("toggle case");
      expect(r.typingOn()).toBe(keys.length > 1 ? "CAF&eACUTE;" : "CAF&eACUTE; AU LAIT &AMP;");
      await r.h.keys("x");
      expect(r.v.buf.source).toBe(left);
    }
  });
  // typos: on

  test("the commands that act at the cursor don't carry it: no selection left to type over", async () => {
    for (const [name, id] of [
      ["delete the character", "edit.delete_char"],
      ["yank operator", "edit.op_yank"],
    ] as const) {
      const r = await reading(NOTE);
      r.onText("gamma");
      await r.h.keys("alt+o");
      await r.pick(name);
      expect([r.ran.at(-1), !!r.v.insert, r.v.sel]).toEqual([id, false, null]);
      // In SOURCE view the character the cursor was on (gamma's last); the lens's first press only opens it.
      if (id === "edit.delete_char")
        expect(r.v.buf.source).toBe(mode === "source" ? NOTE.replace("gamma)", "gamm)") : NOTE);
    }
  });

  test("the switch refused: said once, the command going no further, nothing kept for a later lens", async () => {
    for (const name of ["toggle case", "move line down"]) {
      const r = await reading(LIST);
      r.onText("two");
      await r.h.keys("alt+o");
      r.h.app.lens.refusal = () => ({ level: "warn", text: "no switch here" });
      const said = r.h.app.messages.length;
      await r.pick(name);
      expect(r.h.app.messages.slice(said).map((m) => m.text)).toEqual(["no switch here"]);
      expect([r.v.lensRange, r.v.buf.source, !!r.v.insert]).toEqual([undefined, LIST, false]);
    }
  });

  test("select all on a note longer than the lens: toggle case on all of it, the lens holding every line", async () => {
    const lines = Array.from({ length: 40 }, (_, k) => `Para ${k} has words`);
    const text = `# Title\n\n${lines.join("\n\n")}\n`;
    const r = await reading(text);
    await r.h.keys("ctrl+a");
    await r.pick("toggle case");
    const flip = (s: string) => [...s].map((c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase())).join("");
    expect(r.v.buf.source).toBe(flip(text));
    expect(r.typingOn()).toBe(flip(text).slice(2, -1));
    if (mode === "lens") expect(r.v.liveBase?.active).toEqual([1, text.split("\n").length - 1]);
  });
});
