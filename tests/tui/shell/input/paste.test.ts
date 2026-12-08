import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Config } from "../../../../src/core/application/config/config.ts";
import { makeSandbox, makeVault, harness } from "../../../tui-harness.ts";

// The model harness applies the file-local timeout and sandbox policy.
makeSandbox();

describe("review cycle 1 (TUI)", () => {
  const source = async (text: string, config?: (c: Config) => void, width = 100, height = 30) => {
    const root = makeVault();
    const file = join(root, "r.md");
    writeFileSync(file, text);
    const h = await harness({ root, open: "r.md", width, height, config });
    await h.keys("ctrl+k", "k");
    const v = h.app.view!;
    const at = (row: number, col: number) => h.app.moveCursor(v, { row, col });
    const ex = (cmd: string) => h.keys(":", ...[...cmd].map((ch) => (ch === " " ? "space" : ch)), "enter");
    return { h, v, at, ex, file, root };
  };
  test("a charwise paste of lines into a CRLF note keeps it CRLF", async () => {
    const { h, v, at } = await source("ab\r\ncd\r\nxy\r\n");
    at(0, 1);
    await h.keys("shift+down", "shift+right", "ctrl+c"); // "b", the line break, "cd"
    at(2, 0);
    await h.keys("i", "ctrl+v", "escape");
    expect(v.buf.source).toBe("ab\r\ncd\r\nb\r\ncdxy\r\n");
  });
  test("rows copied in READ (ctrl+l l, c) paste as whole lines where the clipboard can't be read, as V y's did (PNL-T6)", async () => {
    const { h, v, at } = await source("ab\ncd\nxy\n");
    at(0, 1);
    await h.keys("ctrl+l", "l", "c", "escape"); // SELECT's c copies the row and leaves; escape lets it go
    at(2, 1);
    await h.keys("i", "ctrl+v", "escape");
    expect(v.buf.source).toBe("ab\ncd\nab\nxy\n");
  });
});

describe("lists and commands no test had run (the TUI model)", () => {
  test("the last line of a note without a final line break, copied and pasted while typing: a line of its own, one undo step", async () => {
    const root = makeVault();
    writeFileSync(join(root, "v.md"), "first\nlast");
    const h = await harness({ root, open: "v.md" });
    await h.keys("ctrl+k", "k");
    const v = h.app.view!;
    await h.keys("down", "i", "ctrl+c", "ctrl+home", "ctrl+v");
    expect(v.buf.source).toBe("last\nfirst\nlast");
    await h.keys("escape", "ctrl+z");
    expect(v.buf.source).toBe("first\nlast");
  });
});
