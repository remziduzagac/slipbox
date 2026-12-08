import { describe, expect, test } from "bun:test";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { makeSandbox, makeVault, harness } from "../../../tui-harness.ts";

// The model harness applies the file-local timeout and sandbox policy.
makeSandbox();

describe("word count, save all, the change list, moving lines", () => {
  test(":wa saves every changed note; ctrl+f v c then a types after the newest change; v c and shift+c walk them", async () => {
    const root = makeVault();
    writeFileSync(join(root, "c.md"), "line one\nline two\nline three\nline four\n");
    const h = await harness({ root, open: "c.md" });
    await h.keys("ctrl+k", "k", "ctrl+home", "end", "a", "!", "escape", "ctrl+end", "end", "a", "?", "escape");
    await h.app.run("file.open notes/alpha.md");
    await h.keys("ctrl+k", "k", "end", "a", "#", "escape");
    await h.app.run("file.save_all");
    expect(readFileSync(join(root, "c.md"), "utf8")).toBe("line one!\nline two\nline three\nline four?\n");
    expect(readFileSync(join(root, "notes", "alpha.md"), "utf8")).toContain("#");
    await h.app.run("history.back");
    const v = h.app.view!;
    const line = () => h.app.currentLayout(v).lines[v.cur.row]!.src;
    // vim's gi, gone with READ's vim keys (PNL-T6): from anywhere, the newest change (its last character), then a.
    await h.keys("ctrl+home", "ctrl+f", "v", "c", "escape", "a", "x", "escape");
    expect(v.buf.source).toContain("line four?x");
    await h.keys("ctrl+home");
    await h.keys("ctrl+f", "v", "c", "escape");
    expect(line()).toBe(4); // the newest change
    await h.keys("ctrl+f", "v", "c", "escape");
    expect(line()).toBe(1);
    await h.keys("ctrl+f", "v", "shift+c", "escape");
    expect(line()).toBe(4);
  });
});
