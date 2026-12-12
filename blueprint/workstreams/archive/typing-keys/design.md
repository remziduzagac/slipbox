# Design changes

Each change names the root's design section it lands in at consolidation; they're grouped by that section, the decisions
cited in each. A task writes its text here as it does the work; the root's files change only when KEY is consolidated
(KEY-T8), with the maintainer's approval. The decisions it changes get a dated note each then (notes.md § The decisions
it reopens). Command ids and keys are the design; file, type and field names, the setting's name and the messages'
wording are proposals, the tasks' to settle. The lens's counters, left **Open** before, are settled (KEY-D15); the
points the views and modes left open were answered on 2026-12-06 (KEY-D23 to KEY-D26, and the notes under KEY-D15,
KEY-D16 and KEY-D19), and KEY-T7's on 2026-12-07 (KEY-D27, KEY-D28). A link in the text points from here to the root's
file; consolidation writes it relative to design/.

## The keys after this workstream

What changes, by view and mode; a key not named keeps what it does today (docs/manual/keys.md). "Typing" is EDIT, the
lens or SOURCE view's EDIT, which has no mode inside it (KEY-D2, KEY-D17). "The read view" is RENDER in READ; SOURCE
view in READ has the same keys in this phase (KEY-D22), on the source's layout. Each `ctrl` key named also has its `cmd`
version (KEY-D11). The item numbers of the discussion's table aren't kept: the actions are named.

### Typing gains

- **Moving:** `ctrl+left` / `ctrl+right` the row's start and end, beside `home` / `end` (words keep `alt+left` /
  `alt+right` and `alt+b` / `alt+f`); `ctrl+up` / `ctrl+down` the note's top and bottom, beside `ctrl+home` /
  `ctrl+end`; `alt+up` / `alt+down` the previous and next paragraph (in code, block); `alt+pagedown` / `alt+pageup` half
  a page; `ctrl+g` go to a line; `ctrl+\` and `ctrl+shift+\` the matching bracket.
- **Selecting:** `shift` with a move selects as far as it moves (KEY-D6): `ctrl+shift+left` / `ctrl+shift+right` to the
  row's ends (by word, `alt+shift+left` / `alt+shift+right`), `ctrl+shift+up` / `ctrl+shift+down` to the note's top and
  bottom, as `ctrl+shift+home` / `ctrl+shift+end` and `alt+shift+home` / `alt+shift+end` (Windows Terminal keeps the
  `ctrl+shift` pair for its scrolling), `alt+shift+up` / `alt+shift+down` by paragraph; `ctrl+l` the line; `alt+o` /
  `alt+i` grow and shrink by the text's structure; select all (KEY-D12).
- **Editing:** `ctrl+d` and `ctrl+delete` delete to the line's end; `ctrl+backspace` to its start, as `ctrl+u` does;
  `alt+delete` the word after; `ctrl+enter` / `ctrl+shift+enter` open a line below and above; `tab` / `shift+tab` indent
  and outdent the selection, and `ctrl+]` indents it, or the line with nothing selected; `ctrl+/` comments the
  selection.
- **The clipboard:** with nothing selected, `ctrl+c` copies the line and `ctrl+x` cuts it.
- **Finding:** `ctrl+f` find, `ctrl+r` find and replace, `f3` / `shift+f3` the next and previous match.
- **Completing:** `ctrl+n` and `alt+/` open the suggestions the list shows by itself, when it hasn't opened; where
  nothing would open by itself, the open files' words, as `ctrl+n` offers today. Where a language server has the file
  open and offers nothing for them (no answer, no items, or none the word typed keeps), the open files' words too, as VS
  Code falls back to its word list; and the same when no answer has come within a second (a request may take ten), the
  late answer then dropped where they open: it never replaces a list that's showing. Where no word fits what's typed,
  that's said, and the server's answer is still shown when it comes; empty, nothing more is said. Their ask stands while
  typing is in the word it was made for: typing on in it leaves the answer, or the words, to be for what's typed by
  then, no pause's ask in its place; after `escape`, a move and typing again, neither opens there. A list the server's
  answer would open by itself, after a pause or a trigger character, waits for that answer as before, and closes
  silently when it's empty. In the list, the arrows move, and `ctrl+n` / `alt+/` step to the next, back to the first
  after the last; `escape` closes it.
- **Code:** `f12` the definition, `shift+f12` the references, `f2` rename, `ctrl+.` and `alt+.` the code actions,
  `alt+shift+f` format the file, `f8` / `shift+f8` the next and previous problem.
- **Everything else:** `ctrl+p` the switcher, `ctrl+shift+p` and `f1` the palette, `ctrl+shift+o` a heading of the note,
  `ctrl+shift+s` save all, `alt+z` wrap long lines, `ctrl+k` the source or the rendered view (KEY-D8), `ctrl+w` the
  window keys, `ctrl+t` the tab keys, and any other key typing doesn't use goes on to the normal keys (KEY-D7).

### Typing loses

- `ctrl+w` and `ctrl+backspace` deleting the word before: `alt+backspace` does.
- The read view's letter keys (`z =`, `] s`, `*`, `q`, `g ;`…): they type; their commands are in the palette, or a key
  away in READ, `escape` from EDIT in either view (KEY-D7, KEY-D9, KEY-D19).
- `ctrl+p` as the previous suggestion: the arrows, and `ctrl+n` / `alt+/` wrapping round.
- `ctrl+c` with nothing selected leaving typing: `escape` goes back to READ.
- `escape` to Normal mode, and Normal mode itself (KEY-D2): `escape` closes a popup (the completion list, find, a
  snippet's stops), else clears the selection or find's highlights, else goes back to READ (KEY-D19): from the lens to
  RENDER · READ, closing it; from SOURCE · EDIT to SOURCE · READ, never out of SOURCE view.

### The read view gains

- **Moving:** counts before its moves (`3 j`, `5 w`, `2 }`; KEY-D5); `alt+pagedown` / `alt+pageup` half a page, beside
  `ctrl+d` / `ctrl+u` (KEY-D6); `%`, `ctrl+\` and `ctrl+shift+\` the matching bracket.
- **Selecting:** `ctrl+l` the row; `alt+shift+up` / `alt+shift+down` by paragraph; `alt+o` / `alt+i` grow and shrink;
  text objects after `v` (`v i w`, `v a p`; KEY-D5);
  `ctrl+c` with nothing selected copies the row.
- **Finding and code:** `ctrl+r` find and replace, `f3` / `shift+f3`, `f12`, `shift+f12`, `f2`, `ctrl+.` and `alt+.`,
  `alt+shift+f`, `f8` / `shift+f8`.
- **Everything else:** `f1` the palette, `ctrl+shift+o` a heading, `ctrl+shift+s` save all.

### The read view changes (KEY-D6)

- `ctrl+left` / `ctrl+right`: the previous and next word, now the row's start and end; words keep `b` / `w`, `alt+left`
  / `alt+right`.
- `ctrl+up` / `ctrl+down`: the previous and next paragraph, now the note's top and bottom; paragraphs keep `{` / `}`,
  and take `alt+up` / `alt+down`.
- `alt+up` / `alt+down`: the previous and next heading, now paragraphs; headings keep `[ [` / `] ]`.
- `ctrl+shift+left` / `ctrl+shift+right`: selecting by word, now to the row's start and end; by word keeps
  `alt+shift+left` / `alt+shift+right`.
- `ctrl+shift+up` / `ctrl+shift+down`: selecting by paragraph, now to the note's top and bottom; by paragraph takes
  `alt+shift+up` / `alt+shift+down`.
- `tab` / `shift+tab`: the next and previous link, now nothing; links keep `] l` / `[ l`, `space l n` / `space l p`. It
  stays so after the panels: `ctrl+f g k` steps through links (PNL-D20).
- `ctrl+enter`: a link opened in a new tab, now nothing; `space l t` stays.
- `ctrl+l`: a task ticked, now the row selected; `space n t` and a click tick it.
- `ctrl+n`: a new note, now nothing; `space f n` and `:new` stay.
- `ctrl+r`: redo, now find and replace; redo keeps `shift+u` and `ctrl+y`.
- `ctrl+h` and `ctrl+backspace`: find and replace, now nothing; `ctrl+r` and `space / r`.
- `ctrl+\`: split side by side, now the matching bracket; `ctrl+w v` and `space w v` split.

### Normal mode's editing keys, and where each goes

The keys the editing view's Normal mode had that the read view doesn't (KEY-D2, KEY-D10):

- `i`, `a`, `shift+i`, `shift+a`, `o`, `shift+o`, `g i`: in READ, in either view, going into EDIT and typing at once
  (KEY-D3, KEY-D19): from RENDER, the lens (or SOURCE · EDIT, with `edit_in = "source"`); in EDIT they type.
- `x`, `d`, `c`, `y` with a move or a text object, `s`, `shift+s`: select with `shift` and a move (or `ctrl+l`,
  `alt+o`), then `delete`, `ctrl+x`, `ctrl+c`, or type over it.
- `shift+d`, `shift+c`: `ctrl+d` or `ctrl+delete`, then type.
- `p`, `shift+p`: `ctrl+v`. `u`, `ctrl+r`: `ctrl+z`, `ctrl+y`.
- `>`, `<`: `tab` / `shift+tab` with a selection, `ctrl+]`. `g c`: `ctrl+/`.
- `y s`: type a mark over a selection (#304). `d s`, `c s`: the palette, asking for the mark (KEY-D10).
- `shift+j`, `g q`, `g shift+q`, `~`, `alt+shift+up` / `alt+shift+down` (moving the line), `+`, `-`, `=` (the lens's
  size): the palette (KEY-D10).
- `.`, `r`, a register, a count: gone with Normal mode (KEY-D10).

## MODIFIED design/tui.md § Modes and dispatch

(KEY-T1 and KEY-T7.) A window is in READ or EDIT, in either view (KEY-D17); the floating editors, the scratch and the
properties editor, open in EDIT, typed into as they open today (KEY-D25); the layers are how a key reaches what owns it.
They lose operator and source, insert becomes typing, which is EDIT, and normal is READ's. The table's first column says
"Layer", since a mode is now READ or EDIT:

| Layer | Owns keys | Examples |
| --- | --- | --- |
| typing | text, and typing's own keys; any other key goes on (KEY-D7) | EDIT: the lens, SOURCE · EDIT |
| a character | the next key, as a character | `f`, `t` while reading; a surrounding mark (KEY-D10) |
| visual | selection keys and text objects; movement extends; READ only, in both views | `v`, `shift+v` |
| normal | everything else; in READ, a count before a move | cursor, links, tabs |

The other layers (overlay, filter, resize, pending, pane, floating) stay as they are. **Dispatch order:** a paste first,
then an overlay, then a pane's filter while typing in it, then a `cmd` key with nothing of its own taken as its `ctrl`
twin (§ Editing), then a key awaited as a character (while typing, a surrounding mark: `escape` cancels it, and another
key that isn't a character cancels it and goes on), then jump labels while they show (run from the palette while
typing, a label isn't text), then — with no sequence pending — typing's keys (the completion popup's and a snippet's
first), a key typing doesn't own going on to the layers below; then — in READ — a
count before the rest, then resize mode's keys, then a pending sequence (so `ctrl+w h` while typing reaches the window
keys, not the text), then the focused pane's keymap, then visual mode's, else a floating window's own keys, then the
normal keymap. A key typing doesn't own is one with `ctrl`, `alt` or `cmd` that typing's keys don't name, or a function
key; printable characters, `space`, `enter`, `tab`, `backspace`, `delete`, `escape` and the moves are typing's.
`[keys.source]` goes: its keys are typing's own or the normal keymap's. Editing keys do nothing in READ, in either view;
the keys that start typing are READ's (KEY-D3, KEY-D19).

## MODIFIED design/tui.md § Editing (plans `4.3`, `4.4`, `4.5`)

(KEY-T1, KEY-T2, KEY-T3, KEY-T7.) Editing is EDIT, in the lens or SOURCE view, and it is typing alone: no Normal or
Visual mode inside it (KEY-D2, KEY-D17). "Desktop keys while typing" (DF-D15) takes § The keys after this workstream's
typing keys; `ctrl+w` no longer deletes a selection, `backspace`, `delete` and typing's other deleting keys
(`ctrl+backspace`, `alt+backspace`, `ctrl+u`, `ctrl+d`, `ctrl+delete`, `alt+delete`) do. The paragraph "Normal mode in
source is vim-shaped" goes, with `insertRecord`'s replay for `.`. An undo step was an insert session, from `i` to `esc`;
without one, a step closes when the cursor moves other than by typing, when a command runs, or at `escape`, as `ctrl+z`
closes one now; a palette command run while typing is its own step, apart from the typing around it (KEY-D26). The
commands KEY-D10 names run from the palette on the selection, else the cursor's line, typing going on after (KEY-T3):
joining the lines the selection covers (one it only reaches the start of isn't one of them, as for `tab`), the selection
going once they're joined (from the last line, "no line below to join"), reflowing the paragraphs it touches, moving its
lines, the selection kept on them; toggling case changes the selection whole, kept, else the character after the cursor,
which the cursor then passes; deleting or changing the surrounding marks asks for the mark next, as a prompt reads one
key (`vim.awaitChar`, read while typing as in the read view; the chip says `mark to delete?`, `mark to change?`, then
`( to what?`), `escape` cancelling, and any other key not a character cancelling and doing what it does (`ctrl+s`
saves). Their pair is the nearest around the cursor, or around all of the selection: the one around its start, then the
next out until one holds it, never one after its start (quotes further on the line). The cursor and the selection stay
on the same text. From a selection the palette starts with `'<,'>` typed, and a command's name after it is matched
against all the commands, run on the selection; reflow's and unwrap's aliases, after a range or alone, take what the
command reads (a range, then reflow's width): other words after them are a command's name, matched
(`reflow paragraphs`), or, matching none, the command's to say what it takes. Run from READ, in either view, such a
command goes into EDIT at the cursor first (`editingFor`), its edits a step of their own. A selection made in READ is
carried into EDIT before such a command runs (`carry.ts`): from RENDER the window switches by `edit_in`, in SOURCE view
it stays, typing starts there, and the selection's text is selected as typing selects it, so the command takes it and
typing goes on after, as above. SOURCE view's is its characters, from the first to after the last, a line-wise one's
lines whole. RENDER's is the selection's range
where both its ends have a place (KEY-D14), else from the first character with a place among the cells it covers to the
last, the last one's source whole (an entity, an escape: `&Eacute;` for `é`), so `ctrl+l`'s and `shift+v`'s rows take
their lines. The lens opens on all the lines it takes, however many: taller than its maximum, it scrolls inside (§ The
lens: live preview). Only these commands carry it: the others go into EDIT at the cursor, the selection let go as
typing starts. A lens grown or shrunk after typing is laid out again first, for the blocks the
step goes by. A command that ends typing's undo step (its own `endStep`: moving, joining, reflowing, the surrounding
marks) leaves typing in a new one, as `ctrl+z` does (`settleTyping`): what's typed after it is one step, the command's
before it; `App.run` closes typing's step before any command, so a command is a step apart from the typing around it
(KEY-D26).

**The shell filter** (`:{range}!cmd`, `!` on a selection; design/tui.md § Commands run by your shell) acts in the view
and the mode it's run from, never going into EDIT (KEY-D28): from READ, in either view, its lines change in place, the
note shown as the view shows it, the cursor on the first, and `u` undoes it; from EDIT typing goes on after it. Run from
RENDER it no longer switches the window by `edit_in`. Vim's substitute (`:s`) does the same, save with `c` (KEY-D28's
note): asking at each match, it switches a rendered note to the editing view by `edit_in`, whose cursor and highlights
show the match it asks about, which the rendered view can't, and typing goes on there after it. The merge screen's
`e`, for settling a conflict by hand, goes into EDIT at the conflict: from RENDER the lens typing (`edit_in`'s view), as
before; in SOURCE view, typing starts there.

**Typing's keys in detail** (KEY-T1). With nothing selected, `ctrl+c` copies the line with its break and `ctrl+x` cuts
it (a last line without a break takes the break before it instead), the cursor on the line that takes its place, or on
the line before when none does; `ctrl+v` then puts that whole line above the cursor's, the cursor keeping its character,
as desktop editors paste a copied line, and over a selection the text alone. `ctrl+l` (`visual.select_line`) selects the
line from its start to the next line's, and again the next line too; a selection grows to the lines it covers, which for
one ending at a line's start, as for `tab` and `ctrl+/`, leaves that line out. In READ, in either view, it starts visual
line mode and again goes a row down. `ctrl+enter` and
`ctrl+shift+enter` open a line as `o` and `O` do (`openLine`): on an empty list item, `enter` ends the list, while they
keep the item and open the next below it. `tab` / `shift+tab` and `ctrl+]` indent and outdent a selection's lines, a
blank line left alone, and `ctrl+/` comments them, the same text staying selected. `ctrl+d`, `ctrl+delete` and
`alt+delete` at a line's end join the next line, as `delete` does. `alt+up` / `alt+down` move as `{` / `}`: past any
blank lines, then the paragraph, onto the blank line after it. `ctrl+\` and `ctrl+shift+\` match the bracket just after
the cursor, else the one just before it; the read view keeps `%`'s rule for them, the bracket under the cursor, else the
line's next (§ The cursor), until the second phase (notes.md). A key typing passes on leaves typing on, unless it takes
the focus from the window, which ends typing there: READ, the lens closing. A cursor it moves, or text it changes, is a
move: the insert starts again there and the completion popup closes. Either is settled once the key has acted, wherever
it acted from: the palette or find's prompt as it closes, a
binding once its pause passes. The window keys that resize (`ctrl+w >` …) resize a step without resize mode, whose keys
are typing's. `escape` and `ctrl+[` close the completion popup or end a snippet's stops, then let go of the selection
and find's highlights together, then go back to READ (KEY-D19); `ctrl+c` copies. Two escapes in
one read (`ESC ESC`, a quick double press from a terminal without the newer keyboard protocol, which sends `alt+escape`
so too) are one `escape` (`keyName`), so they stop typing as one does; the protocol's `alt+escape` (`CSI 27;3u`) stays
itself.

**Select all** (KEY-D12, KEY-T2): `edit.select_all` selects the whole text, keeping the cursor at its end: while typing
as typing selects, to the last line's end (a final line break ends that line); in the read view by the text, as visual
mode selects by character, from the first character it draws to the last, the ends snapped inward as its own
selections' are (§ The cursor), so it's drawn and copied by its range (KEY-D14); a read view that doesn't go by places
(a data file's), from the first row's start to the last row's end. `cmd+a` runs it, the palette too, and `ctrl+a` when
`[input] keyboard` is `"pc"`: the normal keymap's defaults bind it, and typing passes it on to them. Its `shift` pair,
`ctrl+shift+a`, is then no move's: the keymap's defaults leave it out, and typing passes it on. With `"mac"`, `ctrl+a`
is the line's start (D128), and `ctrl+shift+a` selects to it. The default, `"auto"`, is `"mac"` when slipbox runs on
macOS or over SSH (`SSH_CONNECTION`, `SSH_CLIENT` or `SSH_TTY` set, as slipbox tells SSH elsewhere: the host then says
nothing of the keyboard), else `"pc"`; a PC reaching slipbox over SSH sets `"pc"` for `ctrl+a` to select all, and until
then has `cmd+a`, the palette and `ctrl+home` then `shift+ctrl+end`. A change to it takes effect with the config's
reload.

**`cmd` keys** (KEY-D11, KEY-T2): each `ctrl` key of the keymaps (the normal one, and a pane's, visual and source
mode's) and of typing works with `cmd` in its place too. The dispatcher, after an overlay and a pane's filter, takes a
`cmd` key that does nothing of its own there, neither typing's, resize mode's, nor bound or a sequence's start in the
keymaps consulted (by default or in `[keys]`, as the keymaps would run or wait on it), as its `ctrl` twin, when the twin
does something: `cmd+left` and the other arrows, `cmd+a`, and a user's `cmd` binding keep theirs, and a `cmd` key with
no twin is not bound by its own name. A `cmd` key a Mac terminal sends as a `ctrl` key (Ghostty's `cmd+left` `^A`,
`cmd+right` `^E`, `cmd+backspace` `^U`) arrives as that key there; sent as itself, it twins as any other:
`cmd+backspace` is `ctrl+backspace`, which deletes to the line's start while typing, as `ctrl+u` does, and is bound
nowhere else. `ctrl` keys standing for something else have no `cmd` version: `ctrl+a` and `ctrl+e` (the `cmd` arrows)
and `ctrl+[`, `ctrl+h`, `ctrl+i`, `ctrl+m`, `ctrl+j` (a terminal's escape, backspace, tab, enter and line feed), so
`cmd+[` isn't escape. Overlays (lists, prompts) take no twins. The terminal reports Cmd as `super` through the newer
keyboard protocol slipbox turns on; a terminal that keeps a `cmd` key, or speaks no such protocol, never sends it, and
its `ctrl` key works. Which keys kitty, Ghostty, WezTerm and iTerm2 keep is in
[research/terminal-cmd-keys.md](../../../research/terminal-cmd-keys.md). Whether the terminal speaks the protocol is its
answer to slipbox's question for it, not a sequence's form: the protocol keeps the arrows', `home`'s, `end`'s and the
page keys' older form (`CSI 1;9D` is `cmd+left`). Without it, xterm's modifier codes 9 to 16 are Meta, which iTerm2
sends for Option with those keys (`CSI 1;10H` is option+shift+home): `alt`, never `cmd` (`keyName`).

## MODIFIED design/tui.md § The lens: live preview (plan `4.14`)

(KEY-T7.) **The session:** the lens is EDIT in RENDER (KEY-D17). `i` `a` `o` and the other editing keys of RENDER · READ
open it on the cursor's block and type at once, where they say: `i` before the cursor's character, `a` after it
(KEY-D4), `shift+i` / `shift+a` at the line's start or end, `o` / `shift+o` on a new line below or above, `g i` where
typing last stopped. No second press: the lens has no Normal mode (KEY-D19). `space n l` (`:live`) and the header's Lens
button open it too, typing at the cursor. `escape` closes a popup, then the selection, then goes back to RENDER · READ,
which closes the lens (KEY-D19); the header's Render button closes it too (KEY-D23). The chip reads `RENDER · EDIT`
(KEY-D20). `ctrl+k` takes it to SOURCE · EDIT at the same place, typing on, and from SOURCE · EDIT opens it on the
cursor's block (KEY-D21). With `edit_in = "source"`, an editing key switches the window to SOURCE · EDIT and types at
once, as now. "A yank isn't an edit: it goes on at once" goes: there's no yank in the lens; copying is `ctrl+c`. A new
note opens in it, typing after the title, as now (KEY-D18). A note reached from the lens, by following a link or by back
and forward, opens in READ, so the lens doesn't stay open on it (KEY-D25): "Another note in the window", which keeps the
lens open on the new note's cursor block, goes.

**Its edits and its moves:** an edit inside it (typing, a palette command) keeps its lines as now; `dd`, `cgn` and the
other Normal-mode edits in the paragraph go with Normal mode. A change from elsewhere, read in as a reload (an agent's
write), reopens it on the cursor's block at its opening size, though typing goes on: it no longer waits for typing to
stop, since the lens always types. Moving while it's open: the lens always types; an arrow past its rule goes to the
line beyond, the lens sliding on to its block, typing on, as `j` and `k` did (KEY-D27); with `shift`, selecting, the
lens takes the selection's lines whole, as for a selection carried into it; a line no block holds (a JSON file's root
brace) stops the arrow, as the note's ends do; the page keys stop at its rules; a jump (a search, the outline,
`ctrl+home` / `ctrl+end`, a click, `cursor.goto_line`) moves it, the rest of that paragraph as now.

**Its mode** becomes **its look** (KEY-D19): the lens is always typing, so it always looks as typing does today: the top
rule's label `editing · lines 8–13`, its rules and label in `lens_edit`, its rows tinted `lens_band_edit`. The viewing
look goes: the label `source · lines …`, the rules in the `lens` role and the rows in `lens_band`; the two roles stay
readable in a theme, unused, so no theme fails to load (KEY-D19's note).

**Its counters** go (KEY-D15): the column of distances before its rows, and `[ui] relative_numbers` with it, a line
setting it reported as no longer read; SOURCE view's relative line numbers go with them (KEY-D15's note).

## MODIFIED design/tui.md § SOURCE view (plan `4.13`)

(KEY-T7.) SOURCE view has the two modes RENDER has (KEY-D17). It opens in READ: the coloured source, typing nothing, its
keys the read view's in this phase (KEY-D22), with the block cursor Normal mode draws there today. EDIT types, with the
terminal's bar cursor: READ's editing keys go into it in one press at the cursor's character, and `escape` goes back to
READ, never out of SOURCE view (KEY-D19). `ctrl+k` and the header's Render button switch to RENDER, keeping the mode
(KEY-D21, KEY-D23). A file with no rendered view opens here in READ, its Render button disabled as the Read button is
today (KEY-D18). The relative line numbers go with the lens's counters (KEY-D15 and its note).

## MODIFIED design/tui.md § The cursor

(KEY-T5, KEY-T6.) **Position:** a (row, column) pair as now, and the place in the source it shows (KEY-D4): its line
and its column in that line, read from the row's spans (design/rendering.md, below); on a cell that maps to nothing, no
place, and the cursor behaves as today. The motions gain a count: the number typed before a move runs it that many
times, `0` a move when no count has begun; before `g g` or `shift+g`, the note's line by that number, and `f`, `t`,
`;` and `,` read it as in SOURCE view. `%`, `ctrl+\` and `ctrl+shift+\` go to the matching bracket by the text
(`brackets.ts`), from the cursor's place as SOURCE view goes from its offset, and land on the cell the match's place
maps to (snapped inward, below); on a cell that maps to nothing they do nothing. `ctrl+\` no longer splits, anywhere.
They are the exception to a count: one before them is ignored, one jump to the match, in SOURCE view and after an
operator too (`3 %`, `d 3 %`), not vim's line at that percentage of the file. So are the note's top and bottom keys
other than `g g` and `shift+g` (`ctrl+home` / `ctrl+end`, `ctrl+up` / `ctrl+down`, `cmd+up` / `cmd+down` and their
selecting forms): a count before them is ignored, one jump, as `%` makes, there too (`4 ctrl+end`, `d 4 ctrl+end`).
These go by a Markdown note's text: a data file's read view keeps its messages pointing to SOURCE view.

**Into the lens and SOURCE view** (KEY-T5): a switch of view from a rendered row keeps the cursor's place, as a row of
the file's text keeps its character: `i`, `a` and the other editing keys, `ctrl+k` and `space n l` open the lens or
SOURCE view with its cursor on that character. One press goes into EDIT (KEY-D19): `i` types before the character, `a`
after it. Back
in the read view, the cursor goes to the cell of the place the lens's or SOURCE view's cursor was on, or the next drawn
cell on its line; where its line draws none after it, to its line, as before. A cell that maps to nothing switches by
the cursor's line, as before.

**From a place to its cell:** the cell whose source holds the place, so any place in `&amp;` is the `&` drawn from it.
A place on a character the read view doesn't draw (a link's brackets and address, `**`, `[[`, an escape's backslash, a
table's delimiter row) snaps inward: the cursor and a selection's start to the next drawn cell, a selection's end to
the previous one, on the nearest line that has one when its own line has none that way (KEY-D14).

**Selection:** `alt+o` / `alt+i` grow and shrink it by the text's structure (`visual.grow`, EG-D7), its ends taken to
cells as above. Each step grows past any node that draws no more than is selected (a list item draws what its paragraph
does: its bullet maps to nothing). Text objects after `v` and `shift+v` select by the text (`structure.ts`), those taken
by whole lines in SOURCE view (a section, a list item, a fenced block, a function) by whole rows. On a cell mapping to
nothing, a text object and `alt+o` select the whole rows of the top-level block whose lines hold it (a list, a table, a
picture, a diagram); `alt+i` from there is the cursor alone again. Selecting to the note's top or bottom
(`ctrl+shift+home` / `ctrl+shift+end`, `alt+shift+home` / `alt+shift+end`, `ctrl+shift+up` / `ctrl+shift+down`,
`shift+cmd+up` / `shift+cmd+down`) goes onto the first or last row, on its first or last character with a place (past a
heading's bar), where `g g` and `shift+g` go to its first non-blank: the selection starts or ends on the text. Where
that row has none (a picture, a table's border), the cursor goes onto it as `g g` or `shift+g` does, the view showing
it, and the selection's range starts or ends on the text all the same: a selection so made (`Selection.inward`) takes an
end on a cell that maps to nothing as the nearest character inside it that has a place. In visual mode the note's other
top and bottom keys (`ctrl+home` / `ctrl+end`, `ctrl+up` / `ctrl+down`, `cmd+up` / `cmd+down`) select as their `shift`
forms do; `g g` and `shift+g` keep vim's ends, the row's first non-blank. A selection is drawn and copied by its range
in the file (KEY-D14): every visible cell whose place falls between its ends, so one between two places in a wrapped
table cell or a records table takes in that cell's text alone, not the other columns' text read in between. Copying
gives those cells' drawn text, as today: row by row, each row's trailing blanks dropped, the rows joined by line breaks,
an empty row between two that have selected cells kept as an empty line, and a row of decoration (a code block's frame)
left out, as is a row drawn empty for a line with text (a picture's own rows, a code block's closing frame). Empty rows
on both sides of rows left out (a picture, a diagram, a code block's frame) make one gap, as many empty lines as their
longest run: paragraph, diagram, paragraph copies as the first, one empty line, the second. Empty rows with nothing left
out between them, such as two in a code block, stay as they are. A cell slipbox draws between two selected cells of its
row (a wikilink's ` › `, a table's padding and inner border) is selected with them; one before the first or after the
last on its row (a bullet, a table's outer border) isn't. A selection with an end on a cell that maps to nothing, but
for one made by selecting to the note's top or bottom (above), and a line-wise one (`shift+v`, `ctrl+l`), keep today's
rows and columns. `ctrl+d` / `ctrl+u` stay for this phase (KEY-D6).

**A drag** (KEY-D16, amended; KEY-T7) goes by mode: in EDIT, the lens and SOURCE · EDIT, a drag, a double click or a
triple click only selects, and `ctrl+c` copies it, a drag past a row's end taking its last character, as a desktop
editor's does; in READ, in either view, a drag copies what it selects on release, as the read view does today. A click
on the text of the window typed in, or on its header's view buttons, keeps typing there; any other click ends it, the
lens closing.

## MODIFIED design/tui.md § Positions (plans `3.4`, `3.5`, `3.15`)

(KEY-T5.) The cursor's anchor keeps its source line, wrapped row and column (D98), and gains its place's column in
that line where it has one, so a resize puts it back on the same character, taken to its cell as § The cursor says and
looked for on its line alone; the row and column stay the fallback where the place no longer maps. A reload moves it
by the reload's own change: the one stretch from the first character that differs to the last, as the reload finds it
for its undo step. A place before that stretch stays where it is, and one after it moves by the lines added or
removed, so the cursor stays on its character; a place inside it has its line moved as the anchor's line is (with the
heading above it), as before. A line's rows are found by an index built once per layout, each source line's first and
last row whose spans carry a place on it: by the spans' lines, not the rows', since a row carries its first span's
line. A records table's labels, repeated for each record, point at nothing, as a bullet does: on one, `i` and `a` go
by the record's own line, and the cursor is put back by its row and column.

## MODIFIED design/rendering.md § The layout IR (plan `2.1`)

(KEY-T4, KEY-T5.) Each cell a rendered row draws from the file's text knows its place in the source: its line and its
column in that line (UTF-16 units, as the parse counts them), the offset D98's anchors gain. Cells drawn by slipbox (a
border, a bullet, an icon, a picture's cells, a link's hidden address) map to nothing.

**The places are carried on spans** (KEY-D14, from KEY-T4's research, research/rendered-offsets.md).
A span keeps its source line (`src`) and gains `at`, the column of its first unit in that line, where its text is the
line's as written; else `map`, a column per unit (-1 for none), and, where a character's source is longer than one unit
(an entity), `ends`, the column after it. A column in a line, not an offset in the file, so the block cache's moves by
lines leave it right. The render takes the note's lines in its options, and every place that slices or rebuilds a span
moves its placement (`wrap.ts`, `breakHard`). The rows on screen get a map each, a place per cell, built from their
spans when they are drawn and kept with the row, since a selection is drawn by its range in the file on every frame
(design/tui.md § The cursor): a cache, not the layout's shape. Front matter is placed from the YAML library's node
ranges, never by searching the line's text, tried first on the reference set's Notion export (KEY-T5). A test over the
reference set checks every placed character by more than its equality to the file: each placed column inside its
node's range in the parse, the same character reached through SOURCE view's `srcMap`, and a character changed at the
place changing that cell alone.

**What KEY-T5 placed, and what it left to nothing.** The render's lines are the parse's text (`parsedLines`): in a
hostile note, its runs `tame` swapped for look-alikes at the same columns, each look-alike taking its character's place.
Inline code over several lines is a span per line, the line break drawn as a space. A callout's title is placed after
`[!kind]`, its body on the lines below. Front matter: a key, and a value whose drawn text is its scalar's as written
(plain, or quoted without escapes, on one line), from the node ranges of `yaml`'s document parse; a key written twice,
the pair drawn, its last. Front matter over 64 KB, drawn as text a line a row, is placed from each line's start. Nothing
for: the space a soft break draws, a task's box, a wikilink's ` › ` and the space before its `^block`, a numbered
footnote's number, a code block's label, a cut key's `…`, a front matter value drawn otherwise (a list joined, an
object, a number or a date written another way, a block scalar, a string with escapes), TOML front matter, an embedded
note's rows (another file's), an HTML `<img>`'s alt text, a records table's labels (repeated for each record), and a
data file's fields, whose readers keep their lines but not their columns.

## MODIFIED design/tui.md § Screen layout (plan `3.1`) and § Compact status and task lifetimes

(KEY-T7.) The status line starts with the view and the mode, two segments as VB-D1 has them (KEY-D20): the view,
`RENDER` or `SOURCE` (`READ` and `READ·LENS` go: the lens is RENDER in EDIT), and the mode, `READ` or `EDIT`; in the
second phase `FIND`, `SELECT` or `CONTENT` too (PNL). A third segment, as today, only when it has something to say:
pending keys and a count typed so far (READ's, in this phase), `RESIZE`, `JUMP`, the focused pane's name (`FILES`,
`GIT`, `PROBLEMS`, `OUTLINE`, `FOOTNOTES`, `INFO`); in the second phase, a count typed in a panel. The header's mode
buttons read Render, Lens and Source: Render and Source switch the view as `ctrl+k` does, keeping the mode, Lens opens
the lens in EDIT from either view, and Render clicked in the lens closes it to RENDER · READ (KEY-D23); the Lens button,
selected, takes typing's role, `mode_insert`. Short of room,
the view shortens to `R` or `S`, then the mode to its first letter (`R`, `E`; in the second phase `F`, `S`, `C`), the
two segments told apart by their place and colours; with no window the mode segment says `READ`; while READ keeps vim's
Visual mode, it reads `VISUAL` or `V-LINE`, in its role `mode_visual`, until SELECT takes its place (KEY-D24). The roles
stay by name (`view_read` for RENDER, `view_source`; `mode_normal` for READ, `mode_insert` for EDIT), since users'
themes name them; `view_lens` is no longer drawn but stays readable in a theme, as `lens` and `lens_band` do (KEY-D19's
note).

## MODIFIED design/terms.md

**Mode**: a window's READ, the default, which types nothing, or EDIT, which types, in either view (KEY-D17); in the
second phase the panels' FIND, SELECT and CONTENT too (PNL). Inside READ, in this phase, vim's Visual mode (VISUAL,
V-LINE). Distinct from the window's view (VB-D1).

**View**: a window's RENDER or SOURCE presentation (KEY-D17); the lens is EDIT in RENDER. The code's `View` still holds
a buffer with its own cursor, top row, selection and find; a **tab** holds one, or two in a split.

**The lens**: the blocks around the cursor shown as their markdown between two rules, typed into, the rest of the note
rendered: EDIT in RENDER.

## MODIFIED design/how-it-works.md

(KEY-T7.) The file map's `vim.ts` row: counts and text objects for READ, in both views, no operators, named register
or `.`; the last copy kept for a paste where the clipboard can't be read back; `editing.ts`: typing.
