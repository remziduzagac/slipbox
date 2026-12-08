// The which-key panels' layer (PNL-T1, design.md § How a panel behaves), each rule on the test panel
// (src/core/application/commands/panels.ts): `f9` opens it while SLIPBOX_TEST_PANEL is set, as the terminal check does.

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { chmodSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { TEST_PANEL } from "../../../../src/core/application/commands/panels.ts";
import type { Config } from "../../../../src/core/application/config/config.ts";
import { type Harness, harness, makeSandbox, makeVault, statusRow } from "../../../tui-harness.ts";

makeSandbox();
beforeAll(() => void (process.env.SLIPBOX_TEST_PANEL = "1"));
afterAll(() => void delete process.env.SLIPBOX_TEST_PANEL);

const NOTE = "# N\n\none\ntwo\nthree\nfour\n\n## A\n\nalpha (beta) gamma\n\n## B\n\nend\n";

/** `n.md` open in SOURCE view (its rows its lines), READ. */
async function note(config?: (c: Config) => void): Promise<Harness> {
  const root = makeVault();
  writeFileSync(join(root, "n.md"), NOTE);
  return harness({
    root,
    open: "n.md",
    width: 100,
    height: 30,
    config: (c) => {
      c.render.notes = false;
      config?.(c);
    },
  });
}

/** The cursor's line, from 1. */
const line = (h: Harness) => h.app.view!.cur.row + 1;
/** The status line's chips, up to the file's name. */
const chips = (h: Harness) => statusRow(h.frame()).split("‹")[0]!.trim();
const panel = (h: Harness) => h.app.input.panel;
const said = (h: Harness) => h.app.messages.at(-1)?.text;

describe("opening, staying, leaving (PNL-D3, PNL-D18)", () => {
  test("its chord opens it: the chip names it in its role, the popup's border in it; it stays after each action", async () => {
    const h = await note();
    await h.keys("f9");
    expect(chips(h)).toBe("SOURCE │ TEST");
    const frame = h.frame();
    expect(frame).toContain("f9 › test");
    expect(frame).toContain("esc leaves · ? list");
    // The border's corner and the chip's mode in the panel's colour.
    const c = h.canvas();
    const role = h.app.theme.roles[TEST_PANEL.role];
    const y = frame.split("\n").findIndex((l) => l.includes("f9 › test"));
    expect(c.styles[y]![c.line(y).indexOf(h.app.glyphs.box.tl)]!.fg).toBe(role.bg!);
    const last = h.app.height - 1;
    expect(c.styles[last]![c.line(last).indexOf("TEST")]!.bg).toBe(role.bg!);
    await h.keys("j", "j", "j");
    expect([line(h), panel(h).def?.id]).toEqual([4, "test"]);
    // Short of room: the view's letter, then the panel's.
    const narrow = await harness({ open: "index.md", width: 34, height: 12 });
    await narrow.keys("f9");
    expect(statusRow(narrow.frame()).trimStart()).toMatch(/^R │ T /);
  });

  test("escape leaves to the mode it was opened from: READ to READ, EDIT to EDIT, after a switch the first's", async () => {
    const h = await note();
    const v = h.app.view!;
    await h.keys("f9", "j", "escape");
    expect([panel(h).def, v.insert ?? false, chips(h)]).toEqual([null, false, "SOURCE │ READ"]);
    await h.keys("i", "f9");
    expect(chips(h)).toBe("SOURCE │ TEST");
    await h.keys("j", "escape");
    expect([panel(h).def, v.insert, chips(h)]).toEqual([null, true, "SOURCE │ EDIT"]);
    // Opened in EDIT, switched to SELECT, then escape: EDIT, the first panel's.
    await h.keys("f9", "ctrl+l");
    expect(chips(h)).toBe("SOURCE │ SELECT");
    await h.keys("escape");
    expect([panel(h).def, v.insert]).toEqual([null, true]);
  });

  test("an entry that leaves closes it, and the mode stays as it left it; a key outside it is said and does nothing", async () => {
    const h = await note();
    const v = h.app.view!;
    await h.keys("down", "down", "f9", "x");
    expect([panel(h).def?.id, said(h), v.buf.source]).toEqual(["test", "test panel open: escape leaves", NOTE]);
    await h.keys("c");
    expect([panel(h).def, h.copied.at(-1), v.insert ?? false]).toEqual([null, "one\n", false]);
  });

  test("an entry's direct key works inside the panel (ctrl+c, also c's); undo and redo work in every panel", async () => {
    const h = await note();
    const v = h.app.view!;
    await h.keys("down", "down", "f9", "ctrl+c");
    expect([panel(h).def, h.copied.at(-1)]).toEqual([null, "one\n"]);
    await h.keys("i", "X", "escape", "f9", "ctrl+z");
    expect([panel(h).def?.id, v.buf.source]).toEqual(["test", NOTE]);
    // An action like any: the list shrinks to the chip.
    expect([panel(h).shown, h.frame().includes("f9 › test")]).toEqual([false, false]);
    await h.keys("ctrl+y");
    expect([panel(h).def?.id, v.buf.source.startsWith("# N\n\nXone")]).toEqual(["test", true]);
  });

  test("a click on an entry of its list is that key: opened from EDIT, typing and its selection are kept", async () => {
    const h = await note();
    const v = h.app.view!;
    await h.keys("down", "down", "i", "shift+right", "f9");
    h.frame();
    const c = h.app.geometry!.hot.find((r) => r.id === "wk:c")!;
    h.app.mouse.handle({ type: "down", x: c.x + 1, y: c.y, button: 0 });
    h.app.mouse.handle({ type: "up", x: c.x + 1, y: c.y, button: 0 });
    while (h.app.input.busy) await Bun.sleep(1); // the click's key, in its turn
    expect([h.copied.at(-1), panel(h).def, v.insert]).toEqual(["o", null, true]);
  });

  test("no panel opens inside a list or a prompt: the key is theirs", async () => {
    const h = await note();
    await h.app.run("palette.open");
    expect(h.app.overlay?.kind).toBe("list");
    await h.keys("f9");
    expect([h.app.overlay?.kind, panel(h).def]).toEqual(["list", null]);
  });
});

describe("levels (PNL-D4)", () => {
  test("a key is looked up in the level you're in, then above; backspace goes up, nothing at the top", async () => {
    const h = await note();
    await h.keys("f9", "g");
    expect(h.frame()).toContain("f9 › g › go to");
    expect(h.frame()).toContain("top keys work · backspace up · esc leaves");
    await h.keys("h");
    expect([line(h), panel(h).level]).toEqual([8, ["g"]]);
    // The top level's j from inside g: it runs, and g stays.
    await h.keys("j");
    expect([line(h), panel(h).level]).toEqual([9, ["g"]]);
    await h.keys("h");
    expect(line(h)).toBe(12);
    await h.keys("backspace");
    expect(panel(h).level).toEqual([]);
    await h.keys("backspace");
    expect([panel(h).level, panel(h).def?.id]).toEqual([[], "test"]);
  });

  test("a subgroup you pick from goes back to the top after the pick", async () => {
    const h = await note();
    await h.keys("f9", "p", "b");
    expect([line(h), panel(h).level]).toEqual([14, []]);
    await h.keys("p");
    expect(panel(h).level).toEqual(["p"]);
    await h.keys("t");
    expect([line(h), panel(h).level]).toEqual([1, []]);
  });

  test("a character awaited is read before the panel's keys; a subgroup that stays stays after it (PNL-D18)", async () => {
    const h = await note();
    const v = h.app.view!;
    h.app.placeAtLine(v, 10, 8); // on "beta"
    await h.keys("f9", "t", "d", "(");
    expect(v.buf.source).toContain("alpha beta gamma");
    expect([panel(h).def?.id, panel(h).level, v.insert]).toEqual(["test", ["t"], true]);
    // An editing entry took it into EDIT from READ (KEY-D10); escape is READ again, the panel's opener's mode.
    await h.keys("escape");
    expect([panel(h).def, v.insert ?? false]).toEqual([null, false]);
  });
});

describe("counts (PNL-D5)", () => {
  test("digits repeat an entry or give it its number; the chip shows them as typed; an entry without one ignores it", async () => {
    const h = await note();
    await h.keys("f9", "3");
    expect(chips(h)).toBe("SOURCE │ TEST  3");
    await h.keys("j");
    expect([line(h), chips(h)]).toEqual([4, "SOURCE │ TEST"]);
    // Its number: line 12, without the box.
    await h.keys("1", "2", "l");
    expect([line(h), h.app.overlay]).toEqual([12, null]);
    // backspace takes the last digit off first.
    await h.keys("2", "5", "backspace", "k");
    expect(line(h)).toBe(10);
    // `p t` takes no count: the top, not line 3.
    await h.keys("3", "p", "t");
    expect(line(h)).toBe(1);
  });
});

describe("the list (PNL-D6)", () => {
  test("it shrinks to the chip after the first action; ? shows it again", async () => {
    const h = await note();
    await h.keys("f9");
    expect(h.frame()).toContain("f9 › test");
    await h.keys("j");
    expect(h.frame()).not.toContain("f9 › test");
    expect(chips(h)).toBe("SOURCE │ TEST");
    await h.keys("?");
    expect(h.frame()).toContain("f9 › test");
    // Going into a subgroup shows its list.
    await h.keys("?", "g");
    expect(h.frame()).toContain("f9 › g › go to");
  });

  test("a list opened in a subgroup that stays returns to it after a pick; escape in the list leaves the panel", async () => {
    const h = await note();
    await h.keys("f9", "g", "o");
    expect([h.app.overlay?.kind, panel(h).active]).toEqual(["list", false]);
    await h.keys("enter");
    expect([h.app.overlay, panel(h).active, panel(h).level]).toEqual([null, true, ["g"]]);
    await h.keys("o");
    expect(h.app.overlay?.kind).toBe("list");
    await h.keys("escape");
    expect([h.app.overlay, panel(h).def]).toEqual([null, null]);
  });

  test("a box or prompt leaves it: a line number asked for, from the top level", async () => {
    const h = await note();
    await h.keys("f9", "l");
    expect([h.app.overlay?.kind, panel(h).def]).toEqual(["prompt", null]);
  });
});

describe("which window, and editing entries (PNL-D7)", () => {
  test("from a side pane, it acts on the note's window, focus moving there", async () => {
    const h = await note();
    await h.app.run("explorer.focus");
    expect(h.app.region).toBe("sidebar");
    await h.app.run("cursor.down"); // the note's cursor, untouched by the explorer's moves
    h.app.input.panel.open(TEST_PANEL);
    expect(h.app.region).toBe("content");
    const before = line(h);
    await h.keys("j");
    expect(line(h)).toBe(before + 1);
  });

  test("a read-only popup closes first, the panel acting on the note beneath; an editing floating window is acted on", async () => {
    const h = await note();
    const v = h.app.view!;
    h.app.overlays.openHover("# Hover\n\nsome text\n", "hover");
    expect(h.app.floating?.kind).toBe("hover");
    await h.keys("f9", "j");
    expect([h.app.floating, h.app.view, line(h)]).toEqual([null, v, 2]);
    await h.keys("escape");
    await h.app.run("scratch.open");
    expect(h.app.floating?.kind).toBe("scratch");
    const scratch = h.app.view!;
    await h.keys("f9", "p", "b");
    expect([h.app.floating?.kind, h.app.view]).toEqual(["scratch", scratch]);
  });

  test("an editing entry refuses a read-only file first, with the reason, before its prompt opens", async () => {
    const root = makeVault();
    writeFileSync(join(root, "locked.md"), NOTE);
    chmodSync(join(root, "locked.md"), 0o444);
    const h = await harness({ root, open: "locked.md", width: 100, height: 30 });
    expect(h.app.view!.buf.readOnly).toBeTruthy();
    await h.keys("f9", "r");
    expect([h.app.overlay, said(h), panel(h).def?.id]).toEqual([null, h.app.view!.buf.readOnly, "test"]);
  });
});

describe("switching and pasting (PNL-D5, PNL-D18)", () => {
  test("another panel's chord switches to it, keeping the selection", async () => {
    const h = await note();
    const v = h.app.view!;
    await h.keys("down", "down", "shift+right", "shift+right", "f9");
    const sel = v.sel;
    expect(sel).toBeTruthy();
    await h.keys("ctrl+l");
    expect([panel(h).def?.id, v.sel, chips(h)]).toEqual(["select", sel, "SOURCE │ SELECT"]);
    await h.keys("ctrl+f");
    expect([panel(h).def?.id, v.sel]).toEqual(["find", sel]);
  });

  test("a paste in SELECT pastes over the selection as v does, then leaves; in FIND it's ignored with the line", async () => {
    const h = await note();
    const v = h.app.view!;
    await h.keys("down", "down", "shift+right", "shift+right", "f9", "ctrl+f");
    await h.app.input.paste("zzz");
    expect([panel(h).def?.id, said(h), v.buf.source]).toEqual(["find", "find panel open: escape leaves", NOTE]);
    await h.keys("ctrl+l");
    await h.app.input.paste("ONE");
    expect(v.buf.source).toBe(NOTE.replace("one", "ONE"));
    expect([panel(h).def, v.insert]).toEqual([null, true]);
  });
});

describe("help and the keys (design.md § Built from data)", () => {
  test("help lists a command's panel keys: the chord and the entry's path", async () => {
    const h = await note();
    expect(h.app.input.panel.keysFor("cursor.heading_next")).toEqual(["ctrl+f g h", "f9 g h"]);
    await h.app.run("help.open");
    const o = h.app.overlay;
    const item = o?.kind === "list" ? o.items.find((i) => i.data === "cursor.heading_next") : undefined;
    expect(JSON.stringify(item)).toContain("f9 g h");
  });

  test("a user's [keys.find] naming no command, or a path under no subgroup, is said", async () => {
    const h = await note((c) => {
      c.keys.find = { x: "cursor.nowhere", "q y": "cursor.down" };
    });
    const text = h.app.messages.map((m) => m.text);
    expect(text).toContain('config: [keys.find] binds unknown command "cursor.nowhere"');
    expect(text).toContain("config: [keys.find] q y: q isn't a subgroup of the panel");
    // A new path is a new entry, after the tree's own.
    expect(h.app.settings.panelRows.get("find")?.at(-1)).toEqual({ path: "x", run: "cursor.nowhere" });
    expect(h.app.settings.panelRows.get("find")?.some((r) => r.path.startsWith("q"))).toBe(false);
  });
});
