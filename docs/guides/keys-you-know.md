# Keys you already know

For the learning path, start with [Working with slipbox](getting-started.md), then
[Reading and editing in slipbox](lens.md). This page introduces familiar shortcuts;
[Keyboard and mouse shortcuts](../manual/keys.md) lists every binding.


You can use slipbox without learning anything first. The arrow keys move, `shift` with an arrow selects, and `ctrl+s`
saves. Many shortcuts from VS Code and Obsidian do what you expect. This page lists them, and the few keys that are
new.

vim's keys work too, beside these. Use either, or mix them.

## The four new keys

Four keys have no match in a desktop editor. Learn these, and the rest of this page is familiar.

| Key | What it does |
| --- | --- |
| `i` | Starts typing at the cursor. On a rendered note, the lens opens around it |
| `esc` | Stops typing, and closes the lens |
| `space` | Opens a menu of everything else, in groups, and shows which key comes next |
| `?` | Lists every key. Type to filter the list |

slipbox shows a note rendered, and a key there is a command, not a letter typed. For example, `q` closes the tab. To
type, press `i` first. A letter that does nothing says so, and says which key types. The chip at the left of the
status line shows the view and the mode: `RENDER │ READ` while you read, `EDIT` while you type.

The lens shows the Markdown around the cursor, with the rest of the note still rendered. [Editing](../manual/editing.md)
says more about it.

To type in the whole note's Markdown instead, set `editor.edit_in = "source"`
([Configuration](../manual/configuration.md)). Then `i` shows the whole note as Markdown and types there.

## Moving

| To move | Press |
| --- | --- |
| A character, or a row | The arrow keys |
| A word | `alt+left` / `alt+right` |
| To the row's start / end | `home` / `end`, `ctrl+left` / `ctrl+right`, or `cmd+left` / `cmd+right` on a Mac |
| A page / half a page | `pageup` / `pagedown`, `alt+pageup` / `alt+pagedown` |
| To the note's top / bottom | `ctrl+home` / `ctrl+end`, `ctrl+up` / `ctrl+down` |
| A paragraph | `alt+up` / `alt+down` |
| To a line by its number | `ctrl+g` |
| To the matching bracket | `ctrl+\`, or `ctrl+shift+\` |

These keys move the same way while you read and while you type, but for the matching bracket. While you read, it's the
bracket under the cursor's match, or else the match of the next bracket on its line, as `%` goes. While you type, it's
the match of the bracket just after the cursor, or else of the one just before it.

A click puts the cursor where you click. The wheel scrolls.

## Selecting and the clipboard

| To | Press |
| --- | --- |
| Select | `shift` with a key that moves, or a drag |
| Select a word / a row | A double-click / a triple-click |
| Select the row, then the next row too | `ctrl+l l l`, or `ctrl+l` again |
| Copy / cut / paste | `ctrl+c` / `ctrl+x` / `ctrl+v` |
| Copy / cut the row, with nothing selected | `ctrl+c` / `ctrl+x` |
| Delete the selection | `backspace` or `delete`, in the lens or SOURCE view |
| Clear the selection | `esc` |

A drag, a double-click and a triple-click also copy what they select, as a terminal does.

## Editing

While you type, these keys work as in any editor:

| To | Press |
| --- | --- |
| Delete | `backspace` / `delete` |
| Delete the word before / after the cursor | `alt+backspace` / `alt+delete` |
| Delete to the line's start / end | `ctrl+backspace` / `ctrl+delete` |
| Replace a selection | Type, or paste |
| A new line below / above, from anywhere on this one | `ctrl+enter` / `ctrl+shift+enter` |
| Indent / outdent the line, or the selected lines | `tab` / `shift+tab` |
| Comment the line out, or back in | `ctrl+/` |
| Complete a word | `ctrl+n` |
| Undo / redo | `ctrl+z` / `ctrl+y` |
| Save | `ctrl+s` |

Keys that aren't typing's work as they do while you read: `ctrl+p` opens a note, `ctrl+w h` goes to the window on the
left, `f12` to a definition.

When you're not typing, these work on the note:

| To | Press |
| --- | --- |
| Save | `ctrl+s` |
| Undo / redo | `ctrl+z` / `ctrl+y` |
| Tick a task, or untick it | `space n t`, or a click on its box |
| See the whole note as Markdown, and back | `ctrl+k` |

A changed note saves itself after 30 seconds without a key pressed.

## Finding

| To | Press |
| --- | --- |
| Find in this note | `ctrl+f f` |
| Find and replace in this note | `ctrl+r` |
| The next / previous match | `f3` / `shift+f3` |
| Find text in every note | `ctrl+shift+f` |
| Find and replace in every note | `ctrl+shift+h` |
| Open a note by its name | `ctrl+p` |
| Run a command by its name | `ctrl+shift+p`, `f1` |

`ctrl+f` opens the find-and-go keys: finding, going to a place, links, history and files, each on a plain key after it,
and a list of them while you choose. `ctrl+f f` finds in this note; `esc` leaves the keys.

## Links, tabs and windows

| To | Press |
| --- | --- |
| Go to the next / previous link | `] l` / `[ l` |
| Follow the link at the cursor | `enter`, or a click |
| Follow it in a new tab | `ctrl+f k t` |
| Go back | `ctrl+f b` |
| Make a note / a folder | `ctrl+f p n` / `ctrl+f p f n` |
| Go to the next / previous tab | `ctrl+tab` / `ctrl+shift+tab`, or `ctrl+pagedown` / `ctrl+pageup` |
| Go to tab 1 to 9 | `alt+1` to `alt+9` |
| Split the window | `ctrl+w v` |
| Close the tab, or the window | `q`, or a click on the tab's `×` |
| Quit | `ctrl+q` |

## Where slipbox differs

A few keys do something else here than in a desktop editor.

- **On a Mac, and over SSH, `ctrl+a` doesn't select everything.** It goes to the row's start, since a Mac terminal
  sends it for `cmd+left`. `cmd+a` selects the whole note where your terminal passes it on, and so do `ctrl+home`,
  then `ctrl+shift+end`. Reaching slipbox over SSH from a PC, set [`input.keyboard`](../manual/configuration.md) to
  `"pc"` for `ctrl+a` to select everything; elsewhere, it does.
- **`ctrl+w` doesn't close the tab.** It starts the window keys, while you type too. `q` closes.
- **`ctrl+left` and `ctrl+right` go to the row's ends**, as on a Mac. `alt+left` and `alt+right` move by word.
- **`tab` doesn't step through links.** While you type it indents; `] l` goes to the next link.
- **A click ends typing.** The cursor goes where you clicked. Press `i` to type there.
- **`q` closes, and never quits.** While you type, it's a letter like any other.
- **Your terminal may take a `ctrl` key first.** zellij, for one, takes `ctrl+p`. Every `ctrl` key has
  another way: `ctrl+f o` opens a note by its name, and `:` runs any command by its name.

## Next

- [Quick start](quick-start.md): open a folder, find your way, edit a note.
- [Editing](../manual/editing.md): typing, the lens and SOURCE view.
- [Keys](../manual/keys.md): every key, vim's among them.
- [Making slipbox yours](making-it-yours.md): change any key.
