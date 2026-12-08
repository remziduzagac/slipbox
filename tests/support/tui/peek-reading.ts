import type { Harness } from "../../tui-harness.ts";
import { peekOf } from "../../../src/tui/documents/navigation/peek.ts";

/** The peek's backlinks, once their thread has answered. */
export async function read(h: Harness): Promise<string> {
  await peekOf(h.app)?.reading;
  return h.app.view!.buf.source;
}

/**
 * Inside a peek, the cursor onto the next link down (or up), a word at a time (`alt+right`, `alt+left`: a link's text
 * starts a word, and a word move goes on to the next row), as a peek reads: FIND's `g k` would close it (PNL-D7), and
 * `] l` went with READ's vim keys (PNL-T6).
 */
export async function toLink(h: Harness, way: "down" | "up" = "down"): Promise<void> {
  const from = h.app.linking.linkUnderCursor(h.app.view!);
  const key = way === "down" ? "alt+right" : "alt+left";
  for (let i = 0; i < 200; i++) {
    await h.keys(key);
    const at = h.app.linking.linkUnderCursor(h.app.view!);
    if (at >= 0 && at !== from) return;
  }
  throw new Error(`no link ${way} from here`);
}
