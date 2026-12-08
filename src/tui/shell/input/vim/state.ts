// READ's vim state (KEY-D22): a count typed so far, a key awaiting its character, the last f / t, visual mode's text
// object, and the register a copy keeps for a paste the clipboard can't give back.
import type { App } from "../../../app/runtime/app.ts";

export type FindKind = "f" | "F" | "t" | "T";

export interface Range {
  from: number;
  to: number;
  linewise: boolean;
}

export function reverseFind(k: FindKind): FindKind {
  return ({ f: "F", F: "f", t: "T", T: "t" } as const)[k];
}

export interface VimState {
  /** Digits typed before a move (`3 j`, `5 w`), in READ. */
  count: string;
  /** A command waiting for one character (`f`, `t`, a surrounding mark). */
  awaitChar: ((ch: string) => void | Promise<void>) | null;
  /** Which, as the status chip shows it while it waits (`2f`, `T`, `mark to delete?`). */
  awaitKey?: string;
  /** The last f / F / t / T and its character, for ; and ,. */
  lastFind: { kind: FindKind; ch: string } | null;
  /** The last text copied or cut: what a paste puts where the clipboard can't be read back. */
  register: { text: string; linewise: boolean } | null;
  /** Visual mode's i or a, waiting for its object (viw, va"). */
  visualObject?: "i" | "a" | null;
}

export function newVimState(): VimState {
  return { count: "", awaitChar: null, lastFind: null, register: null };
}

/** The count typed before a command (1 without one); reading it clears it. */
export function takeCount(app: App): number {
  const n = Number(app.vim.count) || 1;
  app.vim.count = "";
  return Math.min(n, 10000);
}

/** Pasted text, as a key of its own (`Input.paste`): handled in turn with the keys. */
export const PASTE = "\u0000paste:";
