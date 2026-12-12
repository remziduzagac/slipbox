import { describe, expect, test } from "bun:test";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseKeypress } from "@opentui/core";
import { offsetOf, placeAt, typedSelection } from "../../../../src/tui/documents/editing/editing.ts";
import { ctrlTwin, keyboardOf, keyName } from "../../../../src/tui/shell/input/keys.ts";
import type { ListOverlay } from "../../../../src/tui/app/runtime/app.ts";
import { makeSandbox, makeVault, harness, type Opts } from "../../../tui-harness.ts";

// The `cmd` keys (KEY-T2; KEY-D11) and select all with its keyboard setting (KEY-D12): each key as the terminal sends
// it, through the keyboard protocol slipbox turns on (Cmd reported as super) or as a ctrl key.

makeSandbox();

const NOTE = ["# Title", "", "first line here", "second line", "", "last line", ""].join("\n");

/** A key as the terminal's bytes say it: the newer keyboard protocol's (`\x1b[115;9u` is Cmd+S) or a control
 *  character's (`\x01` is ctrl+a), named as slipbox names it. */
function sent(bytes: string): string {
  const k = parseKeypress(bytes, { useKittyKeyboard: true });
  if (!k) throw new Error(`no key in ${JSON.stringify(bytes)}`);
  return keyName(k);
}

/** A key as a terminal without the keyboard protocol sends it (it never answered slipbox's question for it). */
function sentLegacy(bytes: string): string {
  const k = parseKeypress(bytes, { useKittyKeyboard: false });
  if (!k) throw new Error(`no key in ${JSON.stringify(bytes)}`);
  return keyName(k, false);
}

const CMD = {
  s: "\x1b[115;9u",
  z: "\x1b[122;9u",
  a: "\x1b[97;9u",
  b: "\x1b[98;9u",
  e: "\x1b[101;9u",
  w: "\x1b[119;9u",
  l: "\x1b[108;9u",
  "[": "\x1b[91;9u",
  shiftP: "\x1b[112;10u",
  left: "\x1b[1;9D",
  backspace: "\x1b[127;9u",
};
const CTRL_A = "\x01";

async function app(config?: Opts["config"], text = NOTE) {
  const root = makeVault();
  writeFileSync(join(root, "n.md"), text);
  writeFileSync(join(root, "other.md"), "# Other\n");
  const h = await harness({ root, open: "n.md", width: 100, height: 30, ...(config ? { config } : {}) });
  const v = h.app.view!;
  const ran: string[] = [];
  const run = h.app.run.bind(h.app);
  h.app.run = async (spec: string) => {
    ran.push(spec);
    return run(spec);
  };
  /** Typing in SOURCE view, the cursor at the start of `where`'s text. */
  const typeAt = async (where: string) => {
    await h.keys("ctrl+home", "i");
    expect(v.insert).toBe(true);
    placeAt(h.app, v, v.buf.source.indexOf(where), true);
  };
  const selected = () => {
    const r = typedSelection(h.app, v);
    return r ? v.buf.source.slice(r[0], r[1]) : null;
  };
  const said = () => h.app.messages.at(-1)?.text ?? "";
  return { h, v, ran, typeAt, selected, said, file: () => readFileSync(join(root, "n.md"), "utf8") };
}

describe("the cmd keys (KEY-D11)", () => {
  test("the protocol's Cmd keys are cmd keys, each standing for its ctrl twin; a few have none", () => {
    expect(sent(CMD.s)).toBe("cmd+s");
    expect(sent(CMD.shiftP)).toBe("shift+cmd+p");
    expect(sent(CMD.left)).toBe("cmd+left");
    expect(sent(CMD.backspace)).toBe("cmd+backspace");
    expect(sent(CTRL_A)).toBe("ctrl+a");
    expect(ctrlTwin("cmd+s")).toBe("ctrl+s");
    expect(ctrlTwin("shift+cmd+p")).toBe("ctrl+shift+p");
    expect(ctrlTwin("cmd+]")).toBe("ctrl+]");
    // Its ctrl key, not what Ghostty sends for it (^U, half a page up in the read view).
    expect(ctrlTwin("cmd+backspace")).toBe("ctrl+backspace");
    expect(ctrlTwin("cmd+left")).toBe("ctrl+left");
    // None: ctrl+a and ctrl+e stand for the Cmd arrows; ctrl+[ and ctrl+h are a terminal's escape and backspace.
    for (const k of ["cmd+a", "cmd+e", "shift+cmd+a", "cmd+[", "cmd+h", "cmd+i", "cmd+m", "ctrl+cmd+s", "s", "ctrl+s"])
      expect([k, ctrlTwin(k)]).toEqual([k, null]);
  });

  test("in the read view, a cmd key runs its ctrl twin's command: cmd+s saves, shift+cmd+p the palette, cmd+w v", async () => {
    const { h, ran } = await app();
    await h.keys(sent(CMD.s));
    expect(ran).toEqual(["file.save"]);
    await h.keys(sent(CMD.shiftP));
    expect(ran.at(-1)).toBe("palette.open");
    expect(h.app.overlay).not.toBeNull();
    await h.keys("escape");
    // A sequence's start: cmd+w waits for the window key, as ctrl+w does.
    expect(h.app.allViews().length).toBe(1);
    await h.keys(sent(CMD.w), "v");
    expect(ran.at(-1)).toBe("window.split_side");
    expect(h.app.allViews().length).toBe(2);
  });

  test("while typing, a cmd key does what its ctrl twin does there: cmd+z undoes, cmd+s saves, typing goes on", async () => {
    const { h, v, typeAt, file } = await app();
    await typeAt("first");
    await h.keys("x", "y");
    expect(v.buf.source).toContain("xyfirst line");
    await h.keys(sent(CMD.z));
    expect(v.buf.source).not.toContain("xyfirst");
    expect(v.insert).toBe(true);
    await h.keys("q", sent(CMD.s));
    expect(v.buf.source).toContain("q");
    expect(file()).toBe(v.buf.source);
    expect(v.buf.dirty).toBe(false);
    expect(v.insert).toBe(true);
  });

  test("a cmd key bound keeps its own: cmd+left the line's start though ctrl+left is rebound, a cmd key in [keys]", async () => {
    const { h, v, ran } = await app((c) => {
      c.keys = { "ctrl+left": "palette.open", "cmd+s": "ui.zen" } as typeof c.keys;
    });
    await h.keys("down", "down", "right", "right");
    expect(v.cur.col).toBeGreaterThan(0);
    ran.length = 0;
    await h.keys(sent(CMD.left));
    expect(h.app.overlay).toBeNull();
    expect(ran).toEqual(["cursor.line_start"]);
    await h.keys(sent(CMD.s));
    expect(ran.at(-1)).toBe("ui.zen");
    expect(ran).not.toContain("file.save");
  });

  test("cmd+backspace deletes to the line's start, as ctrl+backspace and Ghostty's ctrl+u; cmd+[ isn't escape", async () => {
    const { h, v, typeAt, said } = await app();
    await typeAt("second");
    placeAt(h.app, v, v.buf.source.indexOf("second") + "second".length, true);
    await h.keys(sent(CMD.backspace));
    expect(v.buf.source).toContain("\n line\n");
    expect(v.insert).toBe(true);
    // A terminal's escape is ctrl+[; cmd+[ stands for nothing, so typing goes on, and it's named as itself.
    await h.keys(sent(CMD["["]));
    expect(v.insert).toBe(true);
    expect(said()).toContain("D-[ is not bound");
  });

  test("in the read view, cmd+backspace is not bound: not half a page up, as the ctrl+u Ghostty sends for it is", async () => {
    const lines = Array.from({ length: 80 }, (_, i) => `line ${i}`);
    const { h, ran, said } = await app(undefined, `# Long\n\n${lines.join("\n")}\n`);
    await h.keys("ctrl+end");
    ran.length = 0;
    await h.keys(sent(CMD.backspace));
    expect(ran).toEqual([]);
    expect(said()).toContain("is not bound");
  });

  test("a cmd arrow a user unbinds runs its ctrl twin's move, never ctrl+a's select all on a PC's keyboard", async () => {
    const { h, v, ran } = await app((c) => {
      c.input.keyboard = "pc";
      c.keys = { "cmd+left": "" } as typeof c.keys;
    });
    await h.keys("down", "down", "right", "right");
    ran.length = 0;
    await h.keys(sent(CMD.left));
    expect(ran).toEqual(["cursor.line_start"]);
    expect(v.visual).toBeFalsy();
    expect(v.cur.col).toBe(0);
  });

  test("in resize mode, a cmd key [keys.resize] binds resizes: never taken for its ctrl twin, leaving the mode", async () => {
    const { h, ran } = await app((c) => {
      c.keys = { resize: { "cmd+l": "wider" } } as unknown as typeof c.keys;
    });
    const steps: string[] = [];
    const resize = h.app.panels.resizeAction.bind(h.app.panels);
    h.app.panels.resizeAction = (step) => {
      steps.push(step);
      return resize(step);
    };
    await h.app.run("window.resize_mode");
    ran.length = 0;
    await h.keys(sent(CMD.l));
    expect(steps).toEqual(["wider"]);
    expect(h.app.panels.resizeMode).toBe(true);
    expect(ran).toEqual([]);
  });

  test("a cmd key nothing stands for is not bound, by its own name: cmd+b, and cmd+e (not the line's end)", async () => {
    const { h, v, ran, said } = await app();
    await h.keys(sent(CMD.b));
    expect(said()).toContain("D-b is not bound");
    await h.keys("down", "down");
    const col = v.cur.col;
    await h.keys(sent(CMD.e));
    expect(said()).toContain("D-e is not bound");
    expect(v.cur.col).toBe(col);
    expect(ran).not.toContain("cursor.line_end");
  });
});

describe("Option as iTerm2 sends it without the keyboard protocol: xterm's Meta", () => {
  test("modifier codes 9 to 16 are alt, never cmd; the protocol's super stays cmd", () => {
    // iTerm2's Option with the arrows, home, end and the page keys: code 9 option, 10 with shift, 14 with ctrl+shift.
    expect(sentLegacy("\x1b[1;9D")).toBe("alt+left");
    expect(sentLegacy("\x1b[1;10D")).toBe("alt+shift+left");
    expect(sentLegacy("\x1b[1;10H")).toBe("alt+shift+home");
    expect(sentLegacy("\x1b[1;10F")).toBe("alt+shift+end");
    expect(sentLegacy("\x1b[5;10~")).toBe("alt+shift+pageup");
    expect(sentLegacy("\x1b[1;14H")).toBe("ctrl+alt+shift+home");
    // xterm's modifyOtherKeys, which slipbox turns on there: Meta too.
    expect(sentLegacy("\x1b[27;9;115~")).toBe("alt+s");
    // Codes up to 8 as they were.
    expect(sentLegacy("\x1b[1;4D")).toBe("alt+shift+left");
    expect(sentLegacy("\x1b[1;2H")).toBe("shift+home");
    // The protocol's: the same arrow bytes are Cmd, and its own form is Cmd even before the terminal's answer.
    expect(sent("\x1b[1;9D")).toBe("cmd+left");
    expect(sent("\x1b[1;10H")).toBe("shift+cmd+home");
    expect(sentLegacy(CMD.s)).toBe("cmd+s");
  });

  test("while typing, iTerm2's option+shift+left selects the word before the cursor, not to the line's start", async () => {
    const { h, v, typeAt, selected } = await app();
    await typeAt("second line");
    placeAt(h.app, v, v.buf.source.indexOf("second line") + "second line".length, true);
    await h.keys(sentLegacy("\x1b[1;10D"));
    expect(selected()).toBe("line");
    expect(v.insert).toBe(true);
  });
});

describe("select all and the keyboard setting (KEY-D12)", () => {
  test("\"auto\" follows the system slipbox runs on: a Mac's keyboard on macOS, a PC's elsewhere", () => {
    expect(keyboardOf("auto", "darwin")).toBe("mac");
    expect(keyboardOf("auto", "linux")).toBe("pc");
    expect(keyboardOf("auto", "win32")).toBe("pc");
    expect(keyboardOf("mac", "linux")).toBe("mac");
    expect(keyboardOf("pc", "darwin")).toBe("pc");
  });

  test('"auto" over SSH is a Mac\'s: the host says nothing of the keyboard; "pc" set by hand stays a PC\'s', () => {
    const ssh = { SSH_CONNECTION: "192.0.2.1 50000 192.0.2.2 22" };
    expect(keyboardOf("auto", "linux", ssh)).toBe("mac");
    expect(keyboardOf("auto", "win32", ssh)).toBe("mac");
    expect(keyboardOf("auto", "linux", {})).toBe("pc");
    expect(keyboardOf("pc", "linux", ssh)).toBe("pc");
    expect(keyboardOf("mac", "linux", {})).toBe("mac");
  });

  test('over SSH with "auto", ctrl+a is the line\'s start, in the read view and while typing', async () => {
    process.env.SSH_CONNECTION = "192.0.2.1 50000 192.0.2.2 22";
    try {
      const { h, v, ran, typeAt, selected } = await app((c) => (c.input.keyboard = "auto"));
      expect(h.app.settings.keyboard).toBe("mac");
      await h.keys("down", "down", "right", "right");
      await h.keys(sent(CTRL_A));
      expect(ran.at(-1)).toBe("cursor.line_start");
      await typeAt("second line");
      placeAt(h.app, v, v.buf.source.indexOf("second line") + 8, true);
      await h.keys(sent(CTRL_A));
      expect(offsetOf(h.app, v)).toBe(v.buf.source.indexOf("second line"));
      expect(selected()).toBeNull();
    } finally {
      delete process.env.SSH_CONNECTION;
    }
  });

  test('ctrl+a is the line\'s start with "mac", in the read view and while typing', async () => {
    const { h, v, ran, typeAt, selected } = await app((c) => (c.input.keyboard = "mac"));
    await h.keys("down", "down", "right", "right");
    await h.keys(sent(CTRL_A));
    expect(ran.at(-1)).toBe("cursor.line_start");
    expect(v.visual).toBeFalsy();
    await typeAt("second line");
    placeAt(h.app, v, v.buf.source.indexOf("second line") + 8, true);
    await h.keys(sent(CTRL_A));
    expect(offsetOf(h.app, v)).toBe(v.buf.source.indexOf("second line"));
    expect(selected()).toBeNull();
  });

  test('ctrl+a selects all with "pc", in the read view and while typing; cmd+a with either', async () => {
    for (const keyboard of ["pc", "mac"] as const)
      for (const key of keyboard === "pc" ? [CTRL_A, CMD.a] : [CMD.a]) {
        const { h, v, typeAt, selected } = await app((c) => (c.input.keyboard = keyboard));
        await h.keys(sent(key));
        expect([keyboard, key, v.visual]).toEqual([keyboard, key, "char"]);
        expect(h.app.views.selectionText(v)).toContain("Title");
        expect(h.app.views.selectionText(v)).toContain("last line");
        await h.keys("escape");
        await typeAt("second");
        await h.keys(sent(key));
        expect([keyboard, key, selected()]).toEqual([keyboard, key, NOTE.replace(/\n$/, "")]);
        expect(offsetOf(h.app, v)).toBe(NOTE.length - 1);
        expect(v.insert).toBe(true);
      }
  });

  test("ctrl+shift+a, ctrl+a's shift pair, selects to the line's start only on a Mac's keyboard", async () => {
    for (const keyboard of ["mac", "pc"] as const) {
      const { h, v, ran, typeAt, selected, said } = await app((c) => (c.input.keyboard = keyboard));
      // In the read view: extends to the row's start on a Mac's keyboard; bound to nothing on a PC's.
      await h.keys("down", "down", "right", "right", "ctrl+shift+a");
      expect([keyboard, ran.at(-1)]).toEqual([
        keyboard,
        keyboard === "mac" ? "cursor.line_start extend" : "cursor.right",
      ]);
      if (keyboard === "pc") expect(said()).toContain("is not bound");
      await h.keys("escape");
      // While typing: selects to the line's start on a Mac's keyboard; passed on, and not bound, on a PC's.
      await typeAt("second line");
      placeAt(h.app, v, v.buf.source.indexOf("second line") + 6, true);
      await h.keys("ctrl+shift+a");
      expect([keyboard, selected()]).toEqual([keyboard, keyboard === "mac" ? "second" : null]);
      expect(v.insert).toBe(true);
    }
  });

  test("select all in the read view selects by the text, its first drawn character to its last: copied by its range", async () => {
    // A heading's marker first and a table's border last map to nothing: the ends go inward, to the text.
    const text = ["# Title", "", "- one item", "", "| A | B |", "| --- | --- |", "| x | y |", ""].join("\n");
    const { h, v } = await app((c) => (c.input.keyboard = "pc"), text);
    await h.keys(sent(CTRL_A));
    expect(v.visual).toBe("char");
    await h.keys("ctrl+c");
    expect(h.copied.at(-1)).toBe("Title\n\none item\n\nA │ B\nx │ y");
  });

  test("select all from the palette, in the read view and while typing", async () => {
    const { h, v, typeAt, selected } = await app((c) => (c.input.keyboard = "mac"));
    const fromPalette = async () => {
      await h.keys("ctrl+shift+p");
      for (const ch of "select all") await h.keys(ch === " " ? "space" : ch);
      expect((h.app.overlay as ListOverlay).filtered[0]!.item.data).toBe("edit.select_all");
      await h.keys("enter");
    };
    await fromPalette();
    expect(v.visual).toBe("char");
    expect(h.app.views.selectionText(v)).toContain("last line");
    await h.keys("escape");
    await typeAt("second");
    await fromPalette();
    expect(v.insert).toBe(true);
    expect(selected()).toBe(NOTE.replace(/\n$/, ""));
    // Typing goes on over it: what's typed replaces the selection.
    await h.keys("z");
    expect(v.buf.source).toBe("z\n");
  });

  test("the setting is reloaded with the config: ctrl+a selects all once it says pc", async () => {
    const { h, v, ran } = await app((c) => (c.input.keyboard = "mac"));
    expect(h.app.settings.keyboard).toBe("mac");
    const next = structuredClone(h.app.config);
    next.input.keyboard = "pc";
    h.app.settings.reload("manual", {
      loaded: { config: next, sources: [], origins: {}, warnings: [] },
      lastGood: [],
      stamps: [],
    });
    expect(h.app.settings.keyboard).toBe("pc");
    await h.keys(sent(CTRL_A));
    expect(ran.at(-1)).toBe("edit.select_all");
    expect(v.visual).toBe("char");
  });
});
