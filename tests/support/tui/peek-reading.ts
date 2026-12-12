import type { Harness } from "../../tui-harness.ts";
import { peekOf } from "../../../src/tui/documents/navigation/peek.ts";

/** The peek's backlinks, once their thread has answered. */
export async function read(h: Harness): Promise<string> {
  await peekOf(h.app)?.reading;
  return h.app.view!.buf.source;
}

/** Inside a peek, the cursor onto the next link down (or up): the peek's `k` (or `shift+k`), `ctrl+f g k`'s letters,
 *  since FIND would close the peek (PNL-D7, PNL-D35). */
export async function toLink(h: Harness, way: "down" | "up" = "down"): Promise<void> {
  const from = h.app.linking.linkUnderCursor(h.app.view!);
  await h.keys(way === "down" ? "k" : "shift+k");
  const at = h.app.linking.linkUnderCursor(h.app.view!);
  if (at < 0 || at === from) throw new Error(`no link ${way} from here`);
}
