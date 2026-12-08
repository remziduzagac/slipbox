import { CHIP, type Check, find, HANDBOOK, moveTo, pos } from "../check.ts";
import { findRow } from "../support/navigation.ts";

export const FINDING: Check[] = [
  // --- find and replace -----------------------------------------------------------------------
  {
    area: "navigating",
    name: "find and go: ctrl+f's panel — a count before n and l, the line through the window in turn",
    covers: {
      cases: ["find", "cursor"],
      commands: ["panel.find", "find.open", "find.next", "cursor.goto_line", "scroll.cycle"],
    },
    options: { open: HANDBOOK },
    run: async (s) => {
      await s.keys("ctrl+f");
      await s.status(/^ RENDER [│|] FIND /);
      await s.see("C-f › find and go");
      await s.keys("f"); // find's prompt: the panel left
      await s.type("Aster");
      await s.keys("enter");
      await s.status(CHIP.read);
      const at = pos(s);
      // A count before n: that many matches on; two back comes to the same place.
      await s.keys("ctrl+f", "2", "n");
      await s.until(() => pos(s).line !== at.line || pos(s).col !== at.col, 3000, "ctrl+f 2 n, on");
      await s.keys("escape");
      await s.status(CHIP.read);
      await moveTo(s, ["shift+f3", "shift+f3"], (l, c) => l === at.line && c === at.col, "two back: the count was two");
      // A count before l: the line of that number; the panel stays.
      await s.keys("ctrl+f", "1", "2", "0", "l");
      await s.until(() => pos(s).line === 120, 3000, "ctrl+f 120 l: line 120");
      await s.status(/ FIND /);
      // The line through the window (space, which stays): to the middle, the top, the bottom — where M, H and L land.
      for (const [z, key, what] of [
        ["z", "shift+m", "the middle"],
        ["z", "shift+h", "the top"],
        ["z", "shift+l", "the bottom"],
      ] as const) {
        await s.keys(...(what === "the middle" ? ["space", z] : [z]), key);
        s.expect(pos(s).line === 120, `space z to ${what}: ${key} lands on its line`);
      }
      await s.keys("escape");
      await s.status(CHIP.read);
    },
  },
  {
    area: "navigating",
    name: "find and go: ctrl+f i finds inside the selection; home goes to the first non-blank, then the line's start",
    covers: { cases: ["find", "cursor"], commands: ["find.in_selection", "cursor.home", "view.source"] },
    options: { open: HANDBOOK },
    run: async (s) => {
      await s.keys("ctrl+k", "k");
      await s.status(CHIP.sourceRead);
      // Lines 118 to 126 selected: "hardware" counted there alone, not in the whole note.
      const lines = s.read(HANDBOOK).split("\n");
      const count = (t: string) => t.split("hardware").length - 1;
      const inside = count(lines.slice(117, 126).join("\n"));
      s.expect(inside > 0 && inside < count(lines.join("\n")), "the lines hold some of the note's hardware, not all");
      await s.ex("118");
      await moveTo(s, ["ctrl+l", "l", ...Array(8).fill("down")], (l) => l === 126, "ctrl+l l to line 126");
      await find(s, "i");
      await s.type("hardware");
      await s.keys("enter");
      await s.until(() => new RegExp(`\\b1/${inside}\\b`).test(findRow(s)), 3000, `1/${inside}: the selection's alone`);
      s.expect(pos(s).line === 118, "on the selection's first");
      await s.keys("escape");
      // home: an indented line's first non-blank, then its start, then the first non-blank again.
      const row = lines.findIndex((l) => /^ {2}\S/.test(l)) + 1;
      await s.ex(String(row));
      await moveTo(s, ["end"], (l, c) => l === row && c > 3, "end of the indented line");
      await moveTo(s, ["home"], (l, c) => l === row && c === 3, "home: its first non-blank");
      await moveTo(s, ["home"], (l, c) => l === row && c === 1, "home again: its start");
      await moveTo(s, ["home"], (l, c) => l === row && c === 3, "and back");
    },
  },
  {
    area: "navigating",
    name: "find: / n N * #, :noh and esc clear the highlights; the find row",
    covers: {
      cases: ["find"],
      commands: ["find.open", "find.next", "find.prev", "find.word_next", "find.word_prev", "find.clear", "app.escape"],
    },
    options: { open: HANDBOOK },
    run: async (s) => {
      await s.keys("ctrl+f", "f");
      await s.type("Aster");
      await s.see(/› Aster/);
      await s.see(/\d+\/\d+/);
      await s.keys("enter");
      const l1 = pos(s).line;
      await moveTo(s, ["f3"], (l) => l !== l1, "f3 to the next match");
      await moveTo(s, ["shift+f3"], (l) => l === l1, "shift+f3 back");
      // On an "Aster" (the match): ctrl+f w to the word's next whole-word occurrence, shift+w back to this one.
      const start = pos(s);
      await moveTo(
        s,
        ["ctrl+f", "w", "escape"],
        (l, c) => l !== start.line || c !== start.col,
        "ctrl+f w to the word's next occurrence",
      );
      await s.see(/[│┃] › \S/); // the word is the query now
      await moveTo(
        s,
        ["ctrl+f", "shift+w", "escape"],
        (l, c) => l === start.line && c === start.col,
        "ctrl+f shift+w back to it",
      );
      await s.ex("noh");
      await s.notSee(/[│┃] › /);
      // esc in the note does the same.
      await s.keys("ctrl+f", "f");
      await s.type("Brill");
      await s.keys("enter");
      await s.see(/[│┃] › Brill/);
      await s.keys("escape");
      await s.notSee(/[│┃] › /);
    },
  },
  {
    area: "navigating",
    name: "find: alt+r makes it a regex, alt+w whole words, while typing",
    covers: { cases: ["find", "keys"], commands: ["find.open"] },
    options: { open: HANDBOOK },
    run: async (s) => {
      await s.keys("ctrl+f", "f");
      await s.type("Ast.r");
      await s.until(() => findRow(s).includes("no matches"), 3000, "Ast.r, as text, matching nothing");
      await s.keys("alt+r");
      await s.until(() => /\d+\/\d+/.test(findRow(s)), 3000, "alt+r: Ast.r as a regex, matching Aster");
      await s.keys("alt+r");
      await s.until(() => findRow(s).includes("no matches"), 3000, "alt+r again: text again");
      await s.keys("ctrl+u");
      await s.type("Aste");
      await s.until(() => /\d+\/\d+/.test(findRow(s)), 3000, "Aste inside Aster");
      await s.keys("alt+w");
      await s.until(() => findRow(s).includes("no matches"), 3000, "alt+w: Aste is no whole word");
      await s.keys("alt+w");
      await s.until(() => /\d+\/\d+/.test(findRow(s)), 3000, "alt+w again: inside words again");
      await s.keys("escape");
    },
  },
  {
    area: "navigating",
    name: "replace: ctrl+r, tab to the replacement, enter one, alt+a all, alt+h hides the row",
    covers: { cases: ["replace"], commands: ["find.replace"] },
    options: { open: HANDBOOK },
    run: async (s) => {
      await s.keys("ctrl+r");
      await s.see("⇄");
      await s.type("Brill");
      await s.keys("tab");
      await s.type("BRILL");
      // The find row counts what's left to replace: enter replaces one, so the total drops by one.
      const total = () => Number(/\d+\/(\d+)/.exec(s.screen().find((r) => r.includes("› Brill")) ?? "")?.[1] ?? -1);
      await s.until(() => total() > 1, 3000, "the matches counted");
      const was = total();
      await s.keys("enter");
      await s.until(() => total() === was - 1, 3000, "enter to replace exactly one");
      await s.keys("alt+a");
      await s.message(/replaced \d+ match/);
      await s.keys("alt+h");
      await s.notSee("⇄ BRILL"); // the replace row gone (⇄ stays, as the find row's button)
      await s.keys("escape", "escape");
      await s.keys("ctrl+s");
      await s.file(HANDBOOK, (t) => t.includes("BRILL") && !t.includes("Brill"), "every Brill replaced and saved");
      await find(s, "r");
      await s.see("⇄");
      await s.keys("escape");
    },
  },
  {
    area: "navigating",
    name: "replace: :%s with c asks at each match — y replaces, n skips, q stops",
    covers: { cases: ["replace"], commands: ["find.substitute"] },
    options: { open: HANDBOOK },
    run: async (s) => {
      const before = s.read(HANDBOOK).split("Corvid").length - 1;
      await s.ex("%s/Corvid/CORVID/gc");
      await s.see("replace? y n a q");
      await s.keys("y", "n", "q");
      await s.message("1 substitution");
      await s.keys("ctrl+s");
      await s.file(
        HANDBOOK,
        (t) => t.split("CORVID").length - 1 === 1 && t.split("Corvid").length - 1 === before - 1,
        "one Corvid replaced, the rest kept",
      );
    },
  },
  {
    area: "navigating",
    name: "search: ctrl+f s ranks the vault's notes as you type; enter opens at the match; :search takes words",
    covers: { cases: ["search"], commands: ["search.open"] },
    run: async (s) => {
      await find(s, "s");
      await s.see("search here — words");
      await s.type("dome shutter");
      await s.see(/"dome shutter" — \d+ files/, 5000);
      await s.see("projects/dome-refit.md:");
      await s.keys("enter");
      await s.status("dome-refit.md");
      // :search takes the words; a phrase, a tag.
      await s.ex('search "variable star" #survey');
      await s.see("projects/variable-star-survey.md:");
      await s.keys("escape");
    },
  },
];
