import { expect, test } from "bun:test";
import { harness, makeSandbox } from "../../../tui-harness.ts";

makeSandbox();

test("source editor: the gutter its lines' own numbers (KEY-D15); a bar cursor typing, a block in READ", async () => {
  const h = await harness({ config: (c) => (c.ui.line_numbers = true) });
  await h.keys("ctrl+k", "k", "down", "down");
  const v = h.app.view!;
  let c = h.canvas();
  const pane = h.app.geometry!.panes[0]!;
  const layout = h.app.currentLayout(v);
  const row = v.cur.row - 1;
  expect(
    c
      .line(pane.y + row - v.top)
      .slice(pane.x, pane.textX)
      .trim(),
  ).toBe(String(layout.lines[row]!.src));
  expect(c.nativeCursor).toBeNull();
  await h.keys("i");
  c = h.canvas();
  expect(c.nativeCursor).toEqual(h.app.geometry!.cursor!);
  await h.keys("escape");
  expect(h.app.view!.insert).toBe(false);
  expect(h.canvas().nativeCursor).toBeNull();
  // A selection in READ keeps the block: no native cursor (PNL-D34).
  await h.keys("shift+right");
  expect(h.app.view!.sel).not.toBeNull();
  expect(h.canvas().nativeCursor).toBeNull();
  await h.keys("escape");
  expect(h.app.view!.sel).toBeNull();
});

test("the view and the mode stay visible together through escape and selection (KEY-D20)", async () => {
  for (const glyphs of ["nerd", "unicode", "ascii"] as const) {
    const h = await harness({ config: (c) => (c.render.glyphs = glyphs) });
    const divider = glyphs === "ascii" ? "|" : "│";
    const chip = () => h.canvas().line(h.app.height - 1);
    expect(chip()).toContain(` RENDER ${divider} READ `);
    await h.keys("ctrl+k", "k", "i");
    expect(chip()).toContain(` SOURCE ${divider} EDIT `);
    await h.keys("escape");
    expect(chip()).toContain(` SOURCE ${divider} READ `);
    await h.keys("ctrl+l", "l");
    expect(chip()).toContain(` SOURCE ${divider} SELECT `);
    // A selection left in READ is no mode of its own (PNL-D34).
    await h.keys("escape");
    expect(h.app.view!.sel).not.toBeNull();
    expect(chip()).toContain(` SOURCE ${divider} READ `);
    // The lens is RENDER in EDIT (KEY-D17).
    await h.keys("escape", "ctrl+k", "k", "space", "n", "l");
    expect(chip()).toContain(` RENDER ${divider} EDIT `);
  }
});

test("rendering defaults open each kind in SOURCE without disabling READ or the lens", async () => {
  for (const open of ["index.md", "samples/software/halley/reduce.py", "samples/software/halley/targets.yaml"]) {
    const h = await harness({
      open,
      config: (c) => {
        c.render.notes = false;
        c.render.code = false;
        c.render.data = false;
      },
    });
    expect(h.app.view!.source).toBe(true);
    expect(h.app.canRender(h.app.view!.buf)).toBe(true);
    const before = h.app.messages.length;
    await h.app.run("view.mode_read");
    expect(h.app.view!.source).toBe(false);
    h.app.lens.fitMode(h.app.view!, h.app.view!.buf);
    expect(h.app.view!.source).toBe(false);
    await h.app.run("view.mode_lens");
    expect(h.app.view!.live).toBe(true);
    await h.app.run("view.mode_lens"); // in the lens, Lens changes nothing (KEY-D23)
    expect(h.app.view!.live).toBe(true);
    await h.app.run("view.mode_read"); // Render there closes it
    expect(h.app.view!.live).toBe(false);
    expect(h.app.messages.length).toBe(before);
    const c = h.canvas();
    const buttons = h.app.geometry!.hot.filter((b) => b.id.startsWith("mode:0:"));
    expect(buttons.map((b) => c.line(b.y).slice(b.x, b.x + b.w))).toEqual([" R ", " L ", " S "]);
  }
});
