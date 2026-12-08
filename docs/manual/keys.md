# Keyboard and mouse shortcuts

<a id="keys"></a>

This chapter lists every key slipbox has out of the box. The keys are grouped as help (`?`) lists them. The other
chapters explain what these keys do, and link here for the full lists.

You can change every binding. You can also change:

- the leader
- the names the which-key popup shows
- the `:` commands

[Configuration](configuration.md) says how. A change applies as soon as you save the file.

You don't need to learn new keys first. The arrows, `home`, `end`, the page keys and the `ctrl` shortcuts of other
editors stand beside vim's. [Keys you already know](../guides/keys-you-know.md) lists those on one page.

## Notation

Keys are written as you press them.

- A letter is lowercase unless `shift+` is written. For example, `shift+g` is a capital G.
- Punctuation is written as the character it types (`$`, `{`, `?`, `:`), not as the keys that type it.
- Keys separated by spaces are a sequence. For example, `ctrl+w v` means press `ctrl+w`, let go, then press `v`.
- Modifiers come in the order `ctrl`, `alt`, `shift`, `cmd`, as help shows them.
- On a Mac, `alt` is option and `cmd` is command.

`space` is the leader: the key most sequences start with. Your configuration writes it as `leader`. So choosing another
leader ([`input.leader`](configuration.md)) moves every sequence that starts with it.

Your configuration takes the same notation. It also takes the usual other spellings:

- `G` for `shift+g`
- `esc`, `return` and `pgdn`
- `option+`, `meta+`, `command+` and `super+`
- the modifiers in any order

## Conventions

**Vim's keys first.** Where slipbox can do what a vim key does, the key does it: `shift+h`, `z z`, `g t`, `g f`,
`:q`. The one exception is `?`, which opens help, as in most apps.

**Then the `ctrl` keys VS Code and Obsidian share.** These are `ctrl+p`, `ctrl+s`, `ctrl+z` and `ctrl+y`,
`ctrl+shift+f` and `ctrl+tab`, and VS Code's `f` keys for code (`f12`, `f2`, `f8`). As in vim, `ctrl+w` starts the
window keys, and `ctrl+t` starts the tab keys.

**A key means the same while you read and while you type.** With `ctrl`, the arrows go to the row's and the note's
ends; with `alt`, by word and by paragraph, as on a Mac. With `shift` too, each selects as far as it moves.

**Finding and going on `ctrl+f`.** Finding, going to a place, links, history, and files and folders are the
find-and-go which-key panel's: `ctrl+f`, then a key ([Find and go](#find-and-go-ctrlf)). Finding in this note is
`ctrl+f f`.

**The leader for the rest.** Everything else is under `space`, in groups named for what they act on: `space n` for
what only a note has, `space f` for saving any file, `space v` for the vault, and so on. A group's letter twice opens
its list: `space t t`, `space u u`, `space s s`.

**No emacs keys**, except what a Mac terminal sends for its own keys:

- `alt+b` and `alt+f` for option+left and option+right
- `ctrl+a` and `ctrl+e` for cmd+left and cmd+right

They do what those keys do in any Mac app. On a PC's keyboard, `ctrl+a` selects everything instead
([Selecting](#selecting)), and `ctrl+shift+a` does nothing.

**Every `ctrl` key has a `cmd` version**, for a Mac's keyboard: `cmd+s` saves, `cmd+z` undoes, `shift+cmd+p` opens the
palette ([Platform notes](#platform-notes)).

**Every `ctrl` chord has another way**, under the leader or in the find-and-go which-key panel: `ctrl+p`'s is
`ctrl+f o`. Terminals and multiplexers keep some `ctrl` keys for themselves. For example, zellij takes `ctrl+t`,
`ctrl+p` and `ctrl+q`. Nothing takes `space` or `ctrl+f`.

Moving the cursor is the exception. Its chords have plain keys beside them: the arrows, the page keys, `home` and
`end`. `ctrl+c`'s other way is `y y`.

**Plain `q` closes** what has the focus: the explorer, the outline, a panel, resize mode. In a note, it closes the
window, or the tab when it's the tab's last window. It never closes the last tab. Only `ctrl+q`, `space q q`, `:q` and
`:qa` quit. In a list or a prompt, `q` is just typed.

**`ctrl+c` copies** what is selected, or the cursor's row when nothing is. In a list or prompt, it cancels. It never
quits.

slipbox reads the terminal raw. So `ctrl+c` and `ctrl+z` are keys like any other (copy and undo). They are never an
interrupt or a suspend.

### The which-key popup

After the leader, a popup lists the keys that can come next. The popup also shows after a pause on any other key that
starts a sequence. [The screen](screen.md#the-which-key-popup) describes it.

In the popup:

- `backspace` goes back a level
- `esc` cancels
- a click on an entry presses its key

Some keys are a binding of their own and also start a sequence. Such a key waits half a second for the next key
([`input.which_key_delay_ms`](configuration.md)), then runs.

## The cursor

In READ, a cursor sits on the note, rendered or in SOURCE view, like vim's normal mode. It is a block on the
character, and its row is highlighted. `space u l` turns the highlight off.

A line is a row as you see it, so a wrapped paragraph has several.

Every link key acts on the link the cursor is on. A click or a find moves the cursor too.

The window follows the cursor. It keeps [`ui.scrolloff`](configuration.md) rows (3) between the cursor and the
window's edge. [Reading](reading.md) says more.

### Moving

| Where to | Vim's keys | Other keys |
| --- | --- | --- |
| left / right a character | `h` / `l` | `left` / `right` |
| up / down a row | `k` / `j` | `up` / `down` |
| previous / next word | `b` / `w` | `alt+left` / `alt+right`, `alt+b` / `alt+f` |
| the end of the word | `e` | |
| the row's start / end | `0` / `$` | `end`, `ctrl+left` / `ctrl+right` |
| … the same, as a Mac terminal sends `cmd` | | `ctrl+a` / `ctrl+e` (on a PC's keyboard, `ctrl+a` selects all) |
| … the same, with `cmd` | | `cmd+left` / `cmd+right` |
| the row's first character that isn't a space | `^` | |
| … then, pressed again, the row's start (as in VS Code) | | `home` |
| the note's top / bottom | `g g` / `shift+g` | `ctrl+home` / `ctrl+end`, `ctrl+up` / `ctrl+down` |
| … the same, with `cmd` | | `cmd+up` / `cmd+down` |
| previous / next heading | `[ [` / `] ]` | |
| previous / next paragraph | `{` / `}` | `alt+up` / `alt+down` |
| previous / next function, by the code's language | `[ f` / `] f` | |
| previous / next argument | `[ a` / `] a` | |
| previous / next block; in a note, fenced block | `[ o` / `] o` | |
| the window's top / middle / bottom row | `shift+h` / `shift+m` / `shift+l` | |
| the matching bracket | `%` | `ctrl+\`, `ctrl+shift+\` |
| onto the next / previous character you type, on the row | `f` / `shift+f` | |
| up to the next / previous character you type | `t` / `shift+t` | |
| the last `f` or `t` again / the other way | `;` / `,` | |
| a line by its number | `42 g g`, `42 shift+g` | `ctrl+g`, `ctrl+f l`, `ctrl+f 42 l`, `:42` |
| a word or a link on screen, by its label | | `s` (reading), `g w` |

`%`, `ctrl+\` and `ctrl+shift+\` go to the match of the bracket under the cursor, or else of the next bracket on its
line. While you type, `ctrl+\` and `ctrl+shift+\` go by the bracket just after the cursor instead, or else the one just
before it ([Typing](#typing)).

A number before a move goes that many times: `3 j`, `5 w`, `2 }`, but `%` goes to the matching bracket once whatever
the number, and the note's top and bottom keys other than `g g` and `shift+g` (`ctrl+end`, `cmd+up`…) go there once.
The status bar shows the digits as you type them.
`0` is the row's start unless a number has begun. A click drops a number typed before it.

`s` (or `g w`) puts a label of one or two letters on every word of two letters or more and every link the windows of the
tab show. Each Chinese, Japanese or Korean character counts as a word; punctuation, single letters and icons get none.
Type a label to move the cursor there, into its window. The nearest labels are the shortest. `esc`, or a key no label
goes on with, leaves the cursor where it was. Both work in READ, in either view. While you type, **Jump to a label** in
the palette does it.

`] f`, `] a` and `] o` go by the code's own structure, as its language reads it: in a code file, and in a note's fenced
block by the block's language. In a note, `] o` goes to the next fenced block. A count goes that many: `2 ] f`.

### Scrolling

| What | Keys |
| --- | --- |
| half a page down / up, the cursor along | `ctrl+d` / `ctrl+u`, `alt+pagedown` / `alt+pageup` |
| a page down / up, the cursor along | `pagedown` / `pageup` |
| the cursor's line to the window's middle / top / bottom | `z z` / `z t` / `z b` |
| the picture on the cursor's `▣` line at its own size, or fitted to the window again | `z p` |
| that picture at its own size, a quarter of the window left / right | `z h` / `z l` |

<a id="selection-and-copy"></a>

## Select: `ctrl+l`

`ctrl+l` opens the select which-key panel: selecting, the clipboard, copying things, and changing the selected text, on
plain keys. The status line's chip says `SELECT`.

- **Every move selects.** The arrows, `home` and `end`, the page keys, words and paragraphs select from where the
  cursor was, `shift` with them too. Opening it selects nothing new, and a selection you had carries on.
- **It stays open** after each key: `ctrl+l l l l` selects three rows. A copy, a cut, a paste or a delete leaves it,
  and so does a key that opens a prompt. `esc` leaves, back to READ or EDIT, and keeps the selection; the next `esc`
  lets it go. To type over the selection, leave first.
- **From READ**, `x`, `v`, `d` and the keys under `t` go into EDIT first, the selection with them, then act.
- **A count** before a key repeats it: `ctrl+l 5 l` selects five rows. Before a text object, it counts as visual mode's
  does.
- **From `ctrl+f`**, `ctrl+l` selects the match you're on: `ctrl+f n ctrl+l c` copies the next match.
- A paste while it's open pastes over the selection, as `ctrl+l v` does.

| What | Keys | Also |
| --- | --- | --- |
| select the row; again, the next row too | `ctrl+l l` | `ctrl+l` again |
| select everything, the cursor at the end | `ctrl+l a` | `cmd+a`; `ctrl+a` on a PC's keyboard |
| grow the selection to the next thing around it / back a step | `ctrl+l g` / `ctrl+l shift+g` | `alt+o` / `alt+i` |
| go to the selection's other end | `ctrl+l s` | |
| copy the selection, or the cursor's row when nothing is selected, then leave | `ctrl+l c` | `ctrl+c` |
| cut it, or the cursor's line, then leave | `ctrl+l x` | `ctrl+x` |
| paste over it, or at the cursor, then leave | `ctrl+l v` | `ctrl+v` |
| delete it, copying nothing, then leave | `ctrl+l d` | `delete` |

Its next keys follow: inside and around, `ctrl+l i` and `ctrl+l o`; copying, `ctrl+l y`; changing the text, `ctrl+l t`;
several cursors, `ctrl+l m`.

### Inside and around: `ctrl+l i`, `ctrl+l o`

What's inside a text object, or the whole of it, at the cursor ([Text objects](#text-objects)). In the rendered view,
it goes by the file's characters. After the key, the which-key panel is back at its top: `ctrl+l i w c` selects the
word, then copies it.

| Text object | Inside | Around |
| --- | --- | --- |
| a word; around, with its space | `ctrl+l i w` | `ctrl+l o w` |
| text in double / single quotes, on the line | `ctrl+l i "`, `ctrl+l i '` | `ctrl+l o "`, `ctrl+l o '` |
| text in backticks, on the line | ``ctrl+l i ` `` | ``ctrl+l o ` `` |
| text in brackets, nested, across lines | `ctrl+l i (`, `ctrl+l i [` | `ctrl+l o (`, `ctrl+l o [` |
| … in braces or angle brackets | `ctrl+l i {`, `ctrl+l i <` | `ctrl+l o {`, `ctrl+l o <` |
| a paragraph | `ctrl+l i p` | `ctrl+l o p` |
| a section; around, with its heading | `ctrl+l i h` | `ctrl+l o h` |
| a list item; inside, its text | `ctrl+l i l` | `ctrl+l o l` |
| a link; inside, its text | `ctrl+l i k` | `ctrl+l o k` |
| a block; in a note, a fenced block | `ctrl+l i o` | `ctrl+l o o` |
| a function / a class, by the code's language | `ctrl+l i f` / `ctrl+l i c` | `ctrl+l o f` / `ctrl+l o c` |
| an argument; around, with its comma | `ctrl+l i a` | `ctrl+l o a` |

### Copy: `ctrl+l y`

Each copies, then leaves the which-key panel.

| What | Keys | Also |
| --- | --- | --- |
| the note's path | `ctrl+l y p` | `y p` |
| `path:line` of the cursor's row | `ctrl+l y r` | `y r` |
| where the link under the cursor points | `ctrl+l y k` | `y l`, `ctrl+f k y` |
| the problem at the cursor, as `path:line:col severity: message` | `ctrl+l y e` | |
| the line's web link on GitHub or GitLab, at the commit checked out | `ctrl+l y w` | |
| the code cell | `ctrl+l y c` | `ctrl+k c y` |
| a `▣` line's picture, under `ctrl+l y v`: its path / its caption | `ctrl+l y v p` / `ctrl+l y v c` | |
| the picture itself, as an image | `ctrl+l y v i` | |
| the scratch / its entry at the cursor | `ctrl+l y s` / `ctrl+l y shift+s` | |
| the note's context for an agent ([Scratch](#scratch-space-s)) | `ctrl+l y a` | |
| the newer version's release notes address | `ctrl+l y n` | |

### Transform: `ctrl+l t`

Changing the selected text, or the cursor's line or character when nothing is selected. It stays open: `ctrl+l t j j`
joins three lines.

| What | Keys | Also |
| --- | --- | --- |
| join the lines | `ctrl+l t j` | |
| the case of each letter turned the other way | `ctrl+l t u` | |
| reflow its paragraphs to the width / each joined back to one line | `ctrl+l t w` / `ctrl+l t shift+w` | |
| change the marks around it, then type the mark there and the one wanted | `ctrl+l t b` | |
| delete the marks around it, then type the mark | `ctrl+l t shift+b` | |
| move its lines up / down | `ctrl+l t alt+up` / `ctrl+l t alt+down` | `alt+up` / `alt+down` while you type |
| filter its lines through a shell command (types `:'<,'>!`) | `ctrl+l t !` | `!` in visual mode |

### Several cursors: `ctrl+l m`

Cursors added in the source view, as many as you need: what you type, the moves, and the keys under `ctrl+l` that
select or change text act at each. In the rendered view, `ctrl+l m` switches to the source view first. The chip says
`SELECT · 3 cursors` while the which-key panel is open, and `3 cursors` after it, in EDIT too.

| What | Keys |
| --- | --- |
| add a cursor on the selection's next match; nothing selected, the cursor's word is selected first | `ctrl+l m n` |
| add one on the previous match | `ctrl+l m shift+n` |
| skip: drop the match added last and add the next one | `ctrl+l m j` |
| remove the cursor added last | `ctrl+l m u` |
| add a cursor on the row above the top one / below the bottom one, at its column | `ctrl+l m up` / `ctrl+l m down` |
| a cursor at the end of every selected row, then leave, typing there | `ctrl+l m r` |
| a cursor on every match of the selection (or the cursor's word) in the note, then leave, typing there | `ctrl+l m *` |
| a cursor on every match of the last search, then leave, typing there | `ctrl+l m f` |

`ctrl+l m` stays open as you add cursors: `ctrl+l m n n n` puts one on each of three matches. `esc` leaves it, the
matches selected. Opened while you type, what you type next replaces each: in EDIT, `ctrl+l m n n n`, `esc`, then
typing changes three matches. From READ, `esc` goes back to READ, and the next keys are READ's.

- **In the find box**, `ctrl+l` puts a cursor on every match and closes the box, so typing replaces them all.
- **Copy** puts each cursor's text on its own line. **Paste** puts one line at each cursor when the clipboard has as
  many lines as there are cursors, else the whole clipboard at each.
- **One undo** takes back what you typed at all of them.
- **Back to one.** Cursors that meet become one. A move to one place leaves one: the note's top or bottom, a line by
  its number, a search, a link, a click, undo. `esc` with several cursors leaves the first, where you started, its
  selection kept; the next `esc` lets the selection go.

### Selecting

Without the which-key panel, `shift` with a move selects, in every view and mode.

| What | Keys |
| --- | --- |
| select as you move, by character or row | `shift+left` / `shift+right`, `shift+up` / `shift+down` |
| … by word | `alt+shift+left` / `alt+shift+right` |
| … to the row's start / end | `shift+end`, `ctrl+shift+left` / `ctrl+shift+right` |
| … to the row's first character that isn't a space, then its start | `shift+home` |
| … the same, with `cmd` | `shift+cmd+left` / `shift+cmd+right` |
| … the same, as a Mac terminal sends it | `ctrl+shift+a` (on a Mac's keyboard) / `ctrl+shift+e` |
| … by paragraph | `alt+shift+up` / `alt+shift+down` |
| … to the note's top / bottom | `ctrl+shift+home` / `ctrl+shift+end`, `ctrl+shift+up` / `ctrl+shift+down` |
| … the same, where the terminal keeps those (Windows Terminal) | `alt+shift+home` / `alt+shift+end` |
| … the same, with `cmd` | `shift+cmd+up` / `shift+cmd+down` |
| … by page | `shift+pageup` / `shift+pagedown` |
| visual mode, by character / by whole rows (then any move selects) | `v` / `shift+v` |
| in visual mode, select a text object ([Text objects](#text-objects)) | `i` or `a`, then the object |
| in visual mode, go to the selection's other end | `o` |
| in visual mode, copy the selection and leave | `y` |
| in visual mode, leave and copy nothing (the same `v` or `shift+v` too) | `esc` |
| clear the selection, or else close the floating editor, clear find, or go back to the note | `esc` |

In SOURCE view's READ, a selection made with `shift` or a drag is a visual mode selection. Visual mode's keys act on it
([Visual mode](#visual-mode)), and any move extends it.

While you type, `shift` with a move selects as in a desktop editor ([Typing](#typing)).

### Copy, cut and paste

| What | Keys |
| --- | --- |
| copy the selection, or the cursor's row when nothing is selected | `ctrl+c`, `y y`, `ctrl+l c` |
| cut the selection, or the cursor's line when nothing is selected, while you type | `ctrl+x`, `ctrl+l x` |
| paste at the cursor, or over the selection, while you type | `ctrl+v`, `ctrl+l v` |
| delete the selection, copying nothing, while you type | `delete`, `ctrl+l d` |

A cut, a paste and a delete are edits, so they work while you type. In READ, `ctrl+x`, `ctrl+v` and `delete` change
nothing, and say so; their keys in the which-key panel go into EDIT first.

In vim, `ctrl+v` starts a block selection and `ctrl+x` makes a number less. Here they are paste and cut.

[Undo, redo and the clipboard](editing.md#undo-redo-and-the-clipboard) says where copies go, and where a paste comes
from.

## Links and history

<a id="links-space-l"></a>

### Links

The links' keys are the find-and-go panel's `ctrl+f k` ([Links: `ctrl+f k`](#links-ctrlf-k)), and these:

| What | Keys |
| --- | --- |
| the next / previous link (the cursor goes to it) | `] l` / `[ l`, `ctrl+f g k` / `ctrl+f g shift+k` |
| follow the link under the cursor, or else the row's first | `enter`, `g f`, `g x`, `ctrl+f k f` |
| follow it into the split | `ctrl+w f`, `ctrl+f k s` |
| copy where it points | `y l`, `ctrl+f k y` |

[Links and backlinks](links-and-vaults.md) explains where a link lands.

### Inside a peek

A link into another vault, or to a file of Elsewhere's, opens a peek: the file read in a floating window, the
vault you are in left as it was ([A peek at another vault](links-and-vaults.md#a-peek-at-another-vault)).

| Keys | What |
| --- | --- |
| `o` | go there: into its vault, or into Elsewhere, with its own tabs |
| `t` | keep it as a tab here, read-only, marked with its vault's name |
| `z` | fill the screen, or most of it again |
| `b`, `shift+b` | back and forward through the files its links moved it to |
| `esc` | close it: you are where you were |

`/` finds in it, and selecting and copying work as in any note. Its links work too: one to the vault you are in
closes the peek and opens there.

### What's under the cursor

In a code file, these keys ask its language server ([Code](code.md)). In a note, slipbox answers.

| What | Keys |
| --- | --- |
| what it is, in a floating window (on a note's link, where it lands) | `shift+k`, `ctrl+k h` |
| go to its definition (in a note, follow the link) | `g d`, `f12` |
| where it's used, to pick from (in a note, its backlinks) | `g r`, `shift+f12` |
| where its type is defined | `g y` |
| what implements it, to pick from | `g shift+i` |
| rename it everywhere, after a preview (in a note, the heading the cursor is in) | `ctrl+k r`, `f2` |
| code actions: the servers' fixes for the cursor's line, to pick from | `ctrl+k a`, `ctrl+.`, `alt+.` |
| format the file as its server does, in one undo step | `ctrl+k shift+f`, `alt+shift+f` |

<a id="history-space-h"></a>

### History

| What | Keys |
| --- | --- |
| back to where you were | `ctrl+f b` |
| forward again | `ctrl+f shift+b` |
| every place visited, in the left panel: opens it, focuses it, closes it | `ctrl+f v v` |
| where the note was changed before / after (vim's change list) | `g ;` / `g ,`, `ctrl+f v c` / `ctrl+f v shift+c` |

A count goes that many places: `ctrl+f 3 b`.

`alt+left` and `alt+right` move by word, as option+left and option+right do on a Mac. They don't move through history.

### Inside the history

| Keys | What |
| --- | --- |
| `j` / `k`, `down` / `up` | select an older / newer place (nothing moves yet) |
| `enter`, `l`, `right`, `o`, `s` | go there (the places before it become back, those after it forward) |
| `g g` / `shift+g` | the newest / the oldest place |
| `/` | filter the places by path ([Filtering a panel](#filtering-a-panel)) |
| `q` | close the history |
| `esc` | back to the note (the history stays open) |

## Windows

A tab holds one window, or two in a split. A split is side by side or stacked.

Focus moves past the windows to the explorer on the left and the outline on the right.

Moving a window also sets the split's direction. For example, moving it right makes a split side by side.

[The screen](screen.md) explains windows, tabs and panels.

### Windows: `space w`

| What | Direct keys | Leader |
| --- | --- | --- |
| split side by side | `ctrl+w v` | `space w v` |
| split stacked | `ctrl+w s` | `space w s` |
| focus left | `ctrl+w h`, `ctrl+w left` | `space w h`, `space w left` |
| focus down | `ctrl+w j`, `ctrl+w down` | `space w j`, `space w down` |
| focus up | `ctrl+w k`, `ctrl+w up` | `space w k`, `space w up` |
| focus right | `ctrl+w l`, `ctrl+w right` | `space w l`, `space w right` |
| the other window | `ctrl+w w` | `space w w` |
| move the window left | `ctrl+w shift+h`, `ctrl+w shift+left` | `space w shift+h`, `space w shift+left` |
| move it down | `ctrl+w shift+j`, `ctrl+w shift+down` | `space w shift+j`, `space w shift+down` |
| move it up | `ctrl+w shift+k`, `ctrl+w shift+up` | `space w shift+k`, `space w shift+up` |
| move it right | `ctrl+w shift+l`, `ctrl+w shift+right` | `space w shift+l`, `space w shift+right` |
| swap the two windows | `ctrl+w x` | `space w x` |
| close the window, or the tab if it's the last (it never quits) | `ctrl+w q`, `q` | `space w q` |
| keep only this window | `ctrl+w o` | `space w o` |
| wider / narrower by a step, then resize mode | `ctrl+w >` / `ctrl+w <` | `space w >` / `space w <` |
| taller / shorter by a step, then resize mode | `ctrl+w +` / `ctrl+w -` | `space w +` / `space w -` |
| equal sizes | `ctrl+w =` | `space w =` |
| resize mode | | `space w r` |

### Resize mode

In resize mode, a key repeats until you leave. So `l l l` widens step by step, and `ctrl+w > > >` keeps widening after
the first chord.

What resizes is what has the focus:

- the explorer's or the outline's width
- the Problems panel's height
- otherwise, the window's share of the split

Any other key leaves the mode and does its usual job.

While you type, `ctrl+w >` and the other resizing keys resize a step, and you type on: resize mode's keys are text
there.

| Keys | What |
| --- | --- |
| `h` / `l`, `left` / `right`, `<` / `>` | narrower / wider, two columns a step |
| `k` / `j`, `up` / `down`, `-` / `+` | shorter / taller, for a stacked window or the Problems panel |
| `=` | equal sizes (the split evened, the panels at their usual widths) |
| `esc`, `enter`, `q` | leave |

## Tabs: `space t`

| What | Direct keys | Leader |
| --- | --- | --- |
| a new tab with this note (in a split, this window moves to a tab of its own) | `ctrl+t c` | `space t c` |
| the tabs, to pick one | `ctrl+t t` | `space t t` |
| next tab | `g t`, `ctrl+tab`, `ctrl+pagedown`, `ctrl+t n`, `ctrl+t right` | `space t n`, `space t right` |
| previous tab | `g shift+t`, `ctrl+shift+tab`, `ctrl+pageup`, `ctrl+t p`, `ctrl+t left` | `space t p`, `space t left` |
| move the tab left | `ctrl+shift+pageup`, `ctrl+t shift+h`, `ctrl+t shift+left` | `space t shift+h` |
| move it right | `ctrl+shift+pagedown`, `ctrl+t shift+l`, `ctrl+t shift+right` | `space t shift+l` |
| close the tab | `ctrl+t q`, `q` on its last window | `space t q` |
| close the other tabs, except the pinned ones | `ctrl+t o` | `space t o` |
| close every tab except the pinned ones (the explorer then opens a note) | `ctrl+t shift+q` | `space t shift+q` |
| pin or unpin the tab | `ctrl+t m` | `space t m` |

`space t shift+left` and `space t shift+right` move the tab too.

A pinned tab stays at the left and keeps its note. A link followed from it opens in a new tab. Closing the other tabs,
or all of them, leaves it open.

To go to a tab by its place:

| Tab | Keys |
| --- | --- |
| 1 | `alt+1`, `ctrl+t 1`, `space t 1` |
| 2 | `alt+2`, `ctrl+t 2`, `space t 2` |
| 3 | `alt+3`, `ctrl+t 3`, `space t 3` |
| 4 | `alt+4`, `ctrl+t 4`, `space t 4` |
| 5 | `alt+5`, `ctrl+t 5`, `space t 5` |
| 6 | `alt+6`, `ctrl+t 6`, `space t 6` |
| 7 | `alt+7`, `ctrl+t 7`, `space t 7` |
| 8 | `alt+8`, `ctrl+t 8`, `space t 8` |
| 9 | `alt+9`, `ctrl+t 9`, `space t 9` |

## Explorer

| What | Keys |
| --- | --- |
| the explorer: opens it, focuses it, closes it, in turn | `space e` |
| the file on screen, shown and selected in the explorer | `ctrl+f p v` |

### Inside the explorer

Moving selects a row and opens nothing. [Files](files.md) explains what each of these keys does to your files.

| Keys | What |
| --- | --- |
| `j` / `k`, `down` / `up` | select the next / previous row |
| `enter` | open the note as a tab (or go to its tab), fold or unfold a folder, or go into another vault |
| `l`, `right` | open the note as a tab (or go to its tab), or unfold a folder or a vault |
| `z` | zoom in: the view shows the selected folder, or a selected file's folder ([Files](files.md#the-zoom)) |
| `-` | zoom out: the view shows the folder holding it |
| `o` | open the note in this window, in place of what it shows |
| `h`, `left` | fold the folder, or go to the folder holding the row |
| `s` | open the note in the split's other window, splitting first |
| `g g` / `shift+g` | the first / last row |
| `/` | filter the tree, keeping its folders ([Filtering a panel](#filtering-a-panel)) |
| `a` | the other way from what [`files.show`](configuration.md) lists: notes and data files, or every text file |
| `shift+h` | hide hidden files and folders (`⊘`, not indexed), or show them again ([Files](files.md)) |
| `n` / `shift+n` | a new note / a new folder in the selected folder (beside a selected file) |
| `r` | rename the selected note, file or folder in its folder, fixing every link to it after a preview |
| `shift+r` | on a nested vault's row, name it, as pointers name it |
| `m` | move it to a folder picked from a tree, fixing links after a preview |
| `d` | delete it to slipbox's trash, after asking (it says how many links break) |
| `u` | restore what was deleted last |
| `shift+u` | undo the last rename, move or relink, after a preview |
| `y` / `x` | copy / cut it, to paste |
| `p` | paste in the selected folder (a copy of what was copied, or what was cut, moved there) |
| `shift+y` | copy the selected row's whole path |
| `v` | give the selected folder a `.slipbox/` folder, making it a vault of its own (it asks for a name) |
| `shift+v` | make the selected nested vault part of the vault holding it again |
| `.` | the row's menu, as its `…` button opens it (each entry's key picks it there) |
| `q` | close the explorer |
| `esc` | back to the note, and the explorer stays open (on a narrow screen, over the note, it closes) |

Below [`ui.narrow_width`](configuration.md) columns (90), the explorer and the outline open over the note.

Opening a symlink that leads out of the vault, or out of home, asks first: `f` follows it, `l` just looks, read-only,
and `n` doesn't ([Links that lead out](vaults.md#links-that-lead-out)).

### Filtering a panel

`/` filters a panel's rows as you type. The rows kept match every word you type, in any order. It works in:

- the explorer
- the history
- source control
- the outline
- the footnotes
- Info
- the Problems panel

| Keys | What |
| --- | --- |
| typing | narrows the rows |
| `down` / `up`, `ctrl+n` / `ctrl+p`, `ctrl+j` / `ctrl+k`, `tab` / `shift+tab` | move through the matches |
| `enter` | open or go to the selected row, and clear the filter |
| `esc`, `ctrl+c`, `ctrl+g` | clear the filter |
| `backspace` | delete a character |
| `ctrl+w`, `ctrl+backspace` | delete a word |
| `ctrl+u` | delete everything typed |

## Outline and the right panel

The right panel has three views: the outline, the footnotes and Info. Each key below opens its view and focuses it.
Press the key again while the view has the focus to close it.

| What | Keys |
| --- | --- |
| the outline: the note's headings | `space o` |
| the footnotes: each one, its text and where it's referred to | `space n f` |
| Info: the file's path, vault, counts, properties, tags and links | `ctrl+f p i` |

`ctrl+k n` adds a footnote after the word at the cursor, and asks for its text.

`:footnotes` shows or hides the footnotes, as the panel's `¹` button does. The `▤` button does the same for the
outline.

### Inside the outline

| Keys | What |
| --- | --- |
| `j` / `k`, `down` / `up` | select the next / previous heading |
| `enter` | go to the heading, and give the note the focus |
| `h`, `left` / `l`, `right` | fold / unfold (`h` on a folded heading goes to its parent) |
| `g g` / `shift+g` | the first / last heading |
| `/` | filter the headings, keeping their parents |
| `r` | rename the heading, fixing every link to it after a preview |
| `q` | close the outline |
| `esc` | back to the note (the outline stays open) |

### Inside the footnotes

The footnotes view has the outline's keys, and four of its own.

| Keys | What |
| --- | --- |
| `j` / `k`, `down` / `up` | select the next / previous footnote or reference |
| `enter` | go to the footnote's text, or to that reference |
| `h`, `left` / `l`, `right` | hide / show a footnote's references |
| `g g` / `shift+g` | the first / last row |
| `/` | filter by label and text |
| `a` | add a footnote at the note's cursor (as the view's `+` button does) |
| `e` | edit the selected footnote's text |
| `r` | rename its label |
| `d` | delete it and its references, after asking |
| `q` | close the footnotes |
| `esc` | back to the note |

### Inside Info

| Keys | What |
| --- | --- |
| `j` / `k`, `down` / `up` | select the next / previous row |
| `enter` | open what the row names (a property's line, a tag's notes, the links), or copy its value |
| `y` | copy the row's value |
| `h`, `left` / `l`, `right` | fold / unfold a section |
| `g g` / `shift+g` | the first / last row |
| `/` | filter the rows by name and value |
| `x` | export the note; the Export row offers the same formats, and `y` copies its last output path |
| `e` | edit the note's properties in a floating editor |
| `q` | close Info |
| `esc` | back to the note |

The properties editor floats over the windows with the note's front matter. Open it with `e` here, or with
`ctrl+k p`, typing at its top. Every editing key works in it.

- `esc` stops typing; then `esc`, `q` or `:q` close it and write back what changed.
- `ctrl+s` or `:w` write it back and keep it open.

<a id="find-space-f"></a>

## Find and go: `ctrl+f`

`ctrl+f` opens the find-and-go which-key panel: finding, going to a place, links, history, and files and folders, on
plain keys. Its list shows the keys of the level you're in, and the status line's chip says `FIND`.

- **It stays open** after each key: `ctrl+f n n n` goes three matches on. The list shrinks to the chip after the first
  key, and `?` shows it again. `esc` leaves, back to READ or EDIT, whichever you opened it from. A key that opens a
  list, a prompt or a box leaves it too, and so does a copy. Other keys flash a line saying the which-key panel is open.
- **Its next keys.** `space`, `g` and `v` stay where they are after a key: `ctrl+f g h h` goes two headings down, and
  a list one of them opens comes back to them after its pick. `k` and `p` go back to the top after one. `backspace`
  goes up a level, and a key a level doesn't have does what it does a level up: in `ctrl+f g`, `n` goes to the next
  match.
- **A count** before a key repeats it, `ctrl+f 3 n`, or gives it its number: `ctrl+f 42 l` goes to line 42, asking
  nothing. The chip shows the digits as you type them.
- **Which window.** With the explorer or another side panel focused, the which-key panel acts on the note's window,
  and the focus goes there. A peek or a hover closes first. The explorer's own keys act on its selection
  ([Inside the explorer](#inside-the-explorer)).

| What | Keys | Also |
| --- | --- | --- |
| find in this note, in the window's find row | `ctrl+f f` | `/` |
| the next / previous match | `ctrl+f n` / `ctrl+f shift+n` | `n` / `shift+n`, `f3` / `shift+f3` |
| find in all files: every note, and every file the explorer lists | `ctrl+f shift+f` | `ctrl+shift+f` |
| find and replace in this note | `ctrl+f r` | `ctrl+r` |
| replace in all files, after a preview | `ctrl+f shift+r` | `ctrl+shift+h` |
| substitute: the command line, `s/` typed | `ctrl+f shift+s` | |
| search: notes ranked by your words as you type | `ctrl+f s` | |
| the whole word under the cursor, forward / back | `ctrl+f w` / `ctrl+f shift+w` | `*` / `#` |
| find inside the selection | `ctrl+f i` | |
| a heading of this note | `ctrl+f h` | `ctrl+shift+o` |
| a line by its number | `ctrl+f l` | `ctrl+g` |
| a file by its name: the quick switcher | `ctrl+f o` | `ctrl+p` |
| a word or a link on screen, by its label | `ctrl+f j` | `s`, `g w` |
| back / forward to where you were ([History](#history)) | `ctrl+f b` / `ctrl+f shift+b` | |
| the tags here, then a tag's notes | `ctrl+f t` | |
| the document types here, then a type's notes in order | `ctrl+f d` | |

Its next keys follow: reading, `ctrl+f space`; go to, `ctrl+f g`; history, `ctrl+f v`; links, `ctrl+f k`; files and
paths, `ctrl+f p`.

`n` goes to the match after the cursor, wherever the cursor has moved. `shift+n` goes to the one before. Both wrap
around the note's ends. There is no backward search key, since `?` is help. Find with `/`, then press `shift+n`.

`ctrl+f i` finds inside what you selected, and lets the selection go: the matches outside it are left out, and the
first match inside it is the first you go to.

`*` and `#` find the word only where it stands whole. `:noh` clears the highlights. The command palette, `:`, is
[the app's](#the-app). [Finding things](finding.md) explains each of these.

### Reading: `ctrl+f space`

Reading with one hand on plain keys, in either view. It stays open: `ctrl+f space space space` goes two pages down. In
it, its own `j`, `k` and `g` come before the top level's; `backspace` reaches those.

| What | Keys | Also |
| --- | --- | --- |
| a page down / up | `ctrl+f space space` / `ctrl+f space shift+space` | `pagedown` / `pageup` |
| half a page down / up | `ctrl+f space d` / `ctrl+f space u` | `ctrl+d` / `ctrl+u` |
| a row down / up | `ctrl+f space j` / `ctrl+f space k` | `down` / `up` |
| the note's top / bottom | `ctrl+f space g` / `ctrl+f space shift+g` | `ctrl+home` / `ctrl+end` |
| the cursor to the window's top row | `ctrl+f space shift+h` | `shift+h` |
| the cursor to the window's middle row | `ctrl+f space shift+m` | `shift+m` |
| the cursor to the window's bottom row | `ctrl+f space shift+l` | `shift+l` |
| the cursor's line to the window's middle, then its top, then its bottom | `ctrl+f space z` | `z z`, `z t`, `z b` |

### Go to: `ctrl+f g`

It stays open: `ctrl+f g e e` goes two problems on.

| What | Keys | Also |
| --- | --- | --- |
| its definition (in a note, follow the link) | `ctrl+f g d` | `g d`, `f12` |
| where its type is defined | `ctrl+f g y` | `g y` |
| what implements it, to pick from | `ctrl+f g i` | `g shift+i` |
| where it's used, to pick from (in a note, its backlinks) | `ctrl+f g u` | `g r`, `shift+f12` |
| the next / previous function | `ctrl+f g m` / `ctrl+f g shift+m` | `] f` / `[ f` |
| the next / previous argument | `ctrl+f g a` / `ctrl+f g shift+a` | `] a` / `[ a` |
| the next / previous block | `ctrl+f g o` / `ctrl+f g shift+o` | `] o` / `[ o` |
| the next / previous heading | `ctrl+f g h` / `ctrl+f g shift+h` | `] ]` / `[ [` |
| the next / previous note of this document type | `ctrl+f g t` / `ctrl+f g shift+t` | `] t` / `[ t` |
| the next / previous misspelt word | `ctrl+f g s` / `ctrl+f g shift+s` | `] s` / `[ s` |
| the next / previous problem | `ctrl+f g e` / `ctrl+f g shift+e` | `f8` / `shift+f8` |
| the next / previous git change | `ctrl+f g g` / `ctrl+f g shift+g` | `] c` / `[ c` |
| the next / previous link | `ctrl+f g k` / `ctrl+f g shift+k` | `] l` / `[ l` |
| the headings the cursor is under, as a dropdown | `ctrl+f g p` | |

### History: `ctrl+f v`

It stays open: `ctrl+f v c c` goes two changes back.

| What | Keys | Also |
| --- | --- | --- |
| every place visited, in the left panel ([Inside the history](#inside-the-history)) | `ctrl+f v v` | |
| an older / newer change to the note (vim's change list) | `ctrl+f v c` / `ctrl+f v shift+c` | `g ;` / `g ,` |
| the last list of places again, as you left it | `ctrl+f v '` | |

### Links: `ctrl+f k`

After a key, the which-key panel is back at its top.

| What | Keys | Also |
| --- | --- | --- |
| follow the link under the cursor, or else the row's first | `ctrl+f k f` | `enter`, `g f`, `g x` |
| follow it into a new tab | `ctrl+f k t` | |
| follow it into the split | `ctrl+f k s` | `ctrl+w f` |
| follow it into its vault at once, no peek | `ctrl+f k g` | |
| the links from this note, as a list | `ctrl+f k l` | |
| backlinks: the notes that link here | `ctrl+f k b` | |
| write a link to a note you pick, as this folder writes links | `ctrl+f k i` | |
| copy where it points | `ctrl+f k y` | `y l` |
| relink: point this note's links that a move broke to where the files are now | `ctrl+f k r` | |
| this note's links written as plain paths | `ctrl+f k c` | |
| a link's address shown after its text, or not | `ctrl+f k u` | |

### Files and paths: `ctrl+f p`

The file you are reading, a note or not. After a key, the which-key panel is back at its top.

| What | Keys |
| --- | --- |
| a file by its path, anywhere: its folders and files completed as you type | `ctrl+f p e` |
| edit the note in your editor, at the cursor's line, in this terminal | `ctrl+f p shift+e` |
| a new note beside this one, asking its name (`projects/idea` makes the folder too) | `ctrl+f p n` |
| rename or move the file by its path, or into a folder, fixing links after a preview | `ctrl+f p r` |
| move the file to a folder picked from a tree | `ctrl+f p m` |
| a copy of the file beside it (`name-copy`), opened | `ctrl+f p shift+y` |
| delete the file to slipbox's trash, after asking | `ctrl+f p d` |
| restore what was deleted last | `ctrl+f p u` |
| slipbox's trash: what was deleted here (`enter` restores it, and its last row empties it) | `ctrl+f p t` |
| undo the last rename, move, relink or replace in all files, after a preview | `ctrl+f p shift+u` |
| copy / cut the file, for `ctrl+f p f p` to paste | `ctrl+f p y` / `ctrl+f p x` |
| Info, in the right panel: opens it, focuses it, closes it | `ctrl+f p i` |
| the file shown and selected in the explorer | `ctrl+f p v` |
| the named folders this machine knows (`enter` goes into one) | `ctrl+f p shift+v` |
| read the file from disk again (with unsaved changes, it asks first) | `ctrl+f p shift+r` |
| read it again, your unsaved changes dropped (one `u` away) | `ctrl+f p z` |
| save over a file changed on disk | `ctrl+f p o` |
| for a note changed both here and on disk, load theirs, keep yours, diff, or merge | `ctrl+f p c` |
| send the file to your editor running elsewhere (a running nvim, by default) | `ctrl+f p s` |
| choose the running nvim `ctrl+f p s` sends to | `ctrl+f p shift+s` |
| export the note as Word, PDF, a web page, an e-book or Markdown, then pick where | `ctrl+f p w` |
| export notes, picked in order, as one document | `ctrl+f p shift+w` |
| folders: the next keys | `ctrl+f p f` |

<a id="folders-space-d"></a>

`ctrl+f p f` acts on this note's folder:

| What | Keys |
| --- | --- |
| a new folder, asking its name | `ctrl+f p f n` |
| rename the folder in place, fixing links into it after a preview | `ctrl+f p f r` |
| move the folder to a folder picked from a tree | `ctrl+f p f m` |
| delete the folder, and all in it, to slipbox's trash, after asking | `ctrl+f p f d` |
| copy / cut the folder, to paste | `ctrl+f p f y` / `ctrl+f p f x` |
| paste into the folder what was copied (a copy) or cut (moved, links fixed) | `ctrl+f p f p` |

### The find row

| Keys | What |
| --- | --- |
| `enter` | keep the search and its highlights (an empty search clears them) |
| `esc` | cancel, back to the search before it and the cursor where it was |
| `alt+r` / `alt+w` | regular expression / whole words, on or off (also the row's `.*` and `ab` buttons) |
| `alt+h` | the replace row, open or closed (its `⇄` button) |
| `tab`, `ctrl+h` / `shift+tab` | into the replace row / back to the find row |
| `backspace` / `ctrl+w`, `ctrl+backspace` / `ctrl+u` | delete a character / a word / everything typed |

In the replace row:

| Keys | What |
| --- | --- |
| `enter` | replace this match |
| `alt+enter`, `alt+a` | replace them all, in one undo step |
| `ctrl+n`, `down` / `ctrl+p`, `up` | the next / previous match |
| `esc` | close the rows (the search stays) |

`alt+r` and `alt+w` also work in the question that find in every note asks.

## Editing

A window is in one of two modes:

- READ, where every file opens: keys are commands, and nothing types
- EDIT, where keys type: SOURCE view's, or the lens, which shows the block at the cursor as Markdown and the rest
  rendered

[Editing](editing.md) explains both.

A key that starts typing works from the rendered note too: the lens opens, typing at once. With
`editor.edit_in = "source"`, the window switches to SOURCE view instead.

### Modes, undo and saving

| What | Keys |
| --- | --- |
| this window's note as Markdown, or rendered again, keeping READ or EDIT | `ctrl+k k`, `ctrl+k` twice |
| the lens, at the cursor, typing (`esc` closes it) | `space n l` |
| this window rendered, in the lens or as written | the header's `Render`, `Lens`, `Source` |
| type before / after the cursor | `i` / `a` |
| type at the line's first character that isn't a space / at its end | `shift+i` / `shift+a` |
| type on a new line below (a list goes on) / above | `o` / `shift+o` |
| type where you last stopped typing | `g i` |
| stop typing: READ, in the same view | `esc` |
| move the line, or the selected lines, up / down | the palette's **Move line up** / **Move line down** |
| tick or untick the task at the cursor | `ctrl+k t` |
| undo (all you typed in one go is one step) | `u` in READ, `ctrl+z` |
| redo | `ctrl+y`, `shift+u` in READ |
| save | `ctrl+s`, `space f w` |
| save every changed file | `ctrl+shift+s`, `space f shift+w` |
| for a note changed both here and on disk, load theirs, keep yours, diff, or merge | `ctrl+f p c` |

The `:` commands for saving and quitting (`:w`, `:wq`, `:q!` and the rest) are in [The `:` prompt](#the--prompt).

The palette has the editing that has no key. Run from READ, each starts typing at the cursor first:

- **Join lines**, **Toggle case**
- **Reflow paragraphs**, **Unwrap paragraphs** ([Reflowing](editing.md#reflowing-paragraphs))
- **Delete the surrounding marks**, **Change the surrounding marks** ([Surrounding text](editing.md#surrounding-text))
- **Grow the lens**, **Shrink the lens**, **Lens to its own size**

<a id="normal-mode-in-source"></a>

### Text objects

A text object follows `i` (inside) or `a` (around), in visual mode: `v i w`, `v i "`, `v a p`. A count before it takes
the one around: `v 2 a h`. The select which-key panel has them too, as `ctrl+l i` and `ctrl+l o`
([Inside and around](#inside-and-around-ctrll-i-ctrll-o)).

| Text object | Key after `i` or `a` |
| --- | --- |
| a word / a word with its punctuation | `w` / `shift+w` |
| text in quotes, on the line | `"`, `'`, `` ` `` |
| text in brackets, nested, across lines | `(`, `)` or `b`; `[` or `]`; `{`, `}` or `shift+b`; `<` or `>` |
| a paragraph | `p` |
| a function, by the code's language (in a note, in a fenced block) | `f` |
| a class, or a type | `c` |
| an argument; around, with its comma | `a` |
| a block; in a note, a fenced block | `o` |
| in a note, a section: its heading and what's under it, up to the next heading of its level | `h` |
| in a note, a list item; inside, its text without its marker or task box | `l` |
| in a note, a link; inside, its text | `k` |

[Editing](editing.md) lists where these differ from vim.

<a id="visual-mode-in-source"></a>

### Visual mode

Visual mode has these keys of its own, besides `o`, `y` and `esc` ([Selecting](#selecting)). In your configuration,
they are under [`[keys.visual]`](configuration.md). Nothing in visual mode changes the text: to change a selection,
type.

| What | Keys |
| --- | --- |
| select a text object (`v i w`, `v i (`) | `i` or `a`, then the object |
| grow the selection to the next thing around it, by the text's structure / back a step | `alt+o` / `alt+i` |
| filter its lines through a shell command (types `:'<,'>!`) | `!` |

A count works here too: `v 2 j`.

`:` on a selection types `'<,'>` for you. It stands for the selection's lines.

### Typing

While you type, the status chip reads `EDIT`. Keys are text, except these:

| Keys | What |
| --- | --- |
| `esc`, `ctrl+[` | close a list, or let a selection go; else stop typing |
| `enter` | a new line, indented as this one (a list goes on, and an empty item ends it) |
| `ctrl+enter` / `ctrl+shift+enter` | a new line below / above, wherever the cursor is on this one |
| `backspace`, `ctrl+h` / `delete` | delete the character before / after the cursor |
| `alt+backspace` / `alt+delete` | delete the word before / after the cursor |
| `ctrl+u`, `ctrl+backspace` | delete what you typed on the line, then the rest before the cursor |
| `ctrl+d`, `ctrl+delete` | delete to the line's end (at its end, join the next line) |
| `tab`, `ctrl+]` / `shift+tab` | indent / outdent the line, or the selected lines, a level |
| `ctrl+/` | comment or uncomment the line, or the selected lines |
| `ctrl+c` / `ctrl+x` | copy / cut the line, when nothing is selected |
| `ctrl+v` | paste the clipboard; a line copied or cut whole goes in above the cursor's line |
| `ctrl+l` | the select which-key panel: `ctrl+l l` selects the line, again the next one too ([Select](#select-ctrll)) |
| `cmd+a`, and `ctrl+a` on a PC's keyboard | select everything, the cursor at the end |
| `alt+o` / `alt+i` | grow the selection by the text's structure / back a step |
| `ctrl+z` / `ctrl+y` | undo / redo, and go on typing |
| `left`, `right`, `up`, `down` | move |
| `pageup` / `pagedown` | a page up / down, the view with it (in the lens, as far as its edge) |
| `alt+pageup` / `alt+pagedown` | half a page up / down |
| `end`, `ctrl+left` / `ctrl+right`, `cmd+left` / `cmd+right` | the line's start / end |
| `home` | the line's first character that isn't a space; again, its start |
| `ctrl+a` / `ctrl+e` | the same, as a Mac terminal sends `cmd+left` / `cmd+right`; a PC's `ctrl+a` selects all |
| `ctrl+up` / `ctrl+down`, `cmd+up` / `cmd+down`, `ctrl+home` / `ctrl+end` | the note's start / end |
| `alt+left` / `alt+right`, `alt+b` / `alt+f` | a word back / forward |
| `alt+up` / `alt+down` | the previous / next paragraph |
| `ctrl+\`, `ctrl+shift+\` | the match of the bracket just after the cursor, or else of the one just before it |
| `shift` with any of the moves above (`shift+left`, `alt+shift+right`, `shift+end`…) | select |
| typing, `enter`, a paste | with a selection, replace it |
| `backspace`, `delete` (and the other deleting keys) / `ctrl+x` | with a selection, delete it / cut it |
| `left` / `right` | with a selection, go to its start / end |
| `ctrl+n`, `alt+/` | complete ([Completion and snippets](#completion-and-snippets)) |
| `ctrl+f` / `ctrl+r` | the find-and-go panel (`ctrl+f f` finds) / find and replace |
| `f3` / `shift+f3` | the next / previous match |
| `ctrl+s` / `ctrl+shift+s` | save / save every changed file |

Any other key with `ctrl`, `alt` or `cmd`, and the `f` keys, does what it does while you read, and you type on:
`ctrl+w h` goes to the window on the left, `ctrl+p` opens the switcher, `ctrl+k k` switches the view, `f12` goes to
a definition. Typing stops only when the key takes you to another window.

With [`editor.auto_pairs`](configuration.md) on:

- a bracket or a quote types its closing half too
- a closing one typed where it already is steps over it
- `backspace` between an empty pair deletes both
- a bracket, a quote or a backtick typed over a selection goes around it, and so do `*` and `~` in a Markdown note
  outside its code; the selection stays on the text inside

### Completion and snippets

Completion shows under the cursor as you type. It offers:

- in a code file, its language server's completions
- in a note, a link's target after `](` or `[[`
- the open files' words, after `ctrl+n` or `alt+/` where nothing else would show

`ctrl+n` and `alt+/` show the list when it hasn't shown by itself: in a link's target, the files to link to; in a code
file, its language server's completions, or the open files' words when it has none or hasn't answered within a
second.

While it shows, these keys are its own:

| Keys | What |
| --- | --- |
| `down`, `ctrl+n`, `alt+/` / `up` | the next / previous item (`ctrl+n` and `alt+/` go round to the first) |
| `tab`, `enter` | put the chosen one in |
| `ctrl+e` | close it, and keep typing |
| `esc` | close it, and stop typing |

After you put in a snippet completion, `tab` and `shift+tab` go to its next and previous place to fill in.

### Spelling

With spelling on (`ctrl+k s o`), these keys work, and [`ctrl+k s`](#spelling-ctrlk-s) has them too:

| What | Keys |
| --- | --- |
| the next / previous misspelt word | `] s` / `[ s` |
| suggestions for the word under the cursor (`enter` puts one in its place) | `z =` |
| add the word to your own words, so it isn't marked in any note again | `z g` |

### Your shell

`:!cmd` runs `cmd` in your shell, in the vault's top folder, and shows what it prints in a window. In the command,
`%` is the file's path.

`:%!sort`, `:.!cmd`, `:3,7!cmd` and `:'<,'>!cmd` put the lines through it, in one undo step. `!` in visual mode types
`:'<,'>!`.

"Stop the running command", from the palette, ends one still running. [Editing](editing.md) explains these.

## Content: `ctrl+k`

`ctrl+k` opens the content which-key panel: what acts on the thing at the cursor, or on the whole file, in notes and
code alike. The status line's chip says `CONTENT`.

- **Most keys leave it.** Those that open a box, a list or a prompt leave, and so do those after which you'll move or
  type: switching the view, ticking a task, folding, formatting, a copy. `esc` leaves, doing nothing.
- **Problems, spelling and the picture stay open** after each key: `ctrl+k e e e` goes to the problem after next. A
  list or a window opened from one comes back to it when it closes: `ctrl+k e e a`, a fix picked, and `e` is open
  again.
- **A count** before a step repeats it: `ctrl+k 2 s s` goes to the misspelt word after next. Other keys ignore one.
- **In SOURCE view**, folding, the code cells' keys and the picture's switch to the rendered view first. In the lens
  they act on what it shows.
- **With several cursors**, its keys act at the first, and the others go.

| What | Keys | Also |
| --- | --- | --- |
| the note as Markdown, or rendered, keeping the mode, the cursor and the selection | `ctrl+k k` | `ctrl+k` again |
| tick or untick the task at the cursor | `ctrl+k t` | a click on its box |
| rename what's at the cursor: in a note, the heading it's in, after saving; in code, the symbol | `ctrl+k r` | `f2` |
| fold or unfold here: a code cell, its imports, HTML details, a diff's unchanged lines | `ctrl+k f` | `z a`, a cell |
| what's under the cursor, in a floating window | `ctrl+k h` | `shift+k` |
| code actions: the servers' fixes for the cursor's line, to pick from | `ctrl+k a` | `ctrl+.`, `alt+.` |
| format the file as its server does, in one undo step | `ctrl+k shift+f` | `alt+shift+f` |
| a link to a note or file, picked from a list, at the cursor | `ctrl+k i` | `ctrl+f k i` |
| add a footnote after the word at the cursor, asking its text | `ctrl+k n` | |
| edit the note's properties (its front matter) in a floating editor | `ctrl+k p` | |

Folding goes by the file's lines, so the cursor can be anywhere in what folds, and the innermost thing folds when they
nest. When what the cursor was on folds away, it goes to the header. Opened or closed HTML details stay so as you edit.

### Problems: `ctrl+k e`

| What | Keys | Also |
| --- | --- | --- |
| the next / previous problem, round the ends | `ctrl+k e e` / `ctrl+k e shift+e` | `f8` / `shift+f8`, `] d` / `[ d` |
| the problems at the cursor, in full, in a floating window | `ctrl+k e d` | |
| copy the problem at the cursor, then leave | `ctrl+k e y` | `ctrl+l y e` |
| add the problems at the cursor to the scratch | `ctrl+k e s` | |

### Spelling: `ctrl+k s`

| What | Keys | Also |
| --- | --- | --- |
| the next / previous misspelt word | `ctrl+k s s` / `ctrl+k s shift+s` | `] s` / `[ s` |
| suggestions for the word under the cursor (`enter` puts one in its place) | `ctrl+k s c` | `z =` |
| add the word to your own words, so it isn't marked in any note again | `ctrl+k s a` | `z g` |
| spelling on or off | `ctrl+k s o` | |

<a id="code-cells-space-k"></a>

### Code cells: `ctrl+k c`

The code view draws a code file as a notebook ([Code](code.md)). Each definition is a cell, with buttons on its header.
Each key acts on the cell at the cursor. `c b` goes back to the panel's top, still open; the others leave it.

| What | Keys | Button |
| --- | --- | --- |
| fold the cell to its header, or unfold it | `ctrl+k f`, `z a` | `▾` / `▸` |
| edit the cell, in the lens on its lines | the palette's **Edit the cell** | `✎` |
| copy the cell's lines, as the file has them | `ctrl+k c y`, `ctrl+l y c` | `⧉` |
| where the cell's definition is used, from its language server | `ctrl+k c u` | `⇢` |
| the cell's problems, in the Problems panel on the first | `ctrl+k c p` | `⚠` and a count |
| add the cell to the scratch, with its path and lines | `ctrl+k c s` | `◎` |
| fold the cells with no change against what's staged, open the others; again, open them all | `ctrl+k c d` | |
| the cells in boxes, or on tinted bands | `ctrl+k c b` | |

### The picture: `ctrl+k v`

Each key acts on the picture whose rows hold the cursor.

| What | Keys | Also |
| --- | --- | --- |
| its own size, or fitted to the window | `ctrl+k v s` | |
| at its own size, scroll it left / right | `ctrl+k v left` / `ctrl+k v right` | |
| copy its path / its caption / the image, then leave | `ctrl+k v p` / `ctrl+k v c` / `ctrl+k v i` | `ctrl+l y v` |

## UI: `space u`

| Keys | What |
| --- | --- |
| `space u u` | every UI setting with its value, to change one (window header, breadcrumb, code blocks: no key) |
| `space u t` | pick a theme, previewed as you move (`esc` puts it back) |
| `space u g` | pick the glyphs: nerd, unicode, ascii or auto, previewed |
| `space u shift+w` | readable width: the text in a centred column, [`ui.readable_max`](configuration.md) wide (100) |
| `space u z` | zen: no bars, panels, tabs or window headers, and readable width on |
| `space u l` | the cursor's row highlighted, or not |
| `space u n` | line numbers on the left |
| `space u w`, `alt+z` | wrap long lines, on at first (when off, a wide note scrolls sideways) |
| `space u m` | the mouse on or off (when off, the terminal selects text as it does elsewhere) |
| `space u d` | the problems bar beside the text, on or off |
| `space u shift+d` | problems marked in the text: off, errors, warnings, all, in turn |

A change applies at once, and is remembered for the folder ([The screen](screen.md#ui-settings)). Spelling and the
code view's cells are switched in `ctrl+k`: `ctrl+k s o` and `ctrl+k c b`.

Your configuration sets where each setting starts. Once you change that setting in the file, the file wins again.

## Scratch: `space s`

The scratch is a note slipbox keeps for collecting references to hand to an agent. [Editing](editing.md) explains it.

| Keys | What |
| --- | --- |
| `space s s` | open the scratch, floating or on the right as `capture.open_in` says (it updates as agents add) |
| `space s r` | open the scratch in the window on the right |
| `space s a` | add the selection with its `path:line-line`, or the cursor's row with its `path:line`, and show it |
| `ctrl+l y s` | copy the whole scratch |
| `ctrl+l y shift+s` | in the scratch: copy the entry under the cursor |
| `space s x` | in the scratch: delete the entry under the cursor, with its rule (`u` brings it back) |
| `ctrl+l y a` | copy the note's context for an agent: it, what it links to, what links to it |
| `space s d` | clear the scratch, after asking |

## Git: `space g`

| Keys | What |
| --- | --- |
| `space g g` | the git panel: opens it, focuses it, closes it, in turn |
| `space g s` | stage the change at the cursor; off a change, the whole file |
| `space g u` | unstage this file |
| `space g d` | undo the change at the cursor, after asking: its lines as staged, one undo step |
| `space g enter` | preview the change at the cursor, against what's staged |
| `space g l` | this branch's commits since its base, as `:log` lists them |
| `space g w` | open the web link to the cursor's line, or the selection's, on GitHub or GitLab; `ctrl+l y w` copies |
| `] c` / `[ c` | the next / previous line changed against what's staged, as the gutter marks them |

The rest of git is the panel's, and the palette's: `:changes`, `:diff`, `:log`, `:worktrees`, `:merge-review`, and
the commands titled Branches, Who changed this line and This file's history. A click on a change's sign in the gutter
shows the change, with Revert and Stage. [Git](git.md) explains each of these.

### Inside a diff

A diff opens in a floating window ([How a diff is drawn](git.md#how-a-diff-is-drawn)).

| Keys | What |
| --- | --- |
| `tab` | a note's diff: switch between its blocks before and after and its lines |
| `enter` | on a fold, show the lines it holds; on a line, go to it in the file |
| `$` / `0` | to a long line's end or start, the rows scrolling sideways (both sides of a diff side by side) |
| `esc`, `q` | close it, back to the panel, the list or the question it came from |

### Inside the git panel

Its keys act on the row selected. The panel's footer says the ones that do something there, and a button under the
pointer says its own. `[keys.git]` changes them ([Configuration](configuration.md)).

| Keys | What |
| --- | --- |
| `j` / `k`, `down` / `up` | select the next / previous row |
| `enter` | a file's diff, or a change's; fold or unfold a section; open up a branch or a repository in place |
| `o` | open the file at its change; go into a branch's worktree, or a repository |
| `l`, `right` / `h`, `left` | open up a file into its changes, a branch, a repository / fold it again |
| `s` | stage the file, or the one change (a conflict's file is marked resolved); on a heading, every file under it |
| `u` | unstage it; on Staged's heading, everything |
| `d` | discard what isn't staged, after asking (an untracked file goes to slipbox's trash); remove a worktree |
| `a` / `shift+u` | stage / unstage everything |
| `i` | type the commit's message in the panel's message box |
| `c` | commit what's staged, with the box's message, or one written in a floating editor |
| `shift+c` | amend the last commit with what's staged |
| `v` | review the changes not staged, one at a time (`:review`) |
| `x` | the merge screen, on the file in conflict selected (`:resolve`) |
| `shift+r` | rebase onto the base; while a merge or a rebase is under way, continue, skip or abort it (`:rebase`) |
| `f` | fetch from the remote, in the background (`:fetch`) |
| `p` | pull the upstream's new commits, unsaved notes saved or kept first; where both sides moved, it asks (`:pull`) |
| `shift+p` | push the branch to its upstream; with none, asks to push it to `origin` and track it (`:push`) |
| `z` | the stashes: stash your changes with a message, or pop, apply or drop a stash (`:stash`) |
| `n` | a new branch: its name, where it starts, and where it goes, in a new worktree by default |
| `m` | merge the branch selected into its base, the links it would break shown first |
| `.` | the row's menu, as a right click opens it |
| `g g` / `shift+g` | the first / last row |
| `/` | filter the files, branches and repositories by name |
| `q` | close the git panel |
| `esc` | back to the note (with a filter kept, it clears it first) |

In the message box, `ctrl+enter` commits, `enter` takes the message to the floating editor, and `esc` leaves the box,
keeping what's typed. In the floating editor, every editing key works: `ctrl+s` (or `:w`) commits, and `esc` (or `q`)
leaves it, committing nothing.

### Inside a review

`v` in the git panel walks the changes not staged, one at a time ([Reviewing a change](git.md#reviewing-a-change)).

| Keys | What |
| --- | --- |
| `y` | keep the change: stage it |
| `x` | revert it: its lines as staged again, the file saved |
| `c` | a note for the agent: the change, its file and lines, into the scratch |
| `n` / `p` | the next / previous change |
| `enter` | end the review, and go to the change in its file |
| `esc` | end the review: what you kept, reverted and noted, said |

### Inside the merge screen

`x` on a file in conflict settles its conflicts one at a time ([The merge screen](git.md#the-merge-screen)).

| Keys | What |
| --- | --- |
| `o` / `t` | take yours / theirs |
| `b` / `shift+b` | take both, yours first / theirs first |
| `e` | the result in the file, typing at this conflict (the lens, or SOURCE view), to settle by hand |
| `a` | the conflict, its base and the lines around it, into the scratch for the agent |
| `n` / `p` | the next / previous conflict |
| `w` | save the file, once every conflict is settled (`ctrl+s` and `:w` too) |
| `s` | stage the saved file, marking it resolved; the next file in conflict opens |
| `esc` | close it, what's settled kept |

<a id="note-folder-app"></a>

## Note, file, folder, app

### The note: `space n`

`space n l` opens the lens ([Modes, undo and saving](#modes-undo-and-saving)), and `space n f` the footnotes
([Outline and the right panel](#outline-and-the-right-panel)). What acts on a note's content, its view, its tasks,
renaming its heading, its footnotes and its properties, is in [`ctrl+k`](#content-ctrlk). Exporting it and handing it
to your editor are `ctrl+f p w` and `ctrl+f p shift+e` ([Files and paths](#files-and-paths-ctrlf-p)).

### The file: `space f`

Any file, a note or not: the file you are reading. Everything else a file has is the find-and-go panel's
`ctrl+f p` ([Files and paths](#files-and-paths-ctrlf-p)).

| Keys | What |
| --- | --- |
| `space f q` | this file's problems, in the Problems panel |

Saving (`space f w`, `space f shift+w`) is in [Modes, undo and saving](#modes-undo-and-saving).

With the explorer focused, its own keys rename, move, delete, copy and cut its selected file or folder, and make a
note or a folder in its selected folder ([Inside the explorer](#inside-the-explorer)).

### Vaults and named folders: `space v`

A vault is the folder slipbox works in. [Vaults, home and Elsewhere](vaults.md) explains vaults and their names.
Going into another one is `ctrl+f p shift+v`, and the trash `ctrl+f p t`.

| Keys | What |
| --- | --- |
| `space v shift+v` | which copy a named folder's links open, when you have two |
| `space v n` | name this vault (or the selected one) as pointers name it, after a preview |
| `space v m` | in Elsewhere, give the folder opened a `.slipbox/`; in a vault or home, make the selected one a vault |
| `space v shift+m` | make a nested vault part of the vault holding it |
| `space v p` | the Problems panel's All tab: this vault's broken links, lint, conflicts |
| `space v r` | reindex the vault |
| `space v l` | the symlinks you've answered, followed or not: `enter` forgets one, and opening it asks again |
| `space v i` | about this folder: its vault, name and copies, notes, what's skipped, the watcher |
| `space v c` | read the configuration again (saving it does that too) |

### The app

| Keys | What |
| --- | --- |
| `:`, `ctrl+shift+p`, `f1` | the command palette: every command by name, and a command line ([below](#the--prompt)) |
| `?`, `space ?` | help: every key, by group, searchable (`enter` runs a command) |
| `space m` | the messages slipbox has shown |
| `space r` | report a problem: the bug form, its facts filled in, sent only as you say ([below](#inside-a-report)) |
| `space q q`, `ctrl+q` | quit (refused while a note is unsaved, which it names) |

### Inside a report

`space r` (or `:report`) opens a report in the floating window, typing on its title's line. It's text like any, every
editing key there; what's in it is what leaves. Nothing leaves until you choose how
([Reporting a problem](troubleshooting.md#reporting-a-problem)).

| Keys | What |
| --- | --- |
| `ctrl+s`, `:w` | how to send it, as this machine can: the keys below |
| `o` | in that menu, open the bug form in your browser, filled in (not over SSH, nor without a display) |
| `a` / `c` | copy the bug form's address, filled in / copy the report, as Markdown |
| `v` | copy What slipbox sees, when it doesn't fit in the address |
| `g` | post it with `gh`, after a yes naming the repository, the title and the account |
| `s` / `w` | add the screen as text / where you were (the file, the line and its text), in full |
| `u` | take out what was just added, as any edit |
| `esc`, `q` | leave it, kept as it is until slipbox quits (`esc` twice while typing) |

### Problems where they are

With the cursor on a problem, the status line says what's wrong
([Going from one problem to the next](code.md#going-from-one-problem-to-the-next)).

| Keys | What |
| --- | --- |
| `] d` / `[ d`, `f8` / `shift+f8` | the file's next / previous problem, round from the last to the first |
| `ctrl+k e d` | the problems at the cursor, in full, in a floating window |
| `y` | in that window, copy them, a line each: the place, the severity, the message and what found it |
| `s` | in that window, add each to the scratch, its place and its message |
| `esc`, `q` | close the window |

### Inside Problems

The Problems panel lies across the bottom, in two tabs: This file (`space f q`) and All (`space v p`).

| Keys | What |
| --- | --- |
| `j` / `k`, `down` / `up` | select the next / previous problem (in This file, the note shows it) |
| `enter`, `l`, `right` | go there (from All, in a tab of its own, or the tab showing it) |
| `o` / `s` | in All, open it in this window / in the split |
| `x` | in All, on a merge's conflict: the merge screen on its file |
| `h`, `left` | in All, fold the section, or go to its heading |
| `tab`, `shift+tab` | the other tab |
| `g g` / `shift+g` | the first / last row |
| `/` | filter the tab's problems |
| `a` | show all lint findings, including hidden and ignored rules; press again to restore filtering |
| `q` | close the panel |
| `esc` | back to the note |

On a section's heading in All, `enter`, `o` and `s` fold or unfold it.

### Work and version

| Keys | What |
| --- | --- |
| `space b` | background work, live controls and recent outcomes |
| `space a` | About slipbox: full version, channel and upgrade information |

## The `:` prompt

`:` opens the palette, which is also a command line. You can:

- type part of a command's name, and pick it from the list
- type one of these commands exactly, and it wins over the matches

Where a command takes an argument, type a space after it to list what it can be: notes, themes, glyph sets, formats,
tags, types.

Your configuration's [`[aliases]`](configuration.md) adds more commands, or renames these.

| Command | What it does |
| --- | --- |
| `:42` | go to line 42 |
| `:w`, `:write` | save the note |
| `:w!` | save over a file that changed on disk |
| `:wa`, `:wall` | save every changed note |
| `:e!` | read the note from disk again, dropping your changes (undo brings them back) |
| `:q`, `:quit` | close the window, or its tab (on the very last one, quit) |
| `:qa`, `:qall` | quit |
| `:wq`, `:x`, `:wqa`, `:xa` | save every changed note and quit |
| `:q!` | quit without saving |
| `:restart` | start slipbox again, as the newest version installed, where you are; asks first about unsaved notes |
| `:upgrade` | ask now whether a newer slipbox is out, and offer it |
| `:e <note>`, `:open <note>` | open a note by its name, or a file by its path (`~` is your home folder) |
| `:vs [note]` / `:sp [note]` | split side by side / stacked, the note in the new window |
| `:tabnew [note]` | a new tab, with this note or the one named |
| `:tabonly`, `:tabo` | close the other tabs, except the pinned ones |
| `:tabpin` | pin or unpin the tab |
| `:source` | the note as Markdown, or rendered again |
| `:lens`, `:live` | open or close the lens |
| `:new <name>` / `:mkdir <name>` | a new note / folder beside this note (with a leading `/`, from the vault's top) |
| `:rename <path>`, `:mv <path>` | rename or move the note, fixing links after a preview |
| `:delete` | delete the note to slipbox's trash, after asking |
| `:trash` | slipbox's trash (`enter` restores an item) |
| `:empty-trash` | the trash, on its last row (`enter` asks, then empties it for good) |
| `:undo-rename` | undo the last rename, move or relink, after a preview |
| `:link` | write a link to a note you pick |
| `:relink` | point this note's links that a move broke to where the files are now |
| `:convert-links [note]` | links rewritten as plain relative paths, after a preview (the note's, else every note's) |
| `:search [words]` | search, ranked as you type |
| `:tags` / `:tag <name>` | the tags here / a tag's notes |
| `:types` / `:type <name>` | the document types here / a type's notes in order |
| `:noh` | clear the find highlights |
| `:reflow [width]`, `:%reflow` | wrap the paragraph at the cursor, or every one, to the width ([Editing](editing.md)) |
| `:unwrap`, `:%unwrap` | join the paragraph at the cursor, or every one, back to one line |
| `:problems` | the Problems panel's All tab |
| `:footnotes` | show or hide the footnotes |
| `:context` | copy the note's context for an agent |
| `:export [format]` | export the note, and a format (`docx`, `pdf`, `html`, `epub`, `md`) skips the list |
| `:export-notes` | export notes as one document |
| `:changes` / `:diff` | the branch's changed files / this note's diff, against the base |
| `:log` | this branch's commits since its base: `enter` on one, its files; on a file, the commit's change to it |
| `:worktrees` / `:merge-review` | the worktrees / the links a merge would break |
| `:fetch` / `:pull` / `:push` | fetch, pull or push, as source control's `f`, `p` and `shift+p` |
| `:stash` | the stashes, as source control's `z` |
| `:review` | review the changes not staged, one at a time, as source control's `v` |
| `:resolve [file]` | the merge screen on a file in conflict: the one named, this note, or the first |
| `:rebase` | rebase onto the base, or the merge or rebase under way's choices, as source control's `shift+r` |
| `:continue` / `:skip` / `:abort` | continue the merge or rebase under way, skip the rebase's commit, or abort it |
| `:folders` | the named folders, to pick one to go into |
| `:folders-default` | which copy a named folder's links open |
| `:name [new]` | name this folder, as pointers name it |
| `:init` | give the folder opened in Elsewhere a `.slipbox/` |
| `:trust`, `:untrust` | trust this vault, so its own tools run, or stop trusting it ([Code](code.md)) |
| `:symlinks` | the symlinks you've answered, to forget an answer |
| `:theme <name>` | set the theme |
| `:glyphs <set>` | set the glyphs: `nerd`, `unicode`, `ascii` or `auto` |
| `:zen` / `:wrap` | zen mode / wrapping, on or off |
| `:hidden` | hidden files and folders in the explorer, shown or not, as its `shift+h` |
| `:messages` | the messages slipbox has shown |
| `:reload` / `:reindex` | read the note from disk again / reindex the vault |
| `:config` | read the configuration again |
| `:help` | help: every key and command |

Vim's shell commands are typed here too: `:!cmd` and `:%!cmd` ([Your shell](#your-shell)).

So are vim's substitute commands:

- `:s/old/new/` on the cursor's line
- `:%s/old/new/` on the whole note
- `:'<,'>s/old/new/` on the selection's lines

They take the flags `g`, `i` and `c`. [Finding things](finding.md) explains substitute.

With `c`, slipbox asks at each match:

| Keys | What |
| --- | --- |
| `y` | replace this match |
| `n` | skip it |
| `a` | replace this and every one after |
| `l` | replace this one, then stop |
| `q`, `esc` | stop |

## In lists and prompts

The switcher, the palette, help, pickers and menus share these keys:

| Keys | What |
| --- | --- |
| `down` / `up`, `tab` / `shift+tab`, `ctrl+n` / `ctrl+p`, `ctrl+j` / `ctrl+k` | move, wrapping around the ends |
| `pagedown` / `pageup`, `ctrl+d` / `ctrl+u` | move by 10 |
| `j` / `k` | move, in a list you can't type in (a menu) |
| `enter` | pick the selected entry |
| `esc`, `ctrl+c`, `ctrl+g` | cancel |
| `backspace` / `ctrl+w`, `ctrl+backspace` | delete a character / a word of what's typed |
| an entry's key | in a menu, pick that entry (`shift+r` and `r` differ) |
| `left` / `right` | in a tree of folders, fold / unfold |
| `ctrl+a` | in search, more folders: those linked with this one, then every vault, then this one again |
| `ctrl+t` | in a list of places, hide or show the preview (a click on `ctrl+t hide` in its bottom border too) |
| `alt+enter` | in a list of places, ask where the pick opens: `h` here, `s` in the split, `t` in a new tab |

Pasting puts the first line of the text in the list's filter or the prompt.

In a path, typed after `ctrl+f p e` or in the switcher, `tab` completes it to the selected entry, `enter` on a folder
goes into it and `ctrl+w` goes back a folder ([A file by its path](finding.md#a-file-by-its-path)).

The switcher, search, find in every note, references, backlinks and links are lists of places
([Finding things](finding.md#lists-of-places)). Where a terminal keeps `alt+enter` for itself, close the list and run
"Open the pick where…" from the palette: it asks about the last list's pick.

A prompt is one line to type, such as a new note's name. It takes:

- `enter`
- the cancel keys
- `backspace`
- `ctrl+w` and `ctrl+backspace` for a word
- `ctrl+u` to clear it

A question takes `y` or `n`. `esc` is no, and `enter` isn't an answer.

### The save window

Exporting asks where to save in a window of its own ([Exporting](export.md)). The window has:

- places down the left
- the folder on the right
- the file's name at the bottom

| Keys | What |
| --- | --- |
| `tab` / `shift+tab` | the next / previous part: the places, the folder, the name |
| `up` / `down` | move (in the name, to the folder) |
| `pageup` / `pagedown`, `home` / `end` | in the folder, move by 10, or to the first / last |
| `enter`, `right` | go into a folder or a place, take a file's name, or, in the name, export |
| `left`, `backspace` | in the folder, go up a folder |
| `~` | your home folder |
| typing | in the folder, go to the name that starts so (a `.` first shows hidden ones), or in the name, type it |
| `ctrl+n` | a new folder here, asking its name |
| `ctrl+w`, `ctrl+u` | in the name, delete a word, or all of it |
| `esc`, `ctrl+c`, `ctrl+g` | cancel |

## Mouse

Everything that looks clickable is. A button lights up under the pointer. `space u m` turns the mouse off, which gives
it back to the terminal.

### Around the notes

| Where | What a click does |
| --- | --- |
| `≡` on the left rail | shows the explorer, focused, or hides it |
| `◷` on the left rail | shows the history, focused, or hides it |
| `±` on the left rail | shows source control, the git panel, focused, or hides it |
| `ℹ` on the right rail | shows Info, focused, or hides it |
| `▤` on the right rail (without it, on the window header or the top bar) | shows the outline, focused, or hides it |
| `¹` on the right rail | shows the footnotes, focused, or hides them |
| the top bar's work count | opens background work; `s` stops, `r` restarts, `p` pauses or resumes |
| the top bar's `slipbox` or upgrade arrow | opens About slipbox: the version, the upgrade, help and the palette |
| the top bar's messages count | opens the messages list, setting the count back to `0` |
| a header's `Render` / `Lens` / `Source` | shows it rendered, in the lens typing, or as written; in italics, why not |
| the top bar's explorer zoom | opens and focuses the explorer |
| the top bar's changed-file count | opens source control |
| the top bar's workspace | lists all known vaults and home workspaces; `enter` goes into one |
| the top bar's branch | in a repository: pull, push and fetch, then the branches to check one out |
| a heading in a window's breadcrumb | scrolls that window to it, and focuses it |
| the breadcrumb's icon / its `…` | finds a heading / lists the headings the cursor is under |
| a tab | switches to it, a drag moves it, and a middle-click or its `×` closes it |
| the tab strip's `+N` | lists the tabs that don't fit |
| a pane's border | dragged, resizes the explorer, the outline or the split |
| a scrollbar | jumps there, or scrolls when dragged |
| a task's box (`☐` / `☑`) | ticks or unticks it |
| the status line's `‹` / `›` | back / forward in the window's history |
| the status line's path | lists the window's history, with Copy path first |
| a change's sign in the gutter | shows the change, with Revert and Stage |
| the status line's problems | the Problems panel on This file (on All when the file has none), or closes it |
| a sign in the problems bar, a coloured line number | the Problems panel, on that problem |
| a Problems tab's title | switches to it |
| a row in Problems | in This file, shows the problem and goes there on a second click, and in All, opens it |
| the Problems panel's rule | dragged, resizes it |
| a message's floating box | opens the messages list |
| an entry in the which-key popup | opens a group, or runs a command |
| a code cell's button | does what its key does ([Code cells](#code-cells-ctrlk-c)) |

### In the notes, panels and lists

| Where | What the mouse does |
| --- | --- |
| a note | a click moves the cursor, or follows the link under it; a drag selects, and in READ copies on release |
| a link out of the vault | a click peeks at the file, and `ctrl+click` goes there at once |
| a note, double / triple click | selects the word / the row, and in READ copies it |
| a note, the wheel | scrolls (a sideways wheel scrolls sideways when wrapping is off) |
| a code block too wide, a sideways wheel, or the wheel with `shift` | scrolls the block sideways |
| a picture | a click shows it at its own size, and another fits it to the window again |
| a picture at its own size, a sideways wheel or the wheel with `shift` | scrolls it sideways (unwrapped, the window) |
| the tab strip, the wheel | switches to the next or the previous tab |
| the explorer | a click selects a note, a double-click opens it as a tab, and a click on a folder folds or unfolds it |
| the explorer's breadcrumb | a click on a folder zooms the view to it ([Files](files.md#the-zoom)) |
| the history | a click selects, a double-click goes there |
| source control (the git panel) | a file's row shows its diff, a double-click opens it; a heading folds or unfolds |
| source control, under the pointer | a row's buttons: `+` stage, `−` unstage, `↺` discard, `⧉` its diff |
| source control, a right click | the row's menu: its keys' actions, show it in the explorer, copy its path, a note |
| the outline | a click goes to the heading, or on `▾` / `▸`, folds or unfolds |
| the footnotes, Info | a click goes to the footnote, or opens what the row names |
| a panel, the wheel | scrolls it, and the selection stays |
| a list, the wheel | scrolls it, and the selection moves only to stay in view |
| a list's entry | picks it |
| a question's buttons | OK and Cancel, or Yes and No |
| outside a list or a question | closes it (a question is cancelled) |

## Platform notes

**Mac.** By default, `ctrl+left`, `ctrl+right`, `ctrl+up` and `ctrl+down` switch desktops and open Mission Control. So
they never reach slipbox. `cmd` keys arrive only if the terminal passes them on. Their other keys always work.

**`cmd` keys.** Each `ctrl` key, while you read and while you type, also works with `cmd` in its place: `cmd+s` saves,
`cmd+z` undoes, `cmd+p` opens the switcher. A `cmd` key that means something of its own keeps it: `cmd+left` and the
other arrows, `cmd+a`, and any you bind in `[keys]`. `cmd+backspace` deletes to the line's start while you type, as
`ctrl+backspace` does; Ghostty sends it as `ctrl+u`, which does the same there. `cmd+e` and `cmd+[` do nothing: `ctrl+e`
stands for `cmd+right`, and `ctrl+[` for `esc`.

A `cmd` key reaches slipbox only through the kitty keyboard protocol, which slipbox turns on, and only when the terminal
doesn't keep it for itself. Out of the box:

- kitty keeps `cmd+c`, `cmd+v`, `cmd+f`, `cmd+h`, `cmd+k`, `cmd+l`, `cmd+m`, `cmd+n`, `cmd+q`, `cmd+r`, `cmd+t`,
  `cmd+w`, the digits, and `cmd+up` / `cmd+down`. `cmd+s`, `cmd+z`, `cmd+a` and `cmd+p` arrive.
- Ghostty keeps `cmd+a`, `cmd+d`, `cmd+e`, `cmd+f`, `cmd+g`, `cmd+j`, `cmd+k`, `cmd+n`, `cmd+q`, `cmd+t`, `cmd+w`,
  `cmd+z`, `cmd+[`, `cmd+]`, `shift+cmd+p` and the digits, a few of them only when it has something to do with them.
  It sends `cmd+left`, `cmd+right` and `cmd+backspace` as `ctrl+a`, `ctrl+e` and `ctrl+u`. `cmd+s`, `cmd+o` and
  `cmd+p` arrive.
- WezTerm keeps `cmd+c`, `cmd+v`, `cmd+f`, `cmd+h`, `cmd+k`, `cmd+m`, `cmd+n`, `cmd+r`, `cmd+t`, `cmd+w` and the
  digits. It passes the rest on only with `enable_kitty_keyboard = true` in its config.
- iTerm2's menus take nearly every `cmd` letter.

Where a `cmd` key doesn't arrive, its `ctrl` key does.

**A Mac's keyboard or a PC's.** On a PC's keyboard, `ctrl+a` selects everything, as in any PC app. On a Mac's, it goes
to the line's start, since many Mac terminals send it for `cmd+left`, and `cmd+a` selects everything. slipbox takes a
Mac's keyboard when it runs on macOS or you reach it over SSH, and a PC's otherwise. From a PC over SSH, say so with
[`input.keyboard = "pc"`](configuration.md).

**Same key, two names.**

- A terminal without the kitty keyboard protocol sends `ctrl+h` as `backspace`, and many send `ctrl+backspace` as it
  too. In such a terminal, each deletes the character before the cursor.
- `ctrl+/` arrives as `ctrl+_`, so both comment a line.
- `ctrl+i` arrives as `tab`.
- A terminal without the kitty keyboard protocol sends `ctrl+j` as a line feed, which slipbox reads as `ctrl+j`.
- Without the kitty keyboard protocol, iTerm2 sends `option` with an arrow, `home`, `end`, `pageup` or `pagedown` as
  xterm's Meta. slipbox reads it as `alt`: `option+shift+left` selects the word before the cursor.
- A terminal without the kitty keyboard protocol sends `esc` pressed twice quickly as `alt+esc`. slipbox reads it as
  one `esc`, so it stops typing.

**Older terminals** can't tell some keys from the same keys without `shift` or `ctrl`. These are `ctrl+shift+f`,
`ctrl+shift+h`, `ctrl+shift+p`, `ctrl+shift+o`, `ctrl+shift+s`, `ctrl+shift+tab`, `ctrl+tab`,
`ctrl+enter`, `ctrl+shift+enter` and `ctrl+backspace`. Each has another key that works everywhere.

**The keypad** arrives apart from the main keys, under the kitty protocol. Its `enter`, arrows and page keys act as the
main ones.

**A shifted space** types a space wherever you type: while editing, in a prompt or a filter, after `f`.

**Multiplexers.** zellij takes `ctrl+t`, `ctrl+p` and `ctrl+q`. tmux and herdr take `ctrl+b`, which slipbox
doesn't use. The leader's keys always work.

On an HTML details summary, Enter runs **Toggle HTML details** (html.details_toggle).
The command is also available in the palette and can be bound in [keys].
