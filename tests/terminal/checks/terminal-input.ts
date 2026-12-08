import { readFileSync, writeFileSync } from "node:fs";
import { UNSAFE } from "../../../src/core/foundation/text/sanitize.ts";
import { type Check, HANDBOOK, MEETING, moveTo, pos } from "../check.ts";
import { configFile, windows, findRow, goto, lineOf, toSource } from "../support/navigation.ts";

const CONTACTS = "people/contacts.md";

export const TERMINAL_INPUT: Check[] = [
  // --- pastes ---------------------------------------------------------------------------------
  {
    area: "navigating",
    name: "paste: a list's filter takes the first line, sanitized; nothing opened by its line break",
    covers: { cases: ["lists-prompts", "keys", "safety"], commands: ["switcher.open"] },
    run: async (s) => {
      await s.keys("ctrl+p");
      await s.see(/Open (note|\()/);
      await s.paste("kenji‮\nsecond line");
      await s.see(/› kenji\s/);
      await s.see("people/kenji-mori.md");
      s.expect(
        s.rowOf("second line") < 0 && !UNSAFE.test(s.text().replace(/\n/g, "")),
        "the second line, or the override, on screen",
      );
      s.expect(/Open (note|\()/.test(s.text()), "the switcher still open");
      await s.keys("enter");
      await s.status("kenji-mori.md");
    },
  },
  {
    area: "navigating",
    name: "paste: typing, it goes in as it is; in READ it goes nowhere",
    covers: { cases: ["keys", "editing"] },
    options: { open: "people/kenji-mori.md" },
    run: async (s) => {
      const NOTE = "people/kenji-mori.md";
      const lines = s.read(NOTE).split("\n");
      // A list item: a typed line break would continue the list ("- y").
      const item = lines.findIndex((l) => l.startsWith("- Office:"));
      s.expect(item > 0, "a list item to paste after");
      await toSource(s);
      await goto(s, item + 1);
      await s.keys("end", "a");
      await s.status("EDIT");
      await s.paste("x\ny");
      await s.keys("escape", "ctrl+s");
      const typed = [...lines.slice(0, item), `${lines[item]}x`, "y", ...lines.slice(item + 1)];
      await s.file(NOTE, (t) => t === typed.join("\n"), "the paste typed as it is");
      // In READ it goes nowhere (KEY-D17); as keys, `a` would have started typing "bc". Then shift+a types at the end.
      await s.keys("ctrl+home", "ctrl+left");
      await s.paste("abc");
      s.expect(!s.statusLine().includes("EDIT"), "still in READ after the paste");
      await s.keys("end", "a");
      await s.type("!");
      await s.keys("escape", "ctrl+s");
      const put = [`${typed[0]!}!`, ...typed.slice(1)];
      await s.file(NOTE, (t) => t === put.join("\n"), "nothing pasted, the ! typed after");
      // One undo step takes the ! back.
      await s.keys("ctrl+z", "ctrl+s");
      await s.file(NOTE, (t) => t === typed.join("\n"), "u to take the ! back");
    },
  },

  // --- keys as terminals send them ------------------------------------------------------------
  {
    area: "navigating",
    name: "keys: ctrl+j moves a list's selection; ctrl+enter while typing opens a line below, ctrl+shift+enter above",
    covers: { cases: ["keys", "lists-prompts", "editing"], commands: ["switcher.open", "view.source", "edit.insert"] },
    run: async (s) => {
      // ctrl+j moves a list's selection down: the switcher's counter says which entry, enter opens the second.
      await s.keys("ctrl+p");
      await s.see(/Open (note|\()/);
      await s.type("contacts");
      await s.see(/ 1\/2 /);
      const listed = s.screen().flatMap((r) => /│ ((?:people|equipment)\/contacts\.md)\s/.exec(r)?.[1] ?? []);
      s.expect(listed.length === 2, `two contacts notes listed: ${listed}`);
      await s.keys("ctrl+j");
      await s.see(/ 2\/2 /);
      await s.keys("enter");
      await s.status(listed[1]!);
      // ctrl+enter and ctrl+shift+enter, as the terminal sends them, while typing: a line opened below the cursor's
      // and above it, wherever the cursor is on it (KEY-D6). In the read view, ctrl+enter follows no link now.
      const NOTE = listed[1]!;
      const first = s.read(NOTE).split("\n")[0]!;
      await toSource(s);
      await s.keys("ctrl+home", "i", "right", "ctrl+enter");
      await s.type("below");
      await s.keys("ctrl+shift+enter");
      await s.type("above");
      await s.keys("escape", "ctrl+s");
      await s.file(
        NOTE,
        (t) => t.split("\n").slice(0, 3).join("\n") === `${first}\nabove\nbelow`,
        "a line opened below the first, then one above that",
      );
      s.expect(windows(s) === 1, "nothing split");
    },
  },
  {
    area: "navigating",
    name: "keys: ctrl+shift+f finds in every note, an unsaved one as it is",
    covers: { cases: ["vault-find", "keys"], commands: ["find.vault"] },
    options: { open: MEETING },
    run: async (s) => {
      await toSource(s);
      await s.keys("ctrl+end", "o");
      await s.type("zebracorn");
      await s.keys("escape");
      await s.status("unsaved");
      await s.keys("ctrl+shift+f");
      await s.type("zebracorn");
      await s.keys("enter");
      await s.see(/match(es)? in 1 file/);
      await s.see("2026-09-14-weekly.md");
    },
  },

  {
    area: "navigating",
    name: "keys: shift and shift+alt arrows select from the cursor, by word; shift+ctrl+right and shift+end to the row's end; home and end move",
    covers: { cases: ["keys", "selection"], commands: ["copy.selection"] },
    options: { open: "equipment/telescope-comparison.md" },
    run: async (s) => {
      const ROW = "Nothing below is final. Corrections go to Tomasz.";
      await s.keys("ctrl+f", "f");
      await s.type("Nothing below");
      await s.until(() => /\d+\/\d+/.test(findRow(s)), 3000, "the match counted");
      await s.keys("enter", "escape");
      await s.until(() => findRow(s) === "", 3000, "the find row closed");
      const at = lineOf(s, "equipment/telescope-comparison.md", ROW);
      await s.until(() => pos(s).line === at && pos(s).col === 1, 3000, "the cursor at the row's start");
      // shift+right ×6: seven characters, the cursor's own and six more; ctrl+c copies.
      for (let i = 0; i < 6; i++) await s.keys("shift+right");
      await s.keys("ctrl+c");
      await s.until(() => s.clipboard() === ROW.slice(0, 7), 3000, `shift+right ×6 to select ${ROW.slice(0, 7)}`);
      // shift+alt+right: a word at a time, to the next word's start; shift+ctrl+right to the row's end (KEY-D6).
      await s.keys("escape", "ctrl+left", "shift+alt+right", "ctrl+c");
      await s.until(() => s.clipboard() === "Nothing b", 3000, "shift+alt+right to select by word");
      await s.keys("escape", "ctrl+left", "shift+ctrl+right", "ctrl+c");
      await s.until(() => s.clipboard() === ROW, 3000, "shift+ctrl+right to the row's end");
      await s.keys("escape", "ctrl+left", "shift+end", "ctrl+c");
      await s.until(() => s.clipboard() === ROW, 3000, "shift+end to the row's end");
      // home and end move along the row.
      await s.keys("escape", "ctrl+left");
      await moveTo(s, ["end"], (_, c) => c === ROW.length, "end to the row's last character");
      await moveTo(s, ["home"], (_, c) => c === 1, "home to the row's start");
    },
  },
  {
    area: "navigating",
    name: "keys: insert mode's backspace joins lines, tab and shift+tab indent, home, end and the arrows move",
    covers: { cases: ["keys", "source-mode"], commands: ["view.source", "edit.insert", "file.save"] },
    options: { open: "equipment/instrument-inventory.md" },
    run: async (s) => {
      const NOTE = "equipment/instrument-inventory.md";
      const lines = s.read(NOTE).split("\n");
      // Three lines of a paragraph in a row, short and plain: the keys' effect on them can be told exactly.
      const at = lines.findIndex((l) => l.startsWith("This inventory started as a sheet of paper"));
      const [a, b, c] = lines.slice(at, at + 3) as [string, string, string];
      s.expect(at > 0 && !!c && [a, b, c].every((l) => /^[A-Za-z]/.test(l)), "three plain lines to type into");
      await toSource(s);
      await goto(s, at + 2);
      await s.keys("i");
      await s.status("EDIT");
      await s.keys("backspace"); // at the line's start: joined to the line above
      await s.type("-");
      await s.keys("tab", "shift+tab", "tab"); // two spaces in, out, in again
      await s.keys("end");
      await s.type("!");
      await s.keys("home"); // the first character that isn't a space
      await s.type("<");
      await s.keys("home", "home"); // there again, then the line's start
      await s.type(">");
      await s.keys("down", "home");
      await s.type("+");
      await s.keys("right");
      await s.type("|");
      await s.keys("left", "left", "left");
      await s.type("^");
      await s.keys("escape", "ctrl+s");
      // The exact text those keys leave: a terminal's encodings of them changed nothing on the way.
      const want = [
        ...lines.slice(0, at),
        `>  <${a}-${b}!`,
        `^+${c.slice(0, 1)}|${c.slice(1)}`,
        ...lines.slice(at + 3),
      ].join("\n");
      await s.file(NOTE, (t) => t === want, "the exact result of those keys");
    },
  },
  {
    area: "navigating",
    name: "keys: a legacy terminal's — escape before the next key, alt as escape and a key, ctrl+j a line feed, ctrl+shift+f",
    covers: { cases: ["keys", "find", "vault-find"], commands: ["find.open", "switcher.open", "find.vault"] },
    options: { open: HANDBOOK, keyboard: "legacy" },
    run: async (s) => {
      s.expect(!s.term.kittyKeys, "a terminal without Kitty's keys");
      // alt+r as escape and r: find's regex toggle, not an escape then r.
      await s.keys("ctrl+f", "f");
      await s.type("Ast.r");
      await s.until(() => findRow(s).includes("no matches"), 3000, "Ast.r, as text, matching nothing");
      await s.keys("alt+r");
      await s.until(() => /\d+\/\d+/.test(findRow(s)), 3000, "alt+r: a regex, matching Aster");
      // A lone escape, typed after the enter: the find row closed, and the next key a key of its own.
      await s.keys("enter");
      await s.keys("escape");
      await s.until(() => findRow(s) === "", 3000, "esc closing the find row");
      await s.keys("ctrl+p");
      await s.see(/Open (note|\()/);
      // ctrl+j, a line feed: the list's next entry.
      await s.type("contacts");
      await s.see(/ 1\/2 /);
      await s.keys("ctrl+j");
      await s.see(/ 2\/2 /);
      await s.keys("escape");
      await s.notSee(/Open (note|\()/);
      // ctrl+shift+f, which legacy keys can't say: xterm's modifyOtherKeys, which slipbox turns on.
      await s.keys("ctrl+shift+f");
      await s.see("find in every note");
      await s.keys("escape");
    },
  },
  {
    area: "navigating",
    name: "keys: Option as iTerm2 sends it without the keyboard protocol, xterm's Meta, is alt — option+shift+left a word",
    covers: { cases: ["keys", "selection"] },
    options: { open: CONTACTS, keyboard: "legacy" },
    run: async (s) => {
      s.expect(!s.term.kittyKeys, "a terminal without Kitty's keys");
      const line = s.read(CONTACTS).split("\n")[2]!;
      await toSource(s);
      await goto(s, 3);
      // iTerm2's option+shift+left is `\x1b[1;10D`, as a legacy terminal spells super+shift+left: the word before.
      await s.keys("i", "end", "super+shift+left", "ctrl+c");
      const word = line.split(" ").at(-1)!;
      await s.until(() => s.clipboard() === word, 3000, `option+shift+left selecting "${word}", not the whole line`);
      await s.status("EDIT");
    },
  },
  {
    area: "navigating",
    name: "keys: a legacy terminal's two escapes at once, as a quick double press arrives, stop typing as one does",
    covers: { cases: ["keys"] },
    options: { open: CONTACTS, keyboard: "legacy" },
    run: async (s) => {
      s.expect(!s.term.kittyKeys, "a terminal without Kitty's keys");
      const lines = s.read(CONTACTS).split("\n");
      await toSource(s);
      await goto(s, 3);
      await s.keys("i");
      await s.status("EDIT");
      // Both in one write, `ESC ESC`: what such a terminal sends for esc pressed twice quickly (and for alt+esc).
      s.term.write("\x1b\x1b");
      await s.until(() => !s.statusLine().includes("EDIT"), 3000, "typing stopped by the two escapes");
      // Out of typing, shift+a is no text: it starts typing at the line's end, as after one escape.
      await s.keys("end", "a");
      await s.type("!");
      await s.keys("escape", "ctrl+s");
      await s.file(CONTACTS, (t) => t.split("\n")[2] === `${lines[2]}!`, "shift+a typing at the line's end, not typed");
    },
  },
  {
    area: "navigating",
    name: "keys: cmd+a, cmd+s and shift+cmd+left as the protocol sends Cmd; alt+right to a word's end and ctrl+a the line's start on a Mac's keyboard, select all on a PC's",
    covers: {
      cases: ["keys", "selection", "config"],
      commands: ["edit.select_all", "file.save", "copy.selection", "cursor.word_end"],
    },
    options: { open: CONTACTS, config: '[input]\nkeyboard = "mac"\n' },
    run: async (s) => {
      const lines = s.read(CONTACTS).split("\n");
      const whole = () => s.read(CONTACTS).replace(/\n$/, "");
      // Cmd as the keyboard protocol reports it, super: cmd+a is `\x1b[97;9u`. In the read view, the whole note.
      await s.keys("super+a", "ctrl+c");
      await s.until(
        () => s.clipboard().includes("Contacts") && s.clipboard().includes("partners-and-names"),
        3000,
        "cmd+a selecting the whole note in the read view",
      );
      await s.keys("escape");
      // Typing, on a Mac's keyboard: ctrl+a is the line's start, as many Mac terminals send Cmd+Left; cmd+s saves.
      await toSource(s);
      await goto(s, 3);
      // alt+right stops at a word's end on a Mac's keyboard (PNL-D15): "The"'s e, where a PC's goes on to "people".
      await moveTo(s, ["ctrl+left"], (_, c) => c === 1, "ctrl+left to the line's start");
      await moveTo(s, ["alt+right"], (_, c) => c === 3, "alt+right to the word's end, on a Mac's keyboard");
      await s.keys("i", "end", "ctrl+a");
      await s.type("^");
      await s.keys("super+s");
      await s.file(CONTACTS, (t) => t.split("\n")[2] === `^${lines[2]}`, "ctrl+a to the line's start, cmd+s saving");
      await s.status("EDIT");
      // shift+cmd+left is `\x1b[1;10D`, the arrows' older form, which the protocol keeps: Cmd, to the line's start.
      await s.keys("end", "super+shift+left", "ctrl+c");
      await s.until(() => s.clipboard() === `^${lines[2]}`, 3000, "shift+cmd+left selecting to the line's start");
      await s.keys("super+a", "ctrl+c");
      await s.until(() => s.clipboard() === whole(), 3000, "cmd+a selecting all while typing");
      // A PC's keyboard, the config saved while slipbox runs: ctrl+a selects all, while typing and in READ.
      const file = configFile(s);
      writeFileSync(file, readFileSync(file, "utf8").replace('keyboard = "mac"', 'keyboard = "pc"'));
      await s.message("config reloaded (file changed)", 5000);
      await s.keys("right", "ctrl+c"); // nothing selected: the line copied, so the next copy is told apart
      await s.until(() => s.clipboard() !== whole(), 3000, "the line copied");
      await s.keys("ctrl+a", "ctrl+c");
      await s.until(() => s.clipboard() === whole(), 3000, "ctrl+a selecting all while typing, on a PC's keyboard");
      // escape lets the selection go, a second goes back to READ (KEY-D19).
      await s.keys("escape", "escape", "ctrl+home", "ctrl+c");
      await s.until(() => s.clipboard() !== whole(), 3000, "a line copied");
      await s.keys("ctrl+a", "ctrl+c");
      await s.until(() => s.clipboard() === whole(), 3000, "ctrl+a selecting all in READ, on a PC's keyboard");
    },
  },
];
