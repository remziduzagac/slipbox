import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { makeSandbox, makeVault, harness } from "../../../tui-harness.ts";
import { placeAt } from "../../../../src/tui/documents/editing/editing.ts";

// The model harness applies the file-local timeout and sandbox policy.
makeSandbox();

describe("review cycle 2 (TUI navigation)", () => {
  test("enter follows a link in SOURCE · READ; in the lens, where enter types, the palette's Follow link — the note in READ", async () => {
    for (const mode of ["v", "l"]) {
      const root = makeVault();
      writeFileSync(join(root, "s.md"), "# S\n\nSee [alpha](notes/alpha.md) and [beta](notes/beta.md).\n");
      const h = await harness({ root, open: "s.md", width: 100, height: 30 });
      const v = h.app.view!;
      await h.keys(...(mode === "v" ? ["ctrl+k", "k"] : ["space", "n", "l"]));
      h.app.moveCursor(v, {
        row: h.app.currentLayout(v).lines.findIndex(
          (l) =>
            l.srcMap &&
            l.spans
              .map((x) => x.text)
              .join("")
              .includes("See ["),
        ),
        col: 0,
      });
      if (mode === "v")
        await h.keys("right", "right", "right", "right", "enter"); // on its `[`
      else {
        expect(v.insert).toBe(true);
        placeAt(h.app, v, v.buf.source.indexOf("[alpha"), true);
        await h.app.run("link.follow");
      }
      expect(h.app.view!.buf.rel).toBe("notes/alpha.md");
      // A note reached from the lens opens in READ (KEY-D25).
      expect([mode, h.app.view!.live ?? false, h.app.view!.insert ?? false]).toEqual([mode, false, false]);
    }
  });
});

describe("review cycle 5 (TUI, behaviour no test had pinned)", () => {
  const LINKS =
    "# M\n\n[to alpha](notes/alpha.md) [two](notes/alpha.md#section-two) [far](#far) [broken](nope.pdf)\n\nfiller\n\n## Far\n\nend\n";

  test("in source mode the markdown link under the cursor is followed too", async () => {
    const root = makeVault();
    writeFileSync(join(root, "m.md"), LINKS);
    const h = await harness({ root, open: "m.md", width: 160, height: 40 });
    await h.keys("ctrl+k", "k", "down", "down", "right", "right", "enter");
    expect(h.app.view!.buf.rel).toBe("notes/alpha.md");
  });
});
