import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Config } from "../../../../src/core/application/config/config.ts";
import { makeSandbox, makeVault, harness } from "../../../tui-harness.ts";

// The model harness applies the file-local timeout and sandbox policy.
makeSandbox();

describe("review cycle 2 (TUI editing)", () => {
  const src = async (text: string, config?: (c: Config) => void) => {
    const root = makeVault();
    writeFileSync(join(root, "e.md"), text);
    const h = await harness({ root, open: "e.md", width: 100, height: 30, config });
    await h.keys("ctrl+k", "k");
    const v = h.app.view!;
    return { h, v, root, at: (row: number, col: number) => h.app.moveCursor(v, { row, col }) };
  };
  test("a reload during typing keeps the rest of the session one undo step", async () => {
    const { h, v, root } = await src("start\n");
    await h.keys("end", "a"); // typing, nothing typed yet: the note is still clean
    writeFileSync(join(root, "e.md"), "agent\n");
    const future = Date.now() / 1000 + 5;
    (await import("node:fs")).utimesSync(join(root, "e.md"), future, future);
    h.app.watch.reloadBuffer(v.buf);
    expect(v.buf.source).toBe("agent\n");
    await h.keys("x", "y", "z", "escape");
    expect(v.buf.source).toContain("xyz");
    await h.keys("ctrl+z");
    expect(v.buf.source).toBe("agent\n"); // one u: the whole session, not just the z
  });
  test("a palette command run while typing is an undo step of its own, apart from the typing around it (KEY-D26)", async () => {
    const { h, v } = await src("one\n");
    const { copyText } = await import("../../../../src/core/foundation/platform/clipboard.ts");
    const { stateDir } = await import("../../../../src/core/foundation/platform/paths.ts");
    copyText("Q", { osc52: () => false, fallbackDir: stateDir(h.app.loc) });
    await h.keys("end", "a", "x", "y");
    await h.app.run("edit.paste"); // as the palette runs it, typing on
    expect(v.insert).toBe(true);
    await h.keys("z");
    expect(v.buf.source).toBe("onexyQz\n");
    await h.keys("ctrl+z");
    expect(v.buf.source).toBe("onexyQ\n"); // what's typed after it: a step of its own
    await h.keys("ctrl+z");
    expect(v.buf.source).toBe("onexy\n"); // the paste alone, the typing before it kept
    await h.keys("ctrl+z");
    expect(v.buf.source).toBe("one\n");
  });
  test("ctrl+l l, and an escape that typing goes on after, close typing's undo step (KEY-D26)", async () => {
    // ctrl+l l selects the line, moving the cursor: what's typed over it is a step of its own.
    const { h, v } = await src("one\ntwo\n");
    await h.keys("i", "x", "ctrl+l", "l", "escape", "y");
    expect(v.buf.source).toBe("ytwo\n");
    await h.keys("ctrl+z");
    expect(v.buf.source).toBe("xone\ntwo\n");
    // escape lets the selection go, typing on: what's typed after it is a step of its own.
    await h.keys("escape", "escape", "ctrl+home", "end", "a", "a", "ctrl+l", "l", "escape", "escape", "b");
    expect(v.insert).toBe(true);
    await h.keys("ctrl+z");
    expect(v.buf.source).toBe("xonea\ntwo\n");
    // escape clears find's highlights, typing on: likewise.
    await h.keys("escape", "ctrl+f", "f", ..."two".split(""), "enter", "end", "a", "c");
    expect(v.find).not.toBeNull();
    await h.keys("escape", "d");
    expect([v.insert, v.find]).toEqual([true, null]);
    await h.keys("ctrl+z");
    expect(v.buf.source).toBe("xonea\ntwoc\n");
    // escape closes the open files' words, typing on: likewise.
    await h.keys("space", "t", "ctrl+n");
    expect(h.app.completion).not.toBeNull();
    await h.keys("escape", "f");
    expect([v.insert, h.app.completion]).toEqual([true, null]);
    await h.keys("ctrl+z");
    expect(v.buf.source).toBe("xonea\ntwoc t\n");
    // An escape moves nothing: ctrl+u still takes back all that was typed on the line since typing began there.
    await h.keys("escape", "escape", "end", "a", "space", "t", "ctrl+n");
    expect(h.app.completion).not.toBeNull();
    await h.keys("escape", "y");
    expect(v.buf.source).toBe("xonea\ntwoc t ty\n");
    await h.keys("ctrl+u");
    expect(v.buf.source).toBe("xonea\ntwoc t\n");
  });
});

describe("the key map as agreed (vim first, desktop editors' ctrl keys, space for the rest)", () => {
  const long = () => {
    const root = makeVault();
    writeFileSync(join(root, "long.md"), Array.from({ length: 80 }, (_, i) => `Line ${i + 1}.`).join("\n\n") + "\n");
    return root;
  };
  test("go to line: ctrl+g asks, :42 goes; ctrl+z undoes, ctrl+y redoes; ctrl+k k toggles source", async () => {
    const h = await harness({ root: long(), open: "long.md" });
    const v = h.app.view!;
    const line = () => h.app.currentLayout(v).lines[v.cur.row]!.src;
    await h.keys("ctrl+g", "2", "1", "enter");
    expect(line()).toBe(21);
    await h.keys(":", "4", "1", "enter");
    expect(line()).toBe(41);
    await h.keys("ctrl+k", "k");
    expect(v.source).toBe(true);
    await h.keys("end", "a", "!", "escape", "ctrl+z");
    expect(v.buf.source).not.toContain("!");
    await h.keys("ctrl+y");
    expect(v.buf.source).toContain("Line 21.!");
    await h.keys("ctrl+k", "k");
    expect(v.source).toBe(false);
  });
});
