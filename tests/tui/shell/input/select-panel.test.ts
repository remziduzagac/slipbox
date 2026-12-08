// `ctrl+l`, SELECT (PNL-T3, design.md § `ctrl+l`: SELECT): its tree reaching its commands, from the data, in both views
// and modes; moves extending; a count; the text objects; copies leaving; the editing entries carrying a selection made
// in READ into EDIT; `t` staying open after a mark; the keys it frees.

import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { SELECT_PANEL } from "../../../../src/core/application/commands/panels.ts";
import { type Harness, harness, makeSandbox, makeVault } from "../../../tui-harness.ts";

makeSandbox();

const LONG =
  "alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon";
const NOTE = [
  "# N",
  "",
  "one two (three four) five",
  "second line here",
  "third line here",
  "fourth line here",
  "fifth line here",
  "sixth line here",
  "",
  LONG,
  "",
  "*marked* word",
  "",
].join("\n");

/** `n.md` open, READ: in SOURCE view (its rows its lines), or rendered, where typing opens the lens; typing when
 *  asked. */
async function note(source = true, typing = false, text = NOTE, file = "n.md"): Promise<Harness> {
  const root = makeVault();
  writeFileSync(join(root, file), text);
  const h = await harness({
    root,
    open: file,
    width: 120,
    height: 30,
    config: (c) => {
      c.render.notes = !source;
      if (!source) c.editor.edit_in = "live";
    },
  });
  if (typing) await h.keys("i");
  return h;
}

/** The commands `app.run` is asked for, none of them run: the panels' own aside, which open them. */
function recording(h: Harness): string[] {
  const ran: string[] = [];
  const run = h.app.run.bind(h.app);
  h.app.run = async (spec: string) => {
    if (spec.startsWith("panel.")) return run(spec);
    ran.push(spec);
  };
  return ran;
}

/** The cursor onto `text`'s first character, in the source line holding it (SOURCE view or typing). */
function onText(h: Harness, text: string): void {
  const v = h.app.view!;
  const rows = h.app.currentLayout(v).lines;
  for (let row = 0; row < rows.length; row++) {
    const at = rows[row]!.spans.map((s) => s.text)
      .join("")
      .indexOf(text);
    if (at >= 0) return h.app.moveCursor(v, { row, col: at });
  }
  throw new Error(`no ${text} on the screen`);
}

const selected = (h: Harness) => h.app.views.selectionText(h.app.view!);
const panelId = (h: Harness) => h.app.input.panel.def?.id ?? null;

/** design.md § `ctrl+l`'s tree written out, each entry's path and its command. */
const OBJECTS = ["w", '"', "'", "`", "(", "[", "{", "<", "p", "h", "l", "k", "o", "f", "c", "a"];
const TREE: [string, string][] = [
  ...`
  l = visual.select_line · a = edit.select_all · g = visual.grow · shift+g = visual.shrink · s = visual.swap
  c = copy.selection · x = edit.cut · v = edit.paste · d = edit.delete
  m n = select.add_next · m shift+n = select.add_previous · m j = select.skip_match · m u = select.remove_cursor
  m up = select.add_above · m down = select.add_below · m r = select.row_ends · m * = select.every_match
  m f = select.search_matches
  y p = copy.path · y r = copy.ref · y k = copy.link · y e = problem.copy · y w = git.web_copy · y c = cell.copy
  y v p = picture.copy_path · y v c = picture.copy_caption · y v i = picture.copy_image · y s = scratch.copy
  y shift+s = scratch.copy_entry · y a = context.copy · y n = app.release_notes
  t j = edit.join · t u = edit.toggle_case · t w = edit.reflow · t shift+w = edit.unwrap · t b = edit.surround_change
  t shift+b = edit.surround_delete · t alt+up = edit.move_line_up · t alt+down = edit.move_line_down · t ! = shell.filter
`
    .split(/·|\n/)
    .map((e) => e.trim())
    .filter(Boolean)
    .map((e) => e.split(" = ") as [string, string]),
  ...OBJECTS.flatMap((ch): [string, string][] => [
    [`i ${ch}`, `select.inside ${ch}`],
    [`o ${ch}`, `select.around ${ch}`],
  ]),
];

describe("its tree, from the data", () => {
  test("the data is the design's tree: each entry, its command, none more", () => {
    const entries = SELECT_PANEL.rows.filter((r) => r.run).map((r) => [r.path, r.run!]);
    expect(entries.sort()).toEqual([...TREE].sort());
  });

  for (const [what, source, typing] of [
    ["SOURCE, READ", true, false],
    ["RENDER, READ", false, false],
    ["SOURCE, EDIT", true, true],
    ["RENDER, EDIT (the lens)", false, true],
  ] as const)
    test(`every entry runs its command: ${what}`, async () => {
      const h = await note(source, typing);
      const v = h.app.view!;
      expect([!!v.source, !!v.live, !!v.insert]).toEqual([source, !source && typing, typing]);
      const ran = recording(h);
      const entries = SELECT_PANEL.rows.filter((r) => r.run);
      expect(entries.length).toBe(TREE.length);
      for (const row of entries) {
        ran.length = 0;
        await h.keys("ctrl+l", ...row.path.split(" "));
        expect([row.path, ran]).toEqual([row.path, [row.run!]]);
        // It stays, but after an entry that leaves (a copy, a cut, a paste, a delete).
        expect([row.path, panelId(h)]).toEqual([row.path, row.leaves ? null : "select"]);
        if (panelId(h)) await h.keys("escape");
        // Back to the mode it started in: an editing entry from READ went into EDIT first (PNL-D21).
        if (!typing && v.insert) await h.keys("escape");
        if (typing && !v.insert) await h.keys("i");
        expect([row.path, !!v.insert]).toEqual([row.path, typing]);
      }
    });

  test("ctrl+l opens it, selecting nothing new; the copies' space chords are free (PNL-D19)", async () => {
    const h = await note();
    await h.keys("ctrl+l");
    expect([panelId(h), h.app.view!.sel]).toEqual(["select", null]);
    await h.keys("escape");
    for (const key of ["space g y", "space s y", "space s e", "space s c"])
      expect([key, h.app.keymap.lookup(key)]).toEqual([key, undefined]);
    expect(h.app.keymap.keysFor("git.web_copy")).toEqual([]);
    expect(h.app.keymap.keysFor("context.copy")).toEqual([]);
  });
});

describe("selecting", () => {
  test("a move extends the selection from where the cursor was; shift with it too; a letter is the panel's", async () => {
    const h = await note();
    const v = h.app.view!;
    onText(h, "second");
    const at = { ...v.cur };
    await h.keys("ctrl+l", "down", "down", "right");
    expect([v.sel?.anchor, v.cur]).toEqual([at, { row: at.row + 2, col: 1 }]);
    await h.keys("shift+down", "end");
    expect([v.sel?.anchor, v.cur.row]).toEqual([at, at.row + 3]);
    expect(selected(h)).toBe("second line here\nthird line here\nfourth line here\nfifth line here");
    await h.keys("j"); // not a move here: the panel's line
    expect(h.app.messages.at(-1)?.text).toBe("select panel open: escape leaves");
    expect(panelId(h)).toBe("select");
  });

  test("a count before a move repeats it, while typing too", async () => {
    for (const typing of [false, true]) {
      const h = await note(true, typing);
      onText(h, "second");
      const row = h.app.view!.cur.row;
      await h.keys("ctrl+l", "3", "down");
      expect([typing, h.app.view!.cur.row, h.app.input.panel.count]).toEqual([typing, row + 3, ""]);
    }
  });

  test("a paste while it's open pastes over the selection, then leaves, typing", async () => {
    const h = await note();
    onText(h, "second");
    await h.keys("ctrl+l", "right", "right");
    await h.app.input.paste("ZZ");
    const v = h.app.view!;
    expect([v.buf.source.includes("\nZZond line here\n"), panelId(h), !!v.insert]).toEqual([true, null, true]);
  });

  test("while typing, as typing selects: from the cursor, its ends between characters; by words with alt", async () => {
    const h = await note(true, true);
    onText(h, "second");
    await h.keys("ctrl+l", "right", "right", "right");
    expect(selected(h)).toBe("sec");
    await h.keys("alt+right");
    expect(selected(h)).toBe("second");
    await h.keys("escape"); // out of the panel: the selection kept, still typing
    expect([selected(h), h.app.view!.insert]).toEqual(["second", true]);
    await h.keys("X");
    expect(h.app.view!.buf.source).toContain("\nX line here\n");
  });

  test("ctrl+l 5 l selects five rows; ctrl+l again is l", async () => {
    const h = await note();
    onText(h, "second");
    await h.keys("ctrl+l", "5", "l");
    expect(selected(h).split("\n").filter(Boolean)).toEqual([
      "second line here",
      "third line here",
      "fourth line here",
      "fifth line here",
      "sixth line here",
    ]);
    await h.keys("escape", "escape");
    onText(h, "second");
    await h.keys("ctrl+l", "ctrl+l", "ctrl+l");
    expect(selected(h).split("\n").filter(Boolean)).toEqual(["second line here", "third line here"]);
  });

  test("escape's two steps: out of the panel, the selection kept; then it goes", async () => {
    const h = await note(true, true);
    onText(h, "second");
    await h.keys("ctrl+l", "l");
    expect(selected(h)).toBe("second line here\n");
    await h.keys("escape");
    expect([panelId(h), selected(h), h.app.view!.insert]).toEqual([null, "second line here\n", true]);
    await h.keys("escape");
    expect([h.app.view!.sel, h.app.view!.insert]).toEqual([null, true]);
  });

  test("s swaps the ends while typing too, the selection kept", async () => {
    const h = await note(true, true);
    const v = h.app.view!;
    onText(h, "line here");
    const at = { ...v.cur };
    await h.keys("ctrl+l", "right", "right", "right", "s");
    expect([selected(h), v.cur]).toEqual(["lin", at]);
    await h.keys("shift+left"); // from the other end now: the selection grows at its start
    expect(selected(h)).toBe(" lin");
  });

  test("after an edit from READ, the first escape keeps the selection, in READ; the second lets it go", async () => {
    for (const source of [true, false]) {
      const h = await note(source);
      const v = h.app.view!;
      const rows = h.app.currentLayout(v).lines;
      const row = rows.findIndex((l) =>
        l.spans
          .map((s) => s.text)
          .join("")
          .includes("marked"),
      );
      h.app.moveCursor(v, {
        row,
        col:
          rows[row]!.spans.map((s) => s.text)
            .join("")
            .indexOf(" word") + 1,
      });
      await h.keys("ctrl+l", "i", "w", "t", "u");
      expect([source, v.buf.source.includes("*marked* WORD"), panelId(h), !!v.insert]).toEqual([
        source,
        true,
        "select",
        true,
      ]);
      await h.keys("escape");
      expect([source, panelId(h), !!v.insert, selected(h)]).toEqual([source, null, false, "WORD"]);
      await h.keys("escape");
      expect([source, v.sel]).toEqual([source, null]);
    }
  });

  test("from FIND, ctrl+l takes the match you're on", async () => {
    for (const typing of [false, true]) {
      const h = await note(true, typing);
      await h.keys("ctrl+f", "f", ..."line", "enter");
      await h.keys("ctrl+f", "n", "ctrl+l");
      expect([typing, panelId(h), selected(h)]).toEqual([typing, "select", "line"]);
      await h.keys("c");
      expect(h.copied.at(-1)).toBe("line");
    }
  });
});

describe("text objects (i, o)", () => {
  test("ctrl+l i w c copies the word and leaves; o ( takes the brackets; a count after", async () => {
    const h = await note();
    onText(h, "four)");
    await h.keys("ctrl+l", "i", "w", "c");
    expect([h.copied.at(-1), panelId(h), !!h.app.view!.insert]).toEqual(["four", null, false]);
    await h.keys("escape");
    onText(h, "four)");
    await h.keys("ctrl+l", "o", "(");
    expect(selected(h)).toBe("(three four)");
    await h.keys("i", "(");
    expect(selected(h)).toBe("three four");
    expect(h.app.input.panel.level).toEqual([]); // back to the top after the pick
  });

  test("in RENDER, by the file's characters: the word under the cursor copied as drawn", async () => {
    const h = await note(false);
    const v = h.app.view!;
    const rows = h.app.currentLayout(v).lines;
    const row = rows.findIndex((l) =>
      l.spans
        .map((s) => s.text)
        .join("")
        .includes("marked word"),
    );
    h.app.moveCursor(v, {
      row,
      col: rows[row]!.spans.map((s) => s.text)
        .join("")
        .indexOf("marked"),
    });
    await h.keys("ctrl+l", "i", "w", "c");
    expect(h.copied.at(-1)).toBe("marked");
  });

  test("in a rendered code file, by its characters: i w selects the word, o ( the brackets", async () => {
    const h = await note(false, false, "def alpha(beta, gamma):\n    return beta + gamma\n", "a.py");
    const v = h.app.view!;
    expect(h.app.isCodeDocument(v.buf)).toBe(true);
    const rows = h.app.currentLayout(v).lines;
    const row = rows.findIndex((l) =>
      l.spans
        .map((s) => s.text)
        .join("")
        .includes("def alpha"),
    );
    h.app.moveCursor(v, {
      row,
      col: rows[row]!.spans.map((s) => s.text)
        .join("")
        .indexOf("beta"),
    });
    await h.keys("ctrl+l", "i", "w", "c");
    expect(h.copied.at(-1)).toBe("beta");
    await h.keys("escape");
    await h.keys("ctrl+l", "o", "(", "c");
    expect(h.copied.at(-1)).toBe("(beta, gamma)");
  });

  test("ctrl+l i p t w reflows the paragraph, t still open", async () => {
    const h = await note();
    onText(h, "alpha");
    await h.keys("ctrl+l", "i", "p", "t", "w");
    const v = h.app.view!;
    expect(v.buf.source).not.toContain(LONG);
    expect(v.buf.source.replace(/\n(?=\S)/g, " ")).toContain(LONG);
    expect([panelId(h), h.app.input.panel.level]).toEqual(["select", ["t"]]);
  });
});

describe("the clipboard and the edits", () => {
  test("each copy leaves the panel, the mode as it was: c, y p, y r", async () => {
    const h = await note();
    onText(h, "second");
    for (const [keys, copied] of [
      [["l", "c"], "second line here"], // a row copied in READ, as ctrl+c copies it
      [["y", "p"], h.app.view!.buf.abs],
      [["y", "r"], `${h.app.view!.buf.rel}:4`],
    ] as const) {
      await h.keys("ctrl+l", ...keys);
      expect([keys, h.copied.at(-1), panelId(h), !!h.app.view!.insert]).toEqual([keys, copied, null, false]);
      await h.keys("escape");
    }
  });

  test("ctrl+l x from READ cuts in EDIT: the selection carried in, cut, typing there", async () => {
    const h = await note();
    onText(h, "second");
    await h.keys("ctrl+l", "l", "x");
    const v = h.app.view!;
    expect([panelId(h), v.insert, h.copied.at(-1)]).toEqual([null, true, "second line here\n"]);
    expect(v.buf.source).not.toContain("second line here");
  });

  test("ctrl+l l x on a rendered list item cuts its line whole, its bullet and break with it", async () => {
    const h = await note(false, false, "# N\n\n- item\n- other\n");
    const v = h.app.view!;
    const rows = h.app.currentLayout(v).lines;
    const row = rows.findIndex((l) =>
      l.spans
        .map((s) => s.text)
        .join("")
        .includes("item"),
    );
    h.app.moveCursor(v, {
      row,
      col: rows[row]!.spans.map((s) => s.text)
        .join("")
        .indexOf("item"),
    });
    await h.keys("ctrl+l", "l", "x");
    expect([v.buf.source, h.copied.at(-1)]).toEqual(["# N\n\n- other\n", "- item\n"]);
  });

  test("d deletes the selection, delete too; nothing copied", async () => {
    for (const key of ["d", "delete"]) {
      const h = await note(true, true);
      onText(h, "second");
      await h.keys("ctrl+l", "right", "right", "right", key);
      expect([key, h.app.view!.buf.source.includes("\nond line here\n"), h.copied, panelId(h)]).toEqual([
        key,
        true,
        [],
        null,
      ]);
    }
  });

  test("t b changes the marks around, its marks read before the panel's keys, t open after", async () => {
    const h = await note(true, true);
    onText(h, "rked*");
    await h.keys("ctrl+l", "t", "b", "*", "`");
    expect(h.app.view!.buf.source).toContain("`marked` word");
    expect([panelId(h), h.app.input.panel.level]).toEqual(["select", ["t"]]);
    await h.keys("u"); // t's other entries go on: the character after the cursor's case
    await h.keys("escape");
    expect(h.app.view!.insert).toBe(true);
  });

  test("t from READ: the selection carried into EDIT, changed; escape goes back to READ", async () => {
    const h = await note();
    onText(h, "second");
    await h.keys("ctrl+l", "l", "t", "u");
    const v = h.app.view!;
    expect(v.buf.source).toContain("\nSECOND LINE HERE\n");
    expect([panelId(h), v.insert]).toEqual(["select", true]);
    await h.keys("escape");
    expect([panelId(h), v.insert]).toEqual([null, false]);
  });

  test("direct keys work inside it: ctrl+c copies and leaves, alt+o grows", async () => {
    const h = await note();
    onText(h, "four)");
    await h.keys("ctrl+l", "alt+o");
    expect(selected(h)).toBe("four");
    await h.keys("ctrl+c");
    expect([h.copied.at(-1), panelId(h)]).toEqual(["four", null]);
  });
});
