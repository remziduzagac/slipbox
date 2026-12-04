import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { offsetOf, placeAt, typedSelection } from "../../../../src/tui/documents/editing/editing.ts";
import { typingOwns } from "../../../../src/tui/documents/editing/editing.ts";
import type { Config } from "../../../../src/core/application/config/config.ts";
import { makeSandbox, makeVault, harness } from "../../../tui-harness.ts";
import { parseKeypress } from "@opentui/core";
import { keyName } from "../../../../src/tui/shell/input/keys.ts";

// The model harness applies the file-local timeout and sandbox policy.
makeSandbox();

// The keys typing gains and loses (KEY-T1; KEY-D6, KEY-D7), in the lens and in SOURCE view alike.

const NOTE = [
  "# Title",
  "",
  "first para line one",
  "first para line two",
  "",
  "second (para [x]) here",
  "",
  "last line",
  "",
].join("\n");

type Mode = "source" | "lens";

async function typing(mode: Mode, text = NOTE, name = "t.md", height = 30, others: Record<string, string> = {}) {
  const root = makeVault();
  writeFileSync(join(root, name), text);
  for (const [file, body] of Object.entries(others)) writeFileSync(join(root, file), body);
  const h = await harness({
    root,
    open: name,
    width: 100,
    height,
    config: (c) => {
      if (mode === "lens") c.editor.edit_in = "live";
    },
  });
  const v = h.app.view!;
  await h.keys("g", "g", "i");
  if (mode === "lens") await h.keys("i");
  expect(v.insert).toBe(true);
  expect(mode === "lens" ? v.live : v.source).toBe(true);
  const at = () => offsetOf(h.app, v);
  const to = (where: number | string) => {
    v.sel = null;
    placeAt(h.app, v, typeof where === "number" ? where : v.buf.source.indexOf(where), true);
  };
  const selected = () => {
    const r = typedSelection(h.app, v);
    return r ? v.buf.source.slice(r[0], r[1]) : null;
  };
  // The commands run, without running those that would end the test's app.
  const ran: string[] = [];
  const run = h.app.run.bind(h.app);
  h.app.run = async (spec: string) => {
    ran.push(spec);
    if (spec === "app.quit") return;
    return run(spec);
  };
  return { h, v, at, to, selected, ran, src: () => v.buf.source };
}

describe("which keys typing owns (KEY-D7)", () => {
  test("text, the moves and typing's own chords are typing's; other chords and the function keys go on", () => {
    for (const kb of ["mac", "pc"] as const) testOwns(kb);
  });
});

/** Typing's keys, alike on either keyboard: only `ctrl+a` and its `shift` pair differ (KEY-D12). */
function testOwns(kb: "mac" | "pc"): void {
  for (const k of ["a", "shift+a", "space", "enter", "tab", "backspace", "delete", "escape", "shift+enter"])
    expect([kb, k, typingOwns(k, kb)]).toEqual([kb, k, true]);
  for (const k of [
    "ctrl+left",
    "ctrl+shift+right",
    "alt+shift+up",
    "alt+pagedown",
    "ctrl+l",
    "ctrl+d",
    "alt+delete",
    "ctrl+enter",
    "ctrl+]",
    "ctrl+\\",
    "ctrl+shift+\\",
    "ctrl+n",
    "alt+/",
    "alt+o",
  ])
    expect([kb, k, typingOwns(k, kb)]).toEqual([kb, k, true]);
  for (const k of [
    "ctrl+w",
    "ctrl+t",
    "ctrl+p",
    "ctrl+k",
    "ctrl+f",
    "ctrl+r",
    "ctrl+g",
    "ctrl+q",
    "ctrl+shift+f",
    "ctrl+tab",
    "alt+1",
    "alt+z",
    "f1",
    "f3",
    "shift+f3",
    "f12",
    "ctrl+.",
  ])
    expect([kb, k, typingOwns(k, kb)]).toEqual([kb, k, false]);
}

for (const mode of ["source", "lens"] as const) {
  describe(`typing's keys in ${mode === "lens" ? "the lens" : "SOURCE view"} (KEY-D6)`, () => {
    test("ctrl+left / ctrl+right the line's ends; ctrl+up / ctrl+down the note's; alt+up / alt+down by paragraph", async () => {
      const { h, at, to, src, v } = await typing(mode);
      to("para line one");
      await h.keys("ctrl+left");
      expect(at()).toBe(src().indexOf("first para line one"));
      await h.keys("ctrl+right");
      expect(at()).toBe(src().indexOf("\nfirst para line two"));
      await h.keys("ctrl+down");
      expect(at()).toBe(src().length - 1); // the last line's end
      await h.keys("ctrl+up");
      expect(at()).toBe(0);
      to("line two");
      await h.keys("alt+down");
      expect(at()).toBe(src().indexOf("\n\nsecond") + 1); // the blank line after the paragraph
      await h.keys("alt+down");
      expect(at()).toBe(src().indexOf("\n\nlast") + 1);
      await h.keys("alt+up", "alt+up");
      expect(at()).toBe(src().indexOf("\n\nfirst") + 1);
      expect(v.insert).toBe(true);
    });

    test("shift with them selects as far as they move; alt+shift+left / alt+shift+right by word", async () => {
      const { h, to, selected } = await typing(mode);
      to("para line one");
      await h.keys("ctrl+shift+right");
      expect(selected()).toBe("para line one");
      to("para line one");
      await h.keys("ctrl+shift+left");
      expect(selected()).toBe("first ");
      to("line one");
      await h.keys("alt+shift+right");
      expect(selected()).toBe("line");
      await h.keys("alt+shift+left", "alt+shift+left");
      expect(selected()).toBe("para ");
      to("line two");
      await h.keys("alt+shift+down");
      expect(selected()).toBe("line two\n");
      to("second");
      await h.keys("ctrl+shift+down");
      expect(selected()).toBe("second (para [x]) here\n\nlast line");
      to("# Title\n");
      await h.keys("right", "ctrl+shift+up");
      expect(selected()).toBe("#");
      // alt+shift+home / end as ctrl+shift+home / end, which Windows Terminal keeps for its scrolling.
      for (const [ctrl, alt] of [
        ["ctrl+shift+end", "alt+shift+end"],
        ["ctrl+shift+home", "alt+shift+home"],
      ]) {
        to("para [x]");
        await h.keys(ctrl!);
        const want = selected();
        expect(want?.length).toBeGreaterThan(10);
        to("para [x]");
        await h.keys(alt!);
        expect([alt, selected()]).toEqual([alt, want]);
      }
    });

    test("alt+pagedown / alt+pageup half a page; ctrl+\\ and ctrl+shift+\\ the matching bracket, back and forth", async () => {
      const lines = Array.from({ length: 80 }, (_, i) => `line ${i + 1}`);
      const { h, at, to, src, v } = await typing(mode, `${lines.join("\n")}\n`, "long.md", 20);
      const row = () => v.cur.row;
      const before = row();
      await h.keys("alt+pagedown");
      expect(row()).toBeGreaterThan(before);
      const half = row() - before;
      expect(half).toBeLessThan(v.height - 2); // not a whole page
      await h.keys("alt+pageup");
      expect(row()).toBe(before);
      await h.keys("ctrl+end");
      for (const k of "(a [b] c)") await h.keys(k === " " ? "space" : k);
      const open = src().lastIndexOf("(");
      to(open);
      await h.keys("ctrl+\\");
      expect(at()).toBe(src().lastIndexOf(")"));
      await h.keys("ctrl+shift+\\");
      expect(at()).toBe(open);
      to(src().lastIndexOf("]") + 1); // just after a bracket: the one before the cursor
      await h.keys("ctrl+\\");
      expect(at()).toBe(src().lastIndexOf("["));
    });

    test("two escapes arriving together, a quick double press without the keyboard protocol, stop typing as one does", async () => {
      // What such a terminal sends: both in one read, `ESC ESC`, named as slipbox names it there.
      const k = parseKeypress("\x1b\x1b", { useKittyKeyboard: false });
      const twice = keyName(k!, false);
      const a = await typing(mode);
      const b = await typing(mode);
      for (const t of [a, b]) await t.h.keys("x", "y");
      await a.h.keys(twice);
      await b.h.keys("escape");
      expect(a.v.insert).toBe(false);
      expect([a.v.cur, a.v.source, a.v.live, a.src()]).toEqual([b.v.cur, b.v.source, b.v.live, b.src()]);
    });

    test("ctrl+l selects the line, its break too; again, the next line too", async () => {
      const { h, to, selected } = await typing(mode);
      to("para line one");
      await h.keys("ctrl+l");
      expect(selected()).toBe("first para line one\n");
      await h.keys("ctrl+l");
      expect(selected()).toBe("first para line one\nfirst para line two\n");
    });

    test("ctrl+l on a selection ending at a line's start takes the lines it covers, not the one it ends at", async () => {
      const { h, v, to, selected, src } = await typing(mode);
      to("line one");
      h.app.views.select(v, { ...v.cur }, false);
      placeAt(h.app, v, src().indexOf("first para line two"), true);
      expect(selected()).toBe("line one\n");
      await h.keys("ctrl+l");
      expect(selected()).toBe("first para line one\n");
    });

    test("alt+o grows the selection by the text's structure from the cursor's word; alt+i shrinks it back", async () => {
      const { h, to, selected, v } = await typing(mode);
      to("ne one");
      await h.keys("alt+o");
      expect(selected()).toBe("line");
      await h.keys("alt+o");
      expect(selected()).toBe("first para line one\nfirst para line two");
      await h.keys("alt+i");
      expect(selected()).toBe("line");
      await h.keys("alt+i");
      expect(selected()).toBeNull();
      expect(v.insert).toBe(true);
      expect(v.visual).toBeFalsy();
    });

    test("ctrl+d and ctrl+delete delete to the line's end, ctrl+backspace to its start, alt+delete the word after; ctrl+w and ctrl+backspace no longer the word before: alt+backspace", async () => {
      const { h, to, src } = await typing(mode);
      to("para line one");
      await h.keys("ctrl+d");
      expect(src()).toContain("\nfirst \nfirst para line two");
      await h.keys("ctrl+d"); // at its end: the next line joined
      expect(src()).toContain("\nfirst first para line two\n");
      to("para line two");
      await h.keys("ctrl+delete");
      expect(src()).toContain("\nfirst first \n");
      to("(para");
      await h.keys("alt+delete"); // a run of marks is a word, as alt+backspace has it
      expect(src()).toContain("second para [x]) here");
      await h.keys("alt+delete");
      expect(src()).toContain("second  [x]) here");
      to(" here");
      await h.keys("alt+backspace");
      expect(src()).toContain("second  [x here");
      to("last line");
      await h.keys("right", "right", "right", "right", "ctrl+backspace");
      expect(src()).toContain("\n line\n");
      const was = src();
      await h.keys("ctrl+w"); // the window keys now: nothing typed or deleted
      expect(h.app.pending).toEqual(["ctrl+w"]);
      await h.keys("escape");
      expect(src()).toBe(was);
    });

    test("ctrl+enter / ctrl+shift+enter open a line below and above, the indent kept", async () => {
      const { h, to, src, at } = await typing(mode, "# T\n\n- one\n  two\n");
      to("two");
      await h.keys("ctrl+enter", "x");
      expect(src()).toBe("# T\n\n- one\n  two\n  x\n");
      to("one");
      await h.keys("ctrl+shift+enter", "y");
      expect(src()).toBe("# T\n\ny\n- one\n  two\n  x\n");
      expect(at()).toBe(src().indexOf("y") + 1);
    });

    test("ctrl+enter on an empty list item opens an item below it, the empty one kept, as o does", async () => {
      const { h, to, src } = await typing(mode, "# T\n\n- one\n- \n");
      to(src().indexOf("- \n") + 2);
      await h.keys("ctrl+enter", "x");
      expect(src()).toBe("# T\n\n- one\n- \n- x\n");
      await h.keys("escape");
      to(src().indexOf("- \n") + 2);
      await h.keys("o", "y");
      expect(src()).toBe("# T\n\n- one\n- \n- y\n- x\n");
    });

    test("tab / shift+tab and ctrl+] indent the selected lines, ctrl+/ comments them, the selection kept; ctrl+] alone the line", async () => {
      const { h, to, selected, src } = await typing(mode, "# T\n\none\ntwo\nthree\n");
      to("one");
      await h.keys("shift+down", "shift+down");
      expect(selected()).toBe("one\ntwo\n");
      await h.keys("tab");
      expect(src()).toBe("# T\n\n  one\n  two\nthree\n");
      expect(selected()).toBe("  one\n  two\n");
      await h.keys("ctrl+]");
      expect(src()).toBe("# T\n\n    one\n    two\nthree\n");
      await h.keys("shift+tab", "shift+tab");
      expect(src()).toBe("# T\n\none\ntwo\nthree\n");
      expect(selected()).toBe("one\ntwo\n");
      await h.keys("ctrl+/");
      expect(src()).toBe("# T\n\n<!-- one -->\n<!-- two -->\nthree\n");
      await h.keys("ctrl+/");
      expect(src()).toBe("# T\n\none\ntwo\nthree\n");
      expect(selected()).toBe("one\ntwo\n");
      await h.keys("right"); // let it go
      to("three");
      await h.keys("ctrl+]");
      expect(src()).toBe("# T\n\none\ntwo\n  three\n");
    });

    test("ctrl+c and ctrl+x with nothing selected copy and cut the line, typing going on; ctrl+v puts it above the cursor's line", async () => {
      const { h, to, src, v } = await typing(mode, "# T\n\none\ntwo\nthree\n");
      to("two");
      await h.keys("ctrl+c");
      expect(v.insert).toBe(true); // ctrl+c no longer leaves typing (escape does)
      expect(h.copied.at(-1)).toBe("two\n");
      to("three");
      await h.keys("ctrl+v");
      expect(src()).toBe("# T\n\none\ntwo\ntwo\nthree\n");
      to("one");
      await h.keys("ctrl+x");
      expect(src()).toBe("# T\n\ntwo\ntwo\nthree\n");
      expect(h.copied.at(-1)).toBe("one\n");
      expect(v.insert).toBe(true);
    });

    test("ctrl+x on the last line leaves the cursor on the line before, at its column, typing going on there", async () => {
      const { h, to, src } = await typing(mode, "# T\n\none\ntwo\n");
      to("wo");
      await h.keys("ctrl+x", "x");
      expect(src()).toBe("# T\n\noxne\n");
    });

    test("ctrl+f finds, ctrl+r finds and replaces, f3 / shift+f3 the next and previous match, typing going on", async () => {
      const { h, ran, at, src, v } = await typing(mode);
      await h.keys("ctrl+f");
      expect(h.app.overlay?.kind).toBe("prompt");
      for (const k of "para") await h.keys(k);
      await h.keys("enter");
      expect(v.insert).toBe(true);
      const first = src().indexOf("para");
      expect(at()).toBe(first);
      await h.keys("f3");
      expect(at()).toBe(src().indexOf("para", first + 1));
      await h.keys("shift+f3");
      expect(at()).toBe(first);
      await h.keys("ctrl+r");
      expect(h.app.overlay?.kind).toBe("prompt");
      expect(h.app.overlay && "replace" in h.app.overlay && h.app.overlay.replace).toBeTruthy();
      expect(ran.slice(0, 4)).toEqual(["find.open", "find.next", "find.prev", "find.replace"]);
      expect(src()).toBe(NOTE); // nothing typed
    });

    test("ctrl+n and alt+/ open the open files' words where no list opens by itself, and step through it, round from the last; ctrl+p is the switcher's", async () => {
      const { h, v, ran } = await typing(mode, "# T\n\nalpha alps alto\n\n");
      await h.keys("ctrl+end", "a", "l", "ctrl+n");
      const c = () => h.app.completion;
      expect(c()?.shown.map((i) => i.label)).toEqual(["alpha", "alps", "alto"]);
      expect(c()?.selected).toBe(0);
      await h.keys("ctrl+n");
      expect(c()?.selected).toBe(1);
      await h.keys("alt+/", "alt+/");
      expect(c()?.selected).toBe(0); // round
      await h.keys("up");
      expect(c()?.selected).toBe(2);
      await h.keys("enter");
      expect(v.buf.source).toContain("\nalto");
      await h.keys("space", "a", "alt+/");
      expect(c()?.shown.length).toBe(3);
      await h.keys("ctrl+p");
      expect(ran).toContain("switcher.open");
      expect(h.app.overlay).toBeTruthy();
    });

    test("ctrl+n in a link's target opens its list, closed or not opened yet", async () => {
      const { h } = await typing(mode, "# T\n\nsee \n", "t.md", 30, { "other.md": "# Other\n" });
      await h.keys("ctrl+end", "up");
      for (const k of "[[ot") await h.keys(k); // other.md's start typed // typos: ignore-line
      expect(h.app.completion?.links).toBe("wiki");
      h.app.completion = null; // closed
      await h.keys("ctrl+n");
      const c = h.app.completion as { links?: string } | null;
      expect(c?.links).toBe("wiki");
    });
  });
}

describe("keys typing doesn't own go on to the keymaps (KEY-D7)", () => {
  test("ctrl+w h while typing focuses the window to the left; typing in the one left ends, nothing typed", async () => {
    const root = makeVault();
    writeFileSync(join(root, "t.md"), NOTE);
    const h = await harness({ root, open: "t.md", width: 120, height: 30 });
    await h.keys("ctrl+w", "v"); // two windows side by side, the new one focused
    const right = h.app.view!;
    await h.keys("g", "g", "i");
    expect(right.insert).toBe(true);
    await h.keys("ctrl+w");
    expect(h.app.pending).toEqual(["ctrl+w"]); // a sequence begun while typing: its next key is the sequence's
    await h.keys("h");
    expect(h.app.view).not.toBe(right);
    expect(right.insert).toBe(false);
    expect(right.buf.source).toBe(NOTE);
  });

  test("ctrl+t n while typing goes to the next tab; ctrl+k switches the view, SOURCE to rendered and the lens to SOURCE", async () => {
    const { h, v } = await typing("source");
    await h.keys("escape", "ctrl+t", "c"); // a second tab, focused
    const second = h.app.view!;
    await h.keys("i");
    expect(second.insert).toBe(true);
    await h.keys("ctrl+t", "n");
    expect(h.app.view).toBe(v);
    expect(second.insert).toBe(false);
    await h.keys("i");
    expect(v.insert && v.source).toBe(true);
    await h.keys("ctrl+k");
    expect(v.source).toBe(false);
    expect(v.buf.source).toBe(NOTE);
    const lens = await typing("lens");
    await lens.h.keys("ctrl+k");
    expect(lens.v.source).toBe(true);
    expect(lens.v.live).toBe(false);
  });

  test("chords typing doesn't use reach their commands, nothing typed: the F-keys, ctrl+q, ctrl+shift+f, ctrl+tab, alt+1, ctrl+p, ctrl+g, alt+z, the code keys", async () => {
    const { h, v, ran } = await typing("source");
    const cases: [string, string][] = [
      ["ctrl+q", "app.quit"],
      ["ctrl+shift+f", "find.vault"],
      ["ctrl+tab", "tab.next"],
      ["alt+1", "tab.goto 1"],
      ["ctrl+p", "switcher.open"],
      ["ctrl+shift+p", "palette.open"],
      ["f1", "palette.open"],
      ["ctrl+shift+o", "outline.pick"],
      ["ctrl+g", "cursor.goto_line"],
      ["alt+z", "ui.wrap"],
      ["f12", "lsp.definition"],
      ["shift+f12", "lsp.references"],
      ["f2", "lsp.rename"],
      ["ctrl+.", "lsp.code_action"],
      ["alt+.", "lsp.code_action"],
      ["alt+shift+f", "lsp.format"],
      ["f8", "problem.next"],
      ["shift+f8", "problem.prev"],
      ["ctrl+o", "history.back"],
    ];
    for (const [key, spec] of cases) {
      ran.length = 0;
      await h.keys(key);
      expect([key, ran[0]]).toEqual([key, spec]);
      if (h.app.overlay) await h.keys("escape");
      if (!v.insert) await h.keys("i");
    }
    expect(v.buf.source).toBe(NOTE);
  });

  test("ctrl+s and ctrl+shift+s save while typing, and typing goes on", async () => {
    const { h, v, ran } = await typing("source");
    await h.keys("x", "ctrl+s");
    expect(v.buf.dirty).toBe(false);
    expect(v.insert).toBe(true);
    await h.keys("y", "ctrl+shift+s");
    expect(ran).toContain("file.save_all");
    expect(v.buf.dirty).toBe(false);
    expect(v.insert).toBe(true);
    expect(v.buf.source).toBe(`xy${NOTE}`);
  });

  test("ctrl+w > while typing widens the window once; no resize mode is left on, so > types", async () => {
    const root = makeVault();
    writeFileSync(join(root, "t.md"), NOTE);
    const h = await harness({ root, open: "t.md", width: 120, height: 30 });
    await h.keys("ctrl+w", "v", "g", "g", "i", "ctrl+w", ">");
    expect(h.app.panels.resizeMode).toBe(false);
    await h.keys(">");
    expect(h.app.view!.buf.source).toBe(`>${NOTE}`);
  });

  // What a key passed on did to typing is settled once it has acted, wherever it acted from.
  test("a key passed on that moves the cursor closes the popup: enter after it is a line break, nothing accepted", async () => {
    const { h, src } = await typing("source", "# T\n\nalpha alps alto\n\n");
    await h.keys("ctrl+f");
    for (const k of "alps") await h.keys(k);
    await h.keys("enter", "ctrl+end", "a", "l", "ctrl+n");
    expect(h.app.completion?.shown.length).toBe(3);
    await h.keys("f3"); // back to alps
    expect(h.app.completion).toBeNull();
    await h.keys("enter");
    expect(src()).toBe("# T\n\nalpha \nalps alto\nal\n");
  });

  test("a jump through a prompt (find's enter) starts the insert again where it lands: ctrl+u stops there", async () => {
    const { h, src, to } = await typing("source");
    to("(para");
    await h.keys("right", "left", "z", "z"); // typed after `second `
    await h.keys("ctrl+f");
    for (const k of "here") await h.keys(k);
    await h.keys("enter", "ctrl+u");
    expect(src()).toBe(NOTE.replace("second (para [x]) here", "here"));
  });

  test("ctrl+w q while typing closes the window, and typing in it ends with its change", async () => {
    const root = makeVault();
    writeFileSync(join(root, "t.md"), NOTE);
    const h = await harness({ root, open: "t.md", width: 120, height: 30 });
    await h.keys("ctrl+w", "v");
    const right = h.app.view!;
    await h.keys("g", "g", "i", "x", "ctrl+w", "q");
    expect(h.app.allViews()).not.toContain(right);
    expect(right.insert).toBe(false);
    expect(h.app.vim.inInsert).toBe(false);
    expect(h.app.vim.lastChange).toEqual(["i", "x", "escape"]);
  });

  test("a command run from the palette that takes the focus away ends typing in the window left, and its change", async () => {
    const root = makeVault();
    writeFileSync(join(root, "t.md"), NOTE);
    const h = await harness({ root, open: "t.md", width: 120, height: 30 });
    const left = h.app.view!;
    await h.keys("g", "g", "i", "x", "f1");
    for (const k of "split side") await h.keys(k === " " ? "space" : k);
    await h.keys("enter");
    expect(h.app.view).not.toBe(left);
    expect(left.insert).toBe(false);
    expect(h.app.vim.inInsert).toBe(false);
    expect(h.app.vim.lastChange).toEqual(["i", "x", "escape"]);
  });

  test("a binding run once its pause passes (a key both a command and a prefix) that takes the focus ends typing there", async () => {
    const root = makeVault();
    writeFileSync(join(root, "t.md"), NOTE);
    const h = await harness({
      root,
      open: "t.md",
      width: 120,
      height: 30,
      config: (c) => (
        (c.input.which_key_delay_ms = 40), (c.keys = { "ctrl+t": "window.split_side" } as Config["keys"])
      ),
    });
    const left = h.app.view!;
    await h.keys("g", "g", "i", "ctrl+t");
    expect(h.app.pending).toEqual(["ctrl+t"]);
    await Bun.sleep(120);
    expect(h.app.view).not.toBe(left);
    expect(left.insert).toBe(false);
  });

  test("`.` after typing a key passed on ended repeats the typing and ends it, as esc would have", async () => {
    const root = makeVault();
    writeFileSync(join(root, "t.md"), NOTE);
    const h = await harness({ root, open: "t.md", width: 120, height: 30 });
    await h.keys("ctrl+w", "v");
    const right = h.app.view!;
    await h.keys("g", "g", "i", "a", "b", "c", "ctrl+w", "h");
    const left = h.app.view!;
    expect(left).not.toBe(right);
    h.app.lens.setViewMode(left, "source"); // `.` is SOURCE view's
    await h.keys("g", "g", ".");
    expect(left.insert).toBeFalsy();
    expect(h.app.vim.inInsert).toBe(false);
    expect(left.buf.source).toBe(`abcabc${NOTE}`);
  });
});
