import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { makeSandbox, makeVault, harness, rowStarting } from "../../../tui-harness.ts";

// The model harness applies the file-local timeout and sandbox policy.
makeSandbox();

describe("READ in SOURCE view: find and replace (KEY-D17)", () => {
  test("find's toggles: plain text by default, alt+r regex, alt+w whole words; clickable, shown", async () => {
    const root = makeVault();
    writeFileSync(join(root, "f.md"), "a.b axb a.b foo_a.b\n");
    const h = await harness({ root, open: "f.md", width: 100, height: 30 });
    const v = h.app.view!;
    await h.keys("ctrl+f", "f", "a", ".", "b");
    expect(v.find!.matches.length).toBe(3); // a literal dot: not axb
    await h.keys("alt+r");
    expect(v.findOpts!.regex).toBe(true);
    for (let i = 0; i < 100 && v.find?.pending; i++) await Bun.sleep(10);
    expect(v.find!.matches.length).toBe(4); // the dot is any character now
    await h.keys("alt+w");
    for (let i = 0; i < 100 && v.find?.pending; i++) await Bun.sleep(10);
    expect(v.find!.matches.length).toBe(3); // not inside foo_a.b
    h.frame();
    const hot = (id: string) => h.app.geometry!.hot.find((r) => r.id === id)!;
    const regexBtn = hot("findopt:regex:0");
    expect(h.canvas().styles[regexBtn.y]![regexBtn.x + 1]!.fg).toBe(h.app.theme.roles.topbar_button_on.fg!);
    h.app.mouse.handle({ type: "down", x: regexBtn.x + 1, y: regexBtn.y, button: 0 });
    h.app.mouse.handle({ type: "up", x: regexBtn.x + 1, y: regexBtn.y, button: 0 });
    expect(v.findOpts!.regex).toBe(false);
    expect(v.find!.matches.length).toBe(2); // plain, whole words: the two standalone a.b
    await h.keys("enter");
    // A broken regex says so, in the row.
    await h.keys("ctrl+f", "f", "alt+r", "(");
    expect(h.frame()).toContain("not a regex");
    await h.keys("escape");
  });
  test("replace: ctrl+f r, tab into the replace row; enter one, alt+a all as one undo step", async () => {
    const root = makeVault();
    writeFileSync(join(root, "r.md"), "# R\n\ncat dog cat\n\n**cat** here\n");
    const h = await harness({ root, open: "r.md", width: 100, height: 30 });
    const v = h.app.view!;
    const type = (t: string) => h.keys(...[...t]);
    await h.find("r");
    const o = h.app.overlay as { replace?: { focus: boolean; total: number } };
    expect(o.replace!.focus).toBe(false); // nothing to find yet: the find field first
    expect(v.source).toBe(true); // replacing works on the markdown
    await type("cat");
    await h.keys("tab");
    await type("cow");
    expect(o.replace!.total).toBe(3);
    const frame = h.frame();
    expect(frame).toContain("⇄ cow");
    expect(frame).toContain("1/3");
    await h.keys("enter");
    expect(v.buf.source).toBe("# R\n\ncow dog cat\n\n**cat** here\n");
    expect(o.replace!.total).toBe(2);
    await h.keys("alt+a");
    expect(v.buf.source).toBe("# R\n\ncow dog cow\n\n**cow** here\n");
    expect(h.frame()).toContain("replaced 2 matches"); // a floating message; the rows still open
    await h.keys("escape"); // closes the rows, keeps the edits and the search
    expect(h.app.overlay).toBeNull();
    expect(v.find?.query).toBe("cat");
    await h.keys("escape", "ctrl+z");
    expect(v.buf.source).toBe("# R\n\ncow dog cat\n\n**cat** here\n"); // all of them in one step
    // ctrl+r opens the same rows (ctrl+h in them goes to the replace row); the buttons do what the keys do; regex
    // replacements take groups.
    await h.keys("ctrl+r");
    await h.keys("alt+r");
    await type("(c)at");
    await h.keys("ctrl+h");
    await type("$1ub");
    h.frame();
    const all = h.app.geometry!.hot.find((r) => r.id === "findrep:all:0")!;
    h.app.mouse.handle({ type: "down", x: all.x + 1, y: all.y, button: 0 });
    h.app.mouse.handle({ type: "up", x: all.x + 1, y: all.y, button: 0 });
    for (let i = 0; i < 100 && !v.buf.source.includes("cub"); i++) await Bun.sleep(10);
    expect(v.buf.source).toBe("# R\n\ncow dog cub\n\n**cub** here\n");
    await h.keys("escape");
  });
  test(":s, :%s and :'<,'>s from the command line; g, and c asking y n a q; one undo step each", async () => {
    const root = makeVault();
    const note = "one cat cat\n\ntwo cat\n\nthree cat cat\n";
    writeFileSync(join(root, "s.md"), note);
    const h = await harness({ root, open: "s.md", width: 100, height: 30 });
    const v = h.app.view!;
    const ex = (cmd: string) => h.keys(":", ...[...cmd], "enter");
    await h.keys("ctrl+k", "k"); // SOURCE · READ (from RENDER · READ :s stays there: replace.test.ts)
    await ex("s/cat/dog/"); // the cursor's line, its first match
    expect(v.buf.source).toBe("one dog cat\n\ntwo cat\n\nthree cat cat\n");
    expect([v.source, v.insert ?? false]).toEqual([true, false]); // on the markdown, in READ
    await h.keys("ctrl+z");
    await ex("%s/(c)at/\\1ow/"); // the first on each line; \1 a group
    expect(v.buf.source).toBe("one cow cat\n\ntwo cow\n\nthree cow cat\n");
    expect(h.frame()).toContain("3 substitutions on 3 lines");
    await h.keys("ctrl+z");
    expect(v.buf.source).toBe(note);
    await ex("%s/CAT/x/gi");
    expect(v.buf.source).toBe("one x x\n\ntwo x\n\nthree x x\n");
    await h.keys("ctrl+z");
    // c: the find and replace rows ask at each match.
    await ex("%s/cat/X/gc");
    expect(h.frame()).toContain("replace? y n a q");
    await h.keys("y", "n", "y");
    expect(v.buf.source).toBe("one X cat\n\ntwo X\n\nthree cat cat\n");
    await h.keys("a");
    expect(h.app.overlay).toBeNull();
    expect(v.buf.source).toBe("one X cat\n\ntwo X\n\nthree X X\n");
    await h.keys("ctrl+z");
    expect(v.buf.source).toBe(note); // the whole confirm, one step
    await ex("%s/cat/X/c");
    await h.keys("y", "q");
    expect(v.buf.source).toBe("one X cat\n\ntwo cat\n\nthree cat cat\n");
    await h.keys("ctrl+z");
    // '<,'>: typed for you when : is pressed on a selection; only those lines.
    h.app.moveCursor(v, { row: rowStarting(h, "two"), col: 0 });
    await h.keys("ctrl+l", "l", "down", "down", "escape", ":");
    expect(h.app.overlay?.kind === "list" && h.app.overlay.input).toBe("'<,'>");
    await h.keys(...[..."s/cat/Z/g"], "enter");
    expect(v.buf.source).toBe("one cat cat\n\ntwo Z\n\nthree Z Z\n");
    await ex("s/nothing/x/");
    expect(h.frame()).toContain("not found: nothing");
  });
  test("keys are handled in order, one at a time: a fast down then i doesn't interleave", async () => {
    const root = makeVault();
    writeFileSync(join(root, "v.md"), "# Vim\n\nthe quick brown fox\njumps over the lazy dog\n");
    const h = await harness({ root, open: "v.md", width: 100, height: 30 });
    await h.keys("ctrl+k", "k", "down", "down", "alt+right");
    // Both at once, not awaiting the first: as a terminal delivers them typed fast.
    await Promise.all([h.app.input.handleKey("down"), h.app.input.handleKey("i")]);
    await h.keys("shift+z");
    expect(h.app.view!.buf.source).toBe("# Vim\n\nthe quick brown fox\njumpZs over the lazy dog\n");
  });
});
