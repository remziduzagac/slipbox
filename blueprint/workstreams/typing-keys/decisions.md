# Decisions: typing as in a desktop editor; READ and EDIT in both views

Settled with the maintainer on 2026-12-01, item by item, each with a recommendation and its alternatives; KEY-D14 on
2026-12-02, from KEY-T4's research; KEY-D15 and KEY-D16 on 2026-12-04, for KEY-T7; KEY-D17 to KEY-D22 on 2026-12-06, the
maintainer's model of views and modes, which KEY-T7 builds; KEY-D23 to KEY-D26 the same day, the maintainer's answers to
the design's open points for KEY-T7, each the recommended one; KEY-D27 and KEY-D28 on 2026-12-07, the maintainer's
answers to KEY-T7's open points. Each says what was chosen, what was offered beside it, and why; the design settles what
they leave to it. An entry is never rewritten; a dated note goes under it (blueprint/README.md § How things are
recorded).

## KEY-D1: Two phases; this is the first (2026-12-01)

**Decision:** The keys change in two phases. This one: the typing keys agreed go in, the editing view loses Normal mode,
the read view keeps vim's keys and gains what Normal mode had that doesn't edit, and the keys the new typing keys take
from other actions are settled. The second, a workstream of its own: the which-key panels replacing the `space` leader,
each with a chord of its own, and the read view without vim keys.

**Why:** The maintainer's call. Grouping some 370 commands into panels is the largest part of the change and the least
settled; typing doesn't need it. Keeping the read view's vim keys and its modes keeps reading as it is while typing
changes.

**Not chosen:** the whole change at once: the panels would hold typing back.

## KEY-D2: The lens and SOURCE view type every key (2026-12-01)

> **Superseded in part by KEY-D17 to KEY-D19 (2026-12-06):** SOURCE view has two modes, READ and EDIT, as the
> rendered view does, and opens in READ, typing nothing; EDIT types every key, with no mode inside it. `escape` with
> nothing open goes back to READ: in the lens that closes it, and in SOURCE view it leaves EDIT but never the view. A
> file with no rendered view opens in SOURCE · READ, not typing.

**Decision:** The editing view has no Normal or Visual mode. In the lens and SOURCE view every key types, or does what
typing's keys do (DF-D15, and the keys KEY-D6 adds): moving, selecting with `shift`, deleting, copying, cutting,
pasting, undoing. `escape` closes what opened while typing (the completion list, find, a snippet's stops); with nothing
open, it closes the lens, back to the read view. In SOURCE view it never leaves: there is nothing to go back to. A file
with no rendered view opens in SOURCE view, typing at once, its Read button disabled as today.

**Why:** Most of the table's rows had ended with Normal mode made to behave as typing does. Once typing can do
everything, Normal mode's own content is single letters, and the editing view is simpler without it.

**Not chosen:** Normal mode kept in the editing view beside the new typing keys: two ways to do each thing, in one view.

## KEY-D3: The read view keeps vim's keys and its modes; an editing key opens the lens and types (2026-12-01)

> **Amended by KEY-D19 and KEY-D22 (2026-12-06):** these keys are READ's, in both views: in SOURCE · READ they start
> EDIT in one press too, at the cursor's character. READ keeps the read view's vim keys in both views until the panels
> (PNL), which keep `i`, `a`, `o` and `shift+o` alone.

**Decision:** The read view keeps Normal and Visual mode and the vim keys it has: its moves, `f` and `t`, find, links,
`space`. `i`, `a`, `shift+i`, `shift+a`, `o` and `shift+o` open the lens (or SOURCE view, with `edit_in = "source"`) and
start typing at once where they say: before or after the cursor's character, at the line's start or end, on a new line
below or above. There is no second press: the lens has no Normal mode to show
first.

**Why:** Reading with vim's keys is what the maintainer and the project's readers have; the second phase replaces them,
with the panels.

**Not chosen:** the read view without vim keys now: it needs the panels first (KEY-D1).

## KEY-D4: The read view's cursor knows its character in the file (2026-12-01)

**Decision:** Rendered text carries its place in the file, character by character, so the read view's cursor and
selection have exact source offsets, not only a source line; D98's anchors gain the offset, their line and column kept
as the fallback. `i` and `a` open the lens
before or after that character. Where nothing maps — a picture, a diagram, a table's border, a link's hidden address —
the cursor lands as it does today: the same block, row and column. What is copied stays the text as you see it. The lens
stays the editor: nothing is typed into the rendered text, and nothing under the cursor un-renders.

**Why:** Counts work on rendered rows, but `%`, text objects and growing the selection act on the file's characters, and
the maintainer wants them in the read view (KEY-D5). D134 and D147 turned the mapping down for typing into the rendered
view, the Obsidian way; this builds it for the cursor alone, and editing in the read view may come later with an editor
built for it.

**Not chosen:** the new keys only in the lens and SOURCE view, the read view getting them with a mapping later: the
maintainer wants them in the read view now.

## KEY-D5: The read view gains counts, `%`, growing and shrinking, and text objects, on Normal mode's keys (2026-12-01)

**Decision:** A count is digits before a move: `3 j` goes down three rendered rows, `5 w` five words, `2 }` two
paragraphs. `%` goes to the matching bracket, as do `ctrl+\` and `ctrl+shift+\`. `alt+o` and `alt+i` grow and shrink the
selection by the text's structure, from the cursor's word. Text objects follow `v`: `v i w`, `v a p`; in Visual mode `i`
and `a` start one, as in vim, while in Normal mode they open the lens. Where the cursor is on something that maps to no
character (KEY-D4), a text object takes the whole block (a picture, a diagram, a table) and `%` does nothing.

**Why:** Normal mode's keys for them are what the read view's users know; the second phase revisits every read view key
anyway.

**Not chosen:** both doing nothing where nothing maps, the status line saying why: selecting a picture or a diagram
whole is useful.

> **Amended (2026-12-05), from the review of the two tracks combined:** a count before the note's top or bottom by a
> key other than `g g` and `shift+g` is ignored: one jump, as `%` makes. That covers `ctrl+home` / `ctrl+end`, `ctrl+up`
> / `ctrl+down`, `cmd+up` / `cmd+down` and their selecting forms, in the read view, in Normal mode and after an
> operator. `4 ctrl+end` went to the fourth line while `4 ctrl+home` went to the top: only `g g` and `shift+g` read a
> count as a line.
>
> **Superseded in the second phase by PNL-D12 (2026-12-06):** READ keeps no vim keys there. Counts are typed in a
> panel (PNL-D5), growing and shrinking and the text objects are SELECT's (`ctrl+l g`, `ctrl+l i`, `ctrl+l o`), and
> `ctrl+\` finds the bracket by one rule.

## KEY-D6: The agreed typing keys go in, and the read view takes their meanings (2026-12-01)

**Decision:** The typing keys agreed row by row from 2026-11-29 go in (design.md § The keys after this workstream), and
a key means the same in the read view and while typing: where a new typing key takes a key the read view uses for
something else, the read view's changes too — `ctrl+left` / `ctrl+right` the row's start and end, `ctrl+up` /
`ctrl+down` the note's top and bottom, `alt+up` / `alt+down` paragraphs, `tab` no longer stepping through links,
`ctrl+enter` no longer opening a link in a new tab, `ctrl+l` selecting the row, `ctrl+n` no longer making a note,
`ctrl+r` find and replace, `ctrl+\` the matching bracket. `shift` with a move selects as far as it moves, as agreed for
every `ctrl` and `alt` arrow, so `ctrl+shift+left` / `ctrl+shift+right` select to the row's ends and `ctrl+shift+up` /
`ctrl+shift+down` to the note's, in both views. Each action keeps another way (design.md). One exception for
this phase: the read view keeps `ctrl+d` / `ctrl+u` for half a page, while typing they delete to the line's end and
start; half a page is `alt+pagedown` / `alt+pageup` in every view.

**Why:** The lens moves between reading and typing all the time, so a key meaning one thing in each would trip every
switch. `ctrl+d` / `ctrl+u` are what vim's readers scroll with, and the second phase gives half a page its final keys.

**Not chosen:** the read view left as it is until the second phase: reading untouched, but those keys doing two things
across a lens's every opening.

> **Amended (2026-12-04), from the review of KEY-T1:** where a language server has the file open, `ctrl+n` and `alt+/`
> ask it, and when it offers nothing the open files' words are offered in its place, as VS Code falls back to its word
> list; a list that opens by itself still closes silently when empty. Not chosen: a setting to choose the source.
> Added 2026-12-05: their ask waits a second, then offers the words and drops the server's late answer, since a request
> may take ten seconds and a busy or indexing server would hold the words back that long; a list that opens by itself
> waits as before.

> **Amended (2026-12-04):** `alt+shift+home` / `alt+shift+end` select to the note's top and bottom too, in every view,
> beside `ctrl+shift+home` / `ctrl+shift+end`, which stay: Windows Terminal always keeps those for its scrolling, and
> no terminal read takes the `alt+shift` pair while slipbox runs.

> **Amended (2026-12-05), from the review of the two tracks combined:** `ctrl+\` and `ctrl+shift+\` go to the matching
> bracket in both views, but by two rules for now: in the read view `%`'s, the bracket under the cursor, else the
> line's next; while typing, the one just after the cursor, else the one just before. The guide and the manual say which
> rule each view uses. They become one rule in the second phase, when the read view drops its vim keys (notes.md).

> **Amended (2026-12-05), from the review of the two tracks combined:** in the read view, selecting to the note's
> bottom (`ctrl+shift+end`, `alt+shift+end`, and `ctrl+shift+down` and `shift+cmd+down`, the same command) goes to the
> last row's last character with a place, as the docs' "to the note's bottom" says. It went as `shift+g` goes, to the
> last row's first character, so the last row's text was left out but its first letter. Where the last row draws no
> text (a picture, a table's border), the cursor goes onto it, the view showing it, and the selection's range still ends
> on the last character with a place: an end on a cell that maps to nothing stands for the nearest one inside it that
> has one.

> **Amended (2026-12-05), from the review of those fixes:** selecting to the note's top (`ctrl+shift+home`,
> `alt+shift+home`, `ctrl+shift+up`, `shift+cmd+up`) does the same at its start: onto the first row's first character
> with a place, past a heading's bar, or onto the first row where it has none (a table's border), the selection's range
> starting on the text. From a heading's bar, it went by rows and copied the bar. In visual mode, `ctrl+home` /
> `ctrl+end`, `ctrl+up` / `ctrl+down` and `cmd+up` / `cmd+down` select as their `shift` forms do; `g g` and `shift+g`
> keep vim's ends, the first and last row's first non-blank.

## KEY-D7: While typing, a key typing doesn't use goes on to the normal keys (2026-12-01)

> **Amended by KEY-D19 (2026-12-06):** the read view's letter keys are a key away in both views: `escape` goes back
> from EDIT to READ, in the lens and in SOURCE view alike, where READ keeps them (KEY-D22); `ctrl+k` from SOURCE view
> keeps EDIT (KEY-D21).

**Decision:** Typing owns printable characters and its own keys (DF-D15 and KEY-D6's); every other key goes on to the
normal keymap, as it would in the read view. So `ctrl+w` opens the window keys and `ctrl+t` the tab keys while typing,
the F-keys act, and `ctrl+q`, `ctrl+shift+f`, `ctrl+tab` and the rest reach their commands. The read view's letter keys
(`z =`, `] s`, `*`, `q`) type; their commands are in the palette, or a key away in the read view (`escape` from the
lens, `ctrl+k` from SOURCE view). So every command the editing view reaches today is still reached from it. `ctrl+w` no
longer deletes the word before the cursor while typing
(`alt+backspace` does). `ctrl+o` stays Back until the panels, so it goes back while typing too.

**Why:** Without Normal mode, a chord the typing code drops would be gone from the editing view.

**Not chosen:** `ctrl+w` deleting the word before, as today: SOURCE view would then reach the window keys only from the
palette.

## KEY-D8: `ctrl+k` is no prefix in this phase; it switches the view everywhere (2026-12-01)

> **Amended by KEY-D21 (2026-12-06):** the switch keeps the mode: READ stays READ, the lens goes to SOURCE · EDIT at
> the same place, and SOURCE · EDIT comes back to the lens on the cursor's block.
>
> **Superseded in part by PNL-D10 (2026-12-06):** in the second phase `ctrl+k` opens the CONTENT panel, and `ctrl+k k`
> switches the view; VS Code's `ctrl+k` chords aren't taken. What's under the cursor is `ctrl+k h` there.

**Decision:** `ctrl+k` keeps switching between SOURCE view and the rendered view, in every view, typing included. Its
chords as VS Code's prefix (`ctrl+k ctrl+i` and the like) come with the panels. What's under the cursor is `shift+k` in
the read view and the palette while typing.

**Why:** It keeps today's key and uses no new one; the panels will choose the chords together.

**Not chosen:** a new key now (`ctrl+k v`, a function key, `ctrl+o` or `ctrl+b`): each either doesn't reach every
terminal or takes a chord the panels need.

## KEY-D9: The `space` commands while typing: the palette, until the panels (2026-12-01)

> **Amended by KEY-D19 and KEY-D22 (2026-12-06):** from SOURCE view too, `escape` goes back to READ, where `space`
> works: the same presses as from the lens. The palette stays the other way; `ctrl+k` no longer is one, since it keeps
> EDIT (KEY-D21).

**Decision:** `space` types in the lens and SOURCE view. From the lens, `escape` goes back to the read view, where
`space` works: the same presses as today's `escape` then `space`. From SOURCE view the commands are in the palette
(`f1`, `ctrl+shift+p`), or `ctrl+k` goes to the read view and back.

**Why:** The panels are made for this, in the second phase; a chord now would be learned twice.

**Not chosen:** `ctrl+o` opening the `space` popup while typing: it's Back, and the panels need it, and VS Code's users
expect it to open a file. `alt+space` is the window menu on GNOME and Windows, and a non-breaking space on a Mac.

## KEY-D10: Normal mode's editing keys without a typing key are palette commands (2026-12-01)

**Decision:** Joining lines, reflowing and unwrapping paragraphs, toggling case, deleting or changing the surrounding
marks, moving the line up or down, and growing, shrinking or resetting the lens are commands without keys while typing,
run from the palette. Toggling case changes the whole selection when there is one; the surrounding marks' commands ask
for the mark after they're picked. Surrounding is typing a mark over a selection (#304). Repeating the last change
(`.`), replacing a character (`r`), substituting (`s`, `shift+s`), registers and counts while editing go with Normal
mode. Multiple cursors and folding while editing are new features, left for after this workstream.

**Why:** VS Code has no keys for joining on Linux or for changing case either; a key for each would be chosen twice, now
and with the panels. `alt+=` / `alt+-` for the lens's size reach slipbox only where Option sends alt on a Mac, and not
under Zellij; `ctrl+=` / `ctrl+-` are the terminals' own font size.

**Not chosen:** `alt+q` for reflow, Emacs's and VS Code's Rewrap's key: it needs Option sending alt on a Mac, and the
panels may regroup it.

> **Amended (2026-12-05), from the review of the two tracks combined:** from a selection made in the read view, these
> commands from the palette act on it: its range goes into the editing view (the lens, or SOURCE view by `edit_in`) as a
> selection made while typing, then the command runs on it. The switch to editing had dropped the selection, so
> toggling case took the character the cursor landed on, joining took the cursor's line and the next, and in the lens
> nothing happened. The lens opens on all the selection's lines, however many, scrolling inside when it's taller than
> its maximum, and the command takes the whole range.

## KEY-D11: Every agreed `ctrl` key has a `cmd` version (2026-12-01)

**Decision:** Each `ctrl` key agreed is also bound with `cmd` in its place (`cmd+s` saves as `ctrl+s` does, `cmd+z`
undoes), on every system, beside it, for the terminals that pass Cmd on through the newer keyboard protocol. Where a Mac
terminal sends a `ctrl` key for a Cmd key (`ctrl+a`, `ctrl+e` for Cmd with the arrows), that `ctrl` key keeps the Mac
meaning (D128).

**Why:** Terminals speaking the newer keyboard protocol (kitty, Ghostty, WezTerm, iTerm2 and Alacritty among them) can
report Cmd for a key they don't keep themselves; the common Mac terminals keep `cmd+c`, `cmd+v`, `cmd+t` and `cmd+w`, so
`ctrl` stays the key that always works and `cmd` is an extra.
Bound on every system, it works over SSH from a Mac too, where slipbox can't see the keyboard.

**Not chosen:** `ctrl` on Linux and Windows and `cmd` on a Mac, switched by the system slipbox runs on: in a Linux
machine or VM reached from a Mac, slipbox sees Linux.

## KEY-D12: Select all: `cmd+a`, the palette, and `ctrl+a` behind a keyboard setting (2026-12-01)

**Decision:** Select all is `cmd+a` where the terminal passes it on, the palette, and `ctrl+home` then `shift+ctrl+end`.
`ctrl+a` selects all too when a setting says the keyboard isn't a Mac's. The setting starts from the system slipbox runs
on (a Mac's keyboard on macOS) and is set by hand where that's wrong: a Linux machine or VM reached from a Mac. On a
Mac's keyboard `ctrl+a` stays the line's start (D128).

**Why:** Many Mac terminals send Cmd+Left as `ctrl+a`, so `ctrl+a` can't select all everywhere; on a Linux or Windows
keyboard it's the key everyone expects.

**Not chosen:** `ctrl+shift+a`: it arrives only with the newer keyboard protocol, and GNOME Terminal is thought to take
it for its own select all (unchecked).

> **Amended (2026-12-04), from the review of KEY-T2:** the setting's start, `"auto"`, is a Mac's keyboard over SSH too,
> since the host then says nothing of the keyboard, and a Mac's keyboard reaching a Linux machine is the case the
> setting was set by hand for. The cost accepted: a PC's keyboard over SSH has `ctrl+a` as the row's start until it
> sets `"pc"`; select all stays `cmd+a`, the palette and `ctrl+home` then `shift+ctrl+end`. `"mac"` and `"pc"` set by
> hand are unchanged.

> **Amended (2026-12-05), from the review of the two tracks combined:** in the read view, select all selects by the
> text, from the first character the view draws to the last, its ends snapped inward as the read view's own selections
> are (KEY-D14), so its copy is the range copy. It went from the first row's start to the last row's end, and on a note
> starting with a heading or ending with a table those cells map to nothing, so the copy went by rows and columns: the
> heading's marker, bullets, a table's borders, an empty line for each of a picture's rows.

## KEY-D13: The order: the typing keys and the read view's mapping first, Normal mode out last (2026-12-01)

**Decision:** Two tracks first, each task shipped on its own: the typing keys and their collisions, the `cmd` keys and
select all, the palette commands; beside them, the mapping sized, then built, then the read view's new keys. Normal mode
leaves the editing view last, when everything it does has another home.

**Why:** The mapping is the part least known; typing doesn't wait on it, and nothing goes missing in between: until the
last task the editing view keeps Normal mode.

**Not chosen:** Normal mode out first, the simpler change: counts and text objects would be gone until the read view has
them, and stay gone if the mapping stalls.

## KEY-D14: The read view's places carried on spans; a selection drawn by its range in the file (2026-12-02)

**Decision:** Each span of the rendered layout carries its text's place in its source line: a start column where the
text is the line's as written, else a column per character, with the column after a character whose source is longer
than one (an entity). The rows on screen get a map each, a place per cell, built when they are drawn and kept with the
row. The read view draws and copies a selection by its range in the file: every visible cell whose place falls between
its ends; copying gives those cells' drawn text, as today. Where `%`, a text object or growing the selection ends on a
character the read view doesn't draw (a link's brackets and address, `**`, `[[`, an escape's backslash, a table's
delimiter row), it snaps inward: a selection's start to the next drawn cell, its end to the previous one; the cursor to
the next. Settled with the maintainer from KEY-T4's research (research/rendered-offsets.md) and its review.

**Why:** Of the three shapes measured on the reference set's biggest notes, offsets on spans cost least for what they
give: the layout within the noise to an eighth slower, memory up to a fifth more, a cell's place in microseconds, and
no second path or second copy of a row. A selection between two places in a wrapped table cell or a records table,
drawn by rows and columns, takes in the other columns' text read in between; drawn by its range in the file, it takes
that cell's text alone. That needs every visible cell's place on every frame, hence the screen's maps (a few tenths of
a millisecond a screen). A place on a character not drawn has no cell of its own; inward keeps the selection within
what it covers.

**Not chosen:** a map per row kept in the layout, as SOURCE view's `srcMap`: the quickest lookup, but one and a half to
over five times today's memory and up to about twice the layout time. A lookup on demand, laying the block under the
cursor out again: no cost in the layout, but up to 9 ms a lookup, and a second path that must lay a block out exactly as
the note does. A selection drawn by rows and columns, as today: wrong inside a table's cell.

## KEY-D15: The lens's counters go with Normal mode, and SOURCE view's relative line numbers with them (2026-12-04)

**Decision:** Counts leave the lens and EDIT, so the lens's column of distances goes, and SOURCE view's relative line
numbers with it; a `relative_numbers` line in a config is reported as no longer read. This settles design.md's **Open**
on the counters.

**Why:** They are vim's counts' ruler (`5j`, `d3k`), and the counts they serve go with Normal mode. The maintainer took
the recommended answer.

**Not chosen:** the counters kept as a ruler for the read view's counts.

> **Note (2026-12-06):** KEY-D17 gives SOURCE view a READ mode, which keeps the read view's counts until the panels
> (KEY-D22). SOURCE view's relative line numbers go all the same, with the lens's counters: the maintainer's answer to
> the design's open point on them.

## KEY-D16: A drag copies only in the read view (2026-12-04)

**Decision:** In the lens and SOURCE view a drag, a double click or a triple click only selects, and `ctrl+c` copies,
so dragging over text and pasting over it works. The read view keeps copying what a drag selects. Built with KEY-T7.

**Why:** So dragging over text and pasting on it works. The maintainer took the recommended answer.

**Not chosen:** a drag copying on release in every view, as today.

> **Amended (2026-12-06), with KEY-T7's open points:** by mode, no longer by view, since KEY-D17 gave SOURCE view a READ
> mode: a drag, a double click or a triple click copies in READ, in either view, and only selects in EDIT, the lens and
> SOURCE · EDIT, where `ctrl+c` copies.

## KEY-D17: Two views, RENDER and SOURCE, each with two modes, READ and EDIT (2026-12-06)

**Decision:** A window shows its file in one of two views, RENDER (until now the read view) or SOURCE, and in either
view it is in one of two modes: READ, the default, which types nothing, and EDIT, which types, with no mode inside it
(KEY-D2's typing). EDIT in RENDER is the lens; EDIT in SOURCE types in the whole file; READ in SOURCE shows the
coloured source. Both views behave alike, the lens the one difference. In the second phase the panels are modes too:
FIND, SELECT and CONTENT (PNL). READ now names the mode, so the view becomes RENDER wherever users see its name: the
status chip, the header's button, the docs, the commands' titles. The commands' ids stay (`view.mode_read`), since
users' key settings name them. Editing straight in the rendered view may come later, with an editor built for it.

**Why:** The maintainer's model, settled after trying the first two tracks' keys on `dev`: both views behave alike,
the lens the one difference.

**Not chosen:** SOURCE view typing every key from the moment it opens, `escape` never leaving typing there (KEY-D2, from
the model of 2026-11-30).

**Changes:** KEY-D2 in part (its note). Of the root's: VB-D1, whose views were READ and SOURCE with the lens a toggle
inside READ, and whose modes were vim's NORMAL, INSERT and VISUAL: the views keep their pair, renamed, the modes are
READ and EDIT, and the lens is EDIT in RENDER; HDR-D2, whose Read button is named Render.

## KEY-D18: Every file opens in READ; a new note opens in EDIT (2026-12-06)

**Decision:** A file opens in READ, in the view it opens in today: RENDER, or SOURCE where VB-D2's `[render]` default
for its kind is off; a file with no rendered view opens in SOURCE · READ, its Render button disabled as the Read button
is today. A new note opens in EDIT, as today it's typed into at once: the lens, or SOURCE · EDIT with
`edit_in = "source"`.

**Why:** The maintainer's model (KEY-D17), READ its default mode.

**Not chosen:** a file with no rendered view opening typing at once (KEY-D2).

**Changes:** KEY-D2 in part (its note).

> **Amended by KEY-D25 (2026-12-06):** the floating editors open in EDIT; a note reached from the lens opens in READ.

## KEY-D19: One press into EDIT, `escape` back to READ; the lens has one look (2026-12-06)

**Decision:** `i`, `a`, `o` and `shift+o` go from READ to EDIT in one press, in both views: `i` before the cursor's
character, `a` after it, `o` and `shift+o` on a new line below or above; in this phase KEY-D3's `shift+i` and `shift+a`,
and `g i`, do too (KEY-D22). `escape` in EDIT closes what opened in it first (the completion list, find), then the
selection, then goes back to READ: from the lens to RENDER · READ, closing it; from SOURCE · EDIT to SOURCE · READ, so
SOURCE view is never left by `escape`. The lens has one look, its typing one, since it is always typing; `space n l`
(`:live`) and the header's Lens button open it in EDIT.

**Why:** The maintainer's model (KEY-D17).

**Not chosen:** the lens opened in Normal mode by an editing key's first press and closed by `escape` from it (D147,
D224), as it is until KEY-T7; SOURCE view typing from the start (KEY-D2).

**Changes:** KEY-D2 in part, KEY-D3, KEY-D7 and KEY-D9 (their notes). Of the root's: D147 and D224, already reopened
by KEY-D2 and KEY-D3 (notes.md § The decisions it reopens), now in this form: the lens opens in EDIT and `escape` closes
it from there.

> **Note (2026-12-06):** the viewing look's theme roles, `lens` and `lens_band`, and the chip's `view_lens` stay
> readable in a theme, unused, so no theme fails to load: the maintainer's answer to the design's open point on them.

## KEY-D20: The status bar's chips: the view, the mode, and a third when it has something to say (2026-12-06)

**Decision:** The status line's chip has three parts: the view (`RENDER`, `SOURCE`), the mode (`READ`, `EDIT`, and in
the second phase `FIND`, `SELECT`, `CONTENT`), and a third as today, shown only when it has something to say: a count
typed in a panel, `RESIZE`, `JUMP`, the focused pane's name (`FILES`, `GIT`, `OUTLINE`…). The lens is `RENDER · EDIT`.

**Why:** The maintainer's model (KEY-D17): the chip names the view and the mode, as VB-D1 has it, in the new terms.

**Not chosen:** the chip showing the view alone while typing (`LENS`, `SOURCE`), as design.md had it before this.

**Changes:** of the root's, VB-D1's chip: `READ`, `READ·LENS` or `SOURCE` beside `NORMAL`, `INSERT`, `VISUAL` or
`V-LINE`.

## KEY-D21: Switching the view keeps the mode; `edit_in = "source"` stays (2026-12-06)

**Decision:** `ctrl+k` switches the view and keeps the mode: READ stays
READ; the lens goes to SOURCE · EDIT at the same place; SOURCE · EDIT comes back to the lens, opened on the cursor's
block. `[editor] edit_in = "source"` stays: an editing key in RENDER · READ then opens SOURCE · EDIT.

**Why:** The maintainer's model (KEY-D17).

**Not chosen:** a switch that ends typing, as today's from the lens does.

**Changes:** KEY-D8 (its note). Of the root's: D224 and VB-D2 keep `edit_in`.

## KEY-D22: Until the panels, READ keeps the read view's vim keys, in both views; built first, with KEY-T7 (2026-12-06)

**Decision:** In this phase READ has the read view's keys in both views: its vim keys, Visual mode, the counts, `%`,
growing and shrinking and text objects (KEY-D3, KEY-D5), the keys KEY-D6 gives it, and `space`. SOURCE · READ takes
them on the source's layout, as SOURCE view's Normal mode takes them today; the keys that edit go from it with Normal
mode (KEY-T7). The modes and the chips are built with KEY-T7, before any panel; the panels come after, in their own
workstream (PNL), which takes the vim keys out of READ.

**Why:** The maintainer's order.

**Changes:** KEY-D3 (its note), which kept the vim keys in the read view alone.

## KEY-D23: The header's buttons switch the view as `ctrl+k` does (2026-12-06)

**Decision:** Render and Source switch the view as `ctrl+k` does, keeping the mode (KEY-D21), so Render from SOURCE ·
EDIT opens the lens. Lens opens the lens in EDIT from either view. Render clicked in the lens closes it to RENDER ·
READ, as the Read button does today.

**Why:** The maintainer took the recommended answer.

**Changes:** of the root's, VB-D1's buttons, Render and Source a radio pair and Lens a toggle, and HDR-D2's Read button,
named Render (KEY-D17).

## KEY-D24: The chips short of room, without a window, and in Visual mode (2026-12-06)

**Decision:** Short of room, the view shortens to `R` or `S`, then the mode to its first letter (`R`, `E`; in the second
phase `F`, `S`, `C`), the two segments told apart by their place and colours. With no window the mode chip says `READ`.
While READ keeps vim's Visual mode (KEY-D22), the mode segment reads `VISUAL` or `V-LINE`, in its role `mode_visual`,
until SELECT takes its place.

**Why:** The maintainer took the recommended answers.

**Changes:** of the root's, VB-D1's compact chip (`R`, `R·L` or `S`, then `N`, `I`, `V` or `V-L`) and its `NORMAL`
without a window.

## KEY-D25: The floating editors open in EDIT; a note reached from the lens opens in READ (2026-12-06)

**Decision:** The scratch and the properties editor, the floating editors, open in EDIT, typed into as they open today.
A note reached from the lens, by following a link or by back and forward, opens in READ, as every file does (KEY-D18),
so the lens doesn't stay open on it.

**Why:** The maintainer took the recommended answers.

**Changes:** KEY-D18 (its note). Of the root's design, "Another note in the window" (design/tui.md § The lens: live
preview), which keeps the lens open on the new note's cursor block.

## KEY-D26: An undo step without insert sessions; a palette command is a step of its own (2026-12-06)

**Decision:** An undo step closes when the cursor moves other than by typing, when a command runs, or at `escape`, as
`ctrl+z` closes one now. A palette command run while typing is its own undo step, apart from the typing around it.

**Why:** The maintainer took the recommended answer.

**Not chosen:** today's: a palette command run while typing undoing together with what was typed before it, what's typed
after it one new step, and toggling case never ending typing's step.

**Changes:** of the root's design, an undo step as an insert session (design/tui.md § Editing).

## KEY-D27: An arrow past the lens's rule slides it on, typing on (2026-12-07)

**Decision:** In the lens, which always types (KEY-D19), `up` past its top rule or `down` past its bottom rule moves the
cursor to the line beyond, and the lens slides on to that line's block, as it follows the cursor everywhere; typing goes
on. A line a press, at the column the arrows keep. The page keys still stop at its rules.

**Why:** The maintainer's answer to KEY-T7's open point: built as the root's design has it ("in insert mode the arrows
stop at its rules"), the lens couldn't be left by an arrow, only by a jump, a click or `escape`; `j` and `k` slid it on
before Normal mode went.

**Not chosen:** the arrows stopping at its rules, as KEY-T7 built them and insert mode's did.

**Changes:** of the root's design, "In insert mode the arrows stop at its rules" (design/tui.md § The lens: live
preview, Moving while it's open).

## KEY-D28: The shell filter stays in READ; the merge screen's `e` opens the lens typing (2026-12-07)

**Decision:** The shell filter (`:{range}!cmd`, `!` on a selection) acts in the view and the mode it's run from: run
from READ it stays in READ, in either view, so from RENDER · READ the note shows the result rendered and `u` undoes it,
as SOURCE · READ already did; from EDIT typing goes on after it. The merge screen's `e`, for settling a conflict by
hand, keeps opening the lens typing.

**Why:** The maintainer's answer to KEY-T7's open point: run from RENDER the filter opened the lens, which now always
types (KEY-D19), so a `u` right after it typed "u".

**Not chosen:** the filter switching a rendered note to the editing view by `edit_in`, as KEY-T7 built it.

**Changes:** none of the root's design, which doesn't say where a filter runs (design/tui.md § Commands run by your
shell).

> **Note (2026-12-08):** The maintainer's answer to the point this left open: vim's substitute (`:s`) acts in the view
> and the mode it's run from too, so from RENDER · READ the note shows the result rendered and `u` undoes it. Only `:s`
> with `c` still switches a rendered note to the editing view by `edit_in`, the lens typing by default: asking at each
> match needs the match on screen, and the rendered view can't show it, its markup hidden (a match in a link's address
> has no place there) and its cursor on a row, not a character. Not chosen: `:s` switching by `edit_in`, with or
> without `c`, as KEY-T7 built it. Of the root's design it changes the paragraph on vim's `:s` (design/tui.md § Screen
> layout), which follows replacing's switch to editing.
