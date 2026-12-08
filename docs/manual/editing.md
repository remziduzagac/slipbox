# Editing: the lens and SOURCE view

slipbox edits the Markdown itself. What you change is the text of the file, and nothing else.

You can see a whole note as Markdown while you edit it. That is SOURCE view. Or you can see only the part you are
working on as Markdown, with the rest of the note still rendered around it. That is the lens.

This chapter covers:

- SOURCE view and the lens
- the keys for typing and changing text
- saving
- what happens when someone else changes a file you are editing
- the tools around writing: tasks, completion, spelling, your linter's findings, commands from your shell, your own
  editor, and the scratch

Making, renaming, moving and deleting files is in [Files](files.md).

You don't need any prior knowledge. Everything in the first section works with the arrow keys, `ctrl+s` and the
mouse. vim's keys are there too, for those who want them. [The vim keys](#the-vim-keys) explains them.

## The basics

A window is in one of two modes: READ or EDIT.

- READ is where every file opens. Keys are commands: `j` moves down, `u` undoes, and so on. Nothing you press types.
- In EDIT, keys put text in.

Three keys are all you need to go between the two:

- `i` starts typing at the cursor, before its character, and `a` after it. On a rendered note, the lens opens around
  the cursor: the Markdown there as it is written, with the rest of the note still rendered. In SOURCE view you type
  where the cursor is.
- `esc` stops typing, and your keys are commands again. The lens closes with it. SOURCE view stays.
- `ctrl+s` saves, typing or not.

The chip at the left of the status line says the view and the mode: `RENDER │ READ`, `RENDER │ EDIT` (the lens) or
`SOURCE │ EDIT`. A new note opens in EDIT, typed into after its title.

| To | Press |
| --- | --- |
| Start typing at the cursor | `i` |
| Start typing after the cursor | `a` |
| Start typing on a new line below | `o` |
| Move the cursor | The arrow keys, `home`, `end`, `pageup`, `pagedown`, or a click |
| Move by word | `alt+left` / `alt+right` (`alt` is option on a Mac) |
| Move to the line's start / end | `home` / `end`, `ctrl+left` / `ctrl+right` |
| Delete | `backspace` or `delete` |
| Start a new line | `enter` (a list goes on with its next item) |
| Stop typing | `esc` |
| Save | `ctrl+s` |
| Undo / redo | `ctrl+z` / `ctrl+y` |
| Select | `shift` with a key that moves (`alt+shift+left` by word), or drag with the mouse |
| Replace the selection | Type, or paste |
| Delete the selection | `backspace` or `delete` |
| Copy / cut / paste | `ctrl+c` / `ctrl+x` / `ctrl+v` |
| See the whole note as Markdown, and back | `ctrl+k k` (SOURCE view) |

A few things work differently from a desktop editor:

- **A click in the text you type in moves the cursor, and you go on typing.** A click anywhere else ends typing.
- **A drag selects.** While you type it only selects: `ctrl+c` copies it, `ctrl+x` cuts it, and what you type or paste
  replaces it. In READ, a drag copies what it selects.
- **`ctrl+c` with nothing selected** copies the cursor's line, and while you type `ctrl+x` cuts it.
- **`ctrl+v`** pastes at the cursor, or over the selection if there is one. A line copied or cut whole goes in above
  the cursor's line, as in a desktop editor. In READ it pastes nothing: `i`, `a` or `o` first.
- **Unsaved changes are saved for you** after 30 seconds without a key pressed ([Saving](#saving)).

<a id="source-mode-and-the-lens"></a>

## SOURCE view and the lens

A window has two views: RENDER, the rendered file, and SOURCE, the file as written. Each has the two modes, READ and
EDIT. The lens is RENDER in EDIT. The header's `R` and `S` buttons switch the view and keep the mode, and `L` opens the
lens ([The window header](screen.md#read-lens-and-source)).

<a id="source-mode"></a>

### SOURCE view

Press `ctrl+k k` to see the window's note as its Markdown. `ctrl+k` twice and `:source` do the same. Press it again to
see the note rendered.

The chip reads `SOURCE`. SOURCE view opens in READ, as every view does: the cursor is a block, and nothing you press
types. `i`, `a` or `o` types at the cursor, its cursor a bar, and `esc` goes back to READ, still in SOURCE view. The
cursor keeps its place across a switch, and so do the mode and the selection: typing in the lens, `ctrl+k k` goes on
typing here. The
current line is highlighted, and the gutter carries line numbers, git changes and problem marks.

Everything else works as in the rendered note:

- find
- selecting and copying
- the mouse
- wrapping
- line numbers
- the outline and the breadcrumb

The Markdown is highlighted as it reads:

- front matter
- headings
- lists and task boxes
- quotes
- code, with fenced blocks highlighted in their declared language
- inline styles: bold text is bold, italic text italic, struck text struck, `==highlighted==` text on its band, a
  link's text apart from its address, wiki links, footnote marks, tags, maths and inline HTML

Nothing is hidden or moved. The markers stay where you typed them (`**`, `_`, `~~`, `==`, a link's brackets) in a
colour of their own, dimmer than the text, so the cursor, a selection and find work on the text as it is. What counts
as bold is what the rendered note shows as bold: `snake_case_words` stay plain, a `*` inside a code span is code, and a
`**` you haven't closed yet stays as typed until you close it. The lens and a note's diff show the same.

To go back to the lighter highlighting, set `source_styles = false` under `[render]`
([Every key](configuration.md#every-key)). The markers' colour is the `markup` role
([The roles](configuration.md#the-roles)).

A note too big to parse at once has the lighter highlighting for a moment while it's read, then its styles. A big
note's diff does the same.

### The lens

The lens edits a note in place. Press `i`, `a` or `o` on a rendered note, or `space n l` (or `:lens`), to open it,
typing at the cursor. [Reading and editing in slipbox](../guides/lens.md) walks through it with examples.

The blocks around the cursor are shown as their Markdown, between two heavy rules. A block is a paragraph, a heading, a
table, a code block or a list item. The rest of the note stays rendered above and below. Where you are looking is
Markdown. Nothing is half rendered.

**Its label.** The top rule says which lines the lens holds: `editing · lines 12–18`. Its rules and its rows' tint are
green.

**Its keys.** The lens always types, so its keys are typing's ([Typing](#typing)). `esc` closes it, and the whole note
renders again, in READ.

**Moving.** The cursor stays in the lens.

- Moving past its edge moves the lens with you. It moves onto the next section when that fits, or else a block at a
  time.
- A jump (`g g`, a search, a heading picked in the outline) moves the lens to where you land.
- The lens keeps its place on the screen, and the page scrolls under it.
- A click in the rendered text outside the lens moves the lens there.
- The mouse wheel scrolls the page, and the lens rides with its text.
- An arrow key past its top or bottom rule takes you to the line beyond, and the lens moves on with you. You keep
  typing. The page keys stop at its rules.

**Its size.** The lens opens on the section the cursor is in: the heading and everything under it. A horizontal rule
(`---`) divides a note too: what lies between two rules, or between a rule and a heading, is a part of its own, like
each entry in the scratch. The lens opens on the smallest of these around the cursor when it fits in half the window
(`editor.lens_max`). Otherwise it opens on the cursor's block and its neighbours, until it holds at least six rows of
Markdown (`editor.lens_min_rows`).

The palette has three commands for its size:

| Command | What it does |
| --- | --- |
| **Grow the lens** | Takes the next block in |
| **Shrink the lens** | Drops the block farthest from the cursor |
| **Lens to its own size** | Lets the lens size itself again |

Grown or shrunk, the lens keeps that size as it moves.

A block taller than the lens scrolls inside it. The rows out of sight are counted on its rules (`↑ 21 lines`).

A note you reach from the lens, by following a link or going back or forward, opens in READ: the lens closes.

### Which one an editing key opens

The editing keys are `i`, `a`, `o` and their capitals, and `g i`. On a rendered note, an editing key types at once,
where `editor.edit_in` says ([Configuration](configuration.md)):

| `editor.edit_in` | What an editing key does |
| --- | --- |
| `"lens"`, the default | The lens opens on the cursor's block, typing |
| `"source"` | The window switches to SOURCE view, typing |

`esc` goes back to READ in the view you are in: from the lens, the rendered note; from SOURCE view, SOURCE view.

Either way, `ctrl+k k` switches the view and you go on typing. `space n l` and the window header's Lens open the lens.

### Files beyond notes

Data files (JSON, YAML, TOML, INI, CSV and the like) open rendered. The lens edits them one card at a time: a key and
the values under it, or a few rows of a table.

If a data file stops parsing while you edit it, it switches to SOURCE view when you stop typing. `ctrl+k k`, or the
window header's Render, renders it again once it parses.

Other text files open in SOURCE view, in READ, since they have no rendered view. Code has a view of its own ([Code](code.md)).
[Reading](reading.md) says how each kind of file is shown.

Two kinds of file can't be edited:

- a file that isn't valid UTF-8, since slipbox would change bytes it can't show you
- a note deleted on disk, which keeps showing its last text, marked `✖ deleted on disk`

## Typing

While you type, the chip reads `EDIT` and most keys put text in. These keys don't:

| Key | What it does |
| --- | --- |
| `enter` | A new line, indented as this one. A list goes on: the same bullet, the next number, an empty task box |
| `enter` on an empty list item | Ends the list, and the item's marker goes |
| `ctrl+enter` / `ctrl+shift+enter` | A new line below / above this one, wherever the cursor is on it. A list goes on |
| `tab`, `ctrl+]` / `shift+tab` | Indents / outdents the line or selection ([Indentation](#indentation-and-comments)) |
| `backspace` / `delete` | Deletes the character before / after the cursor. At a line's edge, joins two lines |
| `alt+backspace` / `alt+delete` | Deletes the word before / after the cursor |
| `ctrl+u`, `ctrl+backspace` | Deletes what you typed on this line, then the rest of the line before the cursor |
| `ctrl+d`, `ctrl+delete` | Deletes to the line's end. At its end, joins the next line |
| The arrow keys, `home`, `end` | Move |
| `pageup` / `pagedown` | Move a page up / down, the note scrolling with the cursor. In the lens, as far as its edge |
| `alt+pageup` / `alt+pagedown` | Move half a page up / down |
| `alt+left` / `alt+right` | Move by word (also `alt+b` / `alt+f`) |
| `ctrl+left` / `ctrl+right` | To the line's start / end (also `cmd+left` / `cmd+right`; `ctrl+a` on a Mac, `ctrl+e`) |
| `ctrl+up` / `ctrl+down` | To the note's start / end (also `ctrl+home` / `ctrl+end`, and `cmd+up` / `cmd+down`) |
| `alt+up` / `alt+down` | To the previous / next paragraph |
| `ctrl+\`, `ctrl+shift+\` | To the match of the bracket just after the cursor, or else of the one just before it |
| `shift` with any of these moves | Selects ([below](#selecting-while-you-type)) |
| `ctrl+l` | The select keys: `ctrl+l l` selects the line, again the next one too ([Keys](keys.md#select-ctrll)) |
| `cmd+a`, and `ctrl+a` on a PC | Selects everything ([`input.keyboard`](configuration.md): which keyboard you have) |
| `alt+o` / `alt+i` | Grows the selection by the text's structure / shrinks it back |
| `ctrl+z` / `ctrl+y` | Undoes / redoes, and you go on typing |
| `ctrl+c` / `ctrl+x` | Copies / cuts the line, with nothing selected |
| `ctrl+v` | Pastes the clipboard. A line copied or cut whole goes in above the cursor's line |
| `ctrl+/` | Comments the line, or the selected lines, out or back in |
| `ctrl+n`, `alt+/` | Completes ([Completion](#completion)) |
| `ctrl+f f`, `ctrl+r` | Finds, finds and replaces ([Finding](finding.md)); `f3` / `shift+f3` the next / previous match |
| `ctrl+s`, `ctrl+shift+s` | Saves, saves every changed file |
| `esc`, `ctrl+[` | Closes a list or lets a selection go, else stops typing: READ, on the last character typed |

Any other key with `ctrl`, `alt` or `cmd`, and the `f` keys, do what they do while you read, and you go on typing:
`ctrl+w h` goes to the window on the left, `ctrl+p` opens the switcher, `ctrl+k k` switches the view, `f12` goes to a
definition. Typing stops only when the key takes you to another window. `ctrl+w >` and the other resizing keys resize
a step, without resize mode.

Each `ctrl` key works with `cmd` in its place too, where your terminal passes `cmd` on: `cmd+s` saves, `cmd+z` undoes
([Keys](keys.md#platform-notes)).

Your terminal's own paste (`cmd+v`, `ctrl+shift+v`) types the text it pastes. In READ it goes nowhere.

In code, `enter` goes a level in after an opening bracket, or after Python's or YAML's `:`.

**Closing pairs.** Closing pairs are off by default. With `editor.auto_pairs = true`:

- typing `(`, `[`, `{` or a quote types its closing half too
- typing the closing one where it already is steps over it
- `backspace` between an empty pair deletes both
- typing a bracket, a quote or a backtick over a selection puts it around the selection
  ([Surrounding text](#surrounding-text))

**Moving lines.** **Move line up** and **Move line down**, from the palette, move the cursor's line up or down, past
the next one. With lines selected, with `shift+v` or while you type, they move those lines, which stay selected. Each
move is one undo step, and from READ the window starts typing first. While you type, `ctrl+x` and `ctrl+v` move a
line too: cut it, go where it belongs, and paste it above that line.

### Commands from the palette while you type

Some editing has no key. Open the palette with `f1` or `ctrl+shift+p`, type the command's name and press `enter`: it
works on the selection, or else on the cursor's line, and you go on typing. From READ, the window starts typing at the
cursor first. Each command is an undo step of its own, apart from what you typed around it.

| Command | What it does |
| --- | --- |
| **Join lines** | Joins the cursor's line and the next, or the selected lines, into one |
| **Reflow paragraphs**, **Unwrap paragraphs** | Wraps the paragraph, or those the selection touches; joins them back |
| **Toggle case** | Toggles the case of the selection, whole, or of the character after the cursor |
| **Delete the surrounding marks** | Takes out the pair around the cursor, or the selection; asks for the mark |
| **Change the surrounding marks** | Changes that pair: asks for its mark, then the new one |
| **Move line up**, **Move line down** | Moves the cursor's line, or the selected lines, which stay selected |
| **Grow the lens**, **Shrink the lens** | In the lens, a block more or less |
| **Lens to its own size** | In the lens, the size it opens at |

From a selection, the palette opens with `'<,'>` typed for the selection's lines: type the command's name after it.
A selection made while you read goes into the editing view first (the lens, or SOURCE view with `editor.edit_in`),
selected as when you type, and the command acts on it there: `alt+o` on a word, then **Toggle case**, toggles the word.

The surrounding marks' commands read the next key as the mark (the chip says `mark to delete?`)
([Surrounding text](#surrounding-text)); `esc` cancels and leaves the text as it was. Another key that isn't a mark,
such as an arrow or `ctrl+s`, cancels too, and does what it does. The cursor, and the selection, stay on the same text.

### Selecting while you type

`shift` with a key that moves selects from where the cursor was, as in a desktop editor:

| Keys | Select |
| --- | --- |
| `shift+left` and `shift+right` | A character |
| `shift+up` and `shift+down` | A row |
| `alt+shift+left` and `alt+shift+right` | A word |
| `alt+shift+up` and `alt+shift+down` | A paragraph |
| `shift+home` and `shift+end`, `ctrl+shift+left` and `ctrl+shift+right` | To the line's start and end |
| `ctrl+shift+up` and `ctrl+shift+down`, `alt+shift+home` and `alt+shift+end` | To the note's start and end |
| `shift+pageup` and `shift+pagedown` | A page |

Then:

| Key | What it does |
| --- | --- |
| Typing, `enter` or a paste | Replaces the selection |
| `backspace`, `delete`, or another key that deletes | Deletes it |
| `ctrl+c` / `ctrl+x` | Copies it / cuts it |
| `tab` / `shift+tab` | Indents / outdents its lines, and keeps them selected |
| `ctrl+/` | Comments its lines out, or back in |
| `left` / `right` | Goes to its start / end |
| `esc` | Lets the selection go; a second `esc` stops typing |
| Any other key | Lets the selection go, and does what it does |

What a selection replaces or deletes isn't copied. So `ctrl+v` over it puts what you copied before.

### Several cursors

`ctrl+l m` adds cursors in the source view: `ctrl+l m n n n` puts one on each of the next three matches of the word
under the cursor, `ctrl+l m down` one on the row below, `ctrl+l l l l m r` one at the end of each of three rows. In the
find box, `ctrl+l` puts one on every match. Then what you type, `enter`, `backspace`, the moves and their `shift` forms
act at each, and so does `ctrl+l` while it's open. `esc` closes `ctrl+l` with the matches still selected, so typing
replaces each:

1. `ctrl+f f`, type `draft`, then `enter`.
2. `ctrl+l m f`: a cursor on every `draft`.
3. Type the new word. One `ctrl+z` takes all of it back.

`ctrl+c` copies each cursor's text on its own line; `ctrl+v` puts one line at each cursor when the counts match, else
the whole clipboard at each. Cursors that meet become one. `esc` leaves the first, where you started; a jump to one
place, such as the note's top or a click, leaves one too. All the keys are in [Keys](keys.md#several-cursors-ctrll-m).

## Undo, redo and the clipboard

| To | In READ | While you type |
| --- | --- | --- |
| Undo | `u` or `ctrl+z` | `ctrl+z` |
| Redo | `ctrl+y` or `shift+u` | `ctrl+y` |

While you type, you go on typing after an undo or a redo.

What you type is one step until you move the cursor other than by typing, run a command, or press `esc`. A command run
from the palette while you type is a step of its own.

If you undo back to the text as it was saved, the note has no unsaved changes again.

A reload from disk is a step too. When an agent rewrites a note you have open, `u` brings back what was there before.

`g ;` and `g ,` go back and forth through the places you changed. `g i` starts typing again where you last stopped.

You select and copy the same way in a rendered note, in SOURCE view and in the lens. Cutting and pasting change the
text, so they work while you type.

**Selecting.**

- `shift` with an arrow key extends a selection. So does `alt+shift` with one, by word or paragraph, and
  `ctrl+shift` with one, to the row's or the note's ends.
- `ctrl+l` opens the select keys, a which-key panel: while it's open, every move selects. `ctrl+l l` selects the
  cursor's row; again, the next row too. `ctrl+l i` and `ctrl+l o` select inside or around a text object, `ctrl+l t`
  changes the selected text, and `ctrl+l y` copies the note's path, a link and more
  ([Select](keys.md#select-ctrll)).
- Dragging with the mouse extends a selection too.
- A double click selects a word, and a triple click the row.
- `v` and `shift+v` start selecting by character or by whole rows ([The vim keys](#the-vim-keys)).
- `esc` clears the selection.

In SOURCE view's READ, a selection made with `shift` or a drag is visual mode's: any move extends it, and `y` copies
it. While you type, `shift` selects as a desktop editor does, and what you type replaces the selection ([Selecting
while you type](#selecting-while-you-type)).

**Copying.** `ctrl+c` and `y y` copy the selection, or the cursor's row when nothing is selected.
In visual mode, `y` alone copies it. In READ, a drag with the mouse, and a double or triple click, copy what they
select. While you type they only select, and `ctrl+c` copies.

In a rendered note, you copy the text as you see it on the page, not the Markdown under it.

Three more copies are about the note rather than its text, while you read:

| Key | Copies |
| --- | --- |
| `y p` | The note's full path |
| `y r` | Its path and the cursor's line (`ideas/coffee.md:18`) |
| `y l` | The target of the link under the cursor |

**Cutting and pasting.** While you type, `ctrl+x` cuts the selection, or the cursor's line when nothing is selected.
`ctrl+v` pastes at the cursor, or over the selection. A line copied whole goes in above the cursor's line. In READ they
change nothing, and say so: `i`, `a` or `o` types first.

Your terminal's own paste (`ctrl+shift+v`, `cmd+v`) types the text while you type. In READ it goes nowhere.

**The clipboard.** Every copy and cut goes to your system clipboard.

slipbox copies two ways at once:

- through the terminal, which also works over SSH
- through your system's tool: `pbcopy` on a Mac, `clip.exe` in WSL, else `wl-copy`, `xclip` or `xsel`

A paste reads the clipboard back, with `pbpaste`, `wl-paste`, `xclip`, `xsel`, or PowerShell in WSL. Where the
clipboard can't be read (over SSH, say), slipbox pastes what it last copied or cut itself.

Clipboard helpers run in the background. A helper has one second to answer (five seconds for PowerShell); if none
answers, copying uses the fallback file and pasting uses what slipbox last copied. Closing slipbox cancels pending
helpers. At most eight copies wait or run; if the clipboard is busy, a message asks you to copy again.

[Troubleshooting](troubleshooting.md#copying-over-ssh) has the clipboard's problems.

## The vim keys

If you know vim, READ is most of its normal mode, without the keys that change the text:

- its moves, with counts before them: `w`, `b`, `e`, `0`, `^`, `$`, `j`, `k`, `g g`, `shift+g`, `{`, `}`, `%`, `f`, `t`
  and the rest, `3 j`, `2 }`
- its searches: `/`, `n`, `*`, `#`
- `v` and `shift+v`, its visual mode, by characters and by whole rows, to select and copy
- its text objects after `v`: `v i w` selects a word, `v a p` a paragraph
- `y y`, and `y` in visual mode, to copy; `u` to undo
- `i`, `a`, `shift+i`, `shift+a`, `o`, `shift+o` and `g i`, which start typing where they say

The chip shows the mode (`READ`, `EDIT`, `VISUAL`, `V-LINE`) and what is waiting for its next key (`3`, `f`).

There is no normal mode while you type, and READ changes no text: its keys that did are gone. What to do instead, all
while you type:

- `x`, `d`, `c` or `y` with a move or an object, `s`, `shift+s`: select (`shift` with a move, `ctrl+l`, `alt+o`), then
  `delete`, `ctrl+x` or `ctrl+c`, or type over it.
- `shift+d`, `shift+c`: `ctrl+d` or `ctrl+delete`, then type.
- `p`, `shift+p`: `ctrl+v`.
- `>`, `<`: `tab` / `shift+tab` with a selection, `ctrl+]`.
- `g c`: `ctrl+/`.
- `y s`: with `editor.auto_pairs` on, type the mark over a selection.
- `d s`, `c s`: **Delete the surrounding marks**, **Change the surrounding marks** from the palette.
- `shift+j`, `g q`, `g shift+q`, `~`: **Join lines**, **Reflow paragraphs**, **Unwrap paragraphs**, **Toggle case** from
  the palette.
- `.`, `r`, the register, and a count before an edit: none.

The palette's editing commands work from READ too: the window starts typing at the cursor, and the command acts at once
([Commands from the palette while you type](#commands-from-the-palette-while-you-type)).

**Text objects** follow `i` (inside) or `a` (around), after `v`. An object is a word, text in quotes or brackets, or a
paragraph: `v i w` selects a word, `v i "` what is in quotes, `v a p` a paragraph.

Other objects go by what the text is made of. In code, as its language reads it:

| Object | Around (`a`) | Inside (`i`) |
| --- | --- | --- |
| `f`, a function or method | with its `export`, decorators or attributes | its body |
| `c`, a class, a type, a struct | the whole definition | between its braces |
| `a`, an argument or a parameter | with its comma | the argument |
| `o`, a block | the block; in Python, with its `if` or `for` line | its lines |

In a note:

| Object | Around (`a`) | Inside (`i`) |
| --- | --- | --- |
| `h`, a section | its heading, and what's under it up to the next heading of its level | what's under its heading |
| `l`, a list item | its lines, with what's nested in it | its text, without the marker or the task box |
| `o`, a fenced block | its lines, the fences included | the lines between the fences |
| `k`, a link | the link | its text, a wikilink's alias, an image's description |

Inside a note's fenced block, `f`, `c` and `a` are the code's, by the block's language, and `o` stays the fenced block.
For example, `v a h` selects a section, `v i o` a fenced block's code, and `v a f` the function the cursor is in. `y`
copies what it selected.

An object of whole lines selects whole rows, as `shift+v` does. Off a link, `k` takes the next one on the line, as vim
does with quotes. A count takes the one around it: `v 2 a h` selects the section the cursor's section is in.

**Jumps by structure** go to the next or previous function (`] f` / `[ f`), argument (`] a` / `[ a`) and block
(`] o` / `[ o`). In a note, `] o` goes to the next fenced block, and `] f` and `] a` go by the fenced blocks' code.

**Counts** go before a move or an object: `5 j`, `3 w`, `v 2 a h`.

**Undo** is `u`, as in vim. Redo is `shift+u` and `ctrl+y`: `ctrl+r` finds and replaces here, as it does while you
type.

**Visual mode.** Movement extends the selection. Then:

| Key | What it does |
| --- | --- |
| `y` | Copies it |
| `o` | Jumps to its other end |
| `i` or `a` with an object | Selects that object (`v i w`) |
| `:` | Types `'<,'>` for a command on its lines; a command's name after it runs on the selection |
| `!` | Types `:'<,'>!` to filter them through a command |

A selection made with `shift` and a move, or with a drag, starts visual mode too.

**Growing the selection.** `alt+o` selects the word at the cursor. Each press after grows the selection to the next
thing around it. In a note, that's the link, the paragraph, the list item, the list, the section, then the section
around it. In code, it's the next piece of the code's syntax: an argument, the call, the statement, the block, the
function. `alt+i` goes back a step, and from the word to the cursor alone. A move or an edit starts over. Growing
works while you read too ([Reading](reading.md#selecting-and-copying)).

[Keys](keys.md) lists every key, and they can be changed. Visual mode's are `[keys.visual]` in your configuration
([Configuration](configuration.md)).

### Where it isn't vim

- Motions move by the rows you see. On a long line wrapped across several rows, `0`, `$`, `j` and `k` work on the row.
  `shift+a` and `shift+i` take the whole line.
- A word motion never stops inside a word where it wraps.
- `shift+u` redoes.
- `ctrl+v` and `ctrl+x` are paste and cut, beside `ctrl+c`'s copy. So there is no block selection and no decrement.
- There are no registers and no macros (`q` closes the window).
- `n` always goes to the next match, and `shift+n` to the one before. That holds whichever of `/`, `*` or `#` started
  the search.
- `?` is help, not a search backwards.
- `/` typed with the cursor on a match stays on it.
- A count before `i`, `a` or `o` is ignored (`3 i x` types one x).
- A count before `g g` or `shift+g` is a line number. Before the note's other top and bottom keys (`ctrl+end`,
  `cmd+up`…), and a key of your own bound to the note's top or bottom, it's ignored: only those two read a line.
- `$` in visual mode stops on the last character, so `v $ y` copies without the line break.
- `f` and `t` take a character typed, not `enter` or `tab`.
- The cursor stops on trailing spaces and on a tab. A tab is one stop, as wide as it is drawn.
- `shift+tab` on a line indented with a tab takes the tab away. It never turns it into spaces.
- Each CJK character is a word for `w`, `b` and `e`. `i w`, `*` and `#` take the whole run of them.
- `:s` takes the ranges `%` and `'<,'>`, not line numbers.
- A note without a last line break gets one when a line is added after its last.
- The objects and jumps by structure (`f`, `c`, `a`, `o`, `h`, `l`, `k`) are slipbox's own, like those of the plugins
  that add them to vim. They don't wrap around the file's ends.

## Saving

A note you have changed is **unsaved** until you save it. The status line says `• unsaved` by its path, and its tab
has a `•`.

| To | Press |
| --- | --- |
| Save this note | `ctrl+s`, `space f w` or `:w` |
| Save every unsaved note, open in a tab or not | `space f shift+w` or `:wa` |
| Save every unsaved note, then quit | `:wq`, `:x`, `:wqa` or `:xa` |

If you quit (`ctrl+q`, or `:q` on the last window) with unsaved changes, slipbox refuses. The message names the notes.
`:q!` quits anyway, throwing the changes away.

Closing a tab or a window doesn't lose anything. The note stays unsaved until you save it, or autosave does.

**Autosave.** A changed note is saved by itself after 30 seconds without a key pressed. `editor.autosave_ms` sets that
wait, in milliseconds. `0` turns autosave off.

- It waits while you are typing, and while git is in the middle of a commit.
- It never writes over a file that changed on disk. It asks instead ([below](#when-a-file-changes-on-disk)).
- It never saves conflict markers from a merge.

**What a save keeps.** A note is written whole and at once (a new file put in the old one's place). So a reader never
sees half of it.

Its byte order mark and its line endings are kept. A file with Windows line endings gets them on its new lines too.

A save also trims the ends of lines, and adds the last line break, where the file's `.editorconfig` asks for them
([Indentation](configuration.md#indentation-editorconfig)).

slipbox saves a note before your editor, the context bundle or an export reads it.

A save is written as you make it. On a slow disk, such as a network share or a drive that's asleep, the screen waits
until it's written ([On a slow disk](how-it-works.md#on-a-slow-disk)).

## When a file changes on disk

Another program can change a note you have open: an agent, git, your editor, a sync tool. slipbox notices. It looks
for changes in the background, so on a slow disk, such as a network share or a drive that's asleep, the screen never
waits for it: a change shows once the disk has answered. A disk that doesn't answer within a minute shows
`⚠ disk not answering` on the [status line](screen.md#the-status-line).

- **A note without unsaved changes** reloads, keeping your place. The status line says `↻ reloaded`. The reload is an
  undo step, so `u` brings back what you had before.
- **A note with unsaved changes** opens the conflict prompt, since both versions matter. While you are typing, the
  prompt waits, and a message says the file changed. The prompt opens with the first key after you stop typing. So
  the letters you type never answer it.
- **A note deleted on disk** keeps showing its last text, marked `✖ deleted on disk`.

The conflict prompt offers four answers, each by its key:

- **(l) Load theirs:** the file as it is on disk. Yours is one `u` away.
- **(k) Keep yours:** your text stays, and the status line says `⚠ differs from disk`. `esc` on the prompt keeps yours
  too. Autosave leaves this note alone, and saving it asks first:
  - `y` writes yours over theirs
  - `n` leaves both as they are
  - `d` shows the differences
- **(d) Diff:** the changes from yours to theirs, line by line, the changed words marked
  ([Git](git.md#how-a-diff-is-drawn)). Closing it, or `enter`, goes back to the prompt.
- **(m) Merge:** both, against the version you started from. What only one side changed is taken. Where both changed
  the same lines, both are kept between `<<<<<<< yours`, `=======` and `>>>>>>> theirs`. The result is unsaved, and
  `:w` writes it. Autosave never saves conflict markers.

`ctrl+f p c` opens the prompt again.

`:w` on a note whose file changed since you opened it opens the prompt instead of writing. `:w!` writes yours over it.
Neither writes a read-only tab, such as another vault's note kept from a peek or a file you may not write: slipbox
says why.

`:e!` throws your changes away and loads the file (`u` brings them back).

`ctrl+f p shift+r` (or `:reload`) reads the note from disk again.

- On a note with unsaved changes whose file hasn't changed, it asks first. `y` throws your changes away and loads the
  file (`u` brings them back). `n` or `esc` keeps them, and autosave goes on as before.
- When the file has changed too, it opens the conflict prompt.

**Working beside agents.** An agent using slipbox's command line reads the files on disk, never your unsaved text. So
that it knows, a running slipbox keeps a list of the notes you have unsaved. Every command warns about them:

`slipbox: warning: unsaved changes in a running slipbox: inbox.md`

[Working with agents](../guides/agents.md) has the rest.

## Tasks

Press `ctrl+k t` to tick or untick the task at the cursor: `- [ ]` becomes `- [x]`, and back. A click on the box does
the same.

In a list of tasks inside tasks, it ticks the innermost one, from any of its rows.

It works in the rendered note, with no need to edit. It works in SOURCE view and the lens too, on any line of the task.

- On a note without unsaved changes, the tick is written to the file at once. Only that character changes.
- On a note with unsaved changes, it changes the text on screen instead, as an undo step. The note stays unsaved, and
  the message says `done ✓ (unsaved)`.
- If the file changed on disk since you opened it, slipbox reloads it first, and you tick again.

From the command line, `slipbox task inbox.md` lists a note's tasks. `slipbox task inbox.md 12` ticks the one on line 12
([The command line](cli.md)).

## Completion

While you type, `ctrl+n` or `alt+/` shows the list of completions that shows by itself as you type: in a link's
target, the files it could reach; in code, the language server's. Anywhere else, it completes the word you are typing
from the words in your open files, and so it does in code when the language server has nothing to offer, or hasn't
answered within a second.

A list shows under the cursor. While it shows:

| Key | What it does |
| --- | --- |
| `down`, `ctrl+n` or `alt+/` / `up` | The next / previous item (`ctrl+n` and `alt+/` go round to the first) |
| `tab` or `enter` | Puts the chosen one in |
| `ctrl+e` | Closes the list, still typing |
| `esc` | Closes the list; a second `esc` stops typing |

In a note, typing a link's target (after `](` or `[[`) lists the notes and files it could reach. The one you pick is
written as the folder writes its links ([Links and backlinks](links-and-vaults.md)).

In code, the language server offers its own completions. One that puts in a snippet leaves the cursor on the snippet's
first blank. `tab` and `shift+tab` go to the next and previous blank ([Code](code.md)).

## Spelling

Spelling is off until you ask. `ctrl+k s o` turns it on or off. `spell.enabled = true` makes it on from the start.

With it on, slipbox marks the words of a note's prose that its dictionaries don't know. Code, addresses, tags, maths
and front matter aren't checked.

| Key | What it does |
| --- | --- |
| `] s` / `[ s` | Goes to the next / previous misspelt word, around the note's ends |
| `z =` | Shows the word's suggestions. `enter` puts one in its place. The last row adds the word to your words |
| `z g` | Adds the word to your words. It is marked no more, in any note |

A note is checked in the languages its front matter names (`lang: en-GB`, `lang: [tr, en]`). Without that, it is
checked in `spell.languages` (English by default).

slipbox uses Hunspell dictionaries, the ones LibreOffice and most systems have. It brings its own for English and
Turkish. The words you add count in every language.

The dictionaries load in the background the first time a note needs them, and slipbox answers your keys meanwhile.
The marks come once they're loaded, and a word you've just typed is marked a moment after you type it. If a check
can't be done, a message says why. Its words aren't marked either way, and they're checked again a moment later.

[Spelling dictionaries](configuration.md#spelling-dictionaries) says:

- where slipbox looks for a language's dictionary
- how to add yours
- where your words are kept

From the command line, `slipbox spell inbox.md` lists a note's misspelt words. Add `--suggest` for suggestions.
`slipbox spell --add <word>` adds one to your words.

## Problems as you write

slipbox can show what your Markdown linter finds in a note, where it is. It ships no rules of its own. It runs
markdownlint (markdownlint-cli2) with your configuration.

By default (`lint.enabled = "auto"`), it lints only where there is a markdownlint configuration:

- the folder's own
- yours, in `~/.markdownlint-cli2.jsonc`

`"on"` lints every note, and `"off"` none.

The linter reads the file. So a note is linted when it opens and just after each save, never while it is unsaved.
Typing hides its findings until the next save. If it prints more than slipbox reads (16 MiB) for a note, none of that
run's findings show, a warning says why once, and the next save lints it again.

By default, slipbox hides line-length findings (MD013) where the view handles the width: paragraphs, lists and
quotes when wrapping is on, table rows always, and fenced code when `render.code_wrap = "wrap"`. With wrapping off,
long prose and fence lines warn again. Fences scroll by default, so their long lines still warn.

Set `lint.follow_view = false` to show every finding, or `lint.ignore = ["MD033"]` to hide chosen rules. Both settings
may live in a vault's `.slipbox/config.toml`, even one you don't trust. They change only what slipbox shows; your
linter's configuration and its results in CI or another editor stay the same.

Problems says how many findings are hidden and why. Press `a` in the panel to show them all, including ignored
rules, and again to hide them. The status count and marks follow the findings shown.

Each visible finding is a warning:

- counted on the status line
- its line number coloured
- listed in the Problems panel (`space f q`)

If markdownlint isn't installed, slipbox installs it into its own folder the first time it is needed. It doesn't if
`lsp.auto_install = false` ([Privacy](privacy.md)).

[Code](code.md) has the Problems panel, other linters and `lint.command`.

## Indentation and comments

A level of indentation is the file's own: a tab, or so many spaces. The file's `.editorconfig`, its own lines or its
language say which. [Indentation](configuration.md#indentation-editorconfig) has the order, and how to see what a file
uses.

These all indent by it:

- `tab`, `ctrl+]` and `shift+tab` while typing
- a new line after an opening bracket

`ctrl+/` comments out the cursor's line, or the selected lines, or brings them back in.

A note's comments are HTML's: `<!--` and `-->`. A code file's are its language's.

## Reflowing paragraphs

**Reflow paragraphs**, from the palette, wraps a note's paragraphs to a width: the paragraph at the cursor, or those
the selection's lines touch. **Unwrap paragraphs** joins each paragraph back to one line, for a vault that keeps a
paragraph a line, or text to paste where it wraps by itself. Each is one step to undo.

Every paragraph they touch is reflowed whole, list items, tasks and quotes among them. A reflow keeps:

- a list item's marker, with its other lines indented under the item's text, and a task's box on its first line
- a quote's `>` on every line, nested ones too
- hard breaks: a line that ends in two spaces or a backslash still ends there
- a link, an image, a code span, inline maths and inline HTML whole: one longer than the width gets a line to itself
- a callout's first line, its title, as it is

No line it makes starts with what would begin a list, a heading, a quote or a code block, such as `-`, `1.` or `#`, nor
ends in a backslash. Headings, tables, code blocks, HTML, maths blocks and front matter stay as they are. Lines break
at spaces only, so a run of Chinese or Japanese stays on its line.

**The width** is the first of these:

1. `editor.text_width` in your configuration, unless it's 0 ([Configuration](configuration.md))
2. markdownlint's `MD013` `line_length`, from the nearest markdownlint config between the note's folder and the
   vault's top, else `~/.markdownlint-cli2.jsonc` where the vault has none. The config is read, never run: a `.cjs`
   or `.mjs` one is passed over, and an `MD013` turned off goes on to the next
3. `.editorconfig`'s `max_line_length` for the note
4. 80

The message after it says the width and where it came from.

At the `:` prompt, `:reflow` and `:unwrap` do the same to the paragraph at the cursor. `:reflow 72` wraps to 72
columns this once. A range goes first: `:%reflow` the whole note, `:'<,'>reflow` the selection's lines (`:` on a
selection types `'<,'>` for you), `:3,20unwrap` lines 3 to 20.

Reflowing is for Markdown notes. In any other file it says so and changes nothing.

## Surrounding text

**Delete the surrounding marks**, from the palette, asks for a mark and takes out the nearest pair of it around the
cursor, keeping the text: `(` deletes the brackets. **Change the surrounding marks** asks for the mark there, then the
one you want, and changes the pair: `*` then `` ` `` turns italic into code. With `editor.auto_pairs` on, typing a mark
over a selection puts the pair around it (below).

| Mark | The pair |
| --- | --- |
| `*` | Italic: `*text*` |
| `b` | Bold: `**text**` |
| `` ` `` | Code, with as many backticks as the text needs |
| `~` | Strikethrough: `~~text~~` |
| `l` | A link: `[text]()`, and you type its target |
| `(`, `[`, `{`, `<` | Brackets. A closing bracket is the same mark |
| `"`, `'` | Quotes |

They find italic, bold, strikethrough, code and links as the note's Markdown reads them, so `_text_` is
italic too; an image or an embedded note (`![[…]]`) isn't a link to them. They find brackets across lines, as `%`
matches them, and quotes on the cursor's line. In a file that isn't a Markdown note, a backtick is found as a quote
is, and `*`, `b`, `~` and `l` aren't found.

Each change is one step to undo. They work around the cursor, or around the whole selection, from READ too ([Commands
from the palette while you type](#commands-from-the-palette-while-you-type)).

**Typing over a selection.** With [`editor.auto_pairs`](configuration.md) on, typing a bracket, a quote or a backtick
over a selection you made while typing puts it around the selection, instead of replacing it. In a Markdown note, `*`
and `~` do the same, except in a fenced block's code. In code, where they are operators, they replace the selection.
The selection stays on the text inside, so typing `*` twice makes it bold.

## Footnotes and properties

`ctrl+k n` adds a footnote at the cursor, asking its text. The footnotes view (`space n f`) edits, renames and
deletes them. [Footnotes](finding.md#footnotes) has both.

`ctrl+k p` opens the note's properties, its front matter (YAML or TOML), in a floating editor, typing at its
top.

- `esc` stops typing; then `esc`, `q` or `:q` closes it.
- `ctrl+s` or `:w` keeps it open.

Either way, what you changed is written into the note and saved. A note without front matter gets some.

## Commands at the colon prompt

`:` opens the command line. vim's commands for editing work there as you would expect:

| Command | What it does |
| --- | --- |
| `:w`, `:write` | Save this note |
| `:w!` | Save over a file that changed on disk |
| `:wa`, `:wall` | Save every unsaved note |
| `:wq`, `:x`, `:wqa`, `:xa` | Save every unsaved note, then quit |
| `:q`, `:quit` | Close the window (the tab, with its last window). On the very last one, quit |
| `:q!` | Quit, throwing unsaved changes away |
| `:e!` | Reload the note from disk, dropping your changes (`u` brings them back) |
| `:source` / `:lens` | SOURCE view / the lens, on or off |
| `:42` | Go to line 42 |
| `:s/old/new/`, `:%s/old/new/g` | Substitute, on this line / in the whole note ([Finding things](finding.md)) |
| `:reflow [width]`, `:unwrap` | Wrap the paragraph to a width / join it back ([Reflowing](#reflowing-paragraphs)) |
| `:!cmd`, `:%!cmd` | Run a command / filter lines through one (next section) |
| `:new name`, `:mkdir name` | A new note / folder ([Files](files.md)) |
| `:rename path`, `:delete` | Rename or delete the note ([Files](files.md)) |
| `:trash` | The trash ([Files](files.md)) |

You can also type part of any command's name and pick it from the list ([The screen](screen.md)).

## Running a command and filtering lines

As in vim, `:!` runs a command by your shell (`$SHELL`), in the vault's top folder.

**Running.** `:!make` runs the command and shows what it prints in a window titled with how the command ended. Its
errors are listed among its output, in the order the command wrote them. Some programs hold their output back until
they end when it isn't going to a terminal: their errors can come first.

`enter` on a line that names a file and a line opens that file there. Such a line looks like `notes/inbox.md:12`, as
`grep -n` and compilers print them.

**The file's path.** `%` in the command is this file's path from the vault's top: `:!wc -w %`. `\%` is a percent sign.
The command also finds the vault's and the file's paths in `SLIPBOX_ROOT` and `SLIPBOX_FILE`.

**Filtering.** `:{range}!cmd` gives lines to the command, and puts what it prints in their place, as one undo step (its
output only: an error it prints isn't put in the note):

| Command | The lines it gives |
| --- | --- |
| `:%!sort` | The whole note |
| `:.!cmd` | The cursor's line |
| `:3,7!cmd` | Lines 3 to 7 |
| `:'<,'>!column -t` | The selected lines (`!` in visual mode types it for you) |

The note stays in the view and the mode you ran it from. On a rendered note you see the result rendered, and `u`
undoes it. While you type, you go on typing after it. A substitute (`:s`) does the same, unless it asks at each match
([Finding things](finding.md)).

If the command fails, the lines stay as they were, and you see what it printed. The lines also stay as they were if
the text changed while the command ran.

One command runs at a time. "Stop the running command" in the palette (`:` then its name) ends it, and everything it
started. So does quitting.

A folder's own configuration can't bind keys to these. Only your own can.

## Handing a note to another editor

Two keys give the note to another editor, at the cursor's line. Both save the note first.

**`ctrl+f p shift+e`** steps aside for an editor in this terminal. slipbox hides, and the editor runs. When you quit it,
slipbox comes back, and reloads the note if it changed.

The editor is `editor.command`, else `$VISUAL`, else `$EDITOR`, else `vi`. The usual ones (vim, nvim, nano, emacs,
helix, micro and others) open at the line.

**`ctrl+f p s`** sends the note to an editor already running elsewhere, such as nvim in another pane. It doesn't wait.

By default (`editor.remote = ["nvim"]`), slipbox finds the running nvims itself, any nvim 0.9 or later. It sends to:

- the one you picked before for this folder, while it still runs
- else the only one
- else it asks "Send to which nvim?", with the one working where the note lives first

`ctrl+f p shift+s` always asks. The editor's saves show up in slipbox as they land.

`editor.remote` can name other editors' commands instead. They run in order, with `{file}` and `{line}` filled in. For
example: `["code -g {file}:{line}"]`.

These two settings name programs to run. So only your own configuration can set them, never a folder's
([Configuration](configuration.md)).

From the command line, `slipbox send inbox.md --line 42` does what `ctrl+f p s` does.

<a id="editing"></a>

## The scratch

The scratch is editable Markdown for collecting references. Its scope, capture keys, location and context bundles
are explained in [Scratch and context](scratch-and-context.md). The
[agent workflow](../guides/agents.md#hand-the-agent-references-the-scratch) shows it in use.

## From the command line

The command line changes notes the way slipbox saves them:

- whole and at once
- inside the vault
- keeping their line endings

The commands for editing:

| Command | What it does |
| --- | --- |
| `slipbox read inbox.md` | Shows a note's text, and its `sha` (a fingerprint of its bytes) |
| `slipbox write inbox.md 'text'` | Replaces its text (`--stdin` to read it, `--append` to add to its end) |
| `slipbox replace inbox.md old new` | Replaces text in it (`--dry-run` shows what would change) |
| `slipbox task inbox.md 12` | Ticks or unticks the task on line 12 |
| `slipbox spell inbox.md` | Lists its misspelt words |
| `slipbox send inbox.md --line 12` | Opens it in your running editor |
| `slipbox capture`, `slipbox scratch` | Add to the scratch / show, copy or clear it |

`--if-unchanged <sha>` on `write`, `replace` and `task` refuses to write if the note changed since you read it.

[The command line](cli.md) has every command and flag.
