import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Config } from "../../../../src/core/application/config/config.ts";
import { makeSandbox, makeVault, harness, rowText, type Harness } from "../../../tui-harness.ts";

// The model harness applies the file-local timeout and sandbox policy.
makeSandbox();

describe("review cycle 3 (TUI)", () => {
  const src = async (text: string, config?: (c: Config) => void, width = 100, height = 30) => {
    const root = makeVault();
    writeFileSync(join(root, "e.md"), text);
    const h = await harness({ root, open: "e.md", width, height, config });
    await h.keys("space", "n", "v");
    const v = h.app.view!;
    return {
      h,
      v,
      root,
      at: (row: number, col: number) => h.app.moveCursor(v, { row, col }),
      ex: (cmd: string) => h.keys(":", ...[...cmd].map((c) => (c === " " ? "space" : c)), "enter"),
    };
  };
  test("counts: 3gg and 5G go to that line", async () => {
    const { h, at } = await src("l1\nl2\nl3\nl4\nl5\nl6\n");
    at(0, 0);
    await h.keys("5", "G");
    expect(rowText(h).trim().endsWith("l5")).toBe(true);
    await h.keys("3", "g", "g");
    expect(rowText(h).trim().endsWith("l3")).toBe(true);
  });
});

describe("review cycle 5 (vim edges)", () => {
  test(":2,3s says which ranges :s takes; ctrl+u stops at the insert's start", async () => {
    const root = makeVault();
    writeFileSync(join(root, "r.md"), "a\nb\nc\n");
    const h = await harness({ root, open: "r.md" });
    const v = h.app.view!;
    await h.keys("space", "n", "v", ":", ..."2,3s/b/X/", "enter");
    expect(v.buf.source).toBe("a\nb\nc\n");
    expect(h.app.messages.some((m) => m.text.includes("'<,'>"))).toBe(true);
    await h.keys("shift+a", "Y", "Z", "ctrl+u", "escape");
    expect(v.buf.source).toBe("a\nb\nc\n");
  });
});

describe("review (tui): vim and editing edges", () => {
  const setup = async (text: string, name = "v.md", files: Record<string, string> = {}) => {
    const root = makeVault();
    writeFileSync(join(root, name), text);
    for (const [f, t] of Object.entries(files)) writeFileSync(join(root, f), t);
    const h = await harness({ root, open: name, width: 100, height: 30 });
    await h.keys("space", "n", "v");
    const v = h.app.view!;
    const keys = async (...ks: string[]) => {
      for (const k of ks) {
        if (k.length > 1 && !k.includes("+") && !["escape", "enter", "backspace", "space", "tab"].includes(k)) {
          for (const ch of k) await h.keys(ch === " " ? "space" : /[A-Z]/.test(ch) ? `shift+${ch.toLowerCase()}` : ch);
        } else await h.keys(k);
      }
    };
    return { h, v, keys, text: () => v.buf.source };
  };
  test("toggle case over a letter whose other case is longer (ß, İ) toggles the rest and keeps it", async () => {
    const a = await setup("aßb\n");
    await a.keys("v", "l", "l");
    await a.h.app.run("edit.toggle_case");
    expect(a.text()).toBe("AßB\n");
    const b = await setup("İstanbul\n");
    await b.keys("v", "$");
    await b.h.app.run("edit.toggle_case");
    expect(b.text()).toBe("İSTANBUL\n");
  });
});

describe("lists and commands no test had run (the TUI model)", () => {
  const last = (h: Harness) => h.app.messages.at(-1)!.text;

  test("vim: ; before any f or t says so, nothing changed", async () => {
    const root = makeVault();
    writeFileSync(join(root, "v.md"), 'no quotes "here\ncall(a, b\n');
    const h = await harness({ root, open: "v.md" });
    await h.keys("space", "n", "v");
    const v = h.app.view!;
    const before = v.buf.source;
    await h.keys(";");
    expect(last(h)).toBe("no f or t to repeat yet");
    expect(v.buf.source).toBe(before);
    expect(v.buf.dirty).toBe(false);
  });
});
