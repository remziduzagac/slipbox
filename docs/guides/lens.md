# Reading and editing in slipbox

<a id="the-lens"></a>
<a id="how-much-it-holds"></a>
<a id="vims-keys-in-the-lens"></a>

slipbox has two views, RENDER and SOURCE, and two modes, READ and EDIT. Every file opens in READ, where keys are
commands. In EDIT, keys type. The lens is RENDER in EDIT: the source around the cursor, typed into, with the rest of
the note still rendered. This guide follows one note through those choices.

You need an installed slipbox and a small Markdown note. The Coffee note from
[Working with slipbox](getting-started.md#make-two-practice-notes) is suitable. Save any existing edits before starting.

## What the lens is

Think of two choices:

| Choice | Options |
| --- | --- |
| How much source do I want to see? | None: RENDER; part: the lens; all: SOURCE view |
| Am I typing? | READ to move and look, EDIT to change text |

The lens is a section of source inside the rendered document. It is not a separate file or a second version of the
note. SOURCE view changes the whole window's presentation; it does not by itself start typing.

![The Coffee note in two windows: on the left rendered, the lens open on Brewing showing its Markdown and Beans still
rendered below it; on the right the whole file in SOURCE view](../images/reading-editing-views.png)

## Read the rendered document

Open the note directly:

```bash
slipbox ~/slipbox-tour/ideas/coffee.md
```

The status says `RENDER │ READ`. Headings and paragraphs are drawn as document elements. Markdown markers such as
`##` do not have to be visible to navigate the text. Move with arrows or click a sentence. The reading cursor
identifies where your next action applies.

Selection, copying, following links and searching are available while reading. Ordinary typing keys run commands in
this state, and type nothing. For example, `u` undoes your last change and `q` closes the current window. If you undo
by mistake, `shift+u` or `ctrl+y` redoes it.

## Open it

Put the cursor on the sentence under Brewing and press `i` once.

The status says `RENDER │ EDIT`. Source lines appear between two green rules, and the top one says
`editing · lines …`. The Markdown around your cursor is visible; the rest of a longer document remains rendered. A
short note may fit entirely inside the lens.

You are typing now: a key you press goes into the note, before the character the cursor was on. Nothing has changed
yet. Press `esc` to close the lens and go back to reading.

![The Coffee note with the lens open on Brewing: its heading and sentence as Markdown between two green rules labelled
editing · lines 3–6, the Beans section rendered below, the status line reading RENDER │ EDIT](../images/lens-open.png)

## Type in it

With the lens open, press `end` (or `ctrl+e`) to reach the sentence's end. Add a space followed by
`Try a little finer tomorrow.`

A dot marks the note as unsaved. Arrow keys move the cursor, and past the lens's rules they move the lens with you.

![Typing in the lens: a sentence added after Brewing's, the rules green and labelled editing · lines 3–6, the status
line reading RENDER │ EDIT and unsaved](../images/lens-typing.png)

## Save and return to reading

Press `ctrl+s`. Look for the saved message and check that the unsaved mark disappears. Press `esc` to close the lens.
You are back in `RENDER │ READ`, looking at the rendered result.

Closing the lens does not mean the file was saved. Saving does. Autosave normally runs after 30 seconds without a key
press; explicit saving makes the boundary clear when another editor or an agent is involved.

`ctrl+z` undoes and `ctrl+y` redoes. Save after undoing if the file on disk should reflect the undo.

<a id="when-to-use-it-and-when-source-mode"></a>

## When to use it, and when SOURCE view

Use the lens for a local change while keeping a long document in view: a paragraph, list item, table or code block.
Use SOURCE view to inspect or edit Markdown across the whole file.

1. From reading, press `ctrl+k k`. The status says `SOURCE │ READ`, and the whole note shows its Markdown.
2. Move to the text to change. You are still reading; no edit happened merely by switching views.
3. Press `i` or `a` to start typing. The status says `SOURCE │ EDIT`.
4. Type, press `esc` to stop, and `ctrl+s` to save. `esc` leaves you in SOURCE view, reading.
5. Press `ctrl+k k` again to return to the rendered note.

If you are typing in the lens when you press `ctrl+k k`, SOURCE view takes its place and you go on typing at the same
place; the two are not nested editors. Cursor positions refer to the file's source lines across the views.

![Inbox in two windows: rendered on the left, and on the right in SOURCE view, its heading's #, the tasks' - [ ] and the
link's destination showing, the link's text in its colour between dimmer brackets, the status line reading
SOURCE](../images/reading-editing-source.png)

## Move it, and grow it

Moving the cursor stops at the lens's rules. To edit somewhere else, press `esc`, move there, and press `i` again. A
jump, such as a search, moves the lens to where you land. **Grow the lens** in the palette takes the next block in,
**Shrink the lens** drops one, and **Lens to its own size** restores its chosen size. A block can be a paragraph,
heading, list item, table or code block.

Try growth on a practice note with several paragraphs. This lets you edit two adjacent blocks without opening the
whole file. The [editing chapter](../manual/editing.md#the-lens) explains sizing and movement in detail.

## Its keys

| To | Press |
| --- | --- |
| Open the lens, typing | `i`, `a` or `o`, or `space n l` |
| Close it and go back to reading | `esc` |
| Switch to or from the whole source, still typing | `ctrl+k k` |
| Save | `ctrl+s` |
| Undo / redo | `ctrl+z` / `ctrl+y` |

The [shortcut reference](../manual/keys.md) is exhaustive. The [editing chapter](../manual/editing.md) explains
selections, completion, spelling, autosave and changes made by another program.

## Beyond notes

These ideas also apply to rendered data and code. Data files expose their source around a card or row; the code view
can open a cell's source in the lens. The scratch is editable Markdown too. See
[Code and language tools](../manual/code.md), [Scratch and context](../manual/scratch-and-context.md), and
[Editing](../manual/editing.md) before applying a familiar key in a different panel.

## Make it yours

Once the default workflow feels comfortable, lens size, presentation and keys can be customized. Start with
[Customization](../manual/customization.md); exact settings remain in [Configuration
settings](../manual/configuration.md).

## Where next

Continue with [Working across folders and vaults](vaults.md). You now know which view you are in, when keys are
commands or text, and how to put a change on disk.
