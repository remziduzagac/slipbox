// What READ kept of vim when its vim keys went (PNL-T6): a key awaiting its character, the register, and the text
// objects SELECT's `i` and `o` select (PNL-D9).

export { type Range, type VimState, newVimState, PASTE } from "./vim/state.ts";
export { linesRange, textObject } from "./vim/motions.ts";
