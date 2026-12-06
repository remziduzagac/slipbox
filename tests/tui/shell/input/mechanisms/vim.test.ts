import { expect, test } from "bun:test";
import { NoteBuffer } from "../../../../../src/tui/documents/buffers/buffer.ts";
import type { View } from "../../../../../src/tui/app/runtime/app.ts";
import { newVimState, takeCount } from "../../../../../src/tui/shell/input/vim/state.ts";
import { linesRange, textObject } from "../../../../../src/tui/shell/input/vim/motions.ts";

function view(text: string): View {
  const buf = new NoteBuffer(null, "input:", "input:");
  buf.source = text;
  return { buf } as View;
}

test("Vim state instances keep separate registers and consuming a count clears it", () => {
  const vim = newVimState();
  const other = newVimState();
  vim.count = "20000";
  expect(takeCount({ vim } as never)).toBe(10000);
  expect(vim.count).toBe("");
  expect(takeCount({ vim } as never)).toBe(1);
  vim.register = { text: "x", linewise: false };
  expect(other.register).toBeNull();
});

test("line ranges retain final-newline admission and clamp to the final real line", () => {
  expect(linesRange(view("a\nb\n"), 2, 9)).toEqual({ from: 2, to: 4, linewise: true });
  expect(linesRange(view("a\nb"), 2, 9)).toEqual({ from: 2, to: 3, linewise: true });
});

test("text objects preserve nested bracket contents and counted words", () => {
  const nested = view("a (b (c) d)\n");
  expect(textObject(nested, 6, "i", "(", 2)).toEqual({ from: 3, to: 10, linewise: false });
  expect(textObject(view("one two three"), 0, "a", "w", 2)).toEqual({ from: 0, to: 8, linewise: false });
});
