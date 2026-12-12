import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { makeSandbox, makeVault, harness } from "../../../tui-harness.ts";

// The model harness applies the file-local timeout and sandbox policy.
makeSandbox();

describe("word count, save all, the change list, moving lines", () => {
  test("moving the line up / down, or V's lines, as one undo step; from the render too (from the palette: KEY-D6 took the keys)", async () => {
    const root = makeVault();
    writeFileSync(join(root, "m.md"), "a\nb\nc\nd\n");
    const h = await harness({ root, open: "m.md" });
    const v = h.app.view!;
    const down = () => h.app.run("edit.move_line_down");
    const up = () => h.app.run("edit.move_line_up");
    await h.keys("j"); // rendered: a one-paragraph note, its first row
    await h.app.run("view.source");
    await h.keys("j");
    await down();
    expect(v.buf.source).toBe("a\nc\nb\nd\n");
    expect(v.insert).toBe(true); // from READ into EDIT (KEY-D10)
    await up();
    await up();
    expect(v.buf.source).toBe("b\na\nc\nd\n");
    await up(); // at the top: nothing
    expect(v.buf.source).toBe("b\na\nc\nd\n");
    // V's lines in READ: carried into EDIT, selected while typing, and kept on lines b and a as they move.
    await h.keys("escape", "shift+v", "j");
    await down();
    await down();
    expect(v.buf.source).toBe("c\nd\nb\na\n");
    // To the last line's end: SOURCE view draws no line after the final line break.
    expect([v.insert, h.app.views.selectionText(v)]).toEqual([true, "b\na"]);
    await h.keys("escape", "escape", "u");
    expect(v.buf.source).toBe("c\nb\na\nd\n"); // one step undone
    await h.app.run("view.source"); // back to the render: the command switches to editing first
    expect(v.source).toBe(false);
    await down();
    expect(v.source || v.live).toBe(true);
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
  test("moving a CRLF note's lines keeps CRLF, with no stray \\r at the end", async () => {
    for (const [input, keys, want] of [
      ["a\r\nb", ["j", "edit.move_line_up"], "b\r\na"],
      ["a\r\nb", ["edit.move_line_down"], "b\r\na"],
      ["a\r\nb\r\n", ["j", "edit.move_line_up"], "b\r\na\r\n"],
      ["a\r\nb\r\nc\r\n", ["edit.move_line_down"], "b\r\na\r\nc\r\n"],
    ] as const) {
      const s = await setup(input);
      for (const k of keys) await (k.startsWith("edit.") ? s.h.app.run(k) : s.keys(k));
      expect(JSON.stringify(s.text())).toBe(JSON.stringify(want));
    }
  });
});
