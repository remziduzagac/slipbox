import type { Check } from "../check.ts";
import { sleep } from "../session.ts";

export const WHICH_KEY: Check[] = [
  // --- which-key ------------------------------------------------------------------------------
  {
    area: "navigating",
    name: "which-key: the leader's groups at once, a prefix's entries after its delay; backspace goes up, esc closes",
    covers: { cases: ["which-key"] },
    options: {
      size: { cols: 120, rows: 30 },
      config: '[input]\nwhich_key_delay_ms = 1500\n[groups]\n"leader n" = "NOTES: what only a note has, named here"\n',
    },
    run: async (s) => {
      // The leader: its groups at once, delay or not.
      s.term.key("space");
      await s.until(() => s.rowOf("+tabs") >= 0 && s.rowOf("+session") >= 0, 1000, "the leader's groups at once");
      await s.see("what only a note has, named here");
      await s.see("About slipbox");
      await s.see("Background work");
      // Each group named for what it acts on (D274); finding, files and folders are ctrl+f's (PNL-D19).
      for (const group of ["+file", "+NOTES", "+vault"]) await s.see(group);
      for (const gone of ["+find", "+directory", "+links", "+history"]) s.expect(s.rowOf(gone) < 0, `${gone} gone`);
      // Into the note's group, `n`: its entries; backspace back up to the groups; esc closes.
      await s.keys("n");
      await s.see("Lens / rendered");
      await s.see("Footnotes: open, focus, close");
      await s.keys("backspace");
      await s.until(() => s.rowOf("+tabs") >= 0 && s.rowOf("Lens / rendered") < 0, 3000, "backspace up to the groups");
      await s.keys("escape");
      await s.until(() => s.rowOf("+tabs") < 0, 3000, "esc closing the popup");
      // ctrl+w, another prefix (READ's g and z went with its vim keys, PNL-T6): nothing until its delay (1.5 s here),
      // then its entries.
      s.term.key("ctrl+w");
      await sleep(400); // well inside the delay: a popup now would be early
      s.expect(s.rowOf("› window: split") < 0, "ctrl+w's popup before its delay");
      await s.see("› window: split", 4000);
      await s.see("Split side by side");
      await s.keys("escape");
      await s.notSee("› window: split");
    },
  },
  {
    area: "navigating",
    name: "which-key: FIND's space, g and v groups list every key under them, each titled with what it holds",
    covers: { cases: ["which-key"] },
    options: { config: "[input]\nwhich_key_delay_ms = 100\n" },
    run: async (s) => {
      /** The popup's entry for `key`: a row with the key as drawn, then its name. */
      const entry = (key: string, name: string) =>
        new RegExp(`(^|\\s)${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s+(→\\s+)?${name}`);
      // READ's z, [ and ] went with its vim keys (PNL-T6): their work is in FIND's groups, whose popup is the panel's,
      // titled with the chord, the group's key and its name.
      const popup = async (group: string, title: RegExp, entries: [string, string][]) => {
        await s.keys("ctrl+f", group);
        await s.see(title);
        for (const [key, name] of entries) await s.see(entry(key, name));
        await s.keys("escape");
        await s.notSee(title);
      };
      await popup("space", /› ␣ › reading|› space › reading/, [
        ["d", "Half page down"],
        ["z", "Cursor's line to the middle, top, bottom"],
        ["S-h", "Top of the screen"],
        ["S-g", "Bottom of note"],
      ]);
      await popup("g", /› g › go to/, [
        ["h", "Next heading"],
        ["S-h", "Previous heading"],
        ["k", "Next link"],
        ["s", "Next misspelt word"],
        ["t", "Next of this type"],
      ]);
      await popup("v", /› v › history/, [
        ["c", "Older change"],
        ["S-c", "Newer change"],
      ]);
    },
  },
];
