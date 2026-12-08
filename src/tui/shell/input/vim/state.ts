// What READ kept of vim's state when its vim keys went (PNL-T6): a key awaiting its character (a surrounding mark, a
// text object's mark from the palette), and the register a copy keeps for a paste the clipboard can't give back.

export interface Range {
  from: number;
  to: number;
  linewise: boolean;
}

export interface VimState {
  /** A command waiting for one character (a surrounding mark, a text object's mark). */
  awaitChar: ((ch: string) => void | Promise<void>) | null;
  /** Which, as the status chip shows it while it waits (`mark to delete?`). */
  awaitKey?: string;
  /** The last text copied or cut: what a paste puts where the clipboard can't be read back. */
  register: { text: string; linewise: boolean } | null;
}

export function newVimState(): VimState {
  return { awaitChar: null, register: null };
}

/** Pasted text, as a key of its own (`Input.paste`): handled in turn with the keys. */
export const PASTE = "\u0000paste:";
