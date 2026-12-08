import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ListOverlay } from "../../../../src/tui/app/runtime/app.ts";
import { harness, makeSandbox, makeVault } from "../../../tui-harness.ts";

makeSandbox();

// PNL-T6's acceptance: READ's vim keys gone in both views. The rest of it is where the work moved: the replacements in
// cursor.test (the arrows, alt+right with each keyboard, home and end, the note's ends), read-view-keys.test and
// brackets.test (ctrl+\ by typing's rule), selection.test (SELECT for Visual mode), source.test (enter on a link in
// SOURCE · READ) and config.test (a binding of a removed command reported).

/** Every key and sequence READ had from vim, as typed. A prefix's own key is in the list by itself too. */
const GONE: string[][] = [
  ..."h j k l w b e 0 ^ $ { } % / n * # f t ; , s q u v y g z [ ]".split(" ").map((k) => [k]),
  ...["shift+g", "shift+h", "shift+m", "shift+l", "shift+n", "shift+f", "shift+t", "shift+u", "shift+v", "shift+i"].map(
    (k) => [k],
  ),
  ...["shift+a", "shift+k", "ctrl+d", "ctrl+u"].map((k) => [k]),
  ...["g", "d", "f", "i", "r", "t", "w", "x", "y", "shift+i", "shift+t", ";", ","].map((k) => ["g", k]),
  ...["z", "t", "b", "p", "h", "l", "=", "g", "a"].map((k) => ["z", k]),
  ...["[", "a", "c", "d", "f", "l", "o", "s", "t"].flatMap((k) => [
    ["[", k],
    ["]", k === "[" ? "]" : k],
  ]),
  ...["y", "p", "r", "l"].map((k) => ["y", k]),
  ["3", "down"], // a count: down moves one row, as without it
];

const NOTE = [
  "# Title",
  "",
  "First (para) with [a link](notes/alpha.md) and words.",
  "",
  "## Two",
  "",
  "- item one",
  "- item two",
  "",
  "Last paragraph here, a word misspelt: recieve.", // typos: ignore-line
  "",
].join("\n");

async function reading(view: "render" | "source") {
  const root = makeVault();
  writeFileSync(join(root, "r.md"), NOTE);
  const h = await harness({ root, open: "r.md", width: 80, height: 30 });
  if (view === "source") await h.keys("ctrl+k", "k");
  const v = h.app.view!;
  // On the `(` of "First (para)": a bracket for %, a word for w and e, a link after it for ] l and g f.
  const row = h.app.currentLayout(v).lines.findIndex((l) =>
    l.spans
      .map((s) => s.text)
      .join("")
      .includes("First (para)"),
  );
  const col = h.app
    .currentLayout(v)
    .lines[row]!.spans.map((s) => s.text)
    .join("")
    .indexOf("(");
  const state = () => ({
    cur: { ...h.app.view!.cur },
    top: h.app.view!.top,
    source: h.app.view!.buf.source,
    file: h.app.view!.buf.rel,
    sel: h.app.view!.sel,
    visual: h.app.view!.visual,
    insert: h.app.view!.insert ?? false,
    floating: h.app.floating?.kind ?? null,
    overlay: h.app.overlay?.kind ?? null,
    panel: h.app.input.panel.active,
    pending: h.app.pending.length,
    whichKey: h.app.input.whichKey,
    tabs: h.app.tabs.length,
    copied: h.copied.length,
  });
  return { h, v, row, col, state };
}

describe("READ without vim keys (PNL-T6)", () => {
  for (const view of ["render", "source"] as const) {
    test(`in ${view === "render" ? "RENDER" : "SOURCE"} · READ, every vim key does nothing: no move, no edit, no prefix, no count, no mode`, async () => {
      const { h, v, row, col, state } = await reading(view);
      // Back to READ on the `(`, the note as it was: what a step typed or opened let go.
      const reset = async () => {
        for (let i = 0; i < 3 && (h.app.overlay || v.insert || v.sel); i++) await h.keys("escape");
        for (let i = 0; i < 5 && v.buf.source !== NOTE; i++) await h.keys("ctrl+z");
        h.app.moveCursor(v, { row, col });
      };
      const moved: string[] = [];
      for (const keys of GONE) {
        // A key alone leaves what nothing leaves. A sequence's first key does nothing and waits for nothing, so the
        // sequence leaves what its last key alone does (`g i` types as `i` does; a count's `down` moves one row).
        await reset();
        await h.keys(...keys.slice(1));
        const want = JSON.stringify(state());
        await reset();
        await h.keys(...keys);
        if (JSON.stringify(state()) !== want) moved.push(keys.join(" "));
      }
      await reset();
      expect(moved).toEqual([]);
      // Said, a key at a time: nothing waits for the next one.
      await h.keys("j");
      expect(h.app.messages.at(-1)?.text).toBe("j is not bound — type with i, ? lists keys");
    });
  }

  test("i, a, o and shift+o type where vim's do; : and ? stay", async () => {
    const { h, v, row, col } = await reading("source");
    const typed = async (...keys: string[]) => {
      h.app.moveCursor(v, { row, col });
      await h.keys(...keys, "X", "escape");
      const text = v.buf.source;
      await h.keys("ctrl+z");
      expect(v.buf.source).toBe(NOTE);
      return text.split("\n").slice(1, 4);
    };
    expect(await typed("i")).toEqual(["", "First X(para) with [a link](notes/alpha.md) and words.", ""]);
    expect(await typed("a")).toEqual(["", "First (Xpara) with [a link](notes/alpha.md) and words.", ""]);
    expect(await typed("o")).toEqual(["", "First (para) with [a link](notes/alpha.md) and words.", "X"]);
    expect(await typed("shift+o")).toEqual(["", "X", "First (para) with [a link](notes/alpha.md) and words."]);
    await h.keys(":");
    expect(h.app.overlay?.kind).toBe("list");
    await h.keys("escape", "?");
    const help = h.app.overlay as ListOverlay;
    expect([help.kind, help.items.some((i) => i.header && i.label === "Cursor")]).toEqual(["list", true]);
  });

  test("i, then home or end, is shift+i or shift+a: typing's go by the whole line, wrapped or not, in either view", async () => {
    // An indented list item wrapped over several rows; the cursor on its second row.
    const item = `  - ${"word ".repeat(24).trim()}`;
    for (const view of ["render", "source"] as const) {
      for (const [key, want] of [
        ["home", `  X- ${"word ".repeat(24).trim()}`], // before the first non-blank, as shift+i
        ["end", `${item}X`], // after the last character, as shift+a
      ] as const) {
        const root = makeVault();
        writeFileSync(join(root, "w.md"), `${item}\n\nafter\n`);
        const h = await harness({ root, open: "w.md", width: 50, height: 20 });
        if (view === "source") await h.keys("ctrl+k", "k");
        const v = h.app.view!;
        const rows = h.app.currentLayout(v).lines.filter((l) => l.src === 1 && !l.decor).length;
        expect(rows).toBeGreaterThan(2);
        await h.keys("ctrl+home", "down");
        await h.keys("i", key, "X", "escape");
        expect([view, key, v.buf.source.split("\n")[0]]).toEqual([view, key, want]);
      }
    }
  });
});
