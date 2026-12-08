import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { makeSandbox, makeVault, harness, rowStarting } from "../../../tui-harness.ts";

// The model harness applies the file-local timeout and sandbox policy.
makeSandbox();

describe("the key map as agreed (vim first, desktop editors' ctrl keys, space for the rest)", () => {
  test("the clipboard while typing: cuts reach it, ctrl+v puts what it holds (the last cut when it holds nothing)", async () => {
    const { copyText } = await import("../../../../src/core/foundation/platform/clipboard.ts");
    const root = makeVault();
    writeFileSync(join(root, "c.md"), "alpha beta\n");
    const h = await harness({ root, open: "c.md" });
    const v = h.app.view!;
    await h.keys("ctrl+k", "k", "i", "shift+right", "ctrl+x");
    expect([h.copied.at(-1), v.buf.source]).toEqual(["a", "lpha beta\n"]); // a cut: on the clipboard too
    await h.keys("right", "ctrl+v");
    expect(v.buf.source).toBe("lapha beta\n"); // nothing readable on the clipboard: the last cut
    // Something copied elsewhere (the clipboard file stands for the system clipboard here).
    const { stateDir } = await import("../../../../src/core/foundation/platform/paths.ts");
    copyText("ZED", { osc52: () => false, fallbackDir: stateDir(h.app.loc) });
    await h.keys("home", "ctrl+v");
    expect(v.buf.source).toBe("ZEDlapha beta\n");
    // In READ a terminal paste goes nowhere: READ types nothing (KEY-D17).
    await h.keys("escape");
    await h.app.input.paste("++");
    expect(v.buf.source).toBe("ZEDlapha beta\n");
  });
  test("ctrl+x / ctrl+v while typing, as every editor's beside ctrl+c: a selection cut, else the line; the clipboard pasted, over a selection too; READ types nothing", async () => {
    const root = makeVault();
    writeFileSync(join(root, "c.md"), "alpha beta\ngamma\ndelta\n");
    const h = await harness({ root, open: "c.md" });
    const v = h.app.view!;
    await h.keys("ctrl+k", "k", "i"); // SOURCE · EDIT
    // A selection cut: what ctrl+c would have copied, taken out.
    await h.keys("shift+right", "shift+right", "ctrl+c");
    const copied = h.copied.at(-1);
    await h.keys("ctrl+x");
    expect([copied, h.copied.at(-1), v.buf.source]).toEqual(["al", "al", "pha beta\ngamma\ndelta\n"]);
    // Nothing selected: the cursor's line, whole.
    await h.keys("down", "ctrl+x");
    expect([h.copied.at(-1), v.buf.source]).toEqual(["gamma\n", "pha beta\ndelta\n"]);
    // ctrl+v: a line on the clipboard goes above the cursor's line, as a desktop editor puts it.
    await h.keys("ctrl+v");
    expect(v.buf.source).toBe("pha beta\ngamma\ndelta\n");
    // Over a selection: the clipboard in its place — the clipboard unchanged (a paste isn't a cut).
    const { copyText } = await import("../../../../src/core/foundation/platform/clipboard.ts");
    const { stateDir } = await import("../../../../src/core/foundation/platform/paths.ts");
    copyText("ZED", { osc52: () => false, fallbackDir: stateDir(h.app.loc) });
    await h.keys("ctrl+home", "shift+right", "shift+right", "ctrl+v");
    expect(v.buf.source).toBe("ZEDa beta\ngamma\ndelta\n");
    // At the cursor, as the terminal's own paste.
    await h.keys("end", "space", "ctrl+v");
    expect(v.buf.source).toBe("ZEDa beta ZED\ngamma\ndelta\n");
    // Reading, in either view, a selection isn't cut nor pasted over: READ types nothing (KEY-D17).
    for (const view of ["source", "render"]) {
      await h.keys("escape");
      if (view === "render") await h.keys("ctrl+k", "k");
      for (const key of ["ctrl+x", "ctrl+v"]) {
        await h.keys("escape", "shift+right", key);
        expect([view, key, v.buf.source]).toEqual([view, key, "ZEDa beta ZED\ngamma\ndelta\n"]);
        expect(h.app.messages.at(-1)!.text).toBe("READ types nothing — i, a or o types here");
      }
    }
    expect([v.source ?? false, v.insert ?? false]).toEqual([false, false]);
  });
});

describe("lists and commands no test had run (the TUI model)", () => {
  test("ctrl+c with a mouse selection copies the selection, not the row, and keeps it, as typing's does; a move lets it go", async () => {
    const h = await harness({ open: "notes/alpha.md" });
    const pane = h.app.geometry!.panes[0]!;
    const row = rowStarting(h, "Back to");
    h.app.mouse.handle({ type: "down", x: pane.textX, y: pane.y + row, button: 0 });
    h.app.mouse.handle({ type: "drag", x: pane.textX + 6, y: pane.y + row, button: 0 });
    h.app.mouse.handle({ type: "up", x: pane.textX + 6, y: pane.y + row, button: 0 });
    h.copied.length = 0;
    await h.keys("ctrl+c");
    expect(h.copied).toEqual(["Back to"]);
    expect(h.app.view!.sel).not.toBeNull();
    await h.keys("right", "ctrl+c"); // no selection now: the row
    expect(h.app.view!.sel).toBeNull();
    expect(h.copied.at(-1)).toBe("Back to index and on to beta.");
  });
});
