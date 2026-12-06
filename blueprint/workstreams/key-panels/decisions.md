# Decisions: which-key panels, and READ without vim keys

Settled with the maintainer on 2026-12-06, over the table of every action's keys that KEY started from and the grouping
of those actions into panels; the three panels' letters in a letter pass the same day; PNL-D17 on 2026-12-02, while the
keys were chosen. Each says what was chosen and why, and what was offered beside it where that was recorded; the design
settles what they leave to it, and design.md § Open points names what is still to settle. An entry is never rewritten; a
dated note goes under it (blueprint/README.md § How things are recorded).

## PNL-D1: This workstream: three panels, the rules every panel follows, READ without vim keys (2026-12-06)

**Decision:** The second phase of the keys (KEY-D1) builds the which-key panels decided so far, `ctrl+f` (find and
go), `ctrl+l` (SELECT) and `ctrl+k` (CONTENT), the rules every panel follows, and READ without the read view's vim
keys but `i`, `a`, `o` and `shift+o`. It is built after KEY-T7, which brings in the modes and the chips. The other
panels come later, each with its own design and letters: tabs (`ctrl+t`) and windows (`ctrl+w`), whose content the
maintainer has plans for; then problems (the list and its switches), git, the scratch, the views (the lens and its
size), the notes folder as a whole (vaults, reindex, trust), slipbox itself, Settings, and a place for running a
command and stopping it.

**Why:** The maintainer's order (KEY-D22): the modes and the chips need no panel, and the panels are built on the modes.

**Changes:** KEY-D1's second phase is this workstream.

## PNL-D2: Several panels, each on a `ctrl` chord, few and broad, grouped by what you want to do (2026-12-06)

**Decision:** `space` alone opens no panel; each panel has a chord of its own, starting with `ctrl`, as `ctrl+w` and
`ctrl+t` have. Panels are grouped by concept, as the `space` groups are now; a panel by action (SELECT) joins them where
it helps. There are few, broad panels: the frequent actions sit on the first letter, rare families in subgroups two or
three keys deep (`ctrl+f p r` renames the file). A key already in use can open a panel, its own action moving inside
under a letter: `ctrl+f` opens the find-and-go panel and `ctrl+f f` finds, the habit of `ctrl+f` then typing a word
given up for it. A rare action's own key is freed once its panel lists it: `ctrl+o` (Back) and `ctrl+shift+n` (new
folder). The keys a VS Code user expects stay beside the panel: `ctrl+shift+f`, `ctrl+shift+h`, `ctrl+shift+o`,
`ctrl+p`, `ctrl+g`, `f3`, `f12`.

**Why:** A slip into a rare or risky action needs two wrong letters.

**Changes:** of the root's, D106 in part: everything else is no longer under `space` alone, and `ctrl+o` loses its vim
meaning.

## PNL-D3: A panel is a mode that stays open, and shows itself (2026-12-06)

**Decision:** Opening a panel enters its mode, FIND, SELECT or CONTENT (KEY-D17): the popup's border takes the panel's
colour, and the status chip names the panel. The panel stays open after an action, so `ctrl+f n n n` steps through
matches, and every entry works while it's open, not just the one pressed first. An action that needs the panel gone
closes it: one that opens a box, a list or a prompt (find, rename, open a file, tags), or takes you out of the view;
so does one that finishes the job, after which you'll move or type: copy, cut, paste, deleting the selection, and the
cursor entries that place every cursor at once. Every copy leaves, in every panel. Keys outside the panel are ignored,
each flashing one line ("find panel open: escape leaves"), with two exceptions: an entry's own direct key works inside
its panel (`ctrl+c` in SELECT, `ctrl+shift+f` in FIND), and `ctrl+z` / `ctrl+y` undo and redo in every panel. `escape`
leaves the whole panel, for typing.

**Why:** Resize mode (`space w r`) already works this way, as do tmux's repeatable keys, Zellij's modes and Emacs's
Hydra. The redesign took modes out of typing because letters then run actions; this mode shows itself, ignores the keys
it doesn't list, and its risky actions close it. It shows itself by the chip as well as the colour, since colour alone
fails on a 16-colour terminal, with some themes and for colour-blind readers.

> **Note (2026-12-06):** "for typing" was written when typing was the editing view's one mode; where `escape` lands
> under READ and EDIT is design.md § Open points, item 1.

## PNL-D4: A key is looked up level by level; subgroups you pick from go back to the top (2026-12-06)

**Decision:** A key is looked up in the level you're in, then in each level above it: after `ctrl+f g h`, `h` steps
headings again, `n` is the top level's next match and `v` goes into history. A subgroup's letter shadows the top
level's while you're in it; `backspace` goes up a level, and does nothing at the top. A subgroup you pick one thing
from goes back to the top level after the pick (`ctrl+l i`, `ctrl+f p`, `ctrl+f k`), so `ctrl+l i w c` selects the
word, then copies it; a subgroup whose actions repeat stays where it is (`ctrl+f g`, history, reading, `ctrl+l t`,
`ctrl+l m`). The letter rule: no subgroup that stays reuses the top level's most-used letters, `f`, `n`, `r`, `b`, `l`
in `ctrl+f`, `l`, `g`, `c`, `x`, `v`, `d` in `ctrl+l`, `k`, `t`, `r`, `f` in `ctrl+k`, so they work from anywhere in
the panel; a subgroup you pick from may reuse any letter, since it hands back to the top after the pick (`ctrl+l i c`
is a class, the next `c` copies it). The popup shows the level you're in and says that the top level's other keys
still work.

**Why:** Find, next match, replace, back and go to line work from anywhere in the panel.

**Not chosen:** staying in the subgroup you last acted in, which this narrows.

## PNL-D5: Switching panels carries the work; digits before an entry count (2026-12-06)

**Decision:** Another panel's chord switches to that panel, keeping the cursors and the selection; `escape` then goes
to typing, not back. From FIND to SELECT, the match you're on is the selection and `m n` / `m f` follow the search;
from SELECT to FIND, `ctrl+f i` finds inside the selection. Digits before an entry repeat it, or give it its number:
`ctrl+l 5 l` selects five rows, `ctrl+f 3 n` goes three matches on, `ctrl+f 42 l` goes to line 42 without the box. The
chip shows the number as it's typed; no entry is a digit. This is where the read view's counts go.

**Why:** The maintainer's call.

## PNL-D6: The list shrinks to the chip; a list opened from a subgroup that stays returns to it (2026-12-06)

**Decision:** The popup's list shrinks to the chip after the first action, so the text stays in view; `?` shows it
again. A list or popup opened while you're in a subgroup that stays, by the subgroup's own entry or one found a level
up, brings you back to it when it closes: `ctrl+k s s c`, a pick, then `s c` again fixes the next misspelt word, and
`ctrl+k e e a` comes back to `e`. A box or prompt you type into leaves the panel, and so does `escape` in the list.

**Why:** The maintainer's call.

## PNL-D7: Which window a panel acts on; editing entries refuse what can't be edited, first (2026-12-06)

**Decision:** With a side pane focused, a panel acts on the note's window and focus moves there. In an editing floating
window (the scratch, the properties editor) it acts on that window; a read-only popup (hover, the problem window, a
peek) closes, and the panel acts on the note beneath. Editing entries refuse a read-only, deleted or non-UTF-8 file
first, with the reason, in every panel.

**Why:** The CONTENT review found commands acting on the floating window while one is open
(`src/tui/app/runtime/app.ts:436-440`), and the language server's edits not checking the file first
(`src/tui/documents/diagnostics/languages/workspace-edits.ts:39-65`); the maintainer took its recommended answers.

## PNL-D8: `ctrl+f`, the find-and-go panel (2026-12-06)

**Decision:** `ctrl+f` opens a panel for finding and going: finding and replacing in the note and in all files, search,
headings, a line, a file, a label, back and forward, tags and document types; reading (`space`), going to the next or
previous thing (`g`), history (`v`), links (`k`) and files and paths (`p`, with folders in `p f`) as subgroups. Its tree
is design.md § `ctrl+f`. The link commands form this one group, `ctrl+f k`. Export goes in `ctrl+f p`: it makes a file
from the note. Copying the note's path and path:line went to `ctrl+l y`; copying, cutting and pasting files and
folders stay in `p`, beside the folder you paste into. Showing link URLs, editing in your editor and resolving a
conflict with the file joined after the CONTENT review (`k u`, `p shift+e`, `p c`). Outside the panel, `f3` /
`shift+f3` keep stepping matches and `escape` clears the highlights; `home` goes to the first non-blank character, then
to the line's very start, as VS Code's does: the one move lost with the vim keys (`^`) that comes back as a behaviour,
not an entry.

**Why:** The maintainer's call. Reading (`ctrl+f space`) is reading with one hand on plain keys, the read view's vim
keys' job, in both views: it reaches every terminal, while Terminal.app keeps plain `pageup` / `pagedown` / `home` /
`end` for itself.

## PNL-D9: `ctrl+l`, SELECT: selecting, the clipboard, copying things, several cursors (2026-12-06)

**Decision:** `ctrl+l` opens SELECT: selecting the row, all, growing and shrinking, swapping the ends; copy, cut, paste
and delete; several cursors (`m`); text objects inside and around (`i`, `o`); copying things (`y`); changing the
selected text (`t`, "transform"). Its tree is design.md § `ctrl+l`. Entering selects nothing new. In SELECT every move
extends the selection from its anchor, at every cursor, `shift` + a move still working. Typing over the selection
takes `escape` first, since the panel ignores letters; the selection stays after that first `escape`, and a second
drops it. SELECT is how you select in the read view too, whose `v` stays until the vim keys go. Several cursors are
built with it. Indent, outdent and comment keep their keys.

**Why:** `ctrl+l` reaches every terminal and already selects (`src/tui/shell/input/keys/bindings.ts:79`).
`ctrl+shift+y` (yank) needs the kitty keyboard protocol, which tmux lacks, and arrives as `ctrl+y`, redo, without it;
`ctrl+y` is redo; `ctrl+shift+c` / `ctrl+shift+v` are the terminals' own copy and paste; `ctrl+b` is tmux's prefix;
`ctrl+o` means nothing here. Moves that extend reach every terminal, which `shift` doesn't: xterm, WezTerm and iTerm2
keep `shift+pageup` / `shift+pagedown`, Ghostty on Linux `shift+home` / `shift+end`, WezTerm and Windows Terminal
`ctrl+shift+up` / `ctrl+shift+down`; vim's Visual mode, Emacs's mark and Helix's select mode extend the same way.

**Not chosen:** `ctrl+a`: with a Mac keyboard it's the row's start, since many Mac terminals send Cmd+Left as `ctrl+a`.

## PNL-D10: `ctrl+k`, CONTENT: operations on the content at the cursor or in the file (2026-12-06)

**Decision:** `ctrl+k` opens CONTENT: a note's parts, the language server's actions, problems, spelling, code cells
and pictures, in notes and code alike. Its tree is design.md § `ctrl+k`. `ctrl+k k`, or `ctrl+k` twice, switches
source / rendered, `ctrl+k`'s job until now. VS Code's `ctrl+k` chords (`ctrl+k ctrl+i` and the rest) aren't taken, as
had been planned. `r` renames here: the heading, or the symbol in code, `f2`'s command as it is. `f` folds or unfolds
here, a new command. `f2`, `f8` / `shift+f8`, `alt+.` and `alt+shift+f` stay beside it. The CONTENT review's answers,
which the maintainer took, are in design.md § `ctrl+k`.

**Why:** `ctrl+k` reaches every terminal, and a VS Code user already presses `ctrl+k` and then a key; the panel keeps
that motion and shows what comes next. On `dev` it has one binding, the source / rendered switch
(`src/tui/shell/input/keys/bindings.ts:331`), which moves inside as `k`. VS Code's chords were only planned, and
`ctrl+i` arrives as `tab` without the kitty keyboard protocol. The cost: on a Mac and in shells `ctrl+k` deletes to the
line's end, so that habit opens the panel instead; it shows itself, and `escape` leaves. On a Mac the F-keys need `fn`,
so the panel is their way there.

**Not chosen:** as the name, EDIT (typing in the lens and the source view is editing, and INSERT means typing), NOTE
(notes are files, and code files use the panel too), CODE (half of it is Markdown), ACTIONS (code actions is an entry),
HERE (formatting, the properties and the view switch aren't "here"; the fallback if people look for find in CONTENT).

**Changes:** KEY-D8 in part (its note): `ctrl+k` opens CONTENT, and `ctrl+k k` switches.

## PNL-D11: One action in two panels only when it's a step in that panel's job (2026-12-06)

**Decision:** The same action may sit in a second panel when it's a step in a job that panel does, or acts on
something with a subgroup there; being related isn't enough. It's the same command in both places, keeps its last
letter where the subgroup allows, and the tree marks the other place ("also `ctrl+f k i`").

**Why:** The maintainer's call.

## PNL-D12: READ without vim keys but `i`, `a`, `o` and `shift+o`; the panels are both views' keys (2026-12-06)

**Decision:** READ loses the read view's vim keys, and the panels become the keys of both views. `i`, `a`, `o` and
`shift+o` keep starting typing from READ, the only plain letters it keeps: `i` / `a` before / after the cursor's
character, `o` / `shift+o` a new line below / above its line, in one press (KEY-D19). `g i` goes: stepping back to the
last change does its job. Every entry is built to work in both views, the read view gets no new vim-only feature, and
its vim keys stay until a panel or a direct key holds each one's work. `ctrl+\` finds the bracket by one rule, where
it has two in the first phase.

**Why:** The maintainer's model of 2026-11-30: no vim-style keys in either view, the read view being for reading;
KEY-D1 left them to this phase.

**Changes:** KEY-D3 and KEY-D5 (their notes), and KEY-D22, which keeps the vim keys until this phase: READ keeps none
of vim's keys, its counts are a panel's, its text objects and growing and shrinking are SELECT's. Of the root's: D106
(vim's keys first) and D136 (modal keys), already reopened by KEY in part.

## PNL-D13: The `space` chords waiting for the later panels are the app's keys; they stay until then (2026-12-06)

**Decision:** The keys whose actions wait for the later panels, 44 rows of the key table (windows, git, Settings,
slipbox itself, problems, the scratch, the views, the notes folder), are the app's keys, not the read view's vim keys.
They are settled with their panels and stay until then. Each side pane keeps its single-key shortcuts, discussed one by
one later.

**Why:** The maintainer's call.

## PNL-D14: A switch goes in its concept's panel, else in one Settings panel (2026-12-06)

**Decision:** Switches (settings turned on or off) aren't actions. One that belongs to a concept goes in that concept's
panel: spelling marks with spelling (`ctrl+k s o`), cells' boxes or bands with code cells (`ctrl+k c b`), link URLs
with links (`ctrl+f k u`), the problems bar with problems. The rest go in one Settings panel, later, with the theme, the
glyphs and the settings list.

**Why:** The maintainer's call.

## PNL-D15: With a Mac keyboard, `alt+right` stops at a word's end (2026-12-06)

**Decision:** With a Mac keyboard (`[input] keyboard = "mac"`), `alt+right` stops at a word's end, as Mac text fields
do; with a PC one it goes on to the next word's start. It's where vim's `e` goes.

**Why:** As Mac text fields do.

## PNL-D16: The letter pass settled the three panels' letters (2026-12-06)

**Decision:** The letters in design.md's trees are settled. The pass changed: next / previous function to `ctrl+f g m`;
next / previous link to `ctrl+f g k`, links (`ctrl+f k`) becoming a group you pick from; the cursor's line to the
middle, top or bottom to reading's `ctrl+f space z`; the cursor to the screen's top, middle or bottom row to reading's
`shift+h` / `shift+m` / `shift+l`; history dropping its copy of back and forward; the shared copies mirroring their
other panel (`ctrl+l y c` the cell, `ctrl+l y v` a picture, `ctrl+l y k` a link's target); SELECT's change group to
`ctrl+l t`. A later panel gets its letters with its design, by the same rules (PNL-D4).

**Why:** SELECT's change group is `t`, since `e` is problems everywhere else and EDIT is a mode.

## PNL-D17: Choosing a key: Zellij and GNU screen don't count, nor does the kitty protocol alone (2026-12-02)

**Decision:** A key only Zellij or GNU screen takes is treated as free. A key that needs the kitty keyboard protocol is
never a command's only key: the keys usable for a chord leave out those that type a plain character without the
protocol, and keep those that arrive as another control key. The three panels' chords were chosen so, and every later
panel's chord and direct keys are.

**Why:** The default terminals on a Mac and on Ubuntu and Fedora, and tmux, don't have the kitty keyboard protocol.
