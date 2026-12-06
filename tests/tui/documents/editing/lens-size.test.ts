import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { makeSandbox, makeVault, harness, type Harness } from "../../../tui-harness.ts";

// The model harness applies the file-local timeout and sandbox policy.
makeSandbox();

describe("the lens's modes and size", () => {
  const NOTE = Array.from({ length: 12 }, (_, i) => `Paragraph ${i + 1}.`).join("\n\n") + "\n";
  const lensLabel = (h: Harness) =>
    /(source|editing) · lines? (\d+(?:–\d+)?)/.exec(h.frame())?.slice(1).join(" ") ?? "none";
  test("the rule says editing, in its own colour: the lens types (KEY-D17); escape closes it", async () => {
    const root = makeVault();
    writeFileSync(join(root, "p.md"), NOTE);
    const h = await harness({ root, open: "p.md", width: 80 });
    await h.keys("space", "n", "l");
    expect(h.app.view!.insert).toBe(true);
    expect(lensLabel(h)).toMatch(/^editing /);
    const c = h.canvas();
    const y = c.rows.findIndex((r) => r.join("").includes(" · line"));
    expect(c.styles[y]![c.line(y).indexOf("━")]!.fg).toBe(h.app.theme.roles.lens_edit.fg!);
    await h.keys("escape");
    expect(lensLabel(h)).toBe("none");
  });
  test("grown and shrunk by a block from the palette, the size kept as it moves; reset lets it size itself", async () => {
    const root = makeVault();
    writeFileSync(join(root, "p.md"), NOTE);
    const h = await harness({ root, open: "p.md", width: 80, height: 40 });
    await h.keys("space", "n", "l");
    const first = lensLabel(h);
    await h.app.run("lens.grow");
    expect(lensLabel(h)).not.toBe(first);
    const grown = lensLabel(h).split(" ")[1]!;
    const size = (r: string) => {
      const [a, b] = r.split("–").map(Number);
      return (b ?? a!) - a! + 1;
    };
    await h.app.run("lens.shrink");
    await h.app.run("lens.shrink");
    const shrunk = lensLabel(h).split(" ")[1]!;
    expect(size(shrunk)).toBeLessThan(size(grown));
    // Moved past its end by a jump: the same size, further down.
    await h.app.run("cursor.goto_line 15");
    const moved = lensLabel(h).split(" ")[1]!;
    expect(size(moved)).toBe(size(shrunk));
    expect(moved).not.toBe(shrunk);
    await h.app.run("lens.reset");
    expect(h.app.view!.lensSize).toBeUndefined();
    await h.keys("escape");
    await h.app.run("lens.grow");
    expect(h.app.messages.at(-1)!.text).toContain("isn't open");
  });
  test("a rule divides as a heading does: the lens opens on the part between two rules whole, the innermost (D268)", async () => {
    const root = makeVault();
    // Under a heading that fits too: the part is the innermost. Without a heading: the part, not blocks padded to six
    // rows spilling over the rules (a scratch's entries).
    writeFileSync(join(root, "p.md"), "# T\n\nintro\n\n---\n\nA one\nA two\n\nA three\n\n---\n\nB\n");
    writeFileSync(join(root, "q.md"), "one\n\n---\n\ntwo a\n\ntwo b\n\n---\n\nthree\n\n---\n\nfour\n");
    let h = await harness({ root, open: "p.md", width: 80, height: 40 });
    const lensOn = async (src: number) => {
      const v = h.app.view!;
      h.app.moveCursor(v, { row: h.app.currentLayout(v).lines.findIndex((l) => l.src === src), col: 0 });
      await h.keys("space", "n", "l");
      const label = lensLabel(h);
      await h.keys("escape");
      return label;
    };
    expect(await lensOn(7)).toBe("editing 7–11");
    h = await harness({ root, open: "q.md", width: 80, height: 40 });
    expect(await lensOn(5)).toBe("editing 5–8");
  });
  test("on a CSV, a grown lens takes a record more and slides at that size", async () => {
    const root = makeVault();
    // Records counted, a row each: no counters to make a long one wrap.
    const h = await harness({
      root,
      open: "samples/logs/photometry-2026.csv",
      width: 140,
      height: 40,
      config: (c) => (c.ui.relative_numbers = "off"),
    });
    const v = h.app.view!;
    h.app.moveCursor(v, { row: h.app.currentLayout(v).lines.findIndex((l) => l.src === 10), col: 2 });
    await h.keys("space", "n", "l");
    await h.app.run("lens.grow");
    expect(lensLabel(h)).toBe("editing 8–14");
    await h.app.run("cursor.goto_line 15");
    expect(lensLabel(h)).toBe("editing 9–15");
  });
});
