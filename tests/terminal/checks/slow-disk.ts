// A slow disk (T12, #9): what reads one off the main thread — home's walk and the background index's, the explorer's
// listings, the vault open's own folders' too (SD-T7), the watcher's looks (SD-T3), the TUI's look each second (SD-T4),
// a vault's session as it's gone into (SD-T9), the start's walk (SD-T10) — never holds up the keys or the screen, and
// still does what it did. The disk a check can't mount is slipbox's own stand-in
// (`SLIPBOX_SLOW_DISK=<folder name>:<ms>[:<deadline ms>[:<stat ms>]]`): a folder of that name takes so long to list, on
// whichever thread lists it — and, given a fourth part, each stat and read of what's in it so long on a disk thread.
// Each check builds a small home of its own.

import { chmodSync, copyFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { placeholderCell } from "../../../src/tui/shell/terminal/placeholders.ts";
import { type Check, explorerOpen, explorerRow, follow, goInto, leader, open, switcherListed, find } from "../check.ts";
import type { Session } from "../session.ts";
import { crumbs, git, lastMessage, listed } from "../support/links.ts";
import { exits } from "../support/navigation.ts";
import { markOf } from "../support/vaults.ts";

/** The folder name every check's slow disk has. */
const SLOW = "slowdisk";

/** A small home: a vault `notes` (its index open), `slowdisk` beside it (a note linking to the index), folders before
 *  and after it; `more`, any other files (`~/…`). */
function smallHome(s: Session, more: Record<string, string> = {}): void {
  const files: Record<string, string> = {
    "~/notes/.slipbox/config.toml": "",
    "~/notes/index.md": "# Index\n\nThe notes' own index.\n",
    "~/todo.md": "# To do\n",
    "~/aaa/a.md": "# A\n",
    [`~/${SLOW}/far.md`]: "# Far\n\nLinks to [the index](../notes/index.md).\n",
    "~/zzz/z.md": "# Z\n",
    ...more,
  };
  for (const [rel, text] of Object.entries(files)) s.write(rel, text);
}

/** How long a key is waited for (ms): `ctrl+p`, until its switcher is drawn; then closed. */
async function answered(s: Session): Promise<number> {
  const at = performance.now();
  await s.keys("ctrl+p");
  await s.see(/Open note \(\d+\)/, 30_000);
  const ms = performance.now() - at;
  await s.keys("escape");
  await s.notSee(/Open note \(\d+\)/);
  return Math.round(ms);
}

/** Keys pressed while the background index works (it works a second after the last one): every one answered within
 *  a second, until `done` — the slow folder's read ending on its thread, never here. */
async function keysAnswered(s: Session, done: () => boolean, within = 60_000): Promise<void> {
  const waits: number[] = [];
  const end = performance.now() + within;
  while (!done() && performance.now() < end) {
    await Bun.sleep(1600);
    waits.push(await answered(s));
  }
  s.expect(done(), "the background index's work done");
  s.expect(Math.max(...waits) < 1000, `every key answered within a second meanwhile: ${waits.join(", ")} ms`);
}

/** The backlinks of the note open (`ctrl+f k b`), asked until `row` is among them. */
async function backlinkFrom(s: Session, row: RegExp): Promise<void> {
  await s.retry(
    async () => {
      if (s.rowOf("Linking to") >= 0) await s.keys("escape");
      await find(s, "k", "b");
    },
    () => s.rowOf(row) >= 0,
    `the backlink from ${row.source}`,
    1500,
    30_000,
  );
  await s.keys("escape");
}

/** The background index's place, as it keeps it. */
function progress(s: Session): { found: number; indexed: number; current: string | null; passFinished: string | null } {
  try {
    return JSON.parse(s.read(`${s.dir}/state/slipbox/autoindex.json`));
  } catch {
    return { found: 0, indexed: 0, current: null, passFinished: null };
  }
}

/** The explorer's view a folder up from the vault, at home: its folders listed. */
async function viewAtHome(s: Session): Promise<void> {
  await explorerOpen(s);
  await s.keys("-");
  await s.until(() => crumbs(s).startsWith("~ ›"), 5000, "the view at home");
  await s.until(() => listed(s, new RegExp(`\\s${SLOW}$`)), 5000, "home's folders listed");
}

/** The explorer's selected row, by the path `shift+y` copies of it. */
export async function selectedPath(s: Session): Promise<string> {
  await s.keys("shift+y");
  await s.settle();
  return s.clipboard().trim();
}

const BACKGROUND = "[index]\nbackground = true\nidle_seconds = 1\n";

/** A picture of the reference set's, copied onto a check's slow disk. */
const WHITEBOARD = fileURLToPath(
  new URL("../../../examples/home/notes/attachments/whiteboard-2026-08-26.png", import.meta.url),
);

/** Whether a picture is drawn on screen: Kitty's placeholder cells, a terminal's that draws its graphics. */
const pictured = (s: Session): boolean => s.term.cells().some((line) => line.some((c) => !!placeholderCell(c.text)));

export const SLOW_DISK: Check[] = [
  {
    area: "links-and-files",
    name: "slow disk: the background index — home's walk and a vault it finds, each reading a folder that answers slowly on a thread of their own: every key answered meanwhile; their notes indexed, their links backlinks",
    covers: { cases: ["vault", "links/backlinks"], commands: ["backlinks.open"] },
    alone: true,
    options: {
      startAt: "home/notes/index.md",
      config: BACKGROUND,
      env: { SLIPBOX_SLOW_DISK: `${SLOW}:2500` },
      setup: (s) =>
        smallHome(s, {
          "~/found/.slipbox/config.toml": "",
          [`~/found/${SLOW}/f.md`]: "# F\n\nLinks to [the index](../../notes/index.md).\n",
        }),
    },
    run: async (s) => {
      await s.where(/^~\/notes(?: │|$)/, /index\.md/);
      await keysAnswered(s, () => progress(s).passFinished !== null);
      s.expect(progress(s).indexed >= 2, `the vaults found indexed: ${JSON.stringify(progress(s))}`);
      // Home's own note, and the vault's it found, each a backlink of the index.
      await backlinkFrom(s, new RegExp(`${SLOW}/far\\.md`));
      await backlinkFrom(s, new RegExp(`found.*${SLOW}/f\\.md`));
    },
  },
  {
    area: "links-and-files",
    name: "slow disk: home open, its walk reading a folder that answers slowly on a thread of its own — every key answered meanwhile; its notes, and one an agent wrote meanwhile, in the switcher once walked",
    covers: { cases: ["vault"], commands: [] },
    alone: true,
    options: {
      startAt: "home",
      config: "[index]\nidle_seconds = 1\n",
      env: { SLIPBOX_SLOW_DISK: `${SLOW}:2500` },
      setup: (s) => smallHome(s),
    },
    run: async (s) => {
      await s.where("~", /todo\.md/);
      // An agent's note, written while home is walked.
      s.expect(s.cliIn("~/", "write", "made.md", "# Made", "--create").code === 0, "the agent's note written");
      // Keys while home is walked, each answered within a second, until its walk has the slow folder's note.
      const waits: number[] = [];
      let walked = false;
      for (let i = 0; i < 30 && !walked; i++) {
        await Bun.sleep(1600);
        const at = performance.now();
        await s.keys("ctrl+p");
        await s.see(/Open note \(\d+\)/, 30_000);
        waits.push(Math.round(performance.now() - at));
        await s.type("far");
        await s.settle();
        walked = s.rowOf(new RegExp(`${SLOW}/far\\.md`)) >= 0;
        await s.keys("escape");
      }
      s.expect(walked, "home walked: far.md in the switcher");
      s.expect(Math.max(...waits) < 1000, `every key answered within a second meanwhile: ${waits.join(", ")} ms`);
      await s.keys("ctrl+p");
      await s.type("made");
      await s.see(/made\.md/, 5000);
      await s.keys("escape");
    },
  },
  {
    area: "links-and-files",
    name: "slow disk: home's walk given up on — a folder that doesn't answer in time: said, the keys answered meanwhile, never walked on the main thread instead",
    covers: { cases: ["vault"], commands: [] },
    alone: true,
    options: {
      startAt: "home/notes/index.md",
      config: BACKGROUND,
      env: { SLIPBOX_SLOW_DISK: `${SLOW}:8000:1500` },
      setup: (s) => smallHome(s),
    },
    run: async (s) => {
      await s.where(/^~\/notes(?: │|$)/, /index\.md/);
      await s.message("home's walk gave up", 20_000);
      const said = await lastMessage(s, "gave up");
      s.expect(
        said === "home's walk gave up: a folder didn't answer in time; it's tried again in ten minutes",
        `said whole: ${said}`,
      );
      s.expect((await answered(s)) < 1000, "a key answered at once");
      s.expect(progress(s).passFinished === null, "the pass waits for home's walk: not finished with nothing found");
    },
  },
  {
    area: "links-and-files",
    name: "slow disk: the explorer — a folder beside the vault listed slowly: `listing…` under it, every key answered meanwhile, then its rows",
    covers: { cases: ["explorer"], commands: ["explorer.cycle"] },
    alone: true,
    options: { startAt: "home/notes/index.md", env: { SLIPBOX_SLOW_DISK: `${SLOW}:2500` }, setup: (s) => smallHome(s) },
    run: async (s) => {
      await viewAtHome(s);
      await explorerRow(s, SLOW);
      await s.keys("l");
      await s.see("listing…", 2000);
      s.expect((await answered(s)) < 1000, "a key answered while the folder is listed");
      await s.until(() => listed(s, /\sfar\.md$/), 10_000, "the folder's rows");
      s.expect(!s.text().includes("listing…"), "listing… gone once its rows came");
    },
  },
  {
    area: "links-and-files",
    name: "slow disk: a folder of the vault open listed slowly — listing… under it, every key answered meanwhile, then its rows and their marks",
    covers: { cases: ["explorer"], commands: [] },
    alone: true,
    options: {
      startAt: "home/notes/index.md",
      env: { SLIPBOX_SLOW_DISK: `${SLOW}:2500` },
      setup: (s) =>
        smallHome(s, {
          [`~/notes/${SLOW}/near.md`]: "# Near\n",
          [`~/notes/${SLOW}/node_modules/pkg/index.js`]: "x\n",
        }),
    },
    run: async (s) => {
      await explorerOpen(s);
      await explorerRow(s, SLOW);
      await s.keys("l");
      await s.see("listing…", 2000);
      // The walk's rows meanwhile, its note among them; what it leaves out comes with the folder's listing.
      s.expect(listed(s, /\snear\.md$/), "the walk's note shown while the folder is listed");
      s.expect(!listed(s, /\snode_modules$/), "the busy folder not there before its listing");
      s.expect((await answered(s)) < 1000, "a key answered while the folder is listed");
      await s.until(() => markOf(s, "node_modules") === "⊘", 10_000, "node_modules listed, left out: ⊘");
      s.expect(!s.text().includes("listing…"), "listing… gone once its rows came");
      s.expect(listed(s, /\snear\.md$/), "the walk's note still there");
    },
  },
  {
    area: "links-and-files",
    name: "slow disk: the explorer — a folder whose listing gives no answer in time says so in its row; the folders listed before stay as they were",
    covers: { cases: ["explorer"], commands: [] },
    options: {
      startAt: "home/notes/index.md",
      // Room for the row's words.
      config: "[ui]\nsidebar_width = 50\n",
      env: { SLIPBOX_SLOW_DISK: `${SLOW}:8000:1500` },
      setup: (s) => smallHome(s),
    },
    run: async (s) => {
      await viewAtHome(s);
      await explorerRow(s, SLOW);
      await s.keys("l");
      await s.see("can't read: no answer in time", 10_000);
      s.expect(listed(s, /\saaa$/) && listed(s, /\szzz$/), "home's other folders still listed");
    },
  },
  {
    area: "links-and-files",
    name: "slow disk: the explorer — zoomed out to a folder not listed yet, the folder it came from selected once it's listed",
    covers: { cases: ["explorer"], commands: [] },
    options: { startAt: "home/notes/index.md", env: { SLIPBOX_SLOW_DISK: "home:1500" }, setup: (s) => smallHome(s) },
    run: async (s) => {
      await explorerOpen(s);
      await s.keys("-");
      await s.see("listing…", 3000);
      await s.until(() => listed(s, /\saaa$/), 10_000, "home listed");
      s.expect((await selectedPath(s)).endsWith("/home/notes"), `the vault's row selected: ${s.clipboard()}`);
    },
  },
  {
    area: "links-and-files",
    name: "slow disk: the explorer — rows that come above the selected one leave it where it was; a `listing…` row answers moving and folding alone, what doesn't act on a row as any row of its folder",
    covers: { cases: ["explorer"], commands: [] },
    options: { startAt: "home/notes/index.md", env: { SLIPBOX_SLOW_DISK: `${SLOW}:2500` }, setup: (s) => smallHome(s) },
    run: async (s) => {
      await viewAtHome(s);
      await explorerRow(s, SLOW);
      await s.keys("l");
      await s.see("listing…", 2000);
      // On the listing… row: nothing copied, nothing zoomed into; folded, its folder.
      await s.keys("j");
      await s.keys("shift+y");
      await s.settle();
      s.expect(!s.clipboard().includes("listing"), `nothing of the row copied: ${s.clipboard()}`);
      // A new note: refused there, as on any row of a folder outside the vault — said, never dropped.
      await s.keys("n");
      await s.message("another vault's folder", 3000);
      await s.keys("z");
      s.expect(crumbs(s).startsWith("~ ›"), `the view where it was: ${crumbs(s)}`);
      await s.keys("h");
      await s.notSee("listing…", 3000);
      // Unfolded again, the selection below it: its rows come above, the selection staying on its row.
      await explorerRow(s, SLOW);
      await s.keys("l");
      await explorerRow(s, "zzz");
      await s.until(() => listed(s, /\sfar\.md$/), 10_000, "the folder's rows");
      s.expect((await selectedPath(s)).endsWith("/home/zzz"), `zzz still selected: ${s.clipboard()}`);
    },
  },
  {
    area: "links-and-files",
    name: "slow disk: the explorer — a hidden folder that answers slowly holds up nothing while hidden names aren't listed",
    covers: { cases: ["explorer"], commands: [] },
    options: {
      startAt: "home/notes/index.md",
      // A busy name: the listing would look into it for a note, as the explorer's marks do. Hidden names not listed.
      env: { SLIPBOX_SLOW_DISK: ".cache:4000" },
      config: "[files]\nhidden = false\n",
      setup: (s) => smallHome(s, { "~/mixed/a.md": "# A\n", "~/mixed/.cache/c.md": "# C\n" }),
    },
    run: async (s) => {
      await viewAtHome(s);
      await explorerRow(s, "mixed");
      const at = performance.now();
      await s.keys("l");
      await s.until(() => listed(s, /\sa\.md$/), 9000, "mixed listed");
      const ms = Math.round(performance.now() - at);
      s.expect(ms < 2000, `mixed listed at once, .cache never read: ${ms} ms`);
    },
  },
  {
    area: "links-and-files",
    name: "slow disk: the explorer — a folder beside the vault you may no longer read: its row says why in words, `l` refuses it, and unfolds it once you may",
    covers: { cases: ["explorer"], commands: ["explorer.toggle_hidden"] },
    options: {
      startAt: "home/notes/index.md",
      // Room for the row's words.
      config: "[ui]\nsidebar_width = 60\n",
      setup: (s) => smallHome(s, { "~/locked/l.md": "# L\n" }),
    },
    run: async (s) => {
      if (process.getuid?.() === 0) return; // root reads every folder
      const locked = s.path("~/locked");
      await viewAtHome(s);
      await explorerRow(s, "locked");
      await s.keys("l");
      await s.until(() => listed(s, /\sl\.md$/), 5000, "locked listed");
      chmodSync(locked, 0o000);
      try {
        // Every folder shown read again (hidden files shown): its row says why, in the words `l` says it in.
        await s.keys("shift+h");
        await s.see("can't read: you may not read it (no permission)", 5000);
        await s.keys("h");
        await s.notSee("can't read: you may not read it", 3000);
        await s.keys("l");
        await s.message("can't read ~/locked", 3000);
        const said = await lastMessage(s, "can't read ~/locked");
        s.expect(said === "can't read ~/locked: you may not read it (no permission)", `said whole: ${said}`);
      } finally {
        chmodSync(locked, 0o755);
      }
      // Let in: unfolded at the next `l`, its folder read again since the refusal.
      await explorerRow(s, "locked");
      await s.retry(
        () => s.keys("l"),
        () => listed(s, /\sl\.md$/),
        "locked unfolded once you may read it",
        1000,
        10_000,
      );
    },
  },
  {
    area: "links-and-files",
    name: "slow disk: the explorer — every folder shown read again while one is listed slowly: none waits behind it",
    covers: { cases: ["explorer"], commands: ["explorer.toggle_hidden"] },
    options: {
      startAt: "home/notes/index.md",
      env: { SLIPBOX_SLOW_DISK: `${SLOW}:8000` },
      // Hidden names not listed until shift+h.
      config: "[files]\nhidden = false\n",
      setup: (s) => smallHome(s, { "~/aaa/.ha.md": "# Hidden A\n", "~/zzz/.hz.md": "# Hidden Z\n" }),
    },
    run: async (s) => {
      await viewAtHome(s);
      for (const d of ["aaa", "zzz"]) {
        await explorerRow(s, d);
        await s.keys("l");
      }
      await s.until(() => listed(s, /\sa\.md$/) && listed(s, /\sz\.md$/), 5000, "aaa and zzz listed");
      // The slow folder unfolded, its listing asked; at once every folder shown read again (hidden files shown): the
      // others answer at once, beside the one that hangs.
      await explorerRow(s, SLOW);
      await s.keys("l");
      await s.see("listing…", 2000);
      const at = performance.now();
      await s.keys("shift+h");
      await s.until(() => listed(s, /\s\.ha\.md$/) && listed(s, /\s\.hz\.md$/), 9000, "aaa and zzz listed again");
      const ms = Math.round(performance.now() - at);
      s.expect(ms < 3000, `aaa and zzz listed again at once, not behind the slow folder: ${ms} ms`);
      await s.see("listing…", 3000);
    },
  },
  {
    area: "links-and-files",
    name: "slow disk: the explorer — another vault gone into while the view's folder is listed: its rows come all the same",
    covers: { cases: ["explorer", "vault"], commands: [] },
    options: {
      startAt: "home/notes/index.md",
      env: { SLIPBOX_SLOW_DISK: "home:4000" },
      setup: (s) =>
        smallHome(s, {
          // Another vault, its own settings: what the listing was read under changes as it's gone into.
          "~/other/.slipbox/config.toml": '[walk]\nexclude = ["drafts/"]\n',
          "~/other/o.md": "# O\n",
          "~/notes/to-other.md": "[the other vault's note](../other/o.md)\n",
        }),
    },
    run: async (s) => {
      await open(s, "to-other.md");
      await explorerOpen(s);
      await s.keys("-");
      await s.see("listing…", 3000);
      // Into the other vault while home is listed: its note peeked at by the link, o goes into it.
      await s.keys("escape");
      await follow(s, "the other vault's note");
      await s.keys("o");
      await goInto(s);
      await s.where(/^~\/other(?: │|$)/, /o\.md/, 5000);
      await explorerOpen(s);
      await s.until(() => listed(s, /\saaa$/) && listed(s, /\szzz$/), 10_000, "home's rows, after the vault changed");
    },
  },
  {
    area: "links-and-files",
    name: "slow disk: the vault open on a slow disk — the watcher's looks hold up no key; an agent's note seen once read",
    covers: { cases: ["vault", "watching"], commands: [] },
    alone: true,
    options: {
      startAt: "home/notes/index.md",
      // Each stat and read under the folder takes three seconds, on a disk thread (its fourth part): every look the
      // watcher makes reads it — the folder's own stamp at each tick, the note's when its event is settled.
      env: { SLIPBOX_SLOW_DISK: `${SLOW}:1::3000` },
      setup: (s) => smallHome(s, { [`~/notes/${SLOW}/near.md`]: "# Near\n" }),
    },
    run: async (s) => {
      await s.where(/^~\/notes(?: │|$)/, /index\.md/);
      const wrote = performance.now();
      s.write(`~/notes/${SLOW}/agents.md`, "# An agent's note\n");
      // Keys through three of the watcher's looks (a tick's two stats under the folder each, six seconds), each
      // answered short of a stat's three seconds; the agent's note in the switcher once its stat answered — not before.
      const waits: number[] = [];
      let seenAfter: number | null = null;
      while (performance.now() - wrote < 20_000 || seenAfter === null) {
        s.expect(performance.now() - wrote < 60_000, "the agent's note in the switcher within a minute");
        await Bun.sleep(400);
        const at = performance.now();
        await s.keys("ctrl+p");
        await s.see(/Open note \(\d+\)/, 30_000);
        waits.push(Math.round(performance.now() - at));
        await s.type("agents");
        await s.settle();
        if (seenAfter === null && s.rowOf(new RegExp(`${SLOW}/agents\\.md`)) >= 0)
          seenAfter = Math.round(performance.now() - wrote);
        await s.keys("escape");
        await s.notSee(/Open note \(\d+\)/);
      }
      s.expect(Math.max(...waits) < 1000, `every key answered within a second meanwhile: ${waits.join(", ")} ms`);
      s.expect((seenAfter ?? 0) >= 2000, `the agent's note seen once its stat answered, not before: ${seenAfter} ms`);
    },
  },
  {
    area: "links-and-files",
    name: "slow disk: the background index — a vault found, the TUI quit while it's indexed and started again: counted once",
    covers: { cases: ["vault"], commands: [] },
    alone: true,
    options: {
      startAt: "home/notes/index.md",
      config: BACKGROUND,
      env: { SLIPBOX_SLOW_DISK: `${SLOW}:2500` },
      // Notes enough that parsing them takes several slices: the TUI quits between them.
      setup: (s) => {
        const many: Record<string, string> = { "~/found/.slipbox/config.toml": "", [`~/found/${SLOW}/f.md`]: "# F\n" };
        for (let i = 0; i < 400; i++) many[`~/found/n${i}.md`] = `# N${i}\n\n${"Words to parse. ".repeat(40)}\n`;
        smallHome(s, many);
      },
    },
    run: async (s) => {
      await s.where(/^~\/notes(?: │|$)/, /index\.md/);
      await s.until(
        () => progress(s).current?.endsWith("/found") === true && progress(s).found > 0,
        30_000,
        "found opened, its notes being parsed",
      );
      await s.restart();
      await s.until(() => progress(s).passFinished !== null, 60_000, "the pass done");
      const p = progress(s);
      s.expect(p.found === p.indexed, `each vault found counted once: ${p.found} found, ${p.indexed} indexed`);
    },
  },
  {
    area: "links-and-files",
    name: "slow disk: home's config and the vault's git on a slow disk — the look every second holds up no key; a branch switched meanwhile is seen",
    covers: { cases: ["git", "links/git"], commands: [] },
    alone: true,
    options: {
      startAt: "home/notes/index.md",
      // Each stat and read under `slowdisk` a second, off the screen's thread: your config there, and the vault's
      // repository (its own folder, `--separate-git-dir`), whose state takes some seconds to read.
      env: { SLIPBOX_SLOW_DISK: `${SLOW}:1:60000:1000`, SLIPBOX_CONFIG: `{dir}/home/${SLOW}/config.toml` },
      setup: (s) => {
        smallHome(s, { [`~/${SLOW}/config.toml`]: "" });
        if (existsSync(s.path(`~/${SLOW}/notes.git`))) return;
        for (const args of [
          ["init", "-q", "-b", "main", "--separate-git-dir", s.path(`~/${SLOW}/notes.git`), "."],
          ["add", "-A"],
          ["-c", "commit.gpgsign=false", "commit", "-q", "-m", "start"],
        ])
          s.expect(git(s, "~/notes", ...args).code === 0, `git ${args.join(" ")}`);
      },
    },
    run: async (s) => {
      await s.where(/^~\/notes │ main$/, /index\.md/);
      s.expect(git(s, "~/notes", "checkout", "-q", "-b", "feat").code === 0, "a branch switched from outside");
      const switched = performance.now();
      // Keys meanwhile, each answered within a second, while the look reads git's state on its thread: the top bar
      // draws the branch it kept until the look has seen the switch.
      const waits: number[] = [];
      let kept = 0;
      while (!/ │ feat$/.test(s.whereText()) && performance.now() - switched < 60_000) {
        if (/ │ main$/.test(s.whereText())) kept = performance.now() - switched;
        waits.push(await answered(s));
        await Bun.sleep(300);
      }
      await s.where(/ │ feat$/, null, 5000);
      await s.message("switched to branch feat", 5000);
      s.expect(Math.max(...waits) < 1000, `every key answered within a second meanwhile: ${waits.join(", ")} ms`);
      // Read there, not here: here, the next second's look would have seen it.
      s.expect(kept >= 2000, `the branch kept while the slow disk was read: ${Math.round(kept)} ms`);
      // Your config, changed: read and parsed there, and applied.
      s.write(`~/${SLOW}/config.toml`, "[ui]\nline_numbers = true\n");
      await s.message("config reloaded", 60_000);
    },
  },
  {
    area: "links-and-files",
    name: "slow disk: a note opened on a slow disk says it's being read; the keys typed meanwhile act on it once it's there, and esc gives it up",
    covers: { cases: ["notes"], commands: [] },
    options: {
      startAt: "home/notes/index.md",
      // SOURCE view: `i` types at the cursor's character, `delete` takes it.
      config: "[render]\nnotes = false\n",
      // Each stat and read of its notes takes a second on a disk thread — an open's way, its read, whether it may be
      // written: some five — its listing none to speak of.
      env: { SLIPBOX_SLOW_DISK: `${SLOW}:1::1000` },
      setup: (s) =>
        smallHome(s, {
          [`~/notes/${SLOW}/far.md`]: "alpha line\nbeta line\n",
          [`~/notes/${SLOW}/near.md`]: "# Near\n",
        }),
    },
    run: async (s) => {
      // Both in the switcher once the walk has listed their folder.
      await s.keys("ctrl+p");
      await s.type("far");
      await s.until(() => switcherListed(s, `${SLOW}/far.md`), 15_000, "far.md in the switcher");
      // Sent, not waited for: the key waits for the read, the screen drawn meanwhile.
      s.term.key("enter");
      await s.see(`reading ${SLOW}/far.md…`, 2500);
      s.term.key("down");
      s.term.key("i");
      s.term.key("delete");
      // `down` a line (READ's `j` went with its vim keys, PNL-T6), `i` typing there, `delete` its first character: "beta"
      // becomes "eta".
      await s.see(/\beta line/, 20_000);
      s.expect(
        !s.text().includes("beta line"),
        "`delete` took a character of the line `down` moved to, once it was read",
      );
      // Another, given up: the window left on far.md, nothing opened.
      await s.keys("ctrl+p");
      await s.type("near");
      await s.until(() => switcherListed(s, `${SLOW}/near.md`), 15_000, "near.md in the switcher");
      s.term.key("enter");
      await s.see(`reading ${SLOW}/near.md…`, 2500);
      await s.keys("escape");
      await s.notSee(`reading ${SLOW}/near.md…`, 1000);
      await Bun.sleep(4000);
      s.expect(s.rowOf(/\beta line/) >= 0 && !s.text().includes("# Near"), "far.md still shown, near.md not opened");
      await s.status("far.md");
    },
  },
  {
    area: "links-and-files",
    name: "slow disk: home on a slow disk — slipbox's own state read while the keys answer; going into a vault, its notes back where they were",
    covers: { cases: ["vault", "notes"], commands: ["vault.open"] },
    alone: true,
    options: {
      startAt: "home/notes/index.md",
      // slipbox's state folder on the slow disk: each stat and read of it a second, on a disk thread — the vaults'
      // list, a vault's workspace as it's gone into.
      env: { SLIPBOX_SLOW_DISK: `${SLOW}:1::1000`, XDG_STATE_HOME: `{dir}/${SLOW}/state` },
      setup: (s) =>
        smallHome(s, {
          "~/other/.slipbox/config.toml": "",
          "~/other/long.md": `# Long\n\n${Array.from({ length: 80 }, (_, i) => `Line ${i + 1}.`).join("\n\n")}\n`,
        }),
    },
    run: async (s) => {
      // Into the other vault, its long note read to its end; and back.
      await s.ex(`e ${s.path("~/other/long.md")}`);
      await goInto(s);
      await s.where(/^~\/other(?: │|$)/, /long\.md/, 30_000);
      await s.keys("ctrl+end");
      await s.see("Line 80.", 5000);
      await s.ex(`e ${s.path("~/notes/index.md")}`);
      await goInto(s);
      await s.where(/^~\/notes(?: │|$)/, /index\.md/, 30_000);
      // The Vaults window drawn as it's asked for, its list read meanwhile: the other vault, gone into.
      await find(s, "p", "shift+v");
      await s.see("Vaults —", 1000);
      await s.see("~/other", 30_000);
      await s.type("/other");
      await s.keys("enter");
      await goInto(s);
      // Its workspace read on a disk thread: a key answered before its tabs come, then its note where it was left.
      const ms = await answered(s);
      s.expect(!s.text().includes("Line 80."), "the key answered before the vault's tabs came back");
      s.expect(ms < 1000, `the key answered within a second: ${ms} ms`);
      await s.where(/^~\/other(?: │|$)/, /long\.md/, 30_000);
      await s.see("Line 80.", 30_000);
    },
  },
  {
    area: "links-and-files",
    name: "slow disk: the vault open reindexed on a slow disk — its links and backlinks stay while it's read, every key answered; a note added meanwhile there once read",
    covers: { cases: ["vault", "index"], commands: ["vault.reindex", "background.open", "backlinks.open"] },
    alone: true,
    options: {
      startAt: "home/notes/index.md",
      // The watcher off: the note added meanwhile comes with the reindex's walk alone.
      config: "[watch]\nenabled = false\n",
      // The vault's own `slowdisk` takes five seconds to list, on whichever thread lists it: the start's build too.
      env: { SLIPBOX_SLOW_DISK: `${SLOW}:5000` },
      setup: (s) => smallHome(s, { [`~/notes/${SLOW}/near.md`]: "# Near\n\nBack to [the index](../index.md).\n" }),
    },
    run: async (s) => {
      await s.where(/^~\/notes(?: │|$)/, /index\.md/, 30_000);
      await backlinkFrom(s, /near\.md/);
      await leader(s, "v", "r");
      const asked = performance.now();
      // Written while its folder is being listed, on a disk thread.
      s.write(`~/notes/${SLOW}/added.md`, "# Added\n\nBack to [the index](../index.md) too.\n");
      // Among the background work while it's read; the backlinks as they were meanwhile.
      await leader(s, "b");
      await s.see("reading the vault…", 2500);
      await s.keys("escape");
      await s.notSee("Background work");
      await find(s, "k", "b");
      await s.see(/Linking to/);
      s.expect(s.rowOf(/near\.md/) >= 0 && s.rowOf(/added\.md/) < 0, "the backlinks as they were while it's read");
      await s.keys("escape");
      // Every key answered meanwhile, until it's read.
      const waits: number[] = [];
      while (s.rowOf(/reindexed \d+ notes/) < 0) {
        s.expect(performance.now() - asked < 60_000, "the vault read again within a minute");
        waits.push(await answered(s));
        await Bun.sleep(300);
      }
      const took = Math.round(performance.now() - asked);
      s.expect(waits.length > 0, "keys pressed while it was read");
      s.expect(Math.max(...waits) < 1000, `every key answered within a second meanwhile: ${waits.join(", ")} ms`);
      s.expect(took >= 3000, `read on a disk thread for its folder's five seconds, not before: ${took} ms`);
      await backlinkFrom(s, /added\.md/);
    },
  },
  {
    area: "links-and-files",
    name: "slow disk: slipbox started on a vault on a slow disk — the screen at once, the note once the vault's read, q quitting meanwhile",
    // `q` while the vault is read quits out of turn: no command runs.
    covers: { cases: ["vault", "index"] },
    alone: true,
    options: {
      startAt: "home/notes/index.md",
      config: "[watch]\nenabled = false\n",
      // The vault's own `slowdisk` takes five seconds to list, on whichever thread lists it: the start's walk.
      env: { SLIPBOX_SLOW_DISK: `${SLOW}:5000` },
      setup: (s) => smallHome(s, { [`~/notes/${SLOW}/near.md`]: "# Near\n\nBack to [the index](../index.md).\n" }),
      // The screen is waited for here: its note comes only once the vault is read.
      noWait: true,
    },
    run: async (s) => {
      const at = performance.now();
      // The screen at once, its note waiting for the vault.
      await s.see("reading the vault…", 5000);
      s.expect(!s.text().includes("The notes' own index."), "the note waiting for the vault to be read");
      await s.see("The notes' own index.", 30_000);
      const took = Math.round(performance.now() - at);
      s.expect(took >= 3000, `the note drawn once its folder's five seconds were read, not before: ${took} ms`);
      await backlinkFrom(s, /near\.md/);
      // Started again: `q` while the vault is read quits at once.
      await s.restart();
      await s.see("reading the vault…", 5000);
      const asked = performance.now();
      await s.keys("q");
      await exits(s, "q to quit while the vault is read");
      const ms = Math.round(performance.now() - asked);
      s.expect(ms < 3000, `quit before the vault was read: ${ms} ms`);
      s.expect(s.exitCode() === 0, `a clean exit, not ${s.exitCode()}`);
    },
  },
  {
    area: "links-and-files",
    name: "slow disk: an agent's change to a note on a slow disk — the keys answer while it's read; its links and backlinks there once read",
    covers: { cases: ["vault", "watching"], commands: ["backlinks.open"] },
    alone: true,
    options: {
      startAt: "home/notes/index.md",
      // Each stat and read under the folder takes three seconds, on a disk thread: the watcher's look at the note, then
      // its text, read before the batch is applied (SD-T6).
      env: { SLIPBOX_SLOW_DISK: `${SLOW}:1::3000` },
      setup: (s) => smallHome(s, { [`~/notes/${SLOW}/near.md`]: "# Near\n" }),
    },
    run: async (s) => {
      await s.where(/^~\/notes(?: │|$)/, /index\.md/, 30_000);
      const wrote = performance.now();
      s.write(`~/notes/${SLOW}/near.md`, "# Near\n\nBack to [the index](../index.md).\n");
      // Keys through the look and the read, each answered short of a read's three seconds.
      const waits: number[] = [];
      while (performance.now() - wrote < 12_000) {
        waits.push(await answered(s));
        await Bun.sleep(300);
      }
      s.expect(Math.max(...waits) < 1000, `every key answered within a second meanwhile: ${waits.join(", ")} ms`);
      await backlinkFrom(s, /near\.md/);
    },
  },
  {
    area: "links-and-files",
    name: "slow disk: a note whose picture is on a slow disk — drawn at once with its place said, the picture once read",
    covers: { cases: ["notes"], commands: [] },
    options: {
      startAt: "home/notes/index.md",
      size: { cols: 100, rows: 40 },
      graphics: true,
      // Each stat and read of what's in it three seconds on a disk thread: the picture's file, read as it's drawn
      // (SD-T11), and its bytes, decoded.
      env: { SLIPBOX_SLOW_DISK: `${SLOW}:1::3000` },
      setup: (s) => {
        smallHome(s, {
          "~/notes/board.md": "# Board\n\nThe whiteboard:\n\n![the whiteboard](slowdisk/board.png)\n\nAfter it.\n",
        });
        mkdirSync(s.path(`~/notes/${SLOW}`), { recursive: true });
        copyFileSync(WHITEBOARD, s.path(`~/notes/${SLOW}/board.png`));
      },
    },
    run: async (s) => {
      await s.where(/^~\/notes(?: │|$)/, /index\.md/, 30_000);
      const asked = performance.now();
      await s.ex(`e ${s.path("~/notes/board.md")}`);
      // The note drawn at once, around the picture's place: said, while its file is read on a disk thread.
      await s.see("After it.", 2500);
      s.expect(
        s.rowOf(/▣.*the whiteboard/) >= 0 && !pictured(s),
        "the picture's place said, the picture not drawn yet",
      );
      const ms = await answered(s);
      s.expect(ms < 1000, `a key answered within a second meanwhile: ${ms} ms`);
      // Once read: drawn.
      await s.until(() => pictured(s), 30_000, "the picture drawn once its file is read");
      const took = Math.round(performance.now() - asked);
      s.expect(took >= 2500, `drawn once its file was read on a disk thread, not before: ${took} ms`);
    },
  },
];
