import { TEST_BUDGETS } from "../../../support/timeouts.ts";
import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { makeSandbox, makeVault, harness } from "../../../tui-harness.ts";

// The model harness applies the file-local timeout and sandbox policy.
makeSandbox();

describe("review cycle 5 (editing against nvim)", () => {
  // Each case's expected text is what `nvim --clean` makes of vim's keys (with the final newline slipbox adds to a note
  // that had none): from READ into EDIT and typing, Normal mode's operators having gone (KEY-T7). slipbox gets its own
  // keys for the same edit, where READ's vim keys went (PNL-T6): `A` is `end a`, `j` `down`, `G` `ctrl+end`. Run in
  // SOURCE view, and in the lens where no row move comes before typing (the read view's rows aren't the note's lines).
  const CASES: [string, string, string[], string[], string, "lens"?][] = [
    ["noeol-o", "a", ["o", "b", "<Esc>"], ["o", "b", "<Esc>"], "a\nb\n", "lens"],
    ["noeol-Aenter", "ab", ["A", "<CR>", "x", "<Esc>"], ["end", "a", "<CR>", "x", "<Esc>"], "ab\nx\n", "lens"],
    ["noeol-jo", "x\na", ["j", "o", "b", "<Esc>"], ["down", "o", "b", "<Esc>"], "x\na\nb\n"],
    ["noeol-crlf", "a\r\nb", ["j", "o", "c", "<Esc>"], ["down", "o", "c", "<Esc>"], "a\r\nb\r\nc\r\n"],
    ["empty-o", "", ["o", "a", "<Esc>"], ["o", "a", "<Esc>"], "\na\n", "lens"],
    [
      "cu-typed",
      "ab cd\n",
      ["A", "X", "Y", "<C-u>", "<Esc>"],
      ["end", "a", "X", "Y", "<C-u>", "<Esc>"],
      "ab cd\n",
      "lens",
    ],
    [
      "lensGi",
      "# T\n\n- a\n- b\n- c\n\nx\nlast\n",
      ["G", "i", "Z", "<Esc>"],
      ["ctrl+end", "home", "i", "Z", "<Esc>"], // G: the last line's first non-blank; ctrl+end, its last character
      "# T\n\n- a\n- b\n- c\n\nx\nZlast\n",
    ],
  ];
  const SPECIAL: Record<string, string> = {
    "<Esc>": "escape",
    "<C-u>": "ctrl+u",
    "<C-w>": "ctrl+w",
    "<CR>": "enter",
    "<BS>": "backspace",
  };
  const key = (t: string) => SPECIAL[t] ?? (t === " " ? "space" : /^[A-Z]$/.test(t) ? `shift+${t.toLowerCase()}` : t);
  for (const mode of ["source", "live"] as const) {
    const cases = CASES.filter((c) => mode === "source" || c[5] === "lens");
    test(
      `${mode === "source" ? "SOURCE view" : "the lens"}: ${cases.length} cases agree with nvim`,
      async () => {
        const wrong: string[] = [];
        for (const [id, input, , keys, want] of cases) {
          const root = makeVault();
          writeFileSync(join(root, "v.md"), input);
          const h = await harness({
            root,
            open: "v.md",
            width: 200,
            height: 40,
            config: (c) => (c.editor.edit_in = mode),
          });
          if (mode === "source") await h.keys("ctrl+k", "k");
          for (const k of keys) await h.keys(key(k));
          const got = h.app.view!.buf.source;
          if (got !== want) wrong.push(`${id}: ${JSON.stringify(got)} (nvim ${JSON.stringify(want)})`);
        }
        expect(wrong).toEqual([]);
      },
      TEST_BUDGETS.nvimDifferential,
    );
  }
});
