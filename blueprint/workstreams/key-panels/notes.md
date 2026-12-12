# Notes

## How it came up

KEY-D1 split the keys' redesign in two: typing first, then the which-key panels and the read view without vim keys.
From 2026-12-01 the maintainer went through the actions of a file's content, an inventory of moving, selecting,
typing, the clipboard, completion, finding, the language server, spelling, code cells, pictures, what a note holds and
the views, each with its keys of that day, and grouped them into panels. On 2026-12-06 the three panels were settled
one after the other, `ctrl+f`, then `ctrl+l`, then `ctrl+k`, with the rules every panel follows growing as each was
settled; a letter pass the same day fixed their letters (PNL-D16). The same day the maintainer set out the views and
modes that KEY-T7 builds (KEY-D17 to KEY-D22), in which the panels are modes beside READ and EDIT, and the build order:
the modes and the chips first, the panels after.

## What was weighed

- **The CONTENT review** (2026-12-06): two separate reviewers, one against the panel rules and one through the code,
  each entry walked through today's code. The maintainer took their recommended answers, folded into PNL-D3, PNL-D6,
  PNL-D7 and design.md § `ctrl+k`: every copy leaves its panel; which window a panel acts on; editing entries refuse
  first; `f` by source lines, with the cursor's move when its body folds; `h` in the editing views; the pictures'
  entries on any of their rows; renaming saving first; counts for stepping only; the first cursor; no panel inside
  lists and prompts. "Edit the cell" was cut: any block opens the lens, and the cell's edit button keeps the command.
- **Trim candidates, not cut:** `ctrl+k c u` runs the same query as `ctrl+f g u`; `ctrl+k e d` and `ctrl+k h` both open
  a window about the cursor's place.
- **`shift+f` beside `f`** in CONTENT: the letter pass kept format one `shift` from fold, since formatting is one undo
  step, and it mirrors `alt+shift+f`.
- **The name CONTENT**, the maintainer's word (PNL-D10, its rejected names).
- **`ctrl+a` for SELECT** was turned down: with a Mac keyboard it's the row's start (PNL-D9).
- **Reading's letters:** `ctrl+f space`'s `j`, `k` and `g` hide jump to a label, links and go to while you're in it;
  `backspace` reaches them (design.md § How a panel behaves).

## The inventory

The panels' actions came from the inventory of 2026-12-01, which numbered each action as the key table did (239 and on
were new there). Every action with a panel entry is in a tree of design.md, under the letters the letter pass settled.
The inventory's actions that exist only for vim's way of editing have their work done another way. Those READ has today
are in design.md § READ's keys: the end of a word (`alt+right` with a Mac keyboard), the first non-blank (`home`), a
move to a character and its repeat (jump to a label, find), inserting where you last did (stepping back to the last
change), Visual mode (SELECT), inserting at the line's start or end (`i`, then `home` or `end`). The editing
view's are in KEY's design (../typing-keys/design.md § Normal mode's editing keys, and where each goes), going with
KEY-T7: the operators with a move (select, then act), substituting and replacing a character (select, then type),
putting (paste), and repeating the last change, which has no counterpart.

## Later

- The other panels and their chords (PNL-D1): tabs (`ctrl+t`) and windows (`ctrl+w`), with the maintainer's plans;
  then problems (the list and its switches), git, the scratch, the views (the lens and its size), the notes folder as
  a whole (vaults, reindex, trust), slipbox itself, Settings, and a place for running a command and stopping it. Each
  gets its letters with its design, by PNL-D4's rules.
- A direct key for toggling a task: none yet, `ctrl+k t` and the palette doing it (PNL-D10's note).
- `q` to close and `escape` to change mode, everywhere: postponed by the maintainer, for a thorough analysis first;
  READ's `q` alone is settled, going with the other vim keys (PNL-D20).
- Copying as Markdown (`ctrl+l y m`): not in slipbox yet, and this workstream doesn't build it.
- Open after PNL-T6, settled by the maintainer on 2026-12-09 (PNL-D35): the palette shows a command's path in a panel
  when it has no key of its own; a peek's `k` and `shift+k` go to the next and previous link, and its `f` finds in it;
  READ's `ctrl+end` goes to the note's last character.
- Left open by the maintainer: a text object after a kept whole-row selection is taken by whole rows
  (`src/tui/documents/editing/objects.ts:49`), and CONTENT's `f` on a CSS file says "no rendered view".

## Where it meets other work

- **KEY:** KEY-T7 is built first and brings the modes and chips the panels need; its answers on the chips short of room
  (KEY-D24) and a drag by mode (KEY-D16, amended) shape the panels' chip and SELECT's copies.
- **EG:** EG-T17's several selections (EG-D14) and SELECT's several cursors were one feature twice, and EG's open tasks
  propose new vim keys for the read view; PNL-D22 settles where they meet. EG's own files don't say so yet.

## The decisions it reopens

Each gets a dated note at consolidation (PNL-T7):

- **D106:** vim's keys first, the desktop editors' `ctrl` keys next, the leader for the rest. After this workstream
  READ has no vim keys; the leader keeps only the actions whose panels are still to come; `ctrl+o` loses its vim
  meaning (PNL-D2, PNL-D12, PNL-D13).
- **D99 and D105:** the order keys go to modes in. The panel layer joins it, after an overlay; the visual layer and
  READ's counts leave it (design.md § MODIFIED § Modes and dispatch).
- **D136:** modal, vim-style keys for editing, already reopened by KEY. No vim modes remain; the panels are modes that
  show themselves (PNL-D3).
- **D274:** the `space` groups by what they act on. Its groups shrink as the panels take their actions, as PNL-D19
  settles.
- **DF-D31:** the `z`, `[` and `]` popups say what they hold. Those prefixes go with the vim keys (PNL-D12).
- **KEY-D3, KEY-D5 and KEY-D8:** their notes (../typing-keys/decisions.md); KEY-D22 names this workstream as its end.
