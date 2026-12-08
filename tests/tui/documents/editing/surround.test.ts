import { describe, expect, test } from "bun:test";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Config } from "../../../../src/core/application/config/config.ts";
import { offsetOf, placeAt } from "../../../../src/tui/documents/editing/editing.ts";
import { makeSandbox, makeVault, harness, type Harness } from "../../../tui-harness.ts";

// The model harness applies the file-local timeout and sandbox policy.
makeSandbox();

const NOTE = "# Trip\n\nPack the rail pass and (both) vouchers, *gently* please.\n";

describe("surround in the editor (EG-D8)", () => {
  /** `file` opened in SOURCE view (the lens with `lens`), the cursor on the first `at`. */
  const open = async (
    files: Record<string, string>,
    file: string,
    at: string,
    opts: { config?: (c: Config) => void; lens?: boolean } = {},
  ) => {
    const root = makeVault();
    for (const [rel, text] of Object.entries(files)) {
      mkdirSync(dirname(join(root, rel)), { recursive: true });
      writeFileSync(join(root, rel), text);
    }
    const h = await harness({
      root,
      open: file,
      width: 100,
      height: 30,
      config: (c) => {
        c.render.code = false;
        opts.config?.(c);
      },
    });
    if (opts.lens) await h.keys("space", "n", "l");
    else if (!h.app.view!.source) await h.keys("ctrl+k", "k");
    cursorTo(h, at);
    return h;
  };
  const cursorTo = (h: Harness, needle: string) => {
    const i = h.app.view!.buf.source.indexOf(needle);
    if (i < 0) throw new Error(`${needle} isn't in the text`);
    placeAt(h.app, h.app.view!, i);
  };
  const text = (h: Harness) => h.app.view!.buf.source;
  const said = (h: Harness) => h.app.messages.at(-1)?.text ?? "";
  /** The text from the cursor on. */
  const here = (h: Harness, n = 8) => {
    const at = offsetOf(h.app, h.app.view!);
    return text(h).slice(at, at + n);
  };
  /** The palette's "Delete the surrounding marks", then `mark`. */
  const deleting = async (h: Harness, mark: string) => {
    await h.app.run("edit.surround_delete");
    await h.keys(mark);
  };
  /** The palette's "Change the surrounding marks", then the marks. */
  const changing = async (h: Harness, ...marks: string[]) => {
    await h.app.run("edit.surround_change");
    await h.keys(...marks);
  };
  const autoPairs = (c: Config) => {
    c.editor.auto_pairs = true;
  };

  test("deleting the surrounding ( from READ: into EDIT, the brackets around the cursor out; one undo step", async () => {
    const h = await open({ "n.md": "f((a), b) and (c)\n" }, "n.md", "a)");
    await deleting(h, "(");
    expect(text(h)).toBe("f(a, b) and (c)\n");
    expect(h.app.view!.insert).toBe(true); // typing goes on after it
    expect(here(h, 1)).toBe("a");
    await deleting(h, "(");
    expect(text(h)).toBe("fa, b and (c)\n");
    await h.keys("ctrl+z");
    expect(text(h)).toBe("f(a, b) and (c)\n");
    await h.keys("ctrl+z");
    expect(text(h)).toBe("f((a), b) and (c)\n");
  });

  test("changing the surrounding marks: italic to code, ( to [; deleting each note mark", async () => {
    const h = await open({ "n.md": NOTE }, "n.md", "gently");
    await changing(h, "*", "`");
    expect(text(h)).toBe(NOTE.replace("*gently*", "`gently`"));
    cursorTo(h, "both");
    await changing(h, "(", "[");
    expect(text(h)).toBe(NOTE.replace("*gently*", "`gently`").replace("(both)", "[both]"));
    await h.keys("ctrl+z", "ctrl+z");
    expect(text(h)).toBe(NOTE);
    const marks = "**b** _i_ `c` ~~s~~ [l](a.md) {r} <a> 'q' \"d\"\n";
    const m = await open({ "m.md": marks }, "m.md", "b");
    for (const [at, mark] of [
      ["b**", "b"],
      ["i_", "*"],
      ["c`", "`"],
      ["s~", "~"],
      ["l]", "l"],
      ["r}", "{"],
      ["a>", ">"],
      ["q'", "'"],
      ['d"', '"'],
    ] as const) {
      cursorTo(m, at);
      await deleting(m, mark);
    }
    expect(text(m)).toBe("b i c s l r a q d\n");
  });

  test("not a mark, no pair, a note's mark in a code file: said, nothing changed", async () => {
    const h = await open({ "n.md": NOTE }, "n.md", "rail");
    await deleting(h, "x");
    expect(said(h)).toContain("x isn't a surround mark");
    await deleting(h, "[");
    expect(said(h)).toBe("no [ ] around the cursor");
    await changing(h, "b");
    expect(said(h)).toBe("no bold around the cursor");
    expect(text(h)).toBe(NOTE);
    const ts = await open({ "a.ts": "const s = `hi ${x}`; f(*p);\n" }, "a.ts", "hi");
    await deleting(ts, "*");
    expect(said(ts)).toContain("is found in Markdown notes");
    await deleting(ts, "`");
    expect(text(ts)).toBe("const s = hi ${x}; f(*p);\n");
  });

  test("in the lens too: the marks around the cursor deleted, typing going on", async () => {
    const h = await open({ "n.md": NOTE.replace("rail", "**rail**") }, "n.md", "rail", { lens: true });
    expect([h.app.view!.live, h.app.view!.insert]).toEqual([true, true]);
    cursorTo(h, "rail");
    await deleting(h, "b");
    expect(text(h)).toBe(NOTE);
    expect([h.app.view!.live, h.app.view!.insert]).toEqual([true, true]);
  });

  describe("a mark typed over a selection while typing", () => {
    /** Into typing at the start of `word`, and the word selected with shift+right. */
    const select = async (h: Harness, word: string) => {
      for (let k = 0; k < 3 && h.app.view!.insert; k++) await h.keys("escape"); // the selection, then to READ
      cursorTo(h, word);
      await h.keys("i");
      for (const _ of word) await h.keys("shift+right");
    };

    test("with auto_pairs on: a quote wraps it, the selection kept inside; * twice makes it bold; one undo", async () => {
      const h = await open({ "n.md": NOTE }, "n.md", "rail", { config: autoPairs });
      await select(h, "rail");
      await h.keys('"');
      expect(text(h)).toBe(NOTE.replace("rail", '"rail"'));
      await h.keys("*", "*");
      expect(text(h)).toBe(NOTE.replace("rail", '"**rail**"'));
      // Still selected: typing replaces the text inside.
      await h.keys("t", "r", "a", "i", "n", "escape");
      expect(text(h)).toBe(NOTE.replace("rail", '"**train**"'));
      await h.keys("ctrl+z");
      expect(text(h)).toBe(NOTE);
    });

    test("selected backwards: the cursor stays at the start; ~ wraps; ( [ { and a backtick do", async () => {
      const h = await open({ "n.md": NOTE }, "n.md", "rail", { config: autoPairs });
      cursorTo(h, " pass");
      await h.keys("i", "shift+left", "shift+left", "shift+left", "shift+left", "~", "(", "[", "{", "`");
      expect(text(h)).toBe(NOTE.replace("rail", "~([{`rail`}])~"));
      expect(here(h, 4)).toBe("rail");
    });

    test("* and ~ replace it in code, and in a note's fenced block; brackets still wrap there", async () => {
      const ts = await open({ "a.ts": "const total = price;\n" }, "a.ts", "price", { config: autoPairs });
      await select(ts, "price");
      await ts.keys("*");
      expect(text(ts)).toBe("const total = *;\n");
      await select(ts, "total");
      await ts.keys("(");
      expect(text(ts)).toBe("const (total) = *;\n");
      const fenced = "Text\n\n```py\nx = a\n```\n";
      const md = await open({ "f.md": fenced }, "f.md", "a\n", { config: autoPairs });
      await select(md, "a");
      await md.keys("*");
      expect(text(md)).toBe(fenced.replace("x = a", "x = *"));
    });

    test("with auto_pairs off, as it was: what's typed replaces the selection", async () => {
      const h = await open({ "n.md": NOTE }, "n.md", "rail");
      await select(h, "rail");
      await h.keys("(", "escape");
      expect(text(h)).toBe(NOTE.replace("rail", "("));
      await select(h, "pass");
      await h.keys("*", "escape");
      expect(text(h)).toBe(NOTE.replace("rail", "(").replace("pass", "*"));
    });
  });
});
