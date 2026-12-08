import { CHIP, MEETING } from "../check.ts";
import type { Session } from "../session.ts";

export const KENJI = "people/kenji-mori.md";

/** Put the cursor on the first match of `text` (find, then back to reading). */
export async function onto(s: Session, text: string): Promise<void> {
  await s.keys("ctrl+f", "f");
  await s.type(text);
  await s.keys("enter", "escape");
}

/**
 * A line typed at the end of the note on screen, as the editing keys do by default (`edit_in = "lens"`): `o` types a
 * line under the last, in the lens; esc closes it, back in RENDER · READ — unsaved.
 */
export async function typedAtEnd(s: Session, text: string): Promise<void> {
  await typingAtEnd(s);
  await s.type(text);
  await s.keys("escape");
  await s.status(CHIP.read, 3000);
}

/** Typing on a new line at the end of the note on screen, in the lens. */
export async function typingAtEnd(s: Session): Promise<void> {
  await s.keys("ctrl+end", "o");
  await s.status(CHIP.lens);
}

/** An agent's line appended to the meeting note. */
export const append = (s: Session, line: string) => s.write(MEETING, `${s.read(MEETING)}\n${line}\n`);
