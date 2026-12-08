# Decisions: which-key panels, and READ without vim keys

Settled with the maintainer on 2026-12-06, over the table of every action's keys that KEY started from and the grouping
of those actions into panels; the three panels' letters in a letter pass the same day; PNL-D17 on 2026-12-02, while the
keys were chosen; PNL-D18 to PNL-D23 on 2026-12-06, the maintainer's answers to the design's open points, each the
recommended one; PNL-D24 to PNL-D29 on 2026-12-08, while PNL-T2 was built, PNL-D30 and PNL-D31 the same day, while
PNL-T3 was built, and PNL-D32 the same day, while PNL-T4 was built, each the recommended answer the maintainer's
standing answer for this build takes; PNL-D35 on 2026-12-09, the maintainer's answers to what PNL-T6 left open. Each
says what was
chosen and why, and what was offered beside it where that was recorded; the design settles what they leave to it. An
entry is never rewritten; a dated note goes under it (blueprint/README.md § How things are recorded).

## PNL-D1: This workstream: three panels, the rules every panel follows, READ without vim keys (2026-12-06)

**Decision:** The second phase of the keys (KEY-D1) builds the which-key panels decided so far, `ctrl+f` (find and
go), `ctrl+l` (SELECT) and `ctrl+k` (CONTENT), the rules every panel follows, and READ without the read view's vim
keys but `i`, `a`, `o` and `shift+o`. It is built after KEY-T7, which brings in the modes and the chips. The other
panels come later, each with its own design and letters: tabs (`ctrl+t`) and windows (`ctrl+w`), whose content the
maintainer has plans for; then problems (the list and its switches), git, the scratch, the views (the lens and its
size), the notes folder as a whole (vaults, reindex, trust), slipbox itself, Settings, and a place for running a
command and stopping it.

**Why:** The maintainer's order (KEY-D22).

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

> **Amended by PNL-D18 (2026-12-06):** "for typing" was written when typing was the editing view's one mode; `escape`
> leaves a panel to the mode it was opened from, READ or EDIT. A paste while a panel is open, and a one-key mark asked
> for while SELECT is open, are there too.

## PNL-D4: A key is looked up level by level; subgroups you pick from go back to the top (2026-12-06)

**Decision:** A key is looked up in the level you're in, then in each level above it: after `ctrl+f g h`, `h` steps
headings again, `n` is the top level's next match and `v` goes into history. A subgroup's letter shadows the top level's
while you're in it; `backspace` goes up a level, and does nothing at the top. A subgroup you pick one thing from goes
back to the top level after the pick (`ctrl+l i`, `ctrl+f p`, `ctrl+f k`), so `ctrl+l i w c` selects the word, then
copies it; a subgroup whose actions repeat stays where it is (`ctrl+f g`, history, reading, `ctrl+l t`, `ctrl+l m`). The
letter rule: no subgroup that stays reuses the top level's most-used letters, `f`, `n`, `r`, `b`, `l` in `ctrl+f`, `l`,
`g`, `c`, `x`, `v`, `d` in `ctrl+l`, so they work from anywhere in the panel; a subgroup you pick from may reuse any
letter, since it hands back to the top after the pick (`ctrl+l i c` is a class, the next `c` copies it). In `ctrl+k` no
subgroup reuses `k`, `t`, `r` or `f`, one you pick from included. The popup shows the level you're in and says that the
top level's other keys still work.

**Why:** Find, next match, replace, back and go to line work from anywhere in the panel.

**Not chosen:** staying in the subgroup you last acted in, which this narrows.

## PNL-D5: Switching panels carries the work; digits before an entry count (2026-12-06)

**Decision:** Another panel's chord switches to that panel, keeping the cursors and the selection; `escape` then goes
to typing, not back. From FIND to SELECT, the match you're on is the selection and `m n` / `m f` follow the search;
from SELECT to FIND, `ctrl+f i` finds inside the selection. Digits before an entry repeat it, or give it its number:
`ctrl+l 5 l` selects five rows, `ctrl+f 3 n` goes three matches on, `ctrl+f 42 l` goes to line 42 without the box. The
chip shows the number as it's typed; no entry is a digit. This is where the read view's counts go.

**Why:** The maintainer's call.

> **Amended by PNL-D18 (2026-12-06):** after a switch, `escape` goes to the mode the first panel was opened from, READ
> or EDIT, not to typing; still not back to the panel before.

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

> **Note (2026-12-06):** toggling a task gets no direct key yet: `ctrl+k t` and the palette do it. The maintainer's
> answer to the design's open point on it.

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

> **Amended by PNL-D20 (2026-12-06):** `ctrl+\`'s one rule is typing's. `q` goes from READ, `:` stays, `enter` follows a
> link in both views' READ, and `tab` doesn't step through links.

## PNL-D13: The `space` chords waiting for the later panels are the app's keys; they stay until then (2026-12-06)

**Decision:** The keys whose actions wait for the later panels, 44 rows of the key table (windows, git, Settings,
slipbox itself, problems, the scratch, the views, the notes folder), are the app's keys, not the read view's vim keys.
They are settled with their panels and stay until then. Each side pane keeps its single-key shortcuts, discussed one by
one later.

**Why:** The maintainer's call.

> **Amended by PNL-D19 (2026-12-06):** the 28 `space` chords with a direct key and no panel entry stay until their
> panels too; a chord whose action one of the three panels holds goes with that panel's task.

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

**Decision:** When a key is chosen, one that only Zellij or GNU screen takes is treated as free. A key that needs the
kitty keyboard protocol is never a command's only key: the list of usable keys drops those that type a plain character
without the protocol, and keeps those that arrive as another control key.

**Why:** The default terminals on a Mac and on Ubuntu and Fedora, and tmux, don't have the kitty keyboard protocol.

## PNL-D18: Leaving a panel, and a paste or a one-key mark while one is open (2026-12-06)

**Decision:** `escape` leaves a panel to the mode it was opened from, READ or EDIT; after a switch, to the mode the
first panel was opened from, not back to the panel before (PNL-D5). A paste while a panel is open: in SELECT it pastes
as `v` does, then leaves; FIND and CONTENT ignore it, with the panel's line. A key awaited as a character while a panel
is open, such as the mark `ctrl+l t b` asks for, is read before the panel's keys, and `t` stays open after it: a one-key
mark isn't a prompt, which closes the panel (PNL-D3).

**Why:** The maintainer took the recommended answers. A panel opened while reading never leaves you typing.

**Not chosen:** `escape` always going to EDIT, which makes every panel opened from READ end in typing.

**Changes:** PNL-D3 and PNL-D5 (their notes), whose `escape` went to typing.

## PNL-D19: A panel's `space` chords go with its task; the others stay until their panels (2026-12-06)

**Decision:** A `space` chord whose action one of the three panels holds goes with that panel's task (PNL-T2, PNL-T3,
PNL-T5), D274's groups shrinking with them. `space k e`, editing the cell, goes with the `space k` group; the cell's
edit button and the palette keep its command. The other `space` chords stay until their panels: the app's 44 keys
(PNL-D13), and the 28 rows of the key table that have a direct key and no panel entry, the window chords but resize
mode, the tab chords, save and save all, wrapping long lines and quitting (design.md § The app's keys).

**Why:** The maintainer took the recommended answer: one place per action, as the letter rule and PNL-D11 keep it.

**Not chosen:** keeping them until every panel exists, which holds two keys per action meanwhile and drops them all at
once later.

**Changes:** PNL-D13 (its note), which named the 44.

## PNL-D20: READ's last keys: `q` goes, `:` stays, `ctrl+\` by typing's rule (2026-12-06)

**Decision:** `q` goes from READ with the other vim keys; `ctrl+w q` closes the window. `:` stays until running a
command has a place of its own, as `?` stays. `ctrl+\` and `ctrl+shift+\` find the bracket by typing's rule, the one
just after the cursor, else just before, as VS Code's, in every view; `%`'s rule leaves with `%`. `enter` follows the
link under the cursor in RENDER · READ and in SOURCE · READ. `tab` doesn't step through links again: `ctrl+f g k` does.

**Why:** The maintainer took the recommended answers. READ's other plain letters do nothing (KEY-D17), and neither `:`
nor `?` is a letter or vim's way of editing.

**Changes:** PNL-D12 (its note), which left `ctrl+\`'s rule open. `q` to close and `escape` to change mode everywhere
stays postponed (notes.md § Later); this settles READ's `q` alone.

## PNL-D21: SELECT's editing entries from READ, and several cursors outside SELECT (2026-12-06)

**Decision:** SELECT's editing entries opened from READ (`x`, `v`, `d`, the `t` subgroup, `ctrl+x`, `ctrl+v` and
`delete`) carry the selection into EDIT first, as the palette's commands do (KEY-D10, amended), then act. With more than
one cursor, the chip's third segment says `3 cursors` outside SELECT, in EDIT too.

**Why:** The maintainer took the recommended answers: one rule for both routes from READ into an edit.

**Not chosen:** the editing entries acting in READ, or refusing there.

## PNL-D22: Where the panels meet EG (2026-12-06)

**Decision:** The panels build several cursors (PNL-T4), the ones EG-T17 needs. EG-T17's several selections keep what's
left (splitting on a regex, keeping or dropping, aligning) as SELECT entries, settled in its task. Each of EG's open
tasks settles its keys in the panels when it's built: the steps (EG-T7, EG-T8, EG-T12, EG-T13) in `ctrl+f g`, the folds
(EG-T9) through `ctrl+k f`; EG-T15's case keys are SELECT's `ctrl+l t u`.

**Why:** The maintainer took the recommended answer. The read view gets no new vim-only feature (PNL-D12), and READ
edits nothing once KEY-T7 takes Normal mode out of the editing view.

**Changes:** of EG's (../editor-gaps/README.md), EG-D14's keys in Visual mode and the vim keys its open tasks propose.

## PNL-D23: Names: "which-key panel" in the docs, the panels' key tables and colour roles (2026-12-06)

**Decision:** The docs say "which-key panel", never "panel" alone. A user's config remaps a panel's entries in
`[keys.find]`, `[keys.select]` and `[keys.content]`; the panels' colour roles are `panel_find`, `panel_select` and
`panel_content`.

**Why:** "Panel" alone already names the side panes, the git panel and the Problems panel among them. The names were the
design's proposals, which the maintainer took.

## PNL-D24: A peek goes back and forward with its own `b` and `shift+b` (2026-12-08)

**Decision:** Inside a peek, `b` and `shift+b` go back and forward through the files its links moved it to. The peek's
hint names `b`.

**Why:** `ctrl+o` went back inside a peek, and PNL-D2 frees it; `ctrl+f` can't take its place, since the panel closes a
peek first (PNL-D7). A peek reads, so plain letters are free in it, and `b` is the panel's back.

**Not chosen:** a peek without back, or the panel's `b` reaching into a peek it closes.

## PNL-D25: `ctrl+f i` lets the selection go, and starts inside it (2026-12-08)

**Decision:** `ctrl+f i` finds inside the selection and drops it, as `:` drops it for `'<,'>`: the find row's matches
are those inside it, its ends included and whole lines for a line selection, and the first match inside it is the first
you go to. A selection made while typing ends between characters, so the character after it is outside. The tree's
"from SELECT, the selection kept" is read as PNL-D5's switch keeping the selection up to `i`.

**Why:** A find's jump moves the cursor; a selection kept would grow with it, and the scope would move. No scope is
drawn, so nothing on screen claims a selection that no longer limits anything.

**Not chosen:** keeping the selection drawn while the find steps through it, which needs the find row to move the
cursor without touching the selection.

## PNL-D26: `home` as VS Code's, `shift+home` with it (2026-12-08)

**Decision:** `home` goes to the line's first character that isn't a space, and from there to its start (PNL-D8);
`shift+home` selects to the same places, in every view and mode. On a source row that wraps, the line is the source
line, in READ as while typing.

**Why:** A VS Code user's `shift+home` follows their `home`; two rules for one key would surprise them.

**Not chosen:** `shift+home` still selecting to the line's start.

## PNL-D27: With the explorer focused, the panel acts on the note; the explorer's keys on its selection (2026-12-08)

**Decision:** `ctrl+f`'s entries act on the note's window and move the focus there, the explorer focused too (PNL-D7),
so `ctrl+f p d` deletes the note, not the explorer's selected row. The explorer's own keys (`r`, `m`, `d`, `y`, `x`,
`n`, `shift+n`) act on its selection, as `space f` and `space d` did with its keys (D274). A command run with the
explorer focused that acts on a file, from the palette, says to select one there.

**Why:** One rule for the panel, which PNL-D7 settled; D274's selection keeps working through the keys the explorer
always had.

**Not chosen:** the panel's file entries acting on the explorer's selection, which makes `ctrl+f p` mean two things.

## PNL-D28: PNL-T2's smaller choices (2026-12-08)

**Decision:**

- An entry that copies (`ctrl+f k y`) leaves the panel, as one that opens a list does.
- The entries that edit the note (`r`, `shift+s`, `k i`, `k r`, `k c`) are refused first, with the reason, on a file
  that can't be edited (PNL-D7).
- `ctrl+f shift+s` with nothing typed opens the `:` prompt with `s/` typed.
- "Find in every note" and "Replace in every note" are "Find in all files" and "Replace in all files": both reach the
  files the explorer lists.
- A message naming a command's key says its own key, else its path in a panel (`Input.keysFor`); the palette still shows
  a command's direct key alone.
- The panel's command is `panel.find`, in help's Find group.
- An entry whose list waits for the notes to be read is waited for, and leaves once its list opens; the panel staying
  open meanwhile let the `escape` that would close it give the read up.

**Why:** Each was the recommended answer while the task was built.

**Not chosen:** the palette showing panel paths too, which waits for the other panels.

## PNL-D29: A `ctrl` chord's other way can be its entry in a which-key panel (2026-12-08)

**Decision:** Every `ctrl` chord outside cursor movement keeps another way, as before, but its entry in a which-key panel
opened by another chord counts: `ctrl+p`'s is `ctrl+f o`, `ctrl+w f`'s `ctrl+f k s`. A panel's own chord needs none.

**Why:** PNL-D19 takes the `space` chords the panel holds, which were the other way of `ctrl+p`, `ctrl+r`,
`ctrl+shift+f`, `ctrl+shift+h`, `ctrl+shift+o` and `ctrl+w f`; PNL-D17 counts a key only Zellij or GNU screen takes as
free, and none takes `ctrl+f`.

**Not chosen:** keeping those `space` chords beside the panel, which PNL-D19 decided against.

## PNL-D30: PNL-T3's smaller choices (2026-12-08)

**Decision:**

- Inside a panel, an entry's direct key is its `also` key, or a `ctrl`, `alt` or `cmd` key your keymap binds to the
  entry's command: `ctrl+a` selects everything in SELECT on a PC's keyboard, and so does a key of your own.
- In SELECT, a move is a key whose `shift` form the keymap binds to a cursor move that extends: the arrows, `home` and
  `end`, the page keys, `alt` with an arrow, `ctrl` with an arrow or `home` / `end`. `alt+b` and `alt+f` extend by
  word, as `alt+shift+left` / `right`. Moves with no extending form (half a page, `ctrl+d`) aren't moves there. A count
  before a move repeats it, as an entry's.
- `delete` and `alt+i` are bound while you read too, to `edit.delete` and `visual.shrink`; `delete` in READ says READ
  types nothing, as `ctrl+x` does.
- `ctrl+l t j` takes a count; `ctrl+l t alt+up` / `alt+down` too.
- Typing no longer owns `ctrl+l`: selecting the line while you type is `ctrl+l l`, as in READ.
- The popup names each text object under `ctrl+l i` and `ctrl+l o` ("a word", "parentheses"), a row's own label, since
  their command's title is the same for all of them.
- `space k y` stays until PNL-T5, with the `space k` group; `ctrl+l y c` copies the cell meanwhile too.
- A selection by whole rows made in RENDER (`ctrl+l l`) goes into EDIT as its lines whole, a bullet, a quote's `>` and
  the break after them with it, as one made in SOURCE view does: `ctrl+l l x` on a list item cuts the item.
- The code view's text objects go by its characters, its rows being the file's lines: `ctrl+l i w`, `ctrl+l o (` and
  visual mode's `v i w` work there, where they said to switch to SOURCE view.
- A message naming the scratch's copy (a review's end, the problems or a conflict sent to the scratch) names the key
  that copies it, as configured (`C-l y s`), as PNL-D28 has it for the others.

**Why:** Each was the recommended answer while the task was built.

**Not chosen:** a count before a move moving once; the text objects listed under their command's one title.

## PNL-D31: The find box's `ctrl+l` comes with several cursors (2026-12-08)

**Decision:** In the find box, `ctrl+l` putting a cursor on every match and closing the box is built with several
cursors (PNL-T4), not with SELECT (PNL-T3). Until then, the find box keeps its keys, and `ctrl+l` there does what it
did.

**Why:** A cursor on every match is several cursors; built before them, it would have nothing to put.

**Changes:** PNL-T3's description, which listed it, and PNL-T4's, which takes it.

## PNL-D32: PNL-T4's smaller choices (2026-12-08)

**Decision:**

- `m r`, `m *` and `m f`, and the find box's `ctrl+l`, go into EDIT from READ, as SELECT's editing entries do
  (PNL-D21): what comes after a cursor on every match or at every row's end is typing there. `m n`, `m shift+n`,
  `m j`, `m u`, `m up` and `m down` keep the mode.
- The cursors follow every edit, and anything but them that moves the window's cursor or changes its text leaves one:
  a click, a search, undo and redo, another window's edit, and a command that isn't built for several, such as
  `ctrl+l t !`, which filters the window's cursor's selection alone, its prompt and its process being one per run.
- The moves to one place, which leave one cursor, are the note's top and bottom, a line by its number, the screen's
  top, middle and bottom rows and a jump label; every other move acts at each. `f` and `t` read their character once,
  then move at each; so do `ctrl+l t b` and `t shift+b` with their marks.
- `m n` and `m shift+n` find the selection's text as it is, letters' case and inside longer words too; `m *` from a
  word it selects first finds that word whole. `m j` drops the match added last and adds the next one after it, the
  way `m n` goes; with one cursor, it moves the selection on to the next match.
- `m up` and `m down` add from the top or bottom cursor, a line up or down, at the column it shows at, as drawn, where
  the line reaches, a plain cursor.
- `m f` takes the window's search as it finds: inside a selection (`ctrl+f i`), whole words, a regex. The match you're
  on is the first cursor; empty matches (a regex's `^`) get none.
- With several cursors, the completion popup, the signature and a snippet's stops are closed and don't open: each
  completes at one place.
- A cursor with nothing selected copies or cuts its line, as one does, a line once however many cursors are on it;
  rows selected whole copy as their lines. When each is a line or rows, the copy is lines, a paste of it going above
  each cursor's line, as a copied line does.
- A cursor that an edit at another one reaches (a word deleted up to it) is one with that one, and doesn't act again.
- A count before `m n`, `m shift+n`, `m u`, `m up` or `m down` repeats it.
- The other cursors are drawn as the selection is, or, plain, as a cursor's cell.

**Why:** Each was the recommended answer while the task was built.

**Not chosen:** `m r`, `m *` and `m f` leaving READ as it was, where typing would take an `i` that moves only the
window's cursor; `m j` skipping in the way the last cursor was added.

## PNL-D33: PNL-T5's smaller choices (2026-12-08)

**Decision:**

- CONTENT's commands act at the first cursor, the others going, by their command from any route: `f2`, `alt+.` and the
  palette as well as the panel. Its switches (`s o`, `c b`) leave the cursors as they are.
- `r` saves the note it's in, and only that one, before a heading's preview; a save refused stops it there. In code it
  saves nothing: the server's edits go to the buffers, as before.
- In a diff, `f` opens the unchanged lines the cursor is on, as `enter` there does; it doesn't fold them back.
- In the lens, folding leaves the cursor on its line: the lens shows that line as text, folded or not.
- Pictures in the lens are the lens's: `v` acts on the picture whose source line the cursor is on, in what it holds.
- A popup a top-level entry opens (`h`) leaves the panel; one opened inside `e`, `s` or `v` (`e d`) keeps it, waiting
  at that subgroup, as a list does. The next entry closes it, as PNL-D7 has. An entry that opens a floating window to
  type in leaves, as a box does: `c s` shows the scratch, a note to add.
- A language server's edit that reaches a file it can't change, or one it can't read (gone before the edit came), is
  refused whole, in every file, with the first reason: half an edit across files is worse than none.
- From SOURCE view, `c` switches to RENDER only in a code file's code view, and `v` only in a note, the views those
  keys act in; elsewhere they say what they say today.
- HTML details keep their state by where they start in the text: an edit before them moves it, and text typed exactly
  where they start pushes them on.
- A message naming a key that toggles a task names the first key bound to it, so a key of your own shows there.

**Why:** Each was the recommended answer while the task was built.

**Not chosen:** the last cursor added acting (the maintainer chose the first); a rename saving every file it reaches;
applying a language server's edit to the files that can be changed and skipping the others.

## PNL-D34: PNL-T6's smaller choices (2026-12-08)

**Decision:**

- A selection left in READ, after SELECT's `esc`, a drag, `ctrl+k k` or `shift` with a move, is typing's: a move with
  `shift` grows it, a move without lets it go. The chip says READ; VISUAL and V-LINE are gone. `view.visual` stays
  only as the selection's kind (by character or by whole rows), and a move extends a selection only when asked.
- The commands that went with their keys: `visual.char`, `visual.line`, `visual.exit`, `visual.yank`,
  `cursor.find_char`, `cursor.find_repeat`, `copy.smart`, `edit.insert_line_start`, `edit.append_line_end` and
  `edit.insert_last`. A binding or an alias naming one is reported with what does its work now, not as an unknown
  command.
- A user's own `[keys]` binding of a removed key is read as before (`j = "cursor.down"` moves down), as
  configuration.md's `ctrl+o` and PNL-T2's keys are. `[keys.visual]` is reported as no longer read, naming SELECT and
  `[keys.select]`.
- Typing's `alt+right` already stops at a word's end with either keyboard, so only READ's changes: with a Mac keyboard,
  `alt+right`, `alt+f` and `shift+alt+right` go to the word's end (PNL-D15).
- A which-key panel's count is the panel's alone: READ's count, `f` and `t`'s last character, and the Visual text
  objects' count go.
- The floating windows' `q` was READ's `window.close`, so it goes with it: they close on `esc`, and the scratch, which
  `esc` never closes, on `ctrl+w q`. Their hints say so.
- The theme role `mode_visual` stays, though nothing draws in it now: removing it would make a user's `[colors]` entry
  for it warn.
- A command's description that names the vim key it stands for (`(vim's %)`) keeps the name, as a reference.
- A which-key panel open, waiting for its next key, has your keys as READ's `f` waiting for its character had them: a
  question that git or a helper answers later isn't opened over it (`Overlays.keysGo`), now that READ's prefixes are the
  panels' subgroups.
- `shift+i` and `shift+a` become `i`, then `home` or `end`, not `home` or `end`, then `i`, as design.md first had it:
  READ's `end` stops at a wrapped row's end and its cursor is on a character, where typing's `home` and `end` go by the
  whole line. `g i` becomes `ctrl+f v c`, then `a`: the change list keeps the last character a change put in (a
  paste's last, not its first).
- `ctrl+c` on a selection in SOURCE view keeps its text for a paste where the system clipboard can't be read, as Visual
  mode's `y` did; whole rows (`ctrl+l l`) paste as lines.
- A prompt opened from a subgroup that stays (`ctrl+l t !`'s `:` line) leaves the panel, as a box does; only a list to
  pick from returns to the subgroup.
- The messages and questions that said `u` brings something back (a reload, a discard, theirs loaded in a conflict, an
  entry deleted from the scratch, a git change undone or reverted) name undo's key as configured, `ctrl+z` by default,
  as the hint for the next link names its key.

**Why:** Each was the recommended answer while the task was built.

**Not chosen:** a selection in READ that every move extends, as Visual mode's did (a move without `shift` would act
unlike typing's); reporting a user's binding of a removed key (it's their key now); removing `mode_visual`.

## PNL-D35: PNL-T6b's choices (2026-12-09)

**Decision:**

- The palette shows a command's path in a which-key panel when it has no key of its own, written as a message writes it
  (`C-f g k`, through `Input.keysFor`); a command with a key of its own still shows that key. This amends PNL-D28,
  which left the palette to direct keys until the other panels were built.
- Inside a peek, `k` and `shift+k` go to the next and previous link, `ctrl+f g k`'s and `g shift+k`'s letters, as the
  peek's `b` is `ctrl+f b`'s (PNL-D24); not `tab`, which doesn't step through links again (PNL-D20). The peek's bottom
  border names them, `k / S-k links`, when it has room for them with its other keys.
- Inside a peek, `f` finds in it, `ctrl+f f`'s letter, as `/` did: the find row in the peek, `f3` and `shift+f3` on
  through its matches.
- READ's plain `ctrl+end` (and `ctrl+down`, `cmd+down`) goes to the note's last character, in either view, as typing's
  goes to the note's end: READ takes typing's meanings of its keys. In a rendered note it's the last row's last
  character, or that row's start where it has none (a picture, a table's border); `shift+ctrl+end` selects to the same
  place. A line jump by its number from a panel (`ctrl+f 42 l`) still goes to the line's start. `ctrl+home` is
  unchanged.
- The terminal checks and tests reach a link inside a peek with its `k` and `shift+k`.

**Why:** The maintainer's answers to the questions PNL-T6 left open (notes.md): the palette's paths and the peek's `f`
as recommended; the peek's `k` over the recommended `tab`, which PNL-D20 rules out; and READ's `ctrl+end`, which the
maintainer added, as it stopped on the last row's first character.

**Not chosen:** `tab` and `shift+tab` in a peek (PNL-D20 says by name that `tab` doesn't step through links again);
FIND acting inside a peek (it would undo PNL-D7's rule that a panel closes one); no find in a peek; the palette's
panel paths written as configured keys are (`ctrl+f g k`), unlike the messages.
