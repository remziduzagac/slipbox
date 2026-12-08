// Additional language outlines and code cell actions.

import { CHIP, type Check, type LeftOut, pos, SCRATCH_FLOATING, signed, TSC, find } from "../check.ts";
import { line, outlinePicker } from "../support/reading.ts";

export const CODE_CELLS: Check[] = [
  {
    area: "reading",
    name: "code: beyond the grammars — Java in source mode, no outline; a Dockerfile's stages its outline; a Vue component's parts, each with its definitions",
    covers: { cases: ["code-misc", "classify"], commands: ["outline.pick"] },
    options: { home: true, startAt: "home/work/kestrel/legacy/GpxParser.java" },
    run: async (s) => {
      await s.status("SOURCE");
      await s.see("public class GpxParser {");
      await find(s, "h");
      await s.see(/no headings/);
      await s.restart({ startAt: "home/work/kestrel/Dockerfile" });
      await s.see("FROM rust:latest AS engine");
      await outlinePicker(s, "Dockerfile");
      await s.see("engine (rust:latest)");
      await s.see("deps (python:3.12-slim)");
      await s.keys("escape");
      await s.restart({ startAt: "home/Downloads/recipe-card-demo/RecipeCard.vue" });
      await outlinePicker(s, "RecipeCard.vue");
      await s.see(/│ template\s/);
      await s.see(/│ script setup lang="ts"/);
      await s.see(/│ {3}Recipe\s/);
      await s.see(/│ style scoped lang="scss"/);
      await s.see(/│ {3}\.card\s/);
    },
  },

  {
    area: "reading",
    name: "code cells: ctrl+k f folds one to its header, the palette's Fold or unfold the cell opens it again; ctrl+k c y copies its lines, c s adds it to the scratch, the palette's Edit the cell edits it in the lens, c p its problems",
    covers: {
      cases: ["code-files"],
      commands: ["fold.here", "cell.fold", "cell.copy", "cell.scratch", "cell.edit", "cell.problems"],
    },
    options: { home: true, startAt: "home/work/kestrel/src/routes/name.ts" },
    run: async (s) => {
      const text = s.read("~/work/kestrel/src/routes/name.ts").split("\n");
      const badge = text.findIndex((l) => l.startsWith("export function badge")) + 1;
      const end = text.indexOf("}", badge) + 1;
      await s.see("export function badge(name: string): string {");
      await line(s, badge);
      // Folded to its header by CONTENT's fold, and open again by the palette's cell command (READ's `z a` went with its
      // vim keys, PNL-T6).
      await s.keys("ctrl+k", "f");
      await s.notSee("export function badge(name: string): string {");
      await s.see("function: badge");
      await s.keys("f1");
      await s.type("Fold or unfold the cell");
      await s.keys("enter");
      await s.see("export function badge(name: string): string {");
      // Its lines, as the file has them.
      await line(s, badge);
      await s.keys("ctrl+k", "c", "y");
      await s.message(`copied badge — lines ${badge}–${end}`);
      await s.until(
        () => s.clipboard() === text.slice(badge - 1, end).join("\n"),
        3000,
        "the cell's lines on the clipboard",
      );
      // In the scratch, with its path and lines, for an agent.
      await s.keys("ctrl+k", "c", "s", "escape");
      await s.message(`badge — lines ${badge}–${end} added to the scratch`);
      // Shown at once, floating (#43), typing a note (D229); esc then q, back at the cell.
      await s.see(SCRATCH_FLOATING);
      await s.keys("escape", "ctrl+w", "q");
      await s.notSee(SCRATCH_FLOATING);
      // Its problem (a syntax error slipbox found itself): the Problems panel on it.
      await s.keys("ctrl+k", "c", "p");
      await s.status("PROBLEMS");
      await s.see(signed(`{error} ${badge + 2}:`));
      await s.keys("q");
      await s.until(() => !s.statusLine().includes("PROBLEMS"), 3000, "the Problems panel closed");
      // The lens on its lines whole, typing.
      await line(s, badge);
      // Editing the cell is its edit button's and the palette's, its chord gone with `space k` (PNL-D19).
      await s.keys("f1");
      await s.type("Edit the cell");
      await s.keys("enter");
      await s.status(CHIP.lens);
      await s.see(`editing · lines ${badge}–${end}`);
    },
  },

  {
    area: "reading",
    name: "code cells: ctrl+k c u — where the cell's definition is used, from TypeScript's own server",
    covers: { cases: ["code-ts"], commands: ["cell.references"] },
    options: {
      open: "software/nightjar/src/server.ts",
      config: `[lsp]\nenabled = true\n\n[language-server.typescript]\ncommand = ${JSON.stringify(TSC)}\n`,
    },
    run: async (s) => {
      await s.see("byNight(night: string): Frame[] {");
      const text = s.read("software/nightjar/src/server.ts").split("\n");
      const use = text.findIndex((l) => l.includes("archive.byNight(night)")) + 1;
      await line(s, text.findIndex((l) => l.includes("byNight(night: string)")) + 1);
      await s.keys("ctrl+k", "c", "u");
      await s.see(/1 reference/, 20_000);
      await s.see(`software/nightjar/src/server.ts:${use}`);
      await s.keys("enter");
      await s.until(() => pos(s).line === use, 3000, `on its use, line ${use}`);
    },
  },
];

export const LEFT_OUT_READING: LeftOut = {
  commands: {
    "cell.fold_unchanged":
      "GIT's terminal checks come in one pass when the workstream is done; " +
      "tests/tui/workspace/git/signs.test.ts's 'ctrl+k c d folds' runs it",
  },
};
