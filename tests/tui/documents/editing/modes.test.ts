// READ and EDIT, opening and switching (KEY-T7): every file opens in READ, a new note in EDIT (KEY-D18); `ctrl+k`
// keeps the mode (KEY-D21); a note reached from the lens opens in READ (KEY-D25); a drag copies in READ and only
// selects in EDIT (KEY-D16). Driven headlessly through the harness (tests/tui-harness.ts).

import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Config } from "../../../../src/core/application/config/config.ts";
import { offsetOf } from "../../../../src/tui/documents/editing/editing.ts";
import { viewMode } from "../../../../src/tui/documents/editing/lens.ts";
import type { View } from "../../../../src/tui/app/runtime/app.ts";
import { type Harness, harness, lineText, makeSandbox, makeVault } from "../../../tui-harness.ts";

makeSandbox();

/** A window's view and mode: `["rendered", false]` is RENDER · READ, `["live", true]` the lens. */
const mode = (v: View) => [viewMode(v), v.insert ?? false];

/** A vault of a note, a code file, a data file and a text file, `n.md` open. */
async function files(config?: (c: Config) => void): Promise<Harness> {
  const root = makeVault();
  writeFileSync(join(root, "n.md"), "# N\n\nSome text here.\n\nSee [[o]] next.\n");
  writeFileSync(join(root, "o.md"), "# O\n\nOther text.\n");
  writeFileSync(join(root, "c.py"), "def f():\n    return 1\n");
  writeFileSync(join(root, "d.yaml"), "a: 1\n");
  writeFileSync(join(root, "t.txt"), "plain\n");
  return harness({ root, open: "n.md", width: 100, height: 30, config });
}

/** The cursor onto the first row of window `v` holding `text`, at its start. */
function onRow(h: Harness, v: View, text: string): void {
  const row = h.app.currentLayout(v).lines.findIndex((l) => lineText(l).includes(text));
  h.app.moveCursor(v, { row, col: 0 });
}

describe("opening in READ (KEY-D18)", () => {
  test("a note, a code file, a data file and a file with no rendered view each open in READ, in [render]'s view", async () => {
    const h = await files();
    const opened = async (rel: string) => {
      await h.app.run(`file.open ${rel}`);
      return [h.app.view!.buf.rel, ...mode(h.app.view!)];
    };
    expect(mode(h.app.view!)).toEqual(["rendered", false]);
    expect(await opened("c.py")).toEqual(["c.py", "rendered", false]);
    expect(await opened("d.yaml")).toEqual(["d.yaml", "rendered", false]);
    expect(await opened("t.txt")).toEqual(["t.txt", "source", false]);
    // A key that would type types nothing there: SOURCE · READ.
    await h.keys("x", "p");
    expect(h.app.view!.buf.source).toBe("plain\n");
    // [render] sending each to SOURCE view: SOURCE · READ, typing nothing, for every kind.
    const s = await files((c) => Object.assign(c.render, { notes: false, code: false, data: false }));
    for (const rel of ["n.md", "c.py", "d.yaml"]) {
      await s.app.run(`file.open ${rel}`);
      const v = s.app.view!;
      const before = v.buf.source;
      await s.keys("x", "d", "d");
      expect([rel, ...mode(v), v.buf.source]).toEqual([rel, "source", false, before]);
    }
  });

  test("a new note opens in EDIT, typed into after its title: the lens, or SOURCE · EDIT by edit_in", async () => {
    for (const editIn of ["live", "source"] as const) {
      const h = await files((c) => (c.editor.edit_in = editIn));
      await h.find("p", "n");
      for (const c of `fresh-${editIn}`) await h.keys(c);
      await h.keys("enter");
      await h.app.reads.settled();
      const v = h.app.view!;
      expect([v.buf.rel, ...mode(v)]).toEqual([`fresh-${editIn}.md`, editIn, true]);
      await h.keys("o", "k");
      expect(v.buf.source).toBe(`# fresh-${editIn}\n\nok\n`);
    }
  });
});

describe("switching the view keeps the mode (KEY-D21)", () => {
  test("ctrl+k: READ stays READ both ways; the lens goes to SOURCE · EDIT at the same place, and comes back typing", async () => {
    const h = await files((c) => (c.editor.edit_in = "live"));
    const v = h.app.view!;
    await h.keys("ctrl+k", "k");
    expect(mode(v)).toEqual(["source", false]);
    await h.keys("ctrl+k", "k");
    expect(mode(v)).toEqual(["rendered", false]);
    // Typing in the lens, mid-word: SOURCE · EDIT at that place, typing on; back, the lens on the cursor's block.
    onRow(h, v, "Some text");
    await h.keys("alt+right", "i", "Q");
    const at = offsetOf(h.app, v);
    expect([...mode(v), v.buf.source.slice(at - 1, at + 4)]).toEqual(["live", true, "Qtext"]);
    await h.keys("ctrl+k", "k");
    expect([...mode(v), offsetOf(h.app, v)]).toEqual(["source", true, at]);
    await h.keys("R");
    expect(v.buf.source).toContain("Some QRtext here.");
    await h.keys("ctrl+k", "k");
    expect([...mode(v), offsetOf(h.app, v)]).toEqual(["live", true, at + 1]);
    await h.keys("S");
    expect(v.buf.source).toContain("Some QRStext here.");
    // escape: RENDER · READ, never SOURCE.
    await h.keys("escape");
    expect(mode(v)).toEqual(["rendered", false]);
  });

  test("edit_in = source: an editing key from RENDER · READ types in SOURCE · EDIT; escape is SOURCE · READ", async () => {
    const h = await files((c) => (c.editor.edit_in = "source"));
    const v = h.app.view!;
    onRow(h, v, "Some text");
    await h.keys("end", "a", "!");
    expect([...mode(v), v.buf.source]).toEqual(["source", true, "# N\n\nSome text here.!\n\nSee [[o]] next.\n"]);
    await h.keys("escape");
    expect(mode(v)).toEqual(["source", false]);
    await h.keys("escape");
    expect(mode(v)).toEqual(["source", false]); // escape never leaves SOURCE view
  });
});

describe("a note reached from the lens opens in READ (KEY-D25)", () => {
  test("a link followed from the lens, and back and forward to a note left typing, each open in READ", async () => {
    const h = await files((c) => (c.editor.edit_in = "live"));
    const v = h.app.view!;
    onRow(h, v, "See");
    await h.keys("i");
    expect(mode(v)).toEqual(["live", true]);
    // On the link, from the palette (enter types a line break there).
    const link = v.buf.source.indexOf("[[o]]") + 2;
    h.app.placeAtLine(v, 5, 7);
    expect(offsetOf(h.app, v)).toBe(link);
    await h.app.run("link.follow");
    expect([v.buf.rel, ...mode(v)]).toEqual(["o.md", "rendered", false]);
    // Typing in it, back: the first note in READ; typing there, forward: the second in READ.
    await h.keys("i");
    expect(mode(v)).toEqual(["live", true]);
    await h.app.run("history.back");
    expect([v.buf.rel, ...mode(v)]).toEqual(["n.md", "rendered", false]);
    await h.keys("i");
    await h.app.run("history.forward");
    expect([v.buf.rel, ...mode(v)]).toEqual(["o.md", "rendered", false]);
  });
});

describe("EDIT types every key (KEY-D17)", () => {
  test("in either view, Normal mode's editing keys are text there: each goes in as typed, typing on", async () => {
    for (const editIn of ["live", "source"] as const) {
      const h = await files((c) => (c.editor.edit_in = editIn));
      const v = h.app.view!;
      onRow(h, v, "Some text");
      const keys = ["x", "d", "d", "c", "w", "p", ".", "r", "u", "shift+j", "shift+d", "shift+p", "g", "c", "c"];
      await h.keys("i", ...keys, ">", "<", "~");
      expect(mode(v)).toEqual([editIn, true]);
      expect(v.buf.source).toBe("# N\n\nxddcwp.ruJDPgcc><~Some text here.\n\nSee [[o]] next.\n");
    }
  });
});

describe("a drag by mode (KEY-D16)", () => {
  /** A drag across window `v`'s row holding `text`, from its first cell `cols` cells on. */
  const drag = (h: Harness, v: View, text: string, cols: number) => {
    h.frame();
    const pane = h.app.geometry!.panes.find((p) => p.view === v)!;
    const row = h.app.currentLayout(v).lines.findIndex((l) => lineText(l).includes(text));
    const x = pane.textX + lineText(h.app.currentLayout(v).lines[row]!).indexOf(text);
    const y = pane.y + row - v.top;
    h.app.mouse.handle({ type: "down", x, y, button: 0 });
    h.app.mouse.handle({ type: "drag", x: x + cols, y, button: 0 });
    h.app.mouse.handle({ type: "up", x: x + cols, y, button: 0 });
  };

  test("in READ, in either view, a drag copies what it selects; in EDIT it only selects, ctrl+c copying it", async () => {
    const h = await files((c) => (c.editor.edit_in = "source"));
    const v = h.app.view!;
    drag(h, v, "Some", 4);
    expect([...mode(v), h.copied.at(-1)]).toEqual(["rendered", false, "Some"]);
    await h.keys("escape", "ctrl+k", "k");
    drag(h, v, "text", 4);
    expect([...mode(v), h.copied.at(-1)]).toEqual(["source", false, "text"]);
    // SOURCE · EDIT: selected, nothing copied, typing on.
    await h.keys("escape", "i");
    const copies = h.copied.length;
    drag(h, v, "here", 4);
    expect([...mode(v), h.copied.length]).toEqual(["source", true, copies]);
    await h.keys("ctrl+c");
    expect(h.copied.at(-1)).toBe("here");
  });

  test("in EDIT, either view, a drag past a row's end takes its last character, as a desktop editor does; typed over, it goes", async () => {
    for (const lens of [true, false]) {
      const h = await files((c) => (c.editor.edit_in = lens ? "live" : "source"));
      const v = h.app.view!;
      onRow(h, v, "Some text");
      await h.keys(...(lens ? ["i"] : ["ctrl+k", "k", "i"]));
      expect(mode(v)).toEqual([lens ? "live" : "source", true]);
      drag(h, v, "here", 30); // from "here" into the blank space past "here."
      await h.keys("ctrl+c");
      expect(h.copied.at(-1)).toBe("here.");
      await h.keys("Z");
      expect(v.buf.source).toBe("# N\n\nSome text Z\n\nSee [[o]] next.\n");
    }
  });
});
