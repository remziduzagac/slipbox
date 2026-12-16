# Decisions: editing

How notes are edited and written: the in-app editor and the hand-off, open notes, concurrent edits, write safety and
renames, the explorer's file operations, and git in the editor.

## D134: An in-app editor for small edits, `$EDITOR` for anything substantial (4.1, 4.3, 2026-09-24)

> **Amended in part by KEY-D4 (2026-12-01):** the read view's cursor gets a place in the source, for moving and
> selecting; nothing is typed into the rendered text, and nothing under the cursor un-renders.
>
> **Amended by D145 (2026-09-28):** a second kind of hand-off, to an editor already running elsewhere.
>
> **Amended by D147 (2026-09-28):** live preview is chosen after all, as the lens.

**Decision:** Both: an in-app editor for small edits (fix a typo, change a word, edit a table cell, add a line), and
`$EDITOR` for anything substantial (restructure a document, bulk edits, anything with real thinking). This is
deliberately the same shape as [leaf issue #298](https://github.com/RivoLink/leaf/issues/298), filed against leaf for
exactly this reason: an in-app edit mode reachable from the rendered view, with `Ctrl+E` kept for anything bigger.

**Why:** small edits should stop provoking a reach for `$EDITOR`, the metric leaf's #298 argued from. slipbox asked
leaf for it; slipbox should have it.

**Not chosen:** live preview, the Obsidian model, where the rendered view is the editor and the cursor line reveals its
source, because it would need cursor-to-source mapping for every node type and editing inside table cells, and keeping
the row under the cursor rendered is what made the nvim setup pleasant to read: un-rendering it was tried and rejected
(ideas.md § Editing).

**Verify:** small edits stop provoking a reach for `$EDITOR`.

## D135: The `$EDITOR` hand-off first, the in-app editor right after v1 (4.1, 4.3, 2026-09-24)

> **Amended by D28 (2026-09-25):** the hand-off stays in phase 3 with the rest of editing;
> phase 2 never writes a note.
>
> **Detailed by D144 (2026-09-28):** phase 3's five steps, the hand-off the second, before source mode.

**Decision:** The `$EDITOR` hand-off comes first: spawn the editor on the file at the current line, wait, reload the
buffer. The in-app editor is then the first thing after v1: committed, not a maybe, just not first.

**Why:** the hand-off is nearly free, and it makes v1 a usable tool rather than a reader. It has to exist regardless:
an external editor is one more external writer, and concurrent-edit handling has to cope with those anyway.

## D136: What the in-app editor can do is settled when it's built (4.3–4.5, 4.9, 2026-09-24)

> **Amended by PNL-D3 and PNL-D12 (2026-12-06):** no vim mode remains, in READ either; the which-key panels are the
> modes, each showing itself while open, in its popup's colour and the status chip.
>
> **Amended by KEY-D2, KEY-D3 and KEY-D22 (2026-12-06):** modal in READ alone, in both views, until the second phase,
> the which-key panels; EDIT types, with no mode inside it.
>
> **Verified (2026-09-25):** `Textarea` is not modal, but its primitives are native and complete: the modal layer is a
> state machine over named actions, and no `edtui` equivalent is needed (research/stack.md).
>
> **Amended by D146 (2026-09-28):** the editor is a layer over source mode, another layout of the note, built as
> `NoteBuffer` rather than on `Textarea`.

**Decision:** The in-app editor's capability is left open, to be settled when it is built rather than guessed at now.
Its likely basis is OpenTUI's own editing component, `Textarea`. Either way it has modal, vim-style keys; undo and
redo per buffer, surviving an external reload; incremental reparse; and the raw/rendered switch as a mode on the
buffer, which the buffer model has to carry.

**Why:** vim-style keys match leaf, nvim, yazi and helix in this stack. Re-parsing a whole document per keystroke is
fine for a small note and not for a large one.

**Verify:** whether `Textarea` carries modal editing, or a modal layer has to go over it; leaf's #298 pointed at
`edtui` for this gap on the Rust side.

## D137: Agents write while you read: watch the vault, reload clean notes silently (5.1–5.4, 5.8, 2026-09-24)

**Decision:** slipbox watches the whole vault, not just open files, and reloads any buffer with no unsaved changes
silently, as vim does with `autoread` on. An external write to a note with unsaved changes is said when it lands (a
marker in the status line or on the buffer), not at save time. Watch events are debounced, slipbox's own writes are
ignored, and the graph is updated incrementally from the events rather than rebuilt. Detail: design/tui.md § External
changes.

**Why:** agents writing while you read is the product's premise, so core rather than an edge case. Agents write
constantly, and a prompt per write would be unusable. They write in bursts, and editors write by temp-and-rename, which
looks like delete-then-create; a watcher that saw its own writes would react to itself. The graph depends on files
nobody has open, and a rebuild is 25 ms at 52 files and seconds at 5,000. Saying a change at once turns a surprise
into a decision, and it is cheap, given the watcher exists.

**Not chosen:** a `W11`-style prompt on each external change (ideas.md § Concurrency).

## D138: Autosave on, after a long idle delay (4.7, 4.8, 2026-09-24)

> **Amended by D153 (2026-10-01):** autosave also waits while git holds its index lock.

**Decision:** Autosave is on, idle-based: about 30 seconds without a keystroke by default, configurable, and settable
to off. An explicit save is always available, and a note with unsaved changes is marked so (4.8). Quitting with
unsaved notes is a refusal that names them (`:wq` saves and quits, `:q!` discards), never a silent save. Detail:
design/tui.md § Editing.

**Why:** the delay is the point: autosave should fire when you have actually stopped, never mid-thought.

**Cost:** a short delay would have kept the unsaved window under a second and made conflicts nearly impossible. With
30 seconds plus however long you were typing, an agent will land a write in a note with unsaved changes during normal
use, so the conflict path (D139) is load-bearing: built properly and early within the editing work, travelling with
the in-app editor, never bolted on after autosave ships.

**Not chosen:** a short autosave delay; a silent save on quit (ideas.md § Concurrency).

## D139: A genuine conflict prompts, in vim's shape: Load, Keep, Diff, Merge (5.5, 5.7, 2026-09-24)

> **Detailed by GIT-D2, GIT-D5 (2026-10-14):** (D)iff draws as every diff does, the changed words marked, a note's
> before and after; (M)erge, where the three-way merge leaves a conflict, settles it on the merge screen.

**Decision:** When a note with unsaved changes changes on disk, slipbox prompts, modelled on vim's `W12: File has
changed and the buffer was changed in Vim as well`: it stops, names the situation, and makes you choose; nothing is
resolved automatically. **(L)oad** takes theirs, reloading from disk and losing the buffer's edits; **(K)eep** keeps
yours and does not reload; **(D)iff** shows the difference first, then you choose; **(M)erge** is a three-way merge in
the app, conflicts marked for you to sort out (built so, not in `$EDITOR`). Two behaviours are copied from vim exactly:
it does not nag (once you have answered for a change, it stops asking about that change), and it warns again at write
time. After (K)eep the buffer is knowingly out of step with disk: autosave stays off for it until an explicit save,
and that save confirms once that it is overwriting a newer file. Detail: design/tui.md § Editing.

**Why:** vim's handling is the model to copy rather than improve on. Write time is the moment your version would
overwrite theirs. Keeping your version is allowed; doing it silently, or by a timer, is not. OpenTUI ships a `Diff`
component, so the expensive-sounding choice is nearly free.

## D140: Autosave never wins a conflict (5.6, 2026-09-24)

**Decision:** Before writing, autosave compares the file's mtime and size with what was read. If the file changed
underneath, autosave aborts and escalates to the conflict prompt (D139).

**Why:** an autosave that silently overwrites an agent's work is worse than no autosave at all: it destroys the other
party's edit with no user action and no prompt, the one failure mode that would make slipbox untrustworthy for its own
premise.

## D141: Open notes: buffers, tabs and one split (3.3, 3.4, 2026-09-25)

> **Amended by D211 (2026-10-11):** no buffer list; an open note is a tab or a window's view.

**Decision:** Notes open something like vim's tabs. The minimum is a buffer list and a switcher; the likely shape is
tabs, and one split so a note can be read beside another. The reading position per note (3.4) is exactly the state a
buffer holds, so the two are one feature. A buffer carries a mode, which ties open notes to the editing model (D136)
and to session restore (3.15). Detail: design/tui.md § Buffers, views, tabs, windows.

**Why:** leaf opens one file at a time in one view; the wanted behaviour, raised when this design was first discussed,
is "something like vim tabs".

## D142: Notes are written atomically, and never outside the vault root (4.6, 7.5, 2026-09-25)

> **Amended by VV-D6 (2026-10-14):** in home, a link you followed is written through wherever it leads; in Elsewhere,
> which no vault bounds, a write is what the file system allows. In a vault nothing is written outside it, as here.
>
> **Detailed by D220 (2026-09-28, recorded 2026-10-11):** a symlinked note is written through to its target;
> a target outside the root is refused.

**Decision:** Every write is atomic: a temp file, then a rename within the same directory. slipbox never writes
outside the vault root (constraint 7.5), which lives inside the items it constrains; what a symlink pointing out of
the root means was left to decide there. Detail: design/tui.md § Writing notes.

**Why:** notes are not regenerable, so write safety is stated rather than assumed: a crash or a full disk must never
truncate a note.

## D143: A rename with link fixing is previewed, confirmed and recoverable (7.1–7.3, 2026-09-25)

> **Detailed by D52 (2026-09-30):** built with renames across vaults, each link rewritten as a byte-range edit
> from mdast positions.
>
> **Detailed by D152 (2026-10-01):** the single-step undo is built, by restoring.

**Decision:** A rename that fixes links is treated as a bulk mutation of files the user never opened: it shows a
preview listing every file and every edit, asks for an explicit confirmation, and ideally can be undone in one step.
When the vault is a git repository the confirmation says so, and it warns when the tree already has changes. Detail:
design/tui.md § Moving, copying and deleting; docs/manual/cli.md § Moving, copying and deleting.

**Why:** it is the one feature that can damage a whole vault in one keystroke; the risk is larger than the
"non-trivial" the PKM design gave it. The vault is usually a repository, so a bulk rewrite is recoverable, except when
the tree was already dirty.

## D144: Phase 3, editing, in five steps (4.x, 5.5–5.7, 2026-09-28)

**Decision:** Phase 3 is built in this order:

1. **The checkbox toggle** (4.11): the first write; one byte-range edit, atomic, through the same write path
   everything after it uses.
2. **The hand-off, both kinds** (4.1, 4.2, 4.12; D145).
3. **Source mode with the modal layer** (4.3, 4.4, 4.13; D146).
4. **Saving and conflicts** (4.5–4.10, 5.5–5.7): atomic saves, autosave after a long idle, the dirty marker, and the
   vim-shaped conflict prompt when an agent writes a note with unsaved changes (D138–D140).
5. **Live preview** (4.14; D147), its look tuned once it works.

**Why:** each step stands on the one before. The smallest write lays the write path the rest use; autosave and the
conflict prompt are dead code without the in-app editor; live preview swaps a block of the rendered layout for its
source layout, so it needs source mode, and per-block re-layout (15.1, at least for one block).

## D145: The hand-off in two kinds: suspend, and remote (4.1, 4.2, 4.10, 4.12, 2026-09-28)

**Decision:** One `{file}` / `{line}` template, and whether slipbox waits for it. *Suspend* steps aside for
`$EDITOR` in this terminal and reloads on return; *remote* tells an editor already running elsewhere (nvim's
`--server`, `code -g`) to open the note and keeps going, the watcher picking up its saves. Unsaved notes are saved at
every hand-off point: a hand-off, a capture, the context bundle, invoking an agent (4.10). Detail: design/tui.md §
Writing notes.

**Why:** there is no portable line-number flag, so a template says where the line goes. The other side reads the file
from disk, like everything an agent reads (D17).

## D146: Source mode is another layout of the note; editing is a vim-shaped layer (4.3–4.5, 4.13, 2026-09-28)

> **Amended by KEY-D2 (2026-12-01):** SOURCE view stays another layout of the note; editing on it is typing alone, no
> longer a vim-shaped layer.
>
> **Amended in part by SIS-D1, SIS-D2, SIS-D3 and SIS-D4 (2026-11-10):** the layout is no longer only lightly
> highlighted: a note's inline styles are drawn as the render draws them, their markers kept in a dimmer `markup` role,
> by the render's own parse; `[render] source_styles = false` brings the light highlighting back.

**Decision:** Source mode is another layout of the same note, not another editor: the raw markdown, a source line per
row, lightly highlighted, every row recording the source offset of each cell. Editing is a thin layer that maps the
cursor to an offset: vim-shaped (insert, operators and motions, `.`, counts), every operator a named command
(D11), the keys the ones the rendered view has. A good editor, consistent with the other modes; not all of vim.
A table is edited as its markdown. Undo is kept as source edits, so it survives an external reload (4.5). It is built
as `NoteBuffer` with `editing.ts` and `vim.ts`, not on `Textarea`. Detail: design/tui.md § Source mode, § Editing.

**Why:** everything built on the layout (motions, find, `*`, visual, the mouse, wrap, line numbers, scrollbars) then
works on the markdown unchanged.

**Not chosen:** an editor of its own beside the layout, on OpenTUI's `Textarea` with a modal layer over it (ideas.md §
Editing).

## D147: Live preview is the lens (4.14, 2026-09-28)

> **Amended by KEY-D2, KEY-D3, KEY-D17 and KEY-D19 (2026-12-06):** the lens still opens with the editing keys and closes
> on `escape`, but types at once: no Normal mode in it, no second press. It is EDIT in RENDER, and `escape` from it goes
> back to READ.
>
> **Detailed by SIS-D6 (2026-11-10):** the lens's source rows carry a note's inline styles as SOURCE view draws them,
> its blocks parsed alone.
>
> **Detailed by D224 (2026-10-13):** the editing keys open it by default; `edit_in = "source"` keeps source mode.

**Decision:** Live preview is chosen, as a lens, reversing D134's "not chosen". Reading, everything is rendered.
Editing, whole blocks around the cursor are shown as their markdown between two clear rules, the rest rendered above
and below: the rendered layout with the block under the cursor swapped for its source layout (D146), edited in place.
It opens with the editing keys and closes on `esc`. It is composed into the render rather than re-rendered. Detail:
design/tui.md § The lens.

**Why:** an explicit editing session needs no per-node mapping: a whole block is source or it isn't, nothing is half
rendered, and a table is edited as its markdown. Composed, a keystroke never re-parses the note.

**Not chosen:** the Obsidian model, where the cursor line quietly reveals its source inside the rendered view, because
it needs cursor-to-source mapping for every node type and editing inside table cells, and un-rendering the cursor row
was tried in nvim and rejected: keeping it rendered is what made reading pleasant (ideas.md § Editing).

## D148: Frontmatter is spliced by byte range (7.6, 2026-09-28)

**Decision:** Frontmatter is spliced by byte range, never parsed and re-serialised.

**Why:** a splice changes only the text meant, as the rename's link edits (7.1) and the checkbox toggle (4.11) do;
re-serialising would rewrite frontmatter nobody touched. mdast carries the source positions that give the ranges,
which is why remark was chosen (D5).

**Not chosen:** parsing the frontmatter and serialising it again (ideas.md § Write safety).

## D149: The explorer makes and changes files (18.x, 2026-09-30)

> **Amended by D274 (2026-11-09):** a file's leader keys are `space f`'s, for any file; `space n` keeps what only a
> note has.

**Decision:** The explorer makes and changes files with buttons as well as keys: new notes and folders, rename, move,
copy, cut and paste, delete and restore, for folders as for notes. Its file operations fix links
as the rename does, after its preview (D143). A delete moves the file to the vault's trash, in its state, rather than
unlinking it. The keys are nvim-tree's where they fit (`n`, `r`, `m`, `d`, `y`, `x`, `p`), and the CLI has each
(`cp`, `rm`, `trash`, `mv` of a folder). Added to it since: a nested vault's folder (18.7), the move picker as a tree
(18.8), the selected row's buttons as one `…` menu (18.9), questions in a floating window (18.10), a folder made a
vault and back (18.11), and a leader key for every file action (18.13). Detail: design/tui.md § Files in the explorer;
docs/manual/cli.md § Moving, copying and deleting.

**Why:** a move or a rename in the explorer is the rename's bulk mutation, so it gets the rename's link fixing and
preview; and notes are not regenerable (D142), so a delete can be taken back from the trash.

**Not chosen:** deleting by unlinking (ideas.md § Write safety).

## D150: Footnotes are added and changed as GFM's, never reordered (3.18, 2026-09-30)

**Decision:** A footnote stays GFM's, in the note: `[^label]` where it's cited, `[^label]: text` wherever it's
defined. A new one takes the next free number and its definition goes at the note's end; definitions are never
reordered. Its reference goes after the word the cursor is on, never inside a link's or code's syntax. Edits, renames
and deletes change the text they name and nothing else. Detail: design/tui.md § Side panes ("Adding and changing
footnotes").

**Why:** tidying definitions into reference order would rewrite footnotes nobody touched.

**Not chosen:** reordering definitions into reference order (ideas.md § Editing).

## D151: Properties are edited as the frontmatter's text (3.20, 2026-10-01)

**Decision:** A note's properties are its frontmatter's text, edited as text: in a floating window holding a view of a
buffer that isn't a file, with the same editing keys, undo and highlighting as any. They are written back into the
note's frontmatter as one edit, never parsed and re-serialised (D148). Closing writes back, as leaving the lens keeps
its edits. Text that doesn't parse is written only if you say so, and so is text written over a frontmatter that
changed under it. Detail: design/tui.md § Side panes ("The properties editor").

**Why:** closing can write back without asking: there's nothing to lose by accident, since the note's undo takes it
back.

## D152: A rename is undone by restoring, not by renaming back (7.4, 2026-10-01)

> **Amended by D153 (2026-10-01):** in a git checkout a rename is undone only on the branch it was made on.

**Decision:** Each rename logs, in the vault's state, every file it wrote with the span of text that was different
before, and the undo gives exactly that back, as a plan of its own: previewed, guarded, and followed by the index and
the open notes the way a rename is. It's refused when a file has changed since the rename wrote it. The log is a
stack, the newest undone first; there's no redo: a rename does it again. Detail: design/tui.md § Moving, copying and
deleting; docs/manual/cli.md § Renames.

**Why:** renaming back would plan again from the vault as it is now, and a name only one way round (a link that became
a path to stay unambiguous, a previous name added) wouldn't come back as it was written. Once a file has changed, the
text around the span is no longer the rename's to take back.

**Not chosen:** undoing a rename by renaming back (ideas.md § Write safety).

## D153: A branch switch is one event (5.9, 5.10, 2026-10-01)

> **2026-10-25:** Clarified by WSP-D1: each branch’s tabs are its workspace; nothing changed in what is kept.

**Decision:** git's own lock decides when to look: the watcher's news is held while `index.lock` exists and applied
together after, and autosave waits it out too (5.10). HEAD, read from `.git` each second and with each batch, decides
what it was:

- **Not moves.** The files of a switch aren't paired as moves, nor, at the next open, those of an index written on
  another branch (it records its branch). A pull or a merge keeps the branch: a rename it brings is a real one.
- **Each branch its tabs**, kept in the one session: switching back to a branch is going back to what you had there.
  Never over an unsaved note.
- **Undo is the branch's:** each rename records the branch it was made on, and is offered only there.

Detail: design/tui.md § External changes, § Positions ("Each branch's tabs").

**Why:** a checkout rewrites any number of files at once, and the watcher sees each on its own: reloads, moves
detected by content hash, a session's tabs on notes that may not exist here. A note only one branch has goes and comes
back at each switch; taken for a move, it would leave redirects (D49) that make `[[name]]` find the other
branch's note, never offering to make it. Closing an unsaved note would lose it. On another branch a rename's undo is
in the way of nothing, and the hash check would refuse it anyway.

**Not chosen:** taking a branch switch's files for moves (ideas.md § Git).

## D154: Git, for reviewing (5.11–5.14, 2026-10-01)

> **Amended by D255 (2026-10-20):** the CLI's `changed` and `diff` measure each branch against its own base, as the
> screen does; `--base` still wins, and `--json` says how the base was chosen.
>
> **Amended (2026-10-17): GIT-D10 supersedes the part kept for `:merge-review`.** GIT-D10 is the later decision, and
> its text has the merge review measured as everything else in the TUI is: `:merge-review` now offers this branch
> into its own base (else `[git] base`, main or master), as the git panel's Merge… and a rebase take it. The CLI's
> `merge-review` names what it merges and keeps `--into` (HEAD by default); its `changed` and `diff` keep `[git] base`.
>
> **Amended by GIT-D10 (2026-10-14):** in the TUI each branch is measured against its own base — the one it was made
> from, else the nearest of `[git] bases` — not one base for the repository; the CLI's `changed` and `diff`, and the
> TUI's `:merge-review`, keep `[git] base`.
>
> **Amended by D156 (2026-10-09):** the working tree's git comes into the TUI: staging, unstaging, discarding,
> committing.

**Decision:** What slipbox shows of git is what a review needs: which files a branch changed, and how. Changes are
measured from the merge base with the base branch, as a pull request's diff is, and uncommitted and untracked files
count. The explorer's marks come from `git status` asked in the background, a moment after anything changed, never on
the keystroke's path; what's on request (a diff, the changes, the worktrees) asks git there and then. A merge's
conflicts are listed in Problems (5.12). Staging and committing stay git's: slipbox shows, it doesn't commit. Detail:
design/tui.md § Git; docs/manual/cli.md § Git.

**Why:** worktrees are agents' tasks. Against the base's tip, what `main` did since would show up too, backwards. An
agent's work isn't always committed.

**Not chosen:** changes measured against the base branch's tip (ideas.md § Git).

## D155: Editing fundamentals, short of an IDE (25.x, 2026-10-09)

**Decision:** What a good editor does, short of an IDE, built in this order before git in the editor (D156):

- indentation per file: `.editorconfig`, else the file's own, else its language's; saving as `.editorconfig` says,
  trailing whitespace trimmed and the final newline added only where it asks (25.1);
- comments toggled: `gc` and a motion, `gcc`, a selection's lines, `ctrl+/`; each language's markers (25.2);
- brackets: `%` to the matching one, both marked; pairs closed as typed, opt-in (25.3);
- replace across files in the TUI, previewed as a rename is and undoable; `replace --all` (25.4);
- word completion without a language server, from the open files' words (25.5);
- spelling in notes (25.6; D157);
- a command run: `:!cmd`, its output in a window, and lines filtered through one (25.7);
- a server's snippets, their tab stops and placeholders filled in turn (25.8), added the same day at the user's asking.

Not wanted: vim's marks, macros, named registers and block selection. Detail: design/tui.md § Editing, § Overlays,
§ UI settings, § What's under the cursor.

**Why:** the editor is to be a good one, consistent with the other modes, not all of vim (D146). A command run is the
part of `13.1` that runs what you type yourself; the rest of `13.x` stays deferred (D37). Snippets were added
because completion with a language server (`19.16`) asked for none (`snippetSupport: false`), so a function came
without its arguments' places to fill.

**Not chosen:** vim's marks, macros, named registers and block selection (ideas.md § Editing).

## D156: Git in the editor: the working tree's, the TUI's alone (26.x, 2026-10-09)

> **Amended by GIT-D4, GIT-D8, GIT-D12 (2026-10-14, 2026-10-15):** source control is the git panel, `space g`, worked by
> mouse as by keys, with what the branch changed and the branches with their worktrees; stash, fetch, pull and push are
> built, asked for (`26.6`), and a conflict's ours, theirs or both is the merge screen (GIT-D5). `space g`'s keys of
> their own are gone, their commands in the palette and the panel.

**Decision:** Beside the git for reviewing at the branch's level (D154, `20.21`), the TUI gets the working tree's,
built after 25.x:

- changed lines in the gutter against what's staged, unsaved text too; `]c` `[c`; a change previewed and undone (26.1);
- source control by the explorer: staged, changed, untracked, conflicts; a file or one change staged, unstaged or
  discarded, discarding after asking (26.2);
- commit, its message in a floating editor, and amend (26.3);
- blame, and a file's history with `22.1` (26.4);
- branches switched to or made from a picker, unsaved notes saved or kept first (26.5);
- later and opt-in: stash; fetch, pull and push; a conflict's ours, theirs or both (26.6).

It runs the system's `git`, as before, with `23.6`'s guards where a root isn't trusted (D172): there a commit's
hooks don't run, and it says so. It is the TUI's alone, with no CLI equivalents. Detail: design/tui.md § Git, § Side
panes ("Source control").

**Why:** an agent has `git` itself. A repository's hooks are the folder's own code, which runs only where its root is
trusted.

## D157: Spelling by Hunspell as WebAssembly, English and Turkish bundled (25.6, 2026-10-10)

> **Detailed by D232 (2026-10-14):** Hunspell runs on a thread of its own, which builds the dictionaries and checks the
> words; the main thread never loads it.

**Decision:** Misspelt words in notes are marked, with their suggestions, and a word can be added to your own list.
English and Turkish come with slipbox; any other language is the user's own Hunspell dictionary (`[spell]
dictionaries`, else the system's). Hunspell runs as WebAssembly (`hunspell-asm`). Spelling is off by default (`space u
s`); a note's front matter `lang:` names its languages. Detail: design/tui.md § UI settings ("Spelling");
docs/manual/configuration.md § Spelling dictionaries.

**Why:** as WebAssembly, Hunspell opens Turkish in 270 ms and about 20 MB, where nspell, pure JavaScript, took 950 ms
and 250 MB for the same answers. Its licence, MPL-1.1, was accepted for it (D194).

**Not chosen:** nspell (ideas.md § Editing).

## D158: Stash and the remote's commands deferred (26.6, 2026-10-10)

> **Superseded by GIT-D4, GIT-D5 (2026-10-14):** `26.6` is built: stash, fetch, pull and push, asked for and never
> automatic; a conflict's ours, theirs or both on the merge screen; a pull where both sides moved, and a rebase onto the
> base, through it (GIT-D6).
>
> **Taken up by GIT (2026-10-15):** stash, fetch, pull and push built as GIT-D4 has them (GIT-T3); a conflict's ours,
> theirs or both is GIT's merge screen (GIT-D5).

**Decision:** `26.6` is deferred: stash; fetch, pull and push, asked for and never automatic; a conflict's ours,
theirs or both. It waits on the roadmap's Later list.

**Why:** it was planned from the start as later and opt-in (D156); 26.1–26.5 cover the working tree without it.

## D211: No buffer list: an open note is a tab or a window's view (3.3, 2026-10-11)

**Decision:** slipbox has no buffers the user meets, and no buffer list. A note open is a tab, or a window's view in a
tab's split; the quick switcher and the history reach every note, open or not. Buffers are the TUI's internal state for
a note's text, its undo and its position (design/tui.md § Buffers, views, tabs, windows), never listed.

**Why:** The user (2026-10-11): "we don't have buffers". Tabs, the quick switcher and the history reach every note
already.

**Not chosen:** D141's minimum of a buffer list beside the switcher (ideas.md § Editing).

## D220: A symlinked note is written through to its target, inside the root (7.5, 2026-09-28)

> **Amended by VV-D6 (2026-10-14):** kept for vaults, a followed link's target outside the vault refused too; in home, a
> target a followed link leads to is written through, outside home too; in Elsewhere, as the file system allows. The CLI
> refuses a write through a link not followed.

**Decision:** A write to a note that is a symlink replaces its target, atomically and keeping its permissions; a
target outside the root is refused, and nothing is made outside the root, through a symlink or otherwise. As built:
design/tui.md § Writing notes. Recorded on 2026-10-11: `7.5` asked what a symlink out means, and the answer was built
with the first write (a4bac42) without a decision.

**Why:** Ours, on recording it: replacing the link with a file would break whatever the link was for, and following
it out of the root would write where D142 says slipbox never writes.

## D224: The editing keys open the lens by default (4.14, 2026-10-13)

> **Amended by KEY-D19 and KEY-D21 (2026-12-06):** the editing keys open the lens typing at once: their second press
> goes. `edit_in` stays, `"source"` opening SOURCE · EDIT from RENDER.

**Decision:** `[editor] edit_in` defaults to `"live"`: on a rendered window, `i`, `a`, `o` and the other editing keys
open the lens on the cursor's block, and their second press edits, as D147 has it. `"source"` stays the option that
switches the window to source mode and edits at once. Decided by an issue (#26) and one pull request (D223).

**Why:** The user, 2026-10-13, pressing `a` on a rendered note: "it goes to full source mode and never goes back …
lens is not working at all". The lens had been built as the way to edit (D147) but shipped behind `edit_in = "live"`,
so the editing keys swapped the whole note for its Markdown, and nothing on the screen said how to come back
(`ctrl+k`). The lens keeps the note rendered around the edit, says how to leave (`esc` `esc`), and is what the user
expected an editing key to open.

**Cost:** A changed default, before 1.0: whoever relied on the editing keys typing at once sets `edit_in = "source"`
(the changelog says so). The editing keys need a second press on a rendered note.

**Not chosen:** keeping `"source"` and making its way back clearer (a hint, `esc` leaving source mode), because
the lens is the editing D147 chose, and source mode stays one key away (`ctrl+k`).

## D225: The gutter's git signs, placed by a setting, in softer colours of their own (26.1, 2026-10-13)

**Decision:** `[git] signs_at` places the signs for lines changed against what's staged: `"gutter_right"` (the default,
where they were: the gutter's last column, against the text), `"gutter_left"` (the gutter's first column, before the
problems bar and the line numbers, in the window's margin, so the text never moves for them) or `"window_right"` (a
column kept at the window's right edge, by the scrollbar, once the file has had a change). They are coloured by roles of
their own, `git_sign_add`, `git_sign_change` and `git_sign_delete`: the explorer's green and yellow and a diff's red,
each halfway to the page (dimmed in the terminal's own theme), and `[colors]` sets them as any role. Decided by an issue
(#22) and one pull request (D223).

**Why:** The user found the signs distracting beside the line numbers: a full-strength bar on every changed row, right
against the text, drew the eye from it. Where a mark sits is a matter of taste (nvim's gitsigns and VS Code put it in
different places), so it is a setting; and a mark that is on every changed line is quieter than one that marks a single
thing, so the explorer's colours, which mark one file each, are too strong for it.

**Cost:** One more setting, three more roles. At the right edge the text is a column narrower once a file has had a
change.

**Not chosen:** a thinner glyph (`▏`): the colour was what drew the eye, and a sign as wide as the explorer's and the
quote bar's stays easy to find; marks in the scrollbar's track, as VS Code's overview ruler has them: they show where
the changes are in the whole file, not which rows changed.

## D231: backspace and delete delete a visual selection (2026-10-14)

**Decision:** In visual mode, `backspace` and `delete` delete the selection, as `d` and `x` do (`[keys.visual]`). In
source mode and the lens, a selection made with `shift` and a move, or a drag, is a visual one (DF-D15), so a desktop
editor's keys delete it without typing first. Where a selection can't be edited, the message names the lens and
source mode by the keys the docs lead with. Decided by an issue (#54) and one pull request (D223).

**Why:** The docs tell a reader who doesn't use vim that `shift` with an arrow selects. Selecting in the lens, then
pressing `delete`, did nothing: only vim's `d` and `x`, and `ctrl+x`, deleted it. The message for a rendered note
still called the lens "live preview".

**Cost:** None to vim's keys: in vim, `backspace` in visual mode moves a character back, which `h` and `left` do here.

**Not chosen:** `backspace` and `delete` while reading, on a rendered note: there a selection is a plain one, and
deleting is an edit, made in the lens or source mode.

## D232: Spelling on a thread of its own; each worker an entry point of the build (25.6, 15.1, 2026-10-14)

> **Detailed by D262 (2026-10-23):** the thread takes a test's hold before it builds a dictionary.

**Decision:** Hunspell runs on a worker thread, the spell checker's (`core/spell-thread.ts`, `core/spell-worker.ts`): it
builds each dictionary there and checks words there, and `z =` asks it for suggestions. The main thread never loads
Hunspell: a checker asks the thread about the words it has no answer for, marks the misspelt among those answered, and
draws the window again when more answers come. A word just typed is marked a moment later, and the marks already shown
stay meanwhile. The CLI's `slipbox spell` asks the same thread and waits for it. Every worker's script is an entry point
of package.json's `build` (`core/parse-worker.ts`, `core/spell-worker.ts`), found by `core/workers.ts` from the source
or in the compiled binary; a test holds the list to the workers started, and another runs the compiled binary's
spelling. Decided by an issue (#64, from #40) and one pull request (D223).

**Why:** Building a dictionary is one synchronous WebAssembly call. With spelling on in English and Turkish, the main
thread was blocked for about a quarter of a second on a fast machine (Turkish's 9 MB about 190 ms, English's about 70
ms) and several times that on CI's slowest runner, where a key waited past the kitchen-sink check's three seconds.
Checking a word costs microseconds, but it can't be done where the dictionary isn't, and a suggestion costs a tenth of
a second or more. Bun bundles a worker into a compiled binary only when it is named as an entry point, and finds it
there under the path it had beneath `src/`, not beside the module that starts it: the parse workers (D120) had never
started in a released binary, which parsed big notes on the main thread instead.

**Cost:** A thread and its memory while spelling is on; marks a moment late; `z =`'s list waits for the thread, and
the keys after it wait with it. The binary is about 0.7 MB bigger: the parse worker's script is bundled on its own.

**Not chosen:** building the dictionaries in slices between frames: Hunspell builds one in a single call that can't be
split; checking only in the visible rows: it is the build, not the checking, that blocks.

## D245: A note's diff: a big block by its lines, a line before to its line, what no line shows a row (2026-10-17)

**Decision:** Three edges of the block diff (GIT-D2). A changed block too big to diff by words (past `MAX_TOKENS`, 4,000
tokens, about 150 lines of code) is paired with the block most like it by its lines — twice the lines kept over the
lines of both, each line a token of the pairing's budget — and diffed by its lines inside the block: its frames show it
whole, as a smaller block's do, its changed lines on their sign's tint to the frame's edge (a blank one too), its
unchanged lines plain, and the words changed in a changed line paired with one like it on the stronger tint. `enter`
on a line of a `before` frame goes to that line now, found by the block's line diff: an unchanged line where it is in
the `after` block, a changed or removed one where its run of changes is (the line after it, inside the block), as the
source diff's removed lines go. What changed that no line shows is a dim row, in the source diff, side by side and
before and after alike, said as git says `\ No newline at end of file`: `\ line endings: CRLF → LF` and
`\ byte order mark removed` before the first row, `\ no newline at end of file` or `\ newline at end of file added`
after the last; said also when a line changed, and alone the diff's only rows, the window opened on them, where a
message said it before. Decided by an issue (#141) and one pull request (D223).

**Why:** The maintainer's choices. A big block, often a fence of code, showed whole twice, removed then added, the one
changed line nowhere marked; a `before` line went to its block's first line, however far down it was; and a file git
lists as changed only by its line endings or its last line break showed a message instead of its diff, and a diff with
a line changed said nothing of them.

**Cost:** A big block is still drawn whole in both frames: a fence of 400 lines with one line changed is 800 rows.

**Not chosen:** a big block drawn once, its lines interleaved as the source diff's are: the frames are GIT-D2's, and
`tab` gives the lines; a removed line going to the added line it's paired with: the source diff's removed lines go to
where their run is, and the two drawings `tab` between keep the cursor's line.

## D247: A rebase over files changed asks to stash them and put them back (2026-10-17)

**Decision:** When tracked files are changed, staged or not, `shift+r` in the git panel (`git.rebase`, `:rebase`) and
a pull's "rebase" answer where both sides moved ask "Stash your changes, rebase …, put them back?" instead of saying
git's refusal; `shift+r`'s own question becomes that one. Yes runs the rebase with `--autostash`; no runs nothing. A
clean working tree asks and runs as before. Untracked files are left to git, as without slipbox: its autostash doesn't
take them, and it refuses, in its words, only where one would be overwritten. Where putting the changes back
conflicts, git keeps them in the stash, and slipbox says so, naming the entry (`stash@{0}`, "autostash") and the files
in conflict. Amends GIT-D6. As built: `core/gitrebase.ts` `changedTracked`, `stashKept`; `tui/rebase.ts`;
design/tui.md § Git. Decided by an issue (#137).

**Why:** The maintainer's choice, 2026-10-17. An agent's worktree often has changes left when its branch is brought up
to date; git's refusal sent you to stash by hand, rebase, then pop. git's own autostash does the three, and keeps the
changes safe where they don't go back cleanly.

**Cost:** What was staged comes back not staged (a new file stays staged): git's autostash puts the changes back
without the index. While a rebase stopped at a conflict is under way, the changes are stashed, out of the files.

**Not chosen:** stashing untracked files too (`git stash --include-untracked` around the rebase): git's autostash
leaves them, and they're in the way only where git says so. Following `rebase.autoStash` without asking: the question
says where the changes go.

## D255: A branch's base given on opening, from a remote too; the CLI measures as the screen does (26.7, 2026-10-20)

**Decision:** Opening the screen takes `--base <ref>` (`slipbox [path] --base origin/dev`): the branch checked out there
is measured against it, kept in `bases.json` as Compare against… keeps it (GIT-D10), so the next session, the panel,
`:changes`, `:diff` and Merge… use it. It's checked before the screen is taken: a ref that names no commit is said in a
line, exit 3, as a missing path is; on a detached HEAD, for the branch itself or outside a repository nothing is kept,
and the screen says why. A base may be a remote-tracking branch (`origin/dev`), a tag or a commit, wherever one is
taken: `[git] base`, `[git] bases`, a kept base, `--base` and Compare against…, which lists the remote-tracking branches
after the local ones and ends with an entry to type one. A branch, remote branch or tag is kept by its plain name,
however it was spelt (`refs/heads/dev` is `dev`, `HEAD` the branch checked out, `origin` its default branch); anything
else (`HEAD~3`, `ORIG_HEAD`, a short hash) as the commit it names. So a kept base never moves with HEAD, and the branch
itself, by any spelling, is refused. With a remote-tracking base, This branch against says when the fetch that last
moved it ran, from its reflog. The CLI's `changed` and `diff` choose the base as the screen does —
`--base`, else the branch's own (kept, else the nearest of `[git] bases`), else `[git] base`, main or master — and their
`--json` says how (`baseChosen`: `given`, `kept`, `nearest`, `configured`). Amends GIT-D10 and D154. As built:
`core/gitbase.ts` (`resolveBase`, `baseAtOpen`, `remoteBranchesLater`, `isRemoteTracking`, `remoteMovedAt`),
`tui/run.ts` (`prepare`), `tui/gitbranchview.ts` (`compare`), `tui/gitpanel.ts`, `cli/git.ts`; design/tui.md § Git.
Decided by an issue (#210).

**Why:** An agent works in a worktree of its own, often for a pull request, and slipbox opens beside it, from a
terminal workspace's preset as often as by hand. Whoever opens the worktree knows its base (the pull request's target,
or a value the preset was given), and a guess among `[git] bases` can be wrong: a branch made from `dev` in a worktree
slipbox didn't make was measured against `main`, every commit of `dev`'s looking like its own. A forge compares a pull
request with the remote branch, `origin/dev`, not the local `dev`, which may be behind or ahead. And an agent running
`slipbox changed` there saw a different list than the panel showed.

**Cost:** A remote branch is only as fresh as the last fetch of its remote: said, not fetched for you; a fetch that
found nothing new leaves no record, and a branch a clone made has none, so then it says only "as of the last fetch".
`changed` and `diff` give a different base than before for a branch whose own isn't `[git] base`; `--json` says which. A
typed revision is kept as a commit, so it doesn't move with the branch it was typed against.

**Not chosen:** asking GitHub or another forge for a pull request's base: whoever opens slipbox passes it, and slipbox
stays independent of any forge. Several bases at once, or comparing two arbitrary commits on the screen.

## D261: The git panel keeps to its rows as git answers, each by what it is, never sorted under the pointer (2026-10-23)

**Decision:** The repositories in the git panel (VV-D10) are sorted by what needs attention only when a frame is drawn,
and not while the pointer is on the panel's rows, on a row or between them; between frames, a key, a click and the
footer find them in the order drawn. And every row of the panel is known by what it is, not by its place: the
selection stays on its row as rows come, go and are sorted (a repository's, a branch's, a file's, a change by its
lines); the row under a resting pointer stays on its line, the list scrolled as far as it must; a click, a key or the
footer between frames acts on the row the last frame drew there, and on nothing if it's gone since. The pointer holds
once it's reported on the rows after they showed, the mouse on, until it leaves them or the mouse is turned off, never
on a key; a key that moves the selection, the wheel, the scrollbar and the filter aren't held off by it. The panel's
own pick (its first row, the filter's first match) stays in its place until a key or a click picks a row. Details
VV-D10 and GIT-D8. As built: `tui/gitsteady.ts` (`rowKey`, `Steady`), `tui/gitreposview.ts` (`ordered`),
`tui/gitpanel.ts` (`drawnRows`, `place`, `select`), `tui/gitmouse.ts`, `tui/draw-git.ts`, `tui/mouse.ts` (`at`,
`over`, `rehover`); design/tui.md § Side panes. Decided by an issue (#14).

**Why:** git answers for each checkout in its own time, again on its news and when the panel's shown; each answer
sorted the repositories again, and rows git fills in later (This branch against its base, the line under the branch,
an opened repository's files, a new file in the working tree) pushed down the rows below them. The panel found its rows
by their place, so a row could change under the pointer between moving to it and clicking, and under the selection
between seeing it and pressing `enter`.

**Cost:** A terminal doesn't say when the pointer leaves its window: left over the panel's rows, it holds them until
the mouse moves. Keeping the pointer's row on its line can scroll the list past its end, blank under it until the
pointer leaves; rows gone above it at the top move it up; and while it rests, the selection's row may go out of sight
(the pointer's line wins). Scrolled away by the wheel, the panel stays so as the selection follows its row; a key shows
it again. Scrolled past its end, the wheel down leaves it there, with nothing more to show; the wheel up scrolls back.
Rows alike, two changes alike in a file, are told apart only by their order: the first gone, the second is taken for it.

**Not chosen:** a key releasing the hold, which would sort the list just as a key acts on it; holding the order until
every answer is in, which never comes for a list longer than the screen, only the rows drawn being asked; holding only
on a row (by what's under the pointer), which missed rows drawn under a pointer resting below the last; the selection
remembered by its index from frame to frame, which overrode a selection made on purpose at the same index (a filter's
first match); freezing what the panel shows while the pointer rests, which would show git's state stale.

## D264: `:!cmd`'s window: its errors through its output's pipe, in the order they reach it (25.7, 2026-10-24)

**Decision:** `:!cmd` (`shell.run`) gives the command one pipe for its standard output and error: `/bin/sh`, by its
path, runs `exec "$0" -c "$1" 2>&1` with your shell (`$SHELL`, else `/bin/sh`) and the command, so the shell's standard
error is its standard output and the shell takes the place of `/bin/sh` (the same process, group and exit). The window
lists what it prints in the order it reached the pipe. A filter (`:{range}!cmd`) keeps the two apart: its lines are its
standard output alone, and the window a failed one opens lists the two as read. As built: `core/shell.ts` (`runShell`'s
`merged`), `tui/shellrun.ts` (`shellRun`); design/tui.md § Commands run by your shell. Decided with issue #6 (T23).

**Why:** Read from two pipes, the output and the errors come in the order slipbox reads them, not the order written: a
command printing both quickly had all its output listed first, then all its errors (every time, on Linux, in the
terminal check), and CI's macOS read a line of output before the error written ahead of it. Read from one pipe, the
order is the command's. The shell is given `-c` and the command as before, so any shell works, fish or nu as well as a
POSIX one; a prefix of the command's own (`exec 2>&1;`) would need a POSIX shell.

**Cost:** One more program started for each `:!cmd`, `/bin/sh`, which every system slipbox runs on has. On macOS,
`/bin/sh` being one of the system's own programs, a `DYLD_*` variable in slipbox's environment doesn't reach the
command. A program that holds its output back while it isn't writing to a terminal (C's standard library, Python)
still writes it last, after errors written meanwhile, as before. The window can't tell an error from output (it never
did).

**Not chosen:** a terminal of its own for each command (a pseudo-terminal: those programs would write as on a
terminal, but a terminal's echo, control characters and size would come with it, for a list); the test asking only
for each stream's own order (the window's order would stay the order read); a pause in the test between the two
streams (still the order read, whenever slipbox is busy past the pause).
