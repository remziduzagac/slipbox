import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Config } from "../../../../src/core/application/config/config.ts";
import { makeSandbox, makeVault, harness, type Harness } from "../../../tui-harness.ts";

// The model harness applies the file-local timeout and sandbox policy.
const sandbox = makeSandbox();

describe("completion while typing (19.16)", () => {
  const served = (c: Config) => {
    const launcher = join(sandbox, "fake-ls-launcher-3");
    writeFileSync(
      launcher,
      `#!/usr/bin/env node\nawait import(${JSON.stringify(join(import.meta.dir, "../../../fixtures", "fake-lsp.ts"))});\n`,
    );
    c["language-server"] = { fake: { command: launcher, args: ["--stdio"] } };
    c.language = [{ name: "fake", "file-types": ["fk"], "language-servers": ["fake"] }];
  };
  const until = async (ok: () => boolean, ms = 25_000) => {
    for (const t = Date.now(); !ok() && Date.now() - t < ms; ) await Bun.sleep(20);
    return ok();
  };
  const ready = async (h: Harness) => {
    h.app.languages.startServers();
    h.frame();
    expect(await until(() => (h.frame(), h.app.languages.servers!.list()[0]?.state === "running"))).toBe(true);
    h.app.languages.triggers(h.app.view!.buf.abs); // asked once its servers run
    await until(() => h.app.languages.triggers(h.app.view!.buf.abs).completion.length > 0);
  };
  const shown = (h: Harness) => h.app.completion?.shown.map((i) => i.label) ?? [];

  test("a word begun: the server's items after a pause, narrowed as it's typed, under the cursor; tab puts one in", async () => {
    const root = makeVault();
    writeFileSync(join(root, "a.fk"), "alpha beta alpine\n");
    const h = await harness({ root, open: "a.fk", config: served });
    await ready(h);
    await h.keys("o", "a", "l");
    expect(await until(() => shown(h).length > 0)).toBe(true);
    expect(shown(h)).toEqual(["alpha", "alpine"]); // narrowed by "al"
    expect(h.frame()).toMatch(/alpha\s*\n.*alpine/); // drawn, one under the other
    await h.keys("p", "i");
    expect(shown(h)).toEqual(["alpine"]); // narrowed again, not asked again
    await h.keys("tab");
    expect(h.app.view!.buf.source).toBe("alpha beta alpine\nalpine\n");
    expect(h.app.completion).toBeNull();
    expect(h.app.view!.insert).toBe(true);
    await h.keys("space", "z", "q");
    await Bun.sleep(300);
    expect(h.app.completion).toBeNull(); // nothing for zq
    await h.app.languages.servers!.stopAll();
  });

  test("ctrl+n and alt+/ beside a server ask it where nothing typed would (KEY-D6): its list, not the open files' words", async () => {
    const root = makeVault();
    writeFileSync(join(root, "a.fk"), "alpha beta\n");
    const h = await harness({ root, open: "a.fk", config: served });
    await ready(h);
    // A line opened: no word begun, no trigger typed, so nothing asks by itself.
    await h.keys("o");
    await Bun.sleep(300);
    expect(h.app.completion).toBeNull();
    await h.keys("ctrl+n");
    expect(await until(() => shown(h).length === 2)).toBe(true);
    expect(h.app.completion?.words).not.toBe(true);
    await h.keys("escape", "escape", "o", "alt+/"); // the list closed, then READ (KEY-D19)
    expect(await until(() => shown(h).length === 2)).toBe(true);
    await h.keys("escape");
    await h.app.languages.servers!.stopAll();
  });

  test("a snippet (25.8): its stops in turn — the placeholder replaced by what's typed, its mirrors following — then $0", async () => {
    const root = makeVault();
    writeFileSync(join(root, "a.fk"), "SNIPPETS\n");
    const h = await harness({ root, open: "a.fk", config: served });
    await ready(h);
    const text = () => h.app.view!.buf.source;
    await h.keys("o", "f", "o");
    expect(await until(() => shown(h)[0] === "fori")).toBe(true);
    await h.keys("tab");
    // Expanded: the mirrors given the placeholder, the tab the file's two spaces, the new lines the line's indent.
    expect(text()).toBe("SNIPPETS\nfor (ix = 0; ix < n; ix++) {\n  \n}\n");
    expect(h.app.snippet).not.toBeNull();
    // The first stop's placeholder marked as selected, the cursor on it; typed over, the mirrors follow.
    const c = h.canvas();
    const y = c.rows.findIndex((r) => r.join("").includes("for (ix = 0"));
    // Its second cell: the cursor's on the first.
    expect(c.styles[y]![c.rows[y]!.join("").indexOf("x = 0")]!.bg).toBe(h.app.theme.roles.selection.bg!);
    expect(c.styles[y]![c.rows[y]!.join("").indexOf(" = 0")]!.bg).not.toBe(h.app.theme.roles.selection.bg!);
    await h.keys("j", "j");
    expect(text()).toBe("SNIPPETS\nfor (jj = 0; jj < n; jj++) {\n  \n}\n");
    await h.keys("tab", "l", "e", "n");
    expect(text()).toBe("SNIPPETS\nfor (jj = 0; jj < len; jj++) {\n  \n}\n");
    // shift+tab back to the first, then on to $0: inside the block, the session over.
    await h.keys("shift+tab", "backspace", "k", "tab", "tab");
    expect(text()).toBe("SNIPPETS\nfor (k = 0; k < len; k++) {\n  \n}\n");
    expect(h.app.snippet).toBeNull();
    await h.keys("x", "escape");
    expect(text()).toBe("SNIPPETS\nfor (k = 0; k < len; k++) {\n  x\n}\n");
    await h.app.languages.servers!.stopAll();
  });

  test("a snippet's placeholder kept by a move, typed into there; a nested stop gone with its parent's placeholder; :e! ends it", async () => {
    const root = makeVault();
    writeFileSync(join(root, "a.fk"), "SNIPPETS\n");
    const h = await harness({ root, open: "a.fk", config: served });
    await ready(h);
    const text = () => h.app.view!.buf.source;
    await h.keys("o", "f", "o");
    expect(await until(() => shown(h)[0] === "fori")).toBe(true);
    await h.keys("tab", "right", "q");
    // The move kept "ix": q went in after its i, the mirrors following.
    expect(text()).toBe("SNIPPETS\nfor (iqx = 0; iqx < n; iqx++) {\n  \n}\n");
    // The snippet ended, then READ; the move closed an undo step (KEY-D26): q, then the snippet.
    await h.keys("escape", "escape", "ctrl+z");
    expect(text()).toBe("SNIPPETS\nfor (ix = 0; ix < n; ix++) {\n  \n}\n");
    await h.keys("ctrl+z");
    expect(text()).toBe("SNIPPETS\n");
    await h.keys("o", "n", "e");
    expect(await until(() => shown(h)[0] === "nest")).toBe(true);
    await h.keys("tab");
    expect(text()).toBe("SNIPPETS\nf(a, b)\n");
    // Typed over the outer placeholder: the inner stop goes with it; tab is $0, after the ).
    await h.keys("z", "tab");
    expect(h.app.snippet).toBeNull();
    await h.keys("q");
    expect(text()).toBe("SNIPPETS\nf(z)q\n");
    // A snippet when the note is reverted (:e!): over with insert.
    await h.keys("escape", "o", "f", "o");
    expect(await until(() => shown(h)[0] === "fori")).toBe(true);
    await h.keys("tab");
    expect(h.app.snippet).not.toBeNull();
    // Saved with it: reverting changes no text, and still ends it.
    await h.keys("ctrl+s");
    await h.app.run("file.revert");
    expect(h.app.snippet).toBeNull();
    await h.app.languages.servers!.stopAll();
  });

  test("a snippet's choice (the first), its variable's value; an import added above moves its stops; esc ends it", async () => {
    const root = makeVault();
    writeFileSync(join(root, "a.fk"), "SNIPPETS\n");
    const h = await harness({ root, open: "a.fk", config: served });
    await ready(h);
    const text = () => h.app.view!.buf.source;
    await h.keys("o", "p", "i");
    expect(await until(() => shown(h)[0] === "pick")).toBe(true);
    await h.keys("tab");
    expect(text()).toBe("SNIPPETS\npick(one, a)\n");
    // On to the variable's stop; a backspace takes its placeholder.
    await h.keys("tab", "backspace", "b");
    expect(text()).toBe("SNIPPETS\npick(one, b)\n");
    await h.keys("escape"); // the snippet ends, typing going on (KEY-D19)
    expect(h.app.snippet).toBeNull();
    expect(h.app.view!.insert).toBe(true);
    // Typing again: tab indents, no stop to go to.
    await h.keys("escape", "o", "i", "m");
    expect(await until(() => shown(h)[0] === "imp")).toBe(true);
    await h.keys("tab");
    expect(text()).toBe("import x\nSNIPPETS\npick(one, b)\nuse(it)\n");
    await h.keys("z");
    expect(text()).toBe("import x\nSNIPPETS\npick(one, b)\nuse(z)\n");
    // Moving off the stop ends it: tab indents again.
    await h.keys("end", "tab");
    expect(h.app.snippet).toBeNull();
    expect(text()).toBe("import x\nSNIPPETS\npick(one, b)\n  use(z)\n");
    await h.keys("escape");
    await h.app.languages.servers!.stopAll();
  });

  test("after a trigger character at once: ctrl+n moves, enter puts it in with its import; escape closes, the next leaves typing", async () => {
    const root = makeVault();
    writeFileSync(join(root, "a.fk"), "start\n");
    const h = await harness({ root, open: "a.fk", config: served });
    await ready(h);
    await h.keys("o", "x", ".");
    expect(await until(() => shown(h).length === 2)).toBe(true);
    expect(shown(h)).toEqual(["member", "method"]);
    await h.keys("ctrl+n", "enter");
    expect(h.app.view!.buf.source).toBe("import x\nstart\nx.method\n");
    expect(h.app.view!.insert).toBe(true);
    await h.keys("space", "y", ".");
    expect(h.app.view!.buf.source).toBe("import x\nstart\nx.method y.\n"); // the cursor moved down with its line
    expect(await until(() => shown(h).length === 2)).toBe(true);
    await h.keys("ctrl+e"); // closed, still typing
    expect(h.app.completion).toBeNull();
    expect(h.app.view!.insert).toBe(true);
    await h.keys(".");
    expect(await until(() => shown(h).length === 2)).toBe(true);
    await h.keys("escape");
    expect(h.app.completion).toBeNull();
    expect(h.app.view!.insert).toBe(true); // the popup first (KEY-D19)
    await h.keys("escape");
    expect(h.app.view!.insert).toBe(false);
    await h.app.languages.servers!.stopAll();
  });

  test("ctrl+n and alt+/ where the server offers nothing: the open files' words; an ask by itself closes silently", async () => {
    const words = (h: Harness) => (h.app.completion?.words ? shown(h) : []);
    for (const [marker, key] of [
      ["EMPTY", "ctrl+n"],
      ["NOANSWER", "alt+/"],
    ] as const) {
      const root = makeVault();
      writeFileSync(join(root, "a.fk"), `${marker} alpha alpine\n`);
      const h = await harness({ root, open: "a.fk", config: served });
      await ready(h);
      // A word begun asks by itself after a pause: nothing comes, nothing opens, nothing's said.
      const said = h.app.messages.length;
      await h.keys("o", "a", "l");
      await Bun.sleep(400);
      expect([marker, h.app.completion, h.app.messages.length]).toEqual([marker, null, said]);
      await h.keys(key);
      expect(await until(() => words(h).length > 0)).toBe(true);
      expect([marker, words(h)]).toEqual([marker, ["alpha", "alpine"]]);
      // A word found nowhere: said, as without a server.
      await h.keys("escape", "escape", "o", "q", "q", key);
      expect(await until(() => h.app.messages.at(-1)?.text === "no word in the open files starts with qq")).toBe(true);
      await h.app.languages.servers!.stopAll();
    }
    // Items, none of them the word typed keeps: the words too (the server offers words of three letters or more).
    const root = makeVault();
    writeFileSync(join(root, "a.fk"), "alpha beta qx\n");
    const h = await harness({ root, open: "a.fk", config: served });
    await ready(h);
    await h.keys("o", "q", "ctrl+n");
    expect(await until(() => words(h).length > 0)).toBe(true);
    expect(words(h)).toEqual(["qx"]);
    await h.app.languages.servers!.stopAll();
  });

  test("ctrl+n waits a second for the server, then the open files' words, its late answer dropped; by itself it waits", async () => {
    const words = (h: Harness) => (h.app.completion?.words ? shown(h) : []);
    const root = makeVault();
    // The server answers in a second and a half.
    writeFileSync(join(root, "a.fk"), "OVERASECOND alpha alpine\n");
    const h = await harness({ root, open: "a.fk", config: served });
    await ready(h);
    // A word begun asks by itself: its list waits for the answer, however late.
    await h.keys("o", "a", "l");
    await Bun.sleep(1000);
    expect(h.app.completion).toBeNull();
    expect(await until(() => shown(h).length > 0, 5000)).toBe(true);
    expect([h.app.completion?.words, shown(h)]).toEqual([undefined, ["alpha", "alpine"]]);
    // ctrl+n asks too: nothing before a second, then the words, and the server's answer coming after leaves them.
    await h.keys("escape", "escape", "o", "a", "l", "ctrl+n");
    await Bun.sleep(300);
    expect(h.app.completion).toBeNull();
    expect(await until(() => words(h).length > 0, 5000)).toBe(true);
    expect(words(h)).toEqual(["alpha", "alpine"]);
    await Bun.sleep(1500);
    expect([h.app.completion?.words, words(h)]).toEqual([true, ["alpha", "alpine"]]);
    await h.keys("escape");
    await h.app.languages.servers!.stopAll();
  });

  test("ctrl+n's second passed with no word for what's typed: said, and the server's answer still shown when it comes", async () => {
    const root = makeVault();
    // The server answers in a second and a half, with the file's words: the one typed among them, which the open files'
    // words leave out (it's the one being completed).
    writeFileSync(join(root, "a.fk"), "OVERASECOND alpha\n");
    const h = await harness({ root, open: "a.fk", config: served });
    await ready(h);
    await h.keys("o", "z", "q", "x", "ctrl+n");
    expect(await until(() => h.app.messages.at(-1)?.text === "no word in the open files starts with zqx", 5000)).toBe(
      true,
    );
    expect(h.app.completion).toBeNull();
    expect(await until(() => shown(h).length > 0, 5000)).toBe(true);
    expect([h.app.completion?.words, shown(h)]).toEqual([undefined, ["zqx"]]);
    await h.keys("escape");
    await h.app.languages.servers!.stopAll();
    // Its answer empty when it comes: nothing more, the words not looked for, nor said, again.
    const empty = makeVault();
    writeFileSync(join(empty, "a.fk"), "OVERASECOND EMPTY alpha\n");
    const e = await harness({ root: empty, open: "a.fk", config: served });
    await ready(e);
    await e.keys("o", "z", "q", "x", "ctrl+n");
    expect(await until(() => e.app.messages.at(-1)?.text === "no word in the open files starts with zqx", 5000)).toBe(
      true,
    );
    const said = e.app.messages.length;
    await Bun.sleep(1200);
    expect([e.app.completion, e.app.messages.length]).toEqual([null, said]);
    await e.app.languages.servers!.stopAll();
  });

  test("ctrl+n, then esc, a move and typing again within the second: no words there, nor the server's answer", async () => {
    const root = makeVault();
    writeFileSync(join(root, "a.fk"), "OVERASECOND alpha alpine\nsecond line\n");
    const h = await harness({ root, open: "a.fk", config: served });
    await ready(h);
    await h.keys("end", "a", "space", "a", "l", "ctrl+n", "escape", "down", "i");
    expect(h.app.view!.insert).toBe(true);
    // Past the second, then past the server's answer: nothing opened on the line typing went on at.
    await Bun.sleep(1200);
    expect(h.app.completion).toBeNull();
    await Bun.sleep(800);
    expect(h.app.completion).toBeNull();
    await h.keys("escape");
    await h.app.languages.servers!.stopAll();
  });

  test("ctrl+n, then the word typed on before the answer: the keys' ask answers for it, its words where it has none", async () => {
    const words = (h: Harness) => (h.app.completion?.words ? shown(h) : []);
    const root = makeVault();
    // The server answers nothing, 300 ms late: after the next letter, and the pause's ask that letter would make.
    writeFileSync(join(root, "a.fk"), "SLOW EMPTY alpha alpine\n");
    const h = await harness({ root, open: "a.fk", config: served });
    await ready(h);
    await h.keys("o", "a", "ctrl+n", "l");
    expect(await until(() => words(h).length > 0, 3000)).toBe(true);
    expect(words(h)).toEqual(["alpha", "alpine"]);
    await h.keys("escape");
    await h.app.languages.servers!.stopAll();
  });

  test("the last ask's answer stands: a pause's ask gives way to a trigger's, an older answer arriving late is dropped", async () => {
    const root = makeVault();
    writeFileSync(join(root, "a.fk"), "SLOW start\n");
    const h = await harness({ root, open: "a.fk", config: served });
    await ready(h);
    const members = ["member", "method"];
    // A word's pause asks (answered late); then `.` asks again before that answer comes.
    await h.keys("o", "s", "t");
    await Bun.sleep(150);
    await h.keys(".");
    expect(await until(() => shown(h).length === 2)).toBe(true);
    await Bun.sleep(400);
    expect(shown(h)).toEqual(members);
    // `.` right after a word begun: its pause never asks.
    await h.keys("escape", "o", "x", ".");
    expect(await until(() => shown(h).length === 2)).toBe(true);
    await Bun.sleep(500);
    expect(shown(h)).toEqual(members);
    await h.app.languages.servers!.stopAll();
  });

  test("signature help: after ( the signature, its parameter marked; after , the next; ) closes it", async () => {
    const root = makeVault();
    writeFileSync(join(root, "a.fk"), "start\n");
    const h = await harness({ root, open: "a.fk", config: served });
    await ready(h);
    await h.keys("o", "f", "n", "(");
    expect(await until(() => h.app.signature !== null)).toBe(true);
    const marked = () => h.app.signature!.label.slice(...h.app.signature!.active!);
    expect(marked()).toBe("a: number");
    expect(h.frame()).toContain("fn(a: number, b: string)");
    await h.keys("1", ",");
    expect(await until(() => marked() === "b: string")).toBe(true);
    await h.keys(")");
    expect(h.app.signature).toBeNull();
    await h.app.languages.servers!.stopAll();
  });

  test("up from the first item wraps to the last, ctrl+n from the last to the first; backspace to the word's start closes the popup", async () => {
    const root = makeVault();
    writeFileSync(join(root, "a.fk"), "alpha beta alpine\n");
    const h = await harness({ root, open: "a.fk", config: served });
    await ready(h);
    await h.keys("o", "x", ".");
    expect(await until(() => shown(h).length === 2)).toBe(true);
    await h.keys("up");
    expect(h.app.completion!.selected).toBe(1);
    await h.keys("ctrl+n");
    expect(h.app.completion!.selected).toBe(0);
    await h.keys("up", "enter");
    expect(h.app.view!.buf.source).toBe("import x\nalpha beta alpine\nx.method\n");
    await h.keys("escape", "o", "a", "l");
    expect(await until(() => shown(h).length > 0)).toBe(true);
    await h.keys("backspace");
    expect(shown(h).slice(0, 2)).toEqual(["alpha", "alpine"]); // "a": open still
    await h.keys("backspace");
    expect(h.app.completion).toBeNull(); // nothing typed of a word
    await Bun.sleep(300);
    expect(h.app.completion).toBeNull(); // and not asked again
    await h.app.languages.servers!.stopAll();
  });

  test("signature help closes when the server has none for where the cursor is", async () => {
    const root = makeVault();
    writeFileSync(join(root, "a.fk"), "start\n");
    const h = await harness({ root, open: "a.fk", config: served });
    await ready(h);
    await h.keys("o", "f", "n", "(");
    expect(await until(() => h.app.signature !== null)).toBe(true);
    await h.keys("enter", ","); // a new line: no call being typed there
    expect(await until(() => h.app.signature === null)).toBe(true);
    await h.app.languages.servers!.stopAll();
  });

  test("`(` ends the word: signature help slow to answer, the pause after `fn` asks for no completion (#37)", async () => {
    const root = makeVault();
    writeFileSync(join(root, "a.fk"), "LATESIG start\n");
    const h = await harness({ root, open: "a.fk", config: served });
    await ready(h);
    await h.keys("o", "f", "n", "(");
    expect(await until(() => h.app.signature !== null)).toBe(true); // 300 ms: the word's pause (100 ms) long past
    expect(h.app.completion).toBeNull();
    // enter a new line, not a word picked from a popup.
    await h.keys("enter", ",");
    expect(h.app.view!.buf.source).toMatch(/^LATESIG start\nfn\(\n *,\n$/); // indented as after a `(`
    expect(await until(() => h.app.signature === null)).toBe(true);
    await h.app.languages.servers!.stopAll();
  });

  test("signature help answered late, the first argument typed meanwhile: shown all the same", async () => {
    const root = makeVault();
    writeFileSync(join(root, "a.fk"), "LATESIG start\n");
    const h = await harness({ root, open: "a.fk", config: served });
    await ready(h);
    // `x` typed before the answer (300 ms) comes: the word's pause tells the server the newer text first.
    await h.keys("o", "f", "n", "(", "x");
    expect(await until(() => h.app.signature !== null, 3000)).toBe(true);
    expect(h.app.signature!.label).toBe("fn(a: number, b: string)");
    await h.app.languages.servers!.stopAll();
  });

  test("signature help answered late, after `)` closed it: it stays closed", async () => {
    const root = makeVault();
    writeFileSync(join(root, "a.fk"), "LATESIG start\n");
    const h = await harness({ root, open: "a.fk", config: served });
    await ready(h);
    await h.keys("o", "f", "n", "(", ")");
    await Bun.sleep(600); // its answer come and gone
    expect(h.app.signature).toBeNull();
    await h.app.languages.servers!.stopAll();
  });

  test("`[[` in a note whose server asks at `[`: its answer to the first, come late, leaves the link's list (#48)", async () => {
    const root = makeVault();
    writeFileSync(join(root, "a.md"), "SLOW start\n"); // SLOW: the answer to the first `[` comes 300 ms late
    writeFileSync(join(root, "b.md"), "# B\n");
    const notes = (c: Config) => {
      served(c);
      c["language-server"]!.fake!.args = ["--stdio", "--brackets"];
      c.language = [{ name: "notes", "file-types": ["md"], "language-servers": ["fake"] }];
    };
    const h = await harness({ root, open: "a.md", config: notes });
    await ready(h);
    expect(h.app.languages.triggers(h.app.view!.buf.abs).completion).toContain("[");
    await h.keys("o", "[", "[");
    expect(h.app.completion?.links).toBe("wiki");
    const links = shown(h);
    expect(links).toContain("./b.md");
    await new Promise((r) => setTimeout(r, 450)); // the server's answer come
    expect([h.app.completion?.links, shown(h)]).toEqual(["wiki", links]);
    await h.app.languages.servers!.stopAll();
  });

  test("`(` ends the word: the word's items asked for before it, answered late, open no popup after it (#37)", async () => {
    const root = makeVault();
    writeFileSync(join(root, "a.fk"), "SLOW start\n"); // SLOW: a word's items answered 300 ms late
    const h = await harness({ root, open: "a.fk", config: served });
    await ready(h);
    await h.keys("o", "f", "n");
    await new Promise((r) => setTimeout(r, 150)); // the pause passed: asked for `fn`'s items
    await h.keys("(");
    await new Promise((r) => setTimeout(r, 450)); // their answer come
    expect(h.app.completion).toBeNull();
    await h.app.languages.servers!.stopAll();
  });
});
