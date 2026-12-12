import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Config } from "../../../../src/core/application/config/config.ts";
import { offsetOf, placeAt } from "../../../../src/tui/documents/editing/editing.ts";
import { makeSandbox, makeVault, harness } from "../../../tui-harness.ts";

// The model harness applies the file-local timeout and sandbox policy.
makeSandbox();

/** A file opened in SOURCE view (code as written, not its code view), and the cursor put on a piece of its text. */
async function open(name: string, text: string, config?: (c: Config) => void) {
  const root = makeVault();
  writeFileSync(join(root, name), text);
  const h = await harness({
    root,
    open: name,
    width: 100,
    height: 40,
    config: (c) => {
      c.render.code = false;
      config?.(c);
    },
  });
  if (name.endsWith(".md")) await h.keys("space", "n", "v");
  const v = h.app.view!;
  /** The cursor onto `needle`'s first character (its `nth` time), or `offset` after it. */
  const at = (needle: string, offset = 0, nth = 1) => {
    let i = -1;
    for (let k = 0; k < nth; k++) i = v.buf.source.indexOf(needle, i + 1);
    if (i < 0) throw new Error(`${needle} isn't in the text`);
    placeAt(h.app, v, i + offset);
  };
  /** The text from the cursor on, `n` characters of it. */
  const here = (n = 12) => {
    const offset = offsetOf(h.app, v);
    return v.buf.source.slice(offset, offset + n);
  };
  /** `v`, the keys after it, then `y`: what the selection took, as the copy's register holds it. */
  const yanked = async (...keys: string[]) => {
    await h.keys("v", ...keys, "y");
    return h.app.vim.register?.text;
  };
  return { h, v, at, here, root, yanked };
}

const NOTE = `# Plan

Intro with a [link text](a.md) here.

## Steps

- [ ] first step
- second
  - nested one

\`\`\`ts
function add(a: number, b: number) {
  return a + b;
}
\`\`\`

## Notes

Last words.

\`\`\`py
x = 1
\`\`\`
`;

describe("a note's text objects, in visual mode in SOURCE · READ (EG-D6)", () => {
  test("v a h selects the section around the cursor, its heading with it; v i h without the heading", async () => {
    const { at, yanked } = await open("n.md", NOTE);
    at("Last words");
    expect(await yanked("i", "h")).toBe(NOTE.slice(NOTE.indexOf("## Notes\n") + "## Notes\n".length));
    at("nested one");
    expect(await yanked("a", "h")).toBe(NOTE.slice(NOTE.indexOf("## Steps"), NOTE.indexOf("## Notes")));
  });
  test("i k a link's text; a k the link, off one the next on the line", async () => {
    const { at, yanked } = await open("n.md", NOTE);
    at("text](");
    expect(await yanked("i", "k")).toBe("link text");
    at("Intro");
    expect(await yanked("a", "k")).toBe("[link text](a.md)");
  });
  test("a l a list item's lines; i l its text, its marker and task box left out", async () => {
    const { h, at, yanked } = await open("n.md", NOTE);
    at("second");
    expect(await yanked("a", "l")).toBe("- second\n  - nested one\n");
    expect(h.app.vim.register?.linewise).toBe(true);
    at("first step");
    expect(await yanked("i", "l")).toBe("first step");
  });
  test("v i o selects a fenced block's lines, by whole lines, the fences left out", async () => {
    const { h, v, at } = await open("n.md", NOTE);
    at("return a");
    await h.keys("v", "i", "o");
    expect(v.visual).toBe("line");
    expect(h.app.views.selectionText(v)).toBe("function add(a: number, b: number) {\n  return a + b;\n}");
  });
  test("in a fenced block, f c a are its code's; o is the fence", async () => {
    const { at, yanked } = await open("n.md", NOTE);
    const fn = "function add(a: number, b: number) {\n  return a + b;\n}\n";
    at("b: number");
    expect(await yanked("a", "a")).toBe(", b: number");
    at("return a");
    expect(await yanked("a", "f")).toBe(fn);
    // `o` on code in a fence: the fence's lines, not the function's block.
    at("return a");
    expect(await yanked("i", "o")).toBe(fn);
  });
  test("a fenced block in a list item: its code read without the item's indent, Python's too", async () => {
    const text = "- an item\n\n  ```py\n  def f(a, b):\n      return a\n  ```\n";
    const { at, yanked } = await open("n.md", text);
    at("return");
    expect(await yanked("i", "f")).toBe("      return a\n");
    at("b)");
    expect(await yanked("i", "a")).toBe("b");
  });
  test("a fenced block in a quote: its code read without the `>`, the body's line taken whole", async () => {
    const { at, yanked } = await open("q.md", "> ```py\n> def f(a, b):\n>     return a\n> ```\n");
    at("return");
    expect(await yanked("i", "f")).toBe(">     return a\n");
  });
  test("no object there: said, nothing changed", async () => {
    const { h, v, at } = await open("n.md", NOTE);
    at("Intro");
    await h.keys("v", "a", "f");
    expect(v.buf.source).toBe(NOTE);
    expect(h.app.messages.at(-1)?.text).toBe("no af here");
  });
});

const TS = `export function first(a: number, b = 2) {
  return helper(a, b);
}

class Box {
  open(x: string) {
    if (x) {
      return x;
    }
  }
}
`;

const PY = `@cached
def first(a, b=2):
    if a:
        return a
    return b


class Box:
    def open(self, x):
        return x
`;

const RS = `#[inline]
fn first(a: i32, b: u8) -> i32 {
    helper(a, b)
}

struct Box {
    size: u32,
}

impl Box {
    fn open(&self, x: u32) -> u32 {
        x
    }
}
`;

describe("code's text objects, by its grammar, in visual mode (EG-D6)", () => {
  test("TypeScript: a f takes the function with its export; i a an argument; i c a class's inside", async () => {
    const { h, v, at, yanked } = await open("a.ts", TS);
    at("helper");
    expect(await yanked("a", "f")).toBe(TS.slice(0, TS.indexOf("\nclass")));
    at("b)");
    expect(await yanked("i", "a")).toBe("b");
    at("x: string");
    expect(await yanked("a", "a")).toBe("x: string");
    at("return x");
    expect(await yanked("i", "c")).toBe("  open(x: string) {\n    if (x) {\n      return x;\n    }\n  }\n");
    // A count: the block around the one around the cursor.
    at("return x");
    await h.keys("v", "a", "o");
    expect(h.app.views.selectionText(v)).toBe("{\n      return x;\n    }");
    await h.keys("escape");
    at("return x");
    await h.keys("v", "2", "a", "o");
    expect(h.app.views.selectionText(v)).toBe("{\n    if (x) {\n      return x;\n    }\n  }");
    expect(v.buf.source).toBe(TS); // READ types nothing
  });
  test("Python: a f takes the decorated function; i f its body's lines; i a an argument; a o an if", async () => {
    const { at, yanked } = await open("a.py", PY);
    at("return b");
    expect(await yanked("a", "f")).toBe(PY.slice(0, PY.indexOf("\n\nclass")));
    at("return b");
    expect(await yanked("i", "f")).toBe("    if a:\n        return a\n    return b\n");
    at("x):");
    expect(await yanked("i", "a")).toBe("x");
    // `a o`: the `if` with its header line.
    at("return a");
    expect(await yanked("a", "o")).toBe("    if a:\n        return a\n");
  });
  test("Rust: a f takes the function with its attribute; a c an impl; i a an argument", async () => {
    const { at, yanked } = await open("a.rs", RS);
    at("helper");
    expect(await yanked("a", "f")).toBe(RS.slice(0, RS.indexOf("\nstruct")));
    at("x\n");
    expect(await yanked("a", "c")).toBe(RS.slice(RS.indexOf("impl Box")));
    at("b: u8");
    expect(await yanked("i", "a")).toBe("b: u8");
  });
  test("a key whose text changed waits for the pass of the text as it is", async () => {
    const { h, at, yanked } = await open("a.ts", TS);
    at("class Box");
    await h.keys("shift+o", ...[..."function made(z: number) {}"].map((c) => (c === " " ? "space" : c)), "escape");
    // No pause for the pass to run by itself: the object is the new function's.
    expect(await yanked("a", "f")).toBe("function made(z: number) {}\n");
  });
});

describe("syntax jumps (EG-D6)", () => {
  test("] f and [ f go to where functions start; ] a to the next argument; ] o to the next block", async () => {
    const { h, here } = await open("a.ts", TS);
    await h.keys("]", "f");
    expect(here(10)).toBe("open(x: st");
    await h.keys("[", "f");
    expect(here(10)).toBe("export fun");
    await h.keys("]", "a");
    expect(here(9)).toBe("a: number");
    await h.keys("]", "a", "]", "a");
    expect(here(1)).toBe("a");
    await h.keys("]", "o");
    expect(here(3)).toBe("{\n ");
    // None after the last: said, the cursor left.
    await h.keys("]", "f", "]", "f");
    expect(h.app.messages.at(-1)?.text).toBe("no function after the cursor");
  });
  test("a count goes that many", async () => {
    const { h, here } = await open("a.ts", `function a() {}\nfunction b() {}\nfunction c() {}\n`);
    await h.keys("2", "]", "f");
    expect(here(10)).toBe("function c");
  });
  test("in a note, ] o and [ o go from fence to fence; ] f to a function in one", async () => {
    const { h, here } = await open("n.md", NOTE);
    await h.keys("]", "o");
    expect(here(5)).toBe("```ts");
    await h.keys("]", "o");
    expect(here(5)).toBe("```py");
    await h.keys("[", "o");
    expect(here(5)).toBe("```ts");
    await h.keys("g", "g", "]", "f");
    expect(here(12)).toBe("function add");
  });
  test("while reading: ] o onto the fenced block as drawn; in the code view, ] f onto the function's row", async () => {
    const root = makeVault();
    writeFileSync(join(root, "n.md"), NOTE);
    writeFileSync(join(root, "a.ts"), TS);
    const h = await harness({ root, open: "n.md", width: 100, height: 40 });
    const v = h.app.view!;
    await h.keys("]", "o");
    expect(h.app.cursorLine(v)).toBe(11);
    h.app.open("a.ts");
    const c = h.app.view!;
    expect(h.app.isCodeDocument(c.buf) && !c.source).toBe(true);
    await h.keys("]", "f");
    expect(h.app.cursorLine(c)).toBe(6);
  });
});

describe("growing and shrinking the selection (EG-D7)", () => {
  test("in a note, alt+o from a word to its link and paragraph, and through a list to its section; alt+i back", async () => {
    const { h, v, at } = await open("n.md", NOTE);
    const grow = async (n: number) => {
      const steps: string[] = [];
      for (let k = 0; k < n; k++) {
        await h.keys("alt+o");
        steps.push(h.app.views.selectionText(v));
      }
      return steps;
    };
    at("text](");
    expect(await grow(3)).toEqual(["text", "[link text](a.md)", "Intro with a [link text](a.md) here."]);
    expect(v.visual).toBe("char");
    await h.keys("escape");
    at("nested");
    expect(await grow(6)).toEqual([
      "nested",
      "nested one",
      "- nested one",
      "- second\n  - nested one",
      "- [ ] first step\n- second\n  - nested one",
      NOTE.slice(NOTE.indexOf("## Steps"), NOTE.indexOf("\n\n## Notes")),
    ]);
    for (let k = 0; k < 5; k++) await h.keys("alt+i");
    expect(h.app.views.selectionText(v)).toBe("nested");
    // From the first step, the cursor alone again, where it was.
    await h.keys("alt+i");
    expect(v.sel).toBeNull();
    expect(v.visual).toBeNull();
    expect(offsetOf(h.app, v)).toBe(NOTE.indexOf("nested"));
  });
  test("in code, alt+o from a word through the call and statement to the function", async () => {
    const { h, v, at } = await open("a.ts", TS);
    at("helper");
    const steps: string[] = [];
    for (let k = 0; k < 5; k++) {
      await h.keys("alt+o");
      steps.push(h.app.views.selectionText(v));
    }
    expect(steps).toEqual([
      "helper",
      "helper(a, b)",
      "return helper(a, b);",
      "{\n  return helper(a, b);\n}",
      "function first(a: number, b = 2) {\n  return helper(a, b);\n}",
    ]);
    await h.keys("alt+i", "alt+i");
    expect(h.app.views.selectionText(v)).toBe("return helper(a, b);");
  });
  test("any other change of the selection drops the steps: alt+i then has none to go back along", async () => {
    const { h, v, at } = await open("n.md", NOTE);
    at("text](");
    await h.keys("alt+o", "alt+o", "l");
    await h.keys("alt+i");
    expect(h.app.messages.at(-1)?.text).toBe("alt+i goes back what alt+o grew: nothing grown to go back from");
    expect(v.sel).not.toBeNull();
  });
  test("while reading a data file, alt+o says where it works (a note's read view grows by its text: read-keys)", async () => {
    const root = makeVault();
    writeFileSync(join(root, "d.csv"), "a,b\n1,2\n");
    const h = await harness({ root, open: "d.csv", width: 100, height: 40 });
    await h.keys("v", "alt+o");
    expect(h.app.messages.at(-1)?.text).toBe(
      "alt+o grows a selection by the text: in SOURCE view (space n v) or the lens",
    );
  });
});
