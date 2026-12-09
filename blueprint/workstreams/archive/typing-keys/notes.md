# Notes

## How it came up

From 2026-11-29 slipbox's keys were gone through with the maintainer row by row: some 240 actions, each with its keys in
the read view, the editing view's Normal mode and typing, beside VS Code's, Neovim's (0.12, no config) and Emacs's (31,
`-Q`). The maintainer's goals: typing as capable as a desktop editor's, so nothing needs Normal mode, and the read view
as capable as the editing view short of changing the text. Most rows ended with Normal mode made to behave as typing
does, which led the maintainer to propose dropping modes: a rendered view and SOURCE view, the rest in which-key panels.

A review of that idea found its costs: typing into the rendered view needs every rendered element mapped to its
characters, which D134 and D147 turned down; single-key reading goes; vim's users lose their keys; and a change that
size reverses several decisions. The maintainer then split it in two (KEY-D1): this workstream changes typing and keeps
the read view's vim keys; the panels and the read view's own keys come second.

## What was settled, in order

1. The typing keys, row by row from 2026-11-29, before the split: the moves, selecting, the clipboard, finding,
   completion, the code keys, `ctrl+w` as the window keys while typing (KEY-D6, KEY-D7).
2. The phases (KEY-D1), and that the read view gets Normal mode's features that don't edit, the character mapping
   included, now rather than later (KEY-D4, KEY-D5): the maintainer's call over the recommendation to leave the mapping
   out of the first phase.
3. `ctrl+k`: no prefix yet, the view switch everywhere (KEY-D8); `ctrl+w` the window keys while typing, as agreed.
4. The lens's size: no keys for now, after `ctrl+=` / `ctrl+-` (the terminals' font size) and `alt+=` / `alt+-` (Option
   on a Mac, Zellij) were looked at (KEY-D10).
5. Half a page: `alt+pagedown` / `alt+pageup` everywhere, and the read view keeping `ctrl+d` / `ctrl+u` for now
   (KEY-D6).
6. The `space` commands while typing: the palette until the panels; `ctrl+t` the tab keys while typing (KEY-D7, KEY-D9).
7. Joining, toggling case, the surrounding marks, reflowing: the palette (KEY-D10).
8. `cmd` versions of the `ctrl` keys, after the maintainer asked whether `ctrl` on Linux and Windows and `cmd` on a Mac
   could be had: only as extras bound everywhere, since slipbox can't see the keyboard over SSH or in a VM (KEY-D11);
   select all (KEY-D12).
9. The read view's new keys: Normal mode's; a text object on what maps to nothing takes the whole block (KEY-D5).
10. The order (KEY-D13). Then, while the key list was drawn up for this design: the read view takes the typing keys'
    meanings now (KEY-D6), and every key typing doesn't use goes on to the normal keys (KEY-D7), both the recommended
    options.

## Settled in writing the design

Left to the design by the decisions and settled there, for the maintainer to confirm when the workstream is reviewed:

- `g i` in the read view opens the lens where typing last stopped, beside `i`, `a` and `o` (KEY-D3).
- `escape` while typing closes a popup, else clears the selection or find's highlights, else closes the lens.
- The status chip shows the view alone while typing (`LENS`, `SOURCE`): one mode has nothing to tell apart.
- An undo step without insert sessions: closed by a move that isn't typing, a command, or `escape`, a palette command a
  step of its own (KEY-D26).
- Select all's setting: `[input] keyboard = "auto" | "mac" | "pc"` (a proposal, KEY-T2's).
- A `cmd` key already bound to something of its own (the `cmd` arrows) keeps it.
- `ctrl+n` and `alt+/` where no list would open by itself: the open files' words, as `ctrl+n` offers today.
- `space n l` and the header's Lens button open the lens typing at the cursor, as `i` does.

Two of these changed with the views and modes (2026-12-06): `escape`'s last step goes back to READ, which in the lens
closes it (KEY-D19), and the chip shows the view and the mode (KEY-D20).

## The mapping's shape (2026-12-02)

KEY-T4's research (research/rendered-offsets.md) measured three shapes for the read view's cells' places on the
reference set's biggest notes: a map per row, offsets on spans, a lookup on demand. It recommended offsets on spans. A
review of the note found that its first check couldn't see a wrong place, that the way back from a place had no rule
for characters the read view doesn't draw, and that drawing a selection by its range in the file would need every
visible cell's place on every frame. The note was corrected and measured again. With the review in hand, the
maintainer took the recommended answer to each question:

1. **The shape:** offsets on spans. The rows on screen get a map each, built when they are drawn and kept with the row:
   a map per row as a cache, not as the layout's shape, because choice 2 needs every visible cell's place on every
   frame.
2. **Selections:** the read view draws and copies a selection by its range in the file, every visible cell whose place
   falls between its ends. Copying gives those cells' drawn text, as today.
3. **Characters not drawn:** where `%`, a text object or growing the selection ends on one (a link's brackets and
   address, `**`, `[[`, an escape's backslash, a table's delimiter row), it snaps inward: a selection's start to the
   next drawn cell, its end to the previous one; the cursor to the next.
4. **Front matter** stays in KEY-T5, tried first on the reference set's Notion export. If it can't be placed exactly,
   without searching the line's text, KEY-T5 stops and reports before going further.

KEY-D14 records choices 1 to 3. design.md § The cursor, § Positions and § The layout IR are written from these, and
the shape's **Open** is closed.
Proposed there for KEY-T6 to settle: a cell slipbox draws between two selected cells of its row is selected with them;
a selection with an end on a cell that maps to nothing, and a line-wise one, keep today's rows and columns.

## KEY-T5's review: what the maintainer chose (2026-12-02)

KEY-T5's review found places where the build kept less than the design promised, each with more than one way to put
right. The maintainer chose:

1. **A reload moves the cursor by its own change.** The reload already finds the one stretch where the old text and the
   new differ, from the first character that differs to the last, to make its undo step. A place before that stretch
   stays where it is; one after it moves by the lines added or removed, so the cursor stays on its character; inside it,
   the heading rule as before, its line moved as the heading above it is. Not chosen: the heading rule alone, which lost
   the character when lines changed between the heading and the cursor, or in a note with no heading; a diff of the two
   texts, which would keep the character inside the stretch too.
2. **A records table's labels point at nothing,** as a bullet does: `i` and `a` on a label go by the record's own line,
   as before KEY-T5, and the cursor is put back by its row and column. Not chosen: each label taking its header cell's
   place, as KEY-T5 first built it, which opened the lens on the header row from every record and needed a resize to
   pick the nearest of several cells holding one place.

design.md § Positions and § The layout IR are written from these.

## KEY-T6's review: what the maintainer chose (2026-12-02)

KEY-T6's review found two places where the design's own rule gave a result worth a second look. The maintainer chose:

1. **A count before `%` is ignored:** `%`, `ctrl+\` and `ctrl+shift+\` after a number (`3 %`) make one jump to the
   matching bracket, in the read view, SOURCE view, visual mode and after an operator. Not chosen: the count repeating
   the jump, as built, which bounces between the two brackets and lands by whether the number is odd; the key doing
   nothing after a count; vim's line at that percentage of the file, a second meaning for one key.
2. **Blank rows around rows left out of a copy are one gap:** in a copy, the empty rows on both sides of rows left out
   (a picture, a diagram, a code block's frame) make one gap, so paragraph, diagram, paragraph copies as the first, one
   empty line, the second. Empty rows with nothing left out between them, such as two in a code block, stay as they
   are. Not chosen: each empty row kept, as built, which gave two empty lines across a diagram and, since a picture's
   own rows draw no text, one for each of its rows.

design.md § The cursor is written from these.

## The two tracks combined: left for the second phase (2026-12-05)

- `ctrl+\` keeps two rules, `%`'s in the read view and the bracket just after or before the cursor while typing: unify
  them in phase 2, when the read view drops its vim keys (KEY-D6's note).

## The views and modes (2026-12-04 and 2026-12-06)

On 2026-12-04, with the typing track's answers, the maintainer took the recommended answer on two points for KEY-T7:
the lens's counters go, and SOURCE view's relative line numbers with them (KEY-D15); a drag only selects in the lens
and SOURCE view (KEY-D16).

On 2026-12-06, trying the first two tracks on `dev`, the maintainer found the lens still opening in Normal mode, which
KEY-T7 was to end, and set out a model of views and modes in its place: RENDER and SOURCE, each in READ or EDIT, the
panels of the second phase modes too (KEY-D17 to KEY-D22). It replaces the model of 2026-11-30 that KEY-D2 built on, in
which SOURCE view typed every key from the moment it opened. The points it left open, each with a proposal, the
maintainer answered the same day, taking each recommended answer (KEY-D23 to KEY-D26, and the notes under KEY-D15,
KEY-D16 and KEY-D19).

## The decisions it reopens

Raised with the maintainer while the items were settled; each gets a dated note at consolidation (KEY-T8):

- **D146:** editing as a vim-shaped layer. SOURCE view stays another layout of the note; editing on it is typing alone
  (KEY-D2).
- **D147 and D224:** the lens still opens with the editing keys and closes on `escape`, but types at once: no Normal
  mode in it, no second press (KEY-D2, KEY-D3). It is EDIT in RENDER, and `escape` from it goes back to READ
  (KEY-D17, KEY-D19); the editing keys' second press goes (D224).
- **D105:** editing's layers. The operator and source layers go from the editing view; typing passes on what it doesn't
  use (KEY-D7).
- **D136:** modal, vim-style keys for editing. Modal in READ alone, in both views, until the second phase (KEY-D2,
  KEY-D3, KEY-D22).
- **D99 and D106:** vim's meaning first, the desktop editors' `ctrl` keys next. So while reading; while typing, the
  desktop editor's keys, a key meaning the same in both (KEY-D6). The palette is the other route for typing's chords.
- **D128:** `ctrl+a` and `ctrl+e` as a line's start and end. They stay so on a Mac's keyboard; on a PC's, `ctrl+a`
  selects all (KEY-D12).
- **DF-D15:** typing's keys. `ctrl+w` no longer deletes, `ctrl+c` no longer leaves typing, `ctrl+p` no longer steps back
  through suggestions (KEY-D6, KEY-D7).
- **D98:** the views' anchors. The cursor's gains its offset in the line, its line and column kept as the fallback
  (KEY-D4).
- **D134 and D97, in part:** the read view's cursor gets a place in the source, for moving and selecting; nothing is
  typed into the rendered text, and nothing under the cursor un-renders (KEY-D4).
- **VB-D1:** views and vim modes are separate. The views keep their pair, READ renamed RENDER; the modes are READ and
  EDIT, the lens EDIT in RENDER, no longer a toggle inside it; the chip shows `RENDER` or `SOURCE` beside `READ` or
  `EDIT` (KEY-D17, KEY-D20). Its compact form, the chip without a window and in Visual mode: KEY-D24.
- **HDR-D2:** the header's Read button is named Render (KEY-D17); the buttons switch the view as `ctrl+k` does, keeping
  the mode (KEY-D23).
- **D224 and VB-D2:** `edit_in` stays, `"source"` opening SOURCE · EDIT from RENDER (KEY-D21).
