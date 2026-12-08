import type { Check } from "../check.ts";

export const PALETTE: Check[] = [
  // --- the palette ----------------------------------------------------------------------------
  {
    area: "navigating",
    name: "palette: : and ctrl+shift+p list the commands, each with its key or else its path in a panel; :e opens a note",
    covers: { cases: ["palette"], commands: ["palette.open"] },
    run: async (s) => {
      await s.keys(":");
      await s.see("Commands");
      await s.keys("escape");
      // No leader key (D274): the palette finds nothing, so it isn't find's.
      await s.keys("ctrl+shift+p");
      await s.see("Commands");
      // A command with a key of its own shows it; one with none, its path in a panel, as a message names it (PNL-D35).
      await s.type("next link");
      await s.see(/Next link\s+C-f g k\b/);
      await s.keys("escape", "ctrl+shift+p");
      await s.type("undo");
      await s.see(/Undo\s+ctrl\+z\b/);
      await s.keys("escape");
      await s.ex("e partners-and-names");
      await s.status("partners-and-names.md");
    },
  },
];
