import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { offsetOf, placeAt } from "../../../../src/tui/documents/editing/editing.ts";
import { offsetOfCell } from "../../../../src/tui/documents/editing/reading-text.ts";
import { makeSandbox, makeVault, harness, type Opts, rowText } from "../../../tui-harness.ts";

// The read view takes the typing keys' meanings (KEY-T1; KEY-D6): each key that changed, the other way its old action
// keeps, and the chords and function keys it gains; the editing view's Normal mode the same.

makeSandbox();

const NOTE = [
  "# Head one",
  "",
  "para one line",
  "",
  "## Head two",
  "",
  "second para with [a link](other.md) and [[other]].",
  "",
  "- [ ] a task",
  "",
  "third para (a [b] c)",
  "",
].join("\n");

async function reading(config?: Opts["config"]) {
  const root = makeVault();
  writeFileSync(join(root, "r.md"), NOTE);
  writeFileSync(join(root, "other.md"), "# Other\n");
  const h = await harness({ root, open: "r.md", width: 100, height: 30, ...(config ? { config } : {}) });
  const v = h.app.view!;
  const ran: string[] = [];
  const run = h.app.run.bind(h.app);
  h.app.run = async (spec: string) => {
    ran.push(spec);
    return run(spec);
  };
  const onRow = async (text: string) => {
    await h.keys("ctrl+home");
    const row = h.app.currentLayout(v).lines.findIndex((l) => l.spans.some((s) => s.text.includes(text)));
    expect(row).toBeGreaterThanOrEqual(0);
    while (v.cur.row < row) await h.keys("down");
  };
  const said = () => h.app.messages.at(-1)?.text ?? "";
  return { h, v, ran, onRow, said };
}

describe("the read view's keys that changed (KEY-D6), and the other way each old action keeps", () => {
  test("ctrl+left / ctrl+right the row's start and end; words keep b / w and alt+left / alt+right", async () => {
    const { h, v, onRow } = await reading();
    await onRow("para one line");
    await h.keys("alt+right");
    expect(v.cur.col).toBe(5);
    await h.keys("ctrl+right");
    expect(v.cur.col).toBe("para one line".length - 1);
    await h.keys("ctrl+left");
    expect(v.cur.col).toBe(0);
    await h.keys("alt+right");
    expect(v.cur.col).toBe(5);
    await h.keys("alt+left");
    expect(v.cur.col).toBe(0);
  });

  test("ctrl+up / ctrl+down the note's top and bottom; alt+up / alt+down by paragraph, which keep { / }; headings keep [ [ / ] ]", async () => {
    const { h, v, onRow } = await reading();
    await onRow("para one line");
    await h.keys("ctrl+down");
    const bottom = v.cur.row;
    await h.keys("ctrl+home");
    const top = v.cur.row;
    await h.keys("ctrl+end");
    expect(bottom).toBe(v.cur.row);
    await h.keys("ctrl+up");
    expect(v.cur.row).toBe(top);
    await onRow("para one line");
    await h.keys("alt+down");
    const para = v.cur.row;
    await onRow("para one line");
    await h.keys("alt+down");
    expect(v.cur.row).toBe(para);
    expect(rowText(h, para).trim()).toBe(""); // the blank row after the paragraph, not the next heading
    await h.keys("alt+up");
    const back = v.cur.row;
    await h.keys("alt+down", "alt+up");
    expect(v.cur.row).toBe(back);
    await onRow("para one line");
    await h.keys("ctrl+f", "g", "h", "escape");
    expect(rowText(h)).toContain("Head two");
    await h.keys("ctrl+f", "g", "shift+h", "escape");
    expect(rowText(h)).toContain("Head one");
  });

  test("with shift: ctrl+shift+left / right to the row's ends, alt+shift+left / right by word, ctrl+shift+up / down to the note's ends, alt+shift+up / down by paragraph", async () => {
    const { h, v, onRow } = await reading();
    const text = () => h.app.views.selectionText(v);
    await onRow("para one line");
    await h.keys("alt+right", "ctrl+shift+right");
    expect(text()).toBe("one line");
    await h.keys("escape", "ctrl+left", "alt+right", "ctrl+shift+left");
    expect(text()).toBe("para o");
    await h.keys("escape", "ctrl+left", "alt+shift+right");
    expect(text()).toBe("para o");
    await h.keys("escape", "alt+shift+down"); // from the cursor, on "one", to the blank row after the paragraph
    expect(text()).toBe("one line\n");
    expect(text()).not.toContain("Head two");
    // To the note's bottom: the last row to its last character, by the text (G goes to its first); from g g's heading
    // bar, which maps to nothing, the selection starts on the text all the same.
    await h.keys("escape", "ctrl+home", "ctrl+shift+down");
    expect(text()).toMatch(/^Head one\n[\s\S]*a task\n\nthird para \(a \[b\] c\)$/);
    for (const key of ["ctrl+shift+end", "alt+shift+end", "ctrl+shift+down", "shift+cmd+down"]) {
      await h.keys("escape");
      await onRow("para one line");
      await h.keys("alt+right", key);
      expect([key, text()]).toEqual([
        key,
        "one line\n\nHead two\n\nsecond para with a link and other.\n\na task\n\nthird para (a [b] c)",
      ]);
    }
    // ctrl+end alone: the note's last character, as typing's is its end (PNL-D35).
    await h.keys("escape", "ctrl+end");
    expect(rowText(h).slice(v.cur.col).trimEnd()).toBe(")");
    await h.keys("escape", "ctrl+end", "ctrl+shift+up");
    expect(text()).toContain("Head one");
    // alt+shift+end / home as ctrl+shift+end / home, which Windows Terminal keeps for its scrolling.
    for (const [ctrl, alt] of [
      ["ctrl+shift+end", "alt+shift+end"],
      ["ctrl+shift+home", "alt+shift+home"],
    ]) {
      await onRow("para one line");
      await h.keys("alt+right", ctrl!);
      const want = text();
      expect(want).toContain(ctrl === "ctrl+shift+end" ? "a task" : "Head one");
      await h.keys("escape");
      await onRow("para one line");
      await h.keys("alt+right", alt!);
      expect([alt, text()]).toEqual([alt, want]);
      await h.keys("escape");
    }
  });

  test("tab / shift+tab and ctrl+enter do nothing now; links keep ] l / [ l, ctrl+f k t opens one in a tab", async () => {
    const { h, v, ran, onRow, said } = await reading();
    await onRow("para one line");
    const at = { ...v.cur };
    for (const key of ["tab", "shift+tab", "ctrl+enter"]) {
      ran.length = 0;
      await h.keys(key);
      expect([key, ran]).toEqual([key, []]);
      expect(said()).toContain("is not bound");
      expect(v.cur).toEqual(at);
    }
    await h.keys("ctrl+f", "g", "k", "escape");
    expect(ran.at(-1)).toBe("link.next");
    expect(h.app.linking.linkUnderCursor(v)).toBeGreaterThanOrEqual(0);
    const tabs = h.app.tabs.length;
    await h.find("k", "t");
    expect(h.app.tabs.length).toBe(tabs + 1);
  });

  test("ctrl+l l selects the row, then the next too, no longer ticking a task: ctrl+k t does", async () => {
    const { h, v, onRow, ran } = await reading();
    await onRow("a task");
    const row = v.cur.row;
    await h.keys("ctrl+l", "l");
    expect(v.visual).toBe("line");
    expect(h.app.views.selectionText(v)).toContain("a task");
    expect(v.buf.source).toBe(NOTE);
    await h.keys("l");
    expect(v.cur.row).toBe(row + 1);
    await h.keys("escape", "escape", "escape");
    await onRow("a task");
    await h.keys("ctrl+k", "t");
    expect(ran.at(-1)).toBe("task.toggle");
    expect(v.buf.source).toContain("- [x] a task");
  });

  test("ctrl+n makes no note now, ctrl+f p n does; ctrl+r finds and replaces, redo keeps shift+u and ctrl+y; ctrl+h and ctrl+backspace do nothing, ctrl+f r replaces", async () => {
    const { h, ran, said } = await reading();
    ran.length = 0;
    await h.keys("ctrl+n");
    expect(ran).toEqual([]);
    expect(said()).toContain("is not bound");
    await h.find("p", "n");
    expect(ran).toEqual(["panel.find", "file.create"]);
    await h.keys("escape");
    await h.keys("ctrl+r");
    expect(ran.at(-2) ?? ran.at(-1)).toBe("find.replace");
    await h.keys("escape");
    ran.length = 0;
    await h.keys("ctrl+y", "ctrl+y");
    expect(ran).toEqual(["edit.redo", "edit.redo"]);
    ran.length = 0;
    for (const key of ["ctrl+h", "ctrl+backspace"]) {
      await h.keys(key);
      expect(said()).toContain("is not bound");
    }
    expect(ran).toEqual([]);
    await h.find("r");
    expect(ran.slice(0, 2)).toEqual(["panel.find", "find.replace"]);
  });

  test("ctrl+\\ no longer splits: it goes to the matching bracket, as the read view's keys have it (KEY-T6); ctrl+w v splits", async () => {
    const { h, ran, said } = await reading();
    const windows = () => h.app.tab!.views.length;
    await h.keys("ctrl+\\");
    expect(windows()).toBe(1);
    expect(ran).toEqual(["cursor.match_bracket"]);
    expect(said()).not.toContain("is not bound");
    await h.keys("ctrl+w", "v");
    expect(windows()).toBe(2);
  });
});

describe("ctrl+\\ by one rule, reading and typing (PNL-D20), as the guide and the manual say", () => {
  test("reading: the bracket at the cursor, else the one just before it; typing: the one just after the cursor, else just before", async () => {
    const text = "Some words (inside) after.\n";
    const root = makeVault();
    writeFileSync(join(root, "b.md"), text);
    const h = await harness({ root, open: "b.md", width: 100, height: 30 });
    const v = h.app.view!;
    const said = () => h.app.messages.at(-1)?.text ?? "";
    const [open, close] = [text.indexOf("("), text.indexOf(")")];
    // Reading, on "words": no bracket at the cursor or just before it: said, the cursor stays (vim's % went on).
    await h.keys("alt+right");
    expect(offsetOfCell(h.app, v)).toBe(text.indexOf("words"));
    await h.keys("ctrl+\\");
    expect(said()).toBe("no bracket at the cursor to match");
    expect(offsetOfCell(h.app, v)).toBe(text.indexOf("words"));
    // Reading, on "(": to its match; just after ")": the one just before, back to "(".
    while ((offsetOfCell(h.app, v) ?? open) < open) await h.keys("right");
    await h.keys("ctrl+\\");
    expect(offsetOfCell(h.app, v)).toBe(close);
    await h.keys("right", "ctrl+\\");
    expect(offsetOfCell(h.app, v)).toBe(open);
    // Typing (SOURCE view types at once here): before "words", neither side's a bracket.
    await h.keys("i");
    expect(v.insert).toBe(true);
    placeAt(h.app, v, text.indexOf("words"), true);
    await h.keys("ctrl+\\");
    expect(said()).toBe("no bracket at the cursor to match");
    expect(offsetOf(h.app, v)).toBe(text.indexOf("words"));
    // Just before "(": the one after the cursor; just after ")": the one before it.
    placeAt(h.app, v, open, true);
    await h.keys("ctrl+\\");
    expect(offsetOf(h.app, v)).toBe(close);
    placeAt(h.app, v, close + 1, true);
    await h.keys("ctrl+\\");
    expect(offsetOf(h.app, v)).toBe(open);
  });
});

describe("what the read view gains (KEY-D6)", () => {
  test("alt+pagedown / alt+pageup half a page, as ctrl+d / ctrl+u", async () => {
    const root = makeVault();
    writeFileSync(join(root, "long.md"), Array.from({ length: 120 }, (_, i) => `row ${i + 1}\n\n`).join(""));
    const h = await harness({ root, open: "long.md", width: 100, height: 30 });
    const v = h.app.view!;
    await h.keys("alt+pagedown");
    const half = { top: v.top, row: v.cur.row };
    await h.keys("alt+pageup", "alt+pagedown");
    expect({ top: v.top, row: v.cur.row }).toEqual(half);
    await h.keys("alt+pageup");
    expect(v.top).toBe(0);
  });

  test("ctrl+c with nothing selected copies the row; with a selection, the selection, kept", async () => {
    const { h, v, onRow } = await reading();
    await onRow("para one line");
    await h.keys("ctrl+c");
    expect(h.copied.at(-1)).toBe("para one line");
    // The row as drawn, what maps to no character too: a heading's bar, a task's box.
    await h.keys("ctrl+home", "ctrl+c");
    expect(h.copied.at(-1)).toBe("▌ Head one");
    await onRow("a task");
    await h.keys("ctrl+c");
    expect(h.copied.at(-1)).toBe("☐ a task");
    await onRow("para one line");
    await h.keys("alt+right", "shift+ctrl+right", "ctrl+c");
    expect(h.copied.at(-1)).toBe("one line");
    expect(v.sel).toBeTruthy();
  });

  test("f3 / shift+f3 the next and previous match; the code keys, f1, ctrl+shift+o and ctrl+shift+s reach their commands", async () => {
    const { h, v, ran } = await reading();
    await h.keys("ctrl+f", "f", "p", "a", "r", "a", "enter");
    const first = v.cur.row;
    await h.keys("f3");
    expect(v.cur.row).toBeGreaterThan(first);
    await h.keys("shift+f3");
    expect(v.cur.row).toBe(first);
    const cases: [string, string][] = [
      ["f12", "lsp.definition"],
      ["shift+f12", "lsp.references"],
      ["f2", "lsp.rename"],
      ["ctrl+.", "lsp.code_action"],
      ["alt+.", "lsp.code_action"],
      ["alt+shift+f", "lsp.format"],
      ["f8", "problem.next"],
      ["shift+f8", "problem.prev"],
      ["f1", "palette.open"],
      ["ctrl+shift+o", "outline.pick"],
      ["ctrl+shift+s", "file.save_all"],
    ];
    for (const [key, spec] of cases) {
      ran.length = 0;
      await h.keys(key);
      expect([key, ran[0]]).toEqual([key, spec]);
      if (h.app.overlay) await h.keys("escape");
    }
  });
});

describe("the editing view's Normal mode gives the changed keys typing's meanings, until it goes (KEY-T7)", () => {
  test("ctrl+\\ and ctrl+shift+\\ the matching bracket; ctrl+c with nothing selected the line; ctrl+l the line, then the next", async () => {
    const { h, v } = await reading();
    await h.keys("ctrl+k", "k"); // SOURCE view, Normal mode
    expect(v.source).toBe(true);
    const src = v.buf.source;
    await h.keys("ctrl+end", "home");
    while (!h.app.currentLayout(v).lines[v.cur.row]?.spans.some((s) => s.text.includes("third"))) await h.keys("up");
    const open = src.indexOf("(a [b]");
    while (offsetOf(h.app, v) < open) await h.keys("right");
    expect(offsetOf(h.app, v)).toBe(open);
    await h.keys("ctrl+\\");
    expect(offsetOf(h.app, v)).toBe(src.indexOf(")", open));
    await h.keys("ctrl+shift+\\");
    expect(offsetOf(h.app, v)).toBe(open);
    await h.keys("ctrl+c");
    expect(h.copied.at(-1)).toBe("third para (a [b] c)\n");
    expect(h.app.vim.register).toEqual({ text: "third para (a [b] c)\n", linewise: true });
    await h.keys("up", "up", "ctrl+l", "l");
    expect(v.visual).toBe("line");
    await h.keys("l", "c");
    expect(h.copied.at(-1)).toBe("- [ ] a task\n");
  });
});
