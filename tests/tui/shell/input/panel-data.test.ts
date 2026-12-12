// The which-key panels' trees as data (PNL-T1, design.md § Built from data): every table sound, and the check failing on
// each kind of mistake; a user's `[keys.find]`, `[keys.select]`, `[keys.content]` remapping an entry by its path.

import { describe, expect, test } from "bun:test";
import { COMMAND_SPECS } from "../../../../src/core/application/commands/catalog.ts";
import {
  checkPanel,
  mergePanelRows,
  type PanelDef,
  PANELS,
  TEST_PANEL,
} from "../../../../src/core/application/commands/panels.ts";
import { canonSeq, Keymap } from "../../../../src/core/application/commands/registry.ts";
import { DEFAULT_KEYS } from "../../../../src/tui/shell/input/keys.ts";

const COMMANDS = new Set(COMMAND_SPECS.map((c) => c.id));
const NORMAL = new Keymap(DEFAULT_KEYS);
const boundTo = (key: string) => NORMAL.lookup(canonSeq(key));
const check = (def: PanelDef) => checkPanel(def, def.rows, COMMANDS, boundTo);

/** A panel made up for one check: the test panel's letter rule, these rows. */
const made = (rows: PanelDef["rows"], strict = false): PanelDef => ({ ...TEST_PANEL, rows, strict });

describe("the panels' trees (design.md § Built from data)", () => {
  test("every panel's table is sound, the test panel's too", () => {
    expect([...PANELS, TEST_PANEL].flatMap(check)).toEqual([]);
    // Three panels, each its own table and role; their letters that work from anywhere as the design has them.
    expect(PANELS.map((p) => [p.id, p.chord, p.role, p.anywhere.join("")])).toEqual([
      ["find", "ctrl+f", "panel_find", "fnrbl"],
      ["select", "ctrl+l", "panel_select", "lgcxvd"],
      ["content", "ctrl+k", "panel_content", "ktrf"],
    ]);
  });

  test("a key bound twice at a level fails", () => {
    const rows = [
      { path: "x", run: "cursor.down" },
      { path: "x", run: "cursor.up" },
    ];
    expect(check(made(rows))).toEqual(["test: x: bound twice at its level"]);
  });

  test("a subgroup that stays taking a top-level letter fails; one you pick from may, but not in a strict panel", () => {
    const rows = (stays: boolean) => [
      { path: "g", group: "go to", stays },
      { path: "g j", run: "cursor.down" },
    ];
    expect(check(made(rows(true)))).toEqual(["test: g j: takes j, a top-level letter that works from anywhere"]);
    expect(check(made(rows(false)))).toEqual([]);
    expect(check(made(rows(false), true))).toEqual(["test: g j: takes j, a top-level letter that works from anywhere"]);
    // The subgroup the key is in decides: one you pick from, inside one that stays, may reuse it.
    const nested = [
      { path: "g", group: "go to", stays: true },
      { path: "g p", group: "pick" },
      { path: "g p j", run: "cursor.down" },
    ];
    expect(check(made(nested))).toEqual([]);
    expect(check(made(nested, true))).toEqual(["test: g p j: takes j, a top-level letter that works from anywhere"]);
  });

  test("a row naming a command that isn't one fails", () => {
    expect(check(made([{ path: "x", run: "cursor.nowhere" }]))).toEqual([
      "test: x: runs cursor.nowhere, which isn't a command",
    ]);
  });

  test("an also key the normal keymap binds to another command, or to none, fails", () => {
    expect(check(made([{ path: "x", run: "cursor.down", also: ["ctrl+c"] }]))).toEqual([
      "test: x: also ctrl+c, which the keymap binds to copy.selection",
    ]);
    expect(check(made([{ path: "x", run: "cursor.down", also: ["f20"] }]))).toEqual([
      "test: x: also f20, which the keymap binds to nothing",
    ]);
  });

  test("a digit or a key the layer keeps, an entry under no subgroup, a row both or neither, each fail", () => {
    expect(
      check(
        made([
          { path: "4", run: "cursor.down" },
          { path: "?", run: "cursor.down" },
          { path: "ctrl+[", run: "cursor.down" },
          { path: "q x", run: "cursor.down" },
          { path: "y" },
        ]),
      ),
    ).toEqual([
      "test: 4: 4 is the panel's own key",
      "test: ?: ? is the panel's own key",
      "test: ctrl+[: ctrl+[ is the panel's own key",
      "test: q x: is under no subgroup",
      "test: y: runs a command or opens a subgroup, not both or neither",
    ]);
  });
});

describe("a user's table remaps an entry by its path (PNL-D23)", () => {
  test("a path bound runs its command, keeping the entry's way; a new path is a new entry; empty takes it out", () => {
    const { rows, problems } = mergePanelRows(TEST_PANEL, {
      j: "cursor.half_down",
      "g x": "cursor.heading_next",
      p: "",
      c: "",
    });
    expect(problems).toEqual([]);
    expect(rows.find((r) => r.path === "j")).toEqual({ path: "j", run: "cursor.half_down", count: "repeat" });
    expect(rows.find((r) => r.path === "g x")).toEqual({ path: "g x", run: "cursor.heading_next" });
    // `p`, a subgroup, goes with what's under it.
    expect(rows.filter((r) => r.path === "c" || r.path === "p" || r.path.startsWith("p "))).toEqual([]);
    // The panel's own rows are untouched.
    expect(TEST_PANEL.rows.find((r) => r.path === "j")!.run).toBe("cursor.down");
  });

  test("a user's entry in a subgroup that stays taking a top-level letter is said and left out, as the data test has it", () => {
    const { rows, problems } = mergePanelRows(TEST_PANEL, { "g j": "cursor.bottom", "p j": "cursor.bottom" });
    expect(problems).toEqual(["[keys.test] g j: takes j, a top-level letter that works from anywhere"]);
    expect(rows.find((r) => r.path === "g j")).toBeUndefined();
    expect(rows.find((r) => r.path === "p j")).toEqual({ path: "p j", run: "cursor.bottom" });
    expect(checkPanel(TEST_PANEL, rows, COMMANDS, boundTo)).toEqual([]);
  });

  test("a path under no subgroup, a key the panel keeps, or a subgroup bound to a command is said and left out", () => {
    const { rows, problems } = mergePanelRows(TEST_PANEL, { "z x": "cursor.down", "3": "cursor.up", g: "cursor.top" });
    // (A table's digit keys come first, as JavaScript orders an object's.)
    expect(problems).toEqual([
      "[keys.test] 3: 3 is the panel's own key",
      "[keys.test] z x: z isn't a subgroup of the panel",
      "[keys.test] g: a subgroup, not an entry",
    ]);
    expect(rows).toEqual(TEST_PANEL.rows);
  });
});
