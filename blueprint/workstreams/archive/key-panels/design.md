# Design: which-key panels, and READ without vim keys

What this workstream changes in the root's design, section by section, and the keys after it. MODIFIED gives a section's
new behaviour where it changes; ADDED gives a new one; consolidation (PNL-T7) writes them into the root's files. It
builds on KEY's design (../typing-keys/design.md), which brings in the views and modes, RENDER and SOURCE, READ and EDIT
(KEY-D17), before this workstream starts. The trees' letters are settled (PNL-D16), and so are the key tables' and the
colour roles' names (PNL-D23); the file, type and field names and the messages' wording are proposals, the tasks' to
settle. The points the design left open were answered on 2026-12-06 (PNL-D18 to PNL-D23).

## ADDED design/tui.md § Which-key panels

A **which-key panel** is a which-key popup that stays open as a mode (PNL-D3): `ctrl+f` opens FIND, the find-and-go
panel; `ctrl+l` opens SELECT; `ctrl+k` opens CONTENT. While one is open its letters run its entries, and the status chip
names it in the mode's place (KEY-D20). They are the keys of both views (PNL-D12): every entry works in RENDER and in
SOURCE, in READ and in EDIT, unless its tree says otherwise. They are a different thing from the side panes, the git
panel and the Problems panel among them; the docs call them which-key panels, never panels alone (PNL-D23). The tabs,
windows and other panels come later (PNL-D1).

### How a panel behaves

- **It stays open after an action** (PNL-D3), so `ctrl+f n n n` steps through matches. An action that needs the panel
  gone closes it: one that opens a box, a list or a prompt (find, rename, open a file, tags), or takes you out of the
  view; so does one that finishes the job, after which you'll move or type: copy, cut, paste, deleting the selection,
  and the cursor entries that place every cursor at once. Every copy leaves, in every panel, `ctrl+l y`'s included.
  An entry whose list waits for the notes to be read (tags, backlinks) leaves once its list opens, as a list opened at
  once does; the keys after it wait for the read, and `escape` gives it up.
- **Every entry works while it's open**, not just the one pressed first.
- **Levels** (PNL-D4): a key is looked up in the level you're in, then in each level above it. After `ctrl+f g h`, `h`
  steps headings again, `n` is the top level's next match and `v` goes into history. A subgroup's letter shadows the top
  level's while you're in it; `backspace` goes up a level, and does nothing at the top. Going into a subgroup shows its
  list.
- **A subgroup you pick from goes back to the top after the pick** (`ctrl+l i`, `ctrl+f p`, `ctrl+f k`): `ctrl+l i w c`
  selects the word, then copies it. One inside a subgroup that stays goes back to that subgroup. A subgroup whose
  actions repeat stays where it is (`ctrl+f g`, history, reading, `ctrl+l t`, `ctrl+l m`, `ctrl+k e`, `ctrl+k s`,
  `ctrl+k v`).
- **The letter rule** (PNL-D4): no subgroup that stays reuses its panel's top-level letters that work from anywhere:
  `f`, `n`, `r`, `b`, `l` in `ctrl+f`; `l`, `g`, `c`, `x`, `v`, `d` in `ctrl+l`. A subgroup you pick from may reuse any
  letter: `ctrl+l i c` is a class, the next `c` copies it; the subgroup the key is in decides, so one you pick from
  inside one that stays may too. In `ctrl+k` no subgroup reuses `k`, `t`, `r` or `f`, one you pick from included.
  Reading (`ctrl+f space`) hides the top level's `j`, `k` and `g` while you're in it; `backspace` reaches them.
- **Keys outside the panel are ignored** (PNL-D3), each flashing one line in the message line ("find panel open: escape
  leaves"), with two exceptions: an entry's own direct key works inside its panel (`ctrl+c` in SELECT, `ctrl+shift+f` in
  FIND), and `ctrl+z` / `ctrl+y` undo and redo in every panel. `escape` leaves the whole panel, to the mode it was
  opened from, READ or EDIT (PNL-D18). An entry that closes the panel leaves the mode as it left it: a copy opened from
  READ stays in READ, SELECT's paste is in EDIT. A paste while a panel is open: SELECT pastes as `v` does, then leaves;
  FIND and CONTENT ignore it, with the panel's line (PNL-D18).
- **Switching carries the work** (PNL-D5): another panel's chord switches to that panel, keeping the cursors and the
  selection; `escape` then goes to the mode the first panel was opened from, not back (PNL-D18). From FIND to SELECT,
  the match you're on is the selection and `m n` / `m f` follow the search; from SELECT to FIND, `ctrl+f i` finds inside
  the selection.
- **Counts** (PNL-D5): digits before an entry repeat it, or give it its number: `ctrl+l 5 l` selects five rows, `ctrl+f
  3 n` goes three matches on, `ctrl+f 42 l` goes to line 42 without the box. The chip shows the number as it's typed,
  and `backspace` takes its last digit off; no entry is a digit. In CONTENT only stepping takes one (`e e`, `s s`,
  scrolling a picture); the other entries ignore it. Elsewhere too, an entry a count means nothing to ignores it
  (PNL-T1).
- **The list shrinks** to the chip after the first action (undo and redo too), so the text stays in view; `?` shows it
  again, and hides it again (PNL-D6). A click on one of its entries is that key: opened from EDIT, typing and its
  selection stay for it, as for the key pressed.
- **A list from a subgroup that stays returns to it** (PNL-D6): a list or popup opened while you're there, by the
  subgroup's own entry or one found a level up, brings you back to it when it closes: `ctrl+k s s c`, a pick, then `s c`
  again fixes the next misspelt word; `ctrl+k e e a` comes back to `e`. A box or prompt you type into leaves the panel,
  and so does `escape` in the list, to the mode the panel was opened from. A list opened anywhere else leaves it.
- **Which window** (PNL-D7): with a side pane focused, a panel acts on the note's window and focus moves there; in an
  editing floating window (the scratch, the properties editor) it acts on that window; a read-only popup (hover, the
  problem window, a peek) closes, and the panel acts on the note beneath. The rule holds at each entry, not only as the
  panel opens: a popup an entry showed closes at the next. The other floating windows (a diff, a review, the merge
  screen, a commit message, a report) are acted on as the scratch is. Commands act on the floating window while one is
  open (`src/tui/app/runtime/app.ts:436-440`), whatever has focus.
- **Editing entries refuse a read-only, deleted or non-UTF-8 file first** (PNL-D7), with the reason, in every panel,
  before any box or prompt opens. Note edits already do (`applyNoteEdits`, by `cannotEdit`,
  `src/tui/documents/editing/source/policy.ts:7-12`); the language server's edits don't yet (§ MODIFIED design/lsp.md).
- **The mode shows** (PNL-D3): the popup's border takes the panel's colour, and the chip names the panel. The roles are
  `panel_find`, `panel_select` and `panel_content` (PNL-D23), each with a fallback in a 16-colour theme.
- **Inside lists and prompts** no panel opens: their keys stay theirs. A list keeps `ctrl+k` as "previous item"
  (`src/tui/shell/overlays/overlays.ts:313-317`); a prompt deletes to the line's end with it, as shells do, beside the
  `ctrl+w` and `ctrl+u` it already takes; the explorer's, outline's and problems' filters keep moving up a row with it.
  In the find box, `ctrl+l` puts a cursor on every match and closes the box (§ `ctrl+l`).

**Built from data** (PNL-T1): each panel's tree is one table, a row per entry (`PanelRow`,
`src/core/application/commands/panels.ts`): its key path from the chord (`g h`), the command it runs or the subgroup it
opens, whether a subgroup stays, whether the entry leaves, what a count does to it (repeats it or gives its number),
whether it edits the file, and its other keys (`also`). A panel (`PanelDef`) adds its name, chord, role, its top-level
letters that work from anywhere, whether the letter rule holds in subgroups you pick from too (CONTENT), and what a
paste does (SELECT). The dispatch (`KeyPanel`, `src/tui/shell/input/key-panel.ts`, which Input owns), the which-key
popup, help (`?`) and the keys manual's test (`tests/docs.test.ts`) all read it, so a letter changed is one row changed.
A test reads every table (`tests/tui/shell/input/panel-data.test.ts`) and fails when a level binds a key twice, a key is
a digit or one the layer keeps (`ctrl+[` among them, as `escape`), an entry is under no subgroup, a subgroup that stays
takes one of its panel's top-level letters, a row names a command missing from `COMMAND_SPECS`, or an "also" key isn't
bound to the same command. A user's config remaps an entry by its path, in a table per panel (`[keys.find]`,
`[keys.select]`, `[keys.content]`, PNL-D23): a path bound runs that command, keeping the entry's way; a new path is a
new entry; `""` takes an entry out, a subgroup with what's under it; a path under no subgroup, a key the layer keeps, or
an entry breaking the letter rule is said and left out. The three panels' tables are empty until their tasks; PNL-T1's
rules are tested on a small test panel of today's commands, which `f9` opens only while `SLIPBOX_TEST_PANEL` is set (the
terminal check's way in, no user's). The chords open their panels through the keymap once their tasks bind them; another
panel's chord switches from inside one.

### `ctrl+f`: find and go

FIND (PNL-D8). In the three trees, "also" names other keys that do the same. A key a tree doesn't name keeps what it
does: `ctrl+r` still opens replace in this note (KEY-D6), `ctrl+.` still offers code actions. Only `ctrl+o` and
`ctrl+shift+n` are freed (PNL-D2).

```text
ctrl+f  find and go
├─ f              find in this note
├─ n / shift+n    next / previous match              also f3 / shift+f3
├─ shift+f        find in all files                  also ctrl+shift+f
├─ r              replace in this note
├─ shift+r        replace in all files               also ctrl+shift+h
├─ shift+s        substitute: s/old/new/
├─ s              search the notes, ranked
├─ w / shift+w    word under the cursor, forward / back
├─ i              find inside the selection          from SELECT, the selection kept
├─ h              a heading in this note             also ctrl+shift+o
├─ l              go to line                         also ctrl+g
├─ o              open a file                        also ctrl+p
├─ j              jump to a label
├─ b / shift+b    back / forward                     ctrl+o freed
├─ t              tags
├─ d              document types
├─ space  reading ▸                                  stays open
│  ├─ space / shift+space   a page down / up         also pagedown / pageup
│  ├─ d / u                 half a page down / up    also alt+pagedown / alt+pageup
│  ├─ j / k                 a row down / up          also down / up
│  ├─ g / shift+g           top / bottom             also ctrl+home / ctrl+end
│  ├─ shift+h / shift+m / shift+l   the cursor to the screen's top / middle / bottom row
│  └─ z                     the cursor's line to the middle, then the top, then the bottom
├─ g  go to ▸                                        stays open
│  ├─ d              definition                      also f12
│  ├─ y              the type's definition
│  ├─ i              implementations
│  ├─ u              uses                            also shift+f12
│  ├─ m / shift+m    next / previous function
│  ├─ a / shift+a    next / previous argument
│  ├─ o / shift+o    next / previous block
│  ├─ h / shift+h    next / previous heading
│  ├─ t / shift+t    next / previous note of this type
│  ├─ s / shift+s    next / previous misspelt word   also ctrl+k s s / ctrl+k s shift+s
│  ├─ e / shift+e    next / previous problem         also f8 / shift+f8, ctrl+k e e / ctrl+k e shift+e
│  ├─ g / shift+g    next / previous git change
│  ├─ k / shift+k    next / previous link
│  └─ p              heading path
├─ v  history ▸                                      stays open
│  ├─ v              places visited
│  ├─ c / shift+c    older / newer change
│  └─ '              the last list again
├─ k  links ▸                                        back to the top after the pick
│  ├─ f              follow                          also enter in RENDER · READ, f12
│  ├─ t              follow into a new tab
│  ├─ s              follow into the split           also ctrl+w f
│  ├─ g              into the link's vault at once   also ctrl+click
│  ├─ l              links from this note
│  ├─ b              backlinks
│  ├─ i              insert a link to a note         also ctrl+k i
│  ├─ y              copy the link's target          also ctrl+l y k
│  ├─ r              relink after moves
│  ├─ c              convert links to plain paths
│  └─ u              link URLs shown or hidden (switch)
└─ p  files and paths ▸                              back to the top after the pick
   ├─ e              open by path
   ├─ shift+e        edit in your editor
   ├─ n              new note or file
   ├─ r              rename or move
   ├─ m              move to a folder
   ├─ shift+y        duplicate
   ├─ d              delete (asks; to the trash)
   ├─ u              restore the last deleted
   ├─ t              the trash
   ├─ shift+u        undo the last rename or move
   ├─ y / x          copy / cut the file, to paste
   ├─ i              file info
   ├─ v              reveal in the explorer
   ├─ shift+v        go into another vault
   ├─ shift+r        reload from disk
   ├─ z              reload, dropping your changes
   ├─ o              save over a file changed on disk
   ├─ c              resolve a conflict with the file
   ├─ s / shift+s    send to your editor / choose the editor
   ├─ w / shift+w    export the note / several notes as one document
   └─ f  folders ▸
      ├─ n              new folder                   ctrl+shift+n freed
      ├─ r / m / d      rename / move / delete
      ├─ y / x          copy / cut, to paste
      └─ p              paste into it
```

- **Outside the panel:** `f3` / `shift+f3` keep stepping matches and `escape` clears the highlights. `home` goes to the
  first non-blank character, then to the line's very start (§ MODIFIED § The cursor).
- **Find in all files:** the command once called "Find in every note" searches every note and every file the explorer
  lists (`src/tui/actions/documents/actions-find.ts:95`), so its title is "Find in all files". Replace in every note
  reaches the same files (`src/core/workspace/mutations/replace-files.ts:1`), so it's "Replace in all files" (PNL-D28).
- **Find inside the selection** (`i`): a switch from SELECT keeps the selection up to `i` (PNL-D5). `i` lets it go, as
  `:` does, and the find row's matches are those inside it, its ends included, whole lines for a line selection; the
  first one inside it is the first you go to. Typing's selection ends between characters, so the one after it is
  outside. On source rows its ends are kept as lines and offsets in the text, so a re-wrap keeps the stretch (PNL-D25).
- **A peek's history:** a peek goes back and forward with its own `b` and `shift+b`, as it did with `ctrl+o`, which is
  free (PNL-D24).
- **A peek's other keys:** as FIND closes a peek (PNL-D7), what you'd do with FIND inside one has the peek's own keys,
  FIND's letters (PNL-D35): `k` and `shift+k` go to the next and previous link (`ctrl+f g k`'s), `f` finds in it
  (`ctrl+f f`'s), as `/` did. Not `tab`, which doesn't step through links again (PNL-D20). Its bottom border names
  `k / S-k links` when the border has room, as it names `b`.
- **With the explorer focused:** the entries act on the note's window, where the focus goes (PNL-D7); the explorer's
  own keys act on its selection, as `space f` and `space d` did with its keys (D274, PNL-D27).
- **Messages name the path:** a message naming a command's key says its own key, else its path in a panel
  (`ctrl+f p c`), through `Input.keysFor` (`src/tui/shell/input/input.ts`) (PNL-D28). The palette does too: a command
  with no key of its own shows its path in a panel, written as a message writes it (`C-f g k`); one with a key, the key
  (PNL-D35).
- **Replace's matches:** after the replace row closes, the search is kept (`src/tui/shell/overlays/overlays.ts:254`),
  so `ctrl+f n` and `f3` step through them. With the row open, it steps with `down` / `ctrl+n` and `up` / `ctrl+p`,
  `enter` replaces one, `alt+enter` all (`src/tui/documents/search/controls.ts:44`).
- **Reading** (`ctrl+f space`) is reading with one hand on plain keys, the read view's vim keys' job, in both views. Its
  key repeats the pattern of `ctrl+f f` and `ctrl+l l`: the subgroup's key is its main entry.
- **Moved out:** copying the note's path and path:line are SELECT's (`ctrl+l y p`, `ctrl+l y r`). Copying, cutting and
  pasting files and folders stay in `p`, beside the folder you paste into.
- **Left out on purpose:** tabs and windows (their own panels, later); opening another worktree (git's panel, later);
  the panes you open or focus, such as the explorer and the outline (with the windows); what acts inside one place (a
  peek, a list's "open the pick where…", the review and merge screens); picture scrolling (CONTENT's `v`); vim's move to
  a character and its repeat, which jump to a label (`j`) covers.

### `ctrl+l`: SELECT

SELECT (PNL-D9). The chip says `SELECT`, and `SELECT · 3 cursors` with more than one.

```text
ctrl+l  select
├─ l              select the row; again, the next row too     ctrl+l again does the same
├─ a              select all                                  also ctrl+a (PC keyboard), cmd+a
├─ g / shift+g    grow / shrink the selection                 also alt+o / alt+i
├─ s              swap the selection's ends
├─ any move       extends the selection, at every cursor      arrows, home / end, page keys, words; shift too
├─ c / x / v      copy / cut / paste, then leave              also ctrl+c / ctrl+x / ctrl+v
├─ d              delete the selection, then leave            also delete
├─ m  cursors ▸   stays open
│  ├─ n / shift+n    add the next / previous match            nothing selected: the first takes the word
│  ├─ j              skip: drop the last match added, add the next
│  ├─ u              remove the last cursor added
│  ├─ up / down      add a cursor on the row above / below    here arrows don't extend
│  ├─ r              a cursor at the end of every selected row, then leave
│  ├─ *              a cursor on every match in the note, then leave
│  └─ f              a cursor on every match of the last search, then leave
├─ i  inside ▸    select what's inside…; back to the top after the pick
│  ├─ w              a word
│  ├─ " ' `          quotes
│  ├─ ( [ { <        brackets
│  ├─ p              a paragraph
│  ├─ h              a section: what's under its heading
│  ├─ l              a list item's text
│  ├─ k              a link's text
│  ├─ o              a block: a fenced block's lines, or code's
│  └─ f / c / a      a function's body / a class's / an argument
├─ o  around ▸    the same, whole: the section with its heading, the link with its address…
├─ y  copy… ▸     then leave
│  ├─ p              the note's path
│  ├─ r              path:line
│  ├─ k              the link's target                        also ctrl+f k y
│  ├─ e              the problem at the cursor                also ctrl+k e y
│  ├─ w              the line's web link (git)
│  ├─ c              the code cell                            also ctrl+k c y
│  ├─ v  picture ▸   p its path, c its caption, i the image   also ctrl+k v p / c / i
│  ├─ s / shift+s    the scratch / its entry
│  ├─ a              the note's context for an agent
│  ├─ n              the release notes address
│  └─ m              as Markdown                              not in slipbox yet
└─ t  transform ▸ stays open: change the selected text
   ├─ j              join lines
   ├─ u              toggle case
   ├─ w / shift+w    reflow / unwrap
   ├─ b / shift+b    change / delete the surrounding marks
   ├─ alt+up / down  move the lines up / down                 typing's own key for it
   └─ !              filter through a command
```

- **Entering** selects nothing new: the anchor is where the cursor is, or the selection you had carries on. Grow, `i`
  and `m n` then start from the cursor, not from a whole row.
- **Moves extend.** Every move extends from the anchor, at every cursor; `shift` + a move still works. A move is a key
  whose `shift` form extends; `alt+b` / `alt+f` extend by word; a count before one repeats it (PNL-D30).
- **Typing over the selection:** `escape` first, since the panel ignores letters. The selection stays after that first
  `escape`; a second drops it. Typing after leaving the panel types when it was opened from EDIT; from READ, `i` goes
  into EDIT first (PNL-D18). The everyday examples below that type start from EDIT.
- **Both views.** SELECT is how you select in RENDER too; its copies give the text as you see it, as today. In RENDER,
  `m`'s entries switch to SOURCE view, keeping the cursors: the lens holds one block only.
- **From READ**, the editing entries (`x`, `v`, `d`, the `t` subgroup, `ctrl+x`, `ctrl+v` and `delete`) carry the
  selection into EDIT first, as the palette's commands do (KEY-D10, amended), then act (PNL-D21).
- **A one-key mark** that `t b` or `t shift+b` asks for is read before the panel's keys, and `t` stays open after it: a
  one-key mark isn't a prompt, which would close the panel (PNL-D18).
- **From find:** in the find box, `ctrl+l` puts a cursor on every match and closes the box, so typing replaces them
  all; it's built with several cursors (PNL-D31). From the `ctrl+f` panel, `ctrl+l` takes the match you're on, and
  `m n` / `m f` follow the search.
- **Everyday use:** `ctrl+l l l l x` cuts three rows; `ctrl+l i p c` copies a paragraph; `ctrl+l g g g c` grows the
  selection three times, then copies; `ctrl+l i p t w` reflows a paragraph; `ctrl+l y r` copies path:line; `ctrl+l a v`
  replaces the note with the clipboard; `ctrl+l m n n n`, `escape`, then typing changes three matches;
  `ctrl+l l l l m r`, then typing, adds to the end of three rows; `ctrl+f f` "draft" `enter`, `ctrl+l m f`, then typing
  replaces every "draft". `m f` leaves the panel, so changing the matches' case takes `ctrl+l` again:
  `ctrl+l m f ctrl+l t u`.
- **Left out:** indent, outdent and comment keep their keys. Copying as Markdown (`y m`) isn't in slipbox yet, and
  this workstream doesn't build it.

### Several cursors

New with SELECT (PNL-D9), in § Editing:

- typing, `enter`, `tab`, `backspace` / `delete` and their `ctrl` / `alt` / `cmd` forms act at each cursor; so does
  every move and its `shift` form, and SELECT's `l`, `g`, `i`, `o` and `t`;
- cursors added on rows are plain; cursors added on matches select their match, so typing replaces each;
- copy puts each cursor's text on its own line; paste puts one line at each cursor when the counts match, else the
  whole clipboard at each;
- an edit made at all the cursors undoes as one step; cursors that meet become one;
- a move to one place (the note's top or bottom, go to line, a search result, following a link, select all) leaves one
  cursor, and so does `escape` outside the panel, keeping the first, where you started; a second `escape` drops its
  selection;
- CONTENT's entries act at the first cursor, where you started;
- outside SELECT, the chip's third segment says `3 cursors` while there are more than one, in EDIT too (PNL-D21);
- `m r`, `m *`, `m f` and the find box's `ctrl+l` go into EDIT from READ, typing being what follows; anything but the
  cursors that moves the window's cursor or changes its text (a click, a search, undo, a command not built for several,
  such as `t !`) leaves one; `f`, `t`, `t b` and `t shift+b` read their key once, then act at each (PNL-D32).

EG-T17's several selections keep what's left beside these cursors (splitting on a regex, keeping or dropping, aligning)
as SELECT entries, settled in its task (PNL-D22).

### `ctrl+k`: CONTENT

CONTENT (PNL-D10): operations on the content at the cursor or in the file, notes and code alike.

```text
ctrl+k  content
├─ k              source / rendered                       ctrl+k again does the same
├─ t              toggle task
├─ r              rename here: the heading, or the symbol in code   also f2
├─ f              fold or unfold here: a cell, HTML details, a section once built
├─ h              what's under the cursor
├─ a              code actions                            also alt+.
├─ shift+f        format the file                         also alt+shift+f
├─ i              insert a link                           also ctrl+f k i
├─ n              add a footnote
├─ p              edit the properties
├─ e  problems ▸  stays open
│  ├─ e / shift+e    next / previous problem              also f8 / shift+f8, ctrl+f g e
│  ├─ d              the problem in full
│  ├─ y              copy the problem                     also ctrl+l y e
│  └─ s              add it to the scratch
├─ s  spelling ▸  stays open
│  ├─ s / shift+s    next / previous misspelt word        also ctrl+f g s
│  ├─ c              suggestions
│  ├─ a              add the word to your words
│  └─ o              spelling marks on or off
├─ c  code cells ▸  back to the top after the pick
│  ├─ y              copy the cell                        also ctrl+l y c
│  ├─ u              where its definition is used
│  ├─ p              the cell's problems
│  ├─ s              add the cell to the scratch
│  ├─ d              fold the cells that didn't change
│  └─ b              boxes or bands (switch)
└─ v  picture ▸   stays open
   ├─ s              its own size, or fitted
   ├─ left / right   scroll it left / right
   └─ p / c / i      copy its path / caption / the image   also ctrl+l y v
```

- **`k`** switches the view, keeping the mode (KEY-D21), the cursor and the selection, by their place in the file.
  From the lens it goes to SOURCE · EDIT, as `ctrl+k` does after KEY-T7. Today the switch drops a selection
  (`src/tui/documents/editing/lens.ts:409-410`).
- **`r`** is `f2`'s command as it is: the symbol under the cursor wherever the language server finds it, and in a note
  its heading (`src/core/application/commands/areas/motion.ts:334-337`). "Rename the heading" stays in the palette and
  the command line. `r` over a link renames the section's heading, not the linked note. With unsaved changes it saves,
  then shows the preview; today the preview refuses after the name is typed
  (`src/tui/workspace/explorer/renaming.ts:62-67`).
- **`f`** is a new command: it folds or unfolds the cell, the HTML details, the code view's run of imports, a diff's
  unchanged lines or, once built, the section the cursor is in, the innermost when they nest, and says "nothing to fold
  here" otherwise. "In" goes by source lines, a body included: details fold today only from their summary row
  (`src/tui/documents/views/html.ts:42-49`). When the body the cursor is on folds away, the cursor moves to the header,
  as it does for cells (`src/tui/documents/views/code.ts:118-126`); in the lens it stays, and a diff's lines only open
  (PNL-D33). Folding the cells that didn't change acts on the whole note, so it stays in `c`.
- **`h`** finds a link from the text in the editing views too, as following a link does; today it finds one in the read
  view only.
- **Views:** in SOURCE view, `f`, `c` and `v` switch to RENDER first, as SELECT's `m` switches to SOURCE view; in the
  lens they act on what the lens holds, whose layout has its cells and details
  (`src/tui/documents/editing/lens.ts:229`). Today these three act in the read view only.
- **Pictures:** every `v` entry acts on the picture whose rows hold the cursor. Today the copies look at the caption row
  only (`src/tui/documents/media/pictures.ts:104-107`), so `v s` then `v p` fails.
- **Leaving:** the entries that open a box, a list or a prompt (rename, what's under the cursor, code actions, insert a
  link, a footnote, the properties, the cell's problems, where its definition is used), and those after which you'll
  move or type (switching the view, toggling a task, folding, formatting, the copies). Inside `e` and `s`, a list or
  popup returns to the subgroup.
- **Toggling a task** has no direct key yet: `ctrl+k t` and the palette do it (PNL-D10's note).
- **Everyday use:** `ctrl+k e e a` goes to the next problem, then offers code actions, and comes back to `e`;
  `ctrl+k s s c`, a pick, then `s c` fixes spelling word by word; `ctrl+k v s right right` shows a picture at its own
  size, scrolled right; `ctrl+k k` switches to SOURCE view and back.
- **Problems:** `e` holds the problem at the cursor and stepping through problems; the problems panel, later, will hold
  the lists and their switches, and share `c p`.
- **Beside SELECT's `t`:** SELECT changes the selected text, or the row when nothing is selected; CONTENT acts on one
  thing at the cursor, or on the whole file. Sorting lines would go to SELECT, promoting a heading to CONTENT.
- **Left out:** the views but `k`: the lens and its size (the views' panel, later); the problems list, this file's
  problems, all lint findings and the problems bar and marks switches (the problems panel); the outline and footnotes
  panes (with the windows); running a command and stopping it (a place of their own, later); export (`ctrl+f p w`);
  editing a cell, since any block opens the lens and the cell's edit button keeps the command; code blocks that scroll
  or wrap, a switch for notes' code blocks and diffs, not cells (Settings, beside wrapping long lines).

### One action in two panels

An action sits in a second panel only when it's a step in a job that panel does, or acts on something with a subgroup
there; being related isn't enough (PNL-D11). It's the same command in both places, keeps its last letter where the
subgroup allows, and each tree marks the other place. The pairs: insert a link (`ctrl+f k i`, `ctrl+k i`); next /
previous problem (`ctrl+f g e`, `ctrl+k e e`); next / previous misspelt word (`ctrl+f g s`, `ctrl+k s s`); copying a
link's target (`ctrl+f k y`, `ctrl+l y k`), the problem (`ctrl+k e y`, `ctrl+l y e`), the cell (`ctrl+k c y`,
`ctrl+l y c`) and a picture's path, caption or image (`ctrl+k v p` / `c` / `i`, `ctrl+l y v p` / `c` / `i`). The
problem's and the cell's copies take `y` in CONTENT, since their `ctrl+l y` letter clashes (`e`) or names the subgroup
(`c`).

## MODIFIED design/tui.md § Modes and dispatch

(PNL-T1, PNL-T6.) After KEY's changes, the panels add a layer, and READ's vim layers go:

| Layer | Owns keys | Examples |
| --- | --- | --- |
| panel | its tree's keys at its level and above, digits, its entries' direct keys, undo, redo, `escape` | FIND |
| a character | the next key, as a character | a surrounding mark, while typing or in SELECT (KEY-D10, PNL-D18) |

The visual layer goes: SELECT does its work. READ's count before a move, `f` and `t` waiting for a character, and the
`z`, `[`, `]`, `g` and `y` prefixes go with the vim keys (§ READ's keys). **Dispatch order:** a paste first, then an
overlay (a list or prompt opened from a panel sits above it), then a pane's filter while typing in it, then a `cmd` key
with nothing of its own taken as its `ctrl` twin, then a key awaited as a character, as KEY has it, a panel open or not
(the mark SELECT's `t b` asks for, PNL-D18), then the jump labels while they show (EG-D3; a panel's entry shows them),
then — with a panel open — the panel: its tree at the level you're in, then each level above, a digit as a count, an
entry's direct key, `ctrl+z` / `ctrl+y`, `escape`; any other key flashes the panel's line and does nothing. Then, as KEY
has it, typing's keys, resize mode's, a pending sequence, the focused pane's keymap, a floating window's own keys and
the normal keymap, where the three chords open their panels from READ and EDIT alike. A paste while a panel is open goes
to SELECT, which pastes as `v` does and leaves; FIND and CONTENT ignore it (PNL-D18).

## MODIFIED design/tui.md § Overlays (the which-key popup)

(PNL-T1.) A panel's popup is the which-key popup, framed as today, with these differences: its border is in the
panel's role; its title names the panel and the level (`ctrl+f › g › go to`); its bottom border says that the top
level's other keys still work, beside the hint: `esc leaves · ? list` at the top, `top keys work · backspace up · esc
leaves · ? list` in a subgroup (PNL-T1), the box as wide as the hint as far as the screen allows. It stays while the
panel is open, shrinks to the chip after the first action, and `?` shows it again. A pending sequence's popup
(`space`, `ctrl+w`, `ctrl+t`) is as today. The one-key prefixes whose explanation sits in the title (DF-D31: `z`, `[`,
`]`, `g`, `y`) go with the vim keys; `ctrl+w`'s stays.

## MODIFIED design/tui.md § Screen layout (plan `3.1`) and § Compact status and task lifetimes

(PNL-T1, PNL-T4.) The mode segment names the open panel, `FIND`, `SELECT` or `CONTENT` (KEY-D20), in the panel's role;
SELECT with more than one cursor reads `SELECT · 3 cursors`. The third segment shows a count as it's typed in a panel.
Short of room, the panel's name shortens to its first letter, `F`, `S` or `C`, as the modes' names do (KEY-D24). With
more than one cursor, the third segment says `3 cursors` outside SELECT too (PNL-D21).

## MODIFIED design/tui.md § The cursor

(`home`: PNL-T2. The rest: PNL-T6.)

- `home` goes to the line's first non-blank character, then, pressed again, to its very start, as VS Code's does, in
  every view and mode (PNL-D8): the work of vim's `^`. On a source row (SOURCE view, the lens) it's the source line's,
  over the rows it wraps onto, as typing's is. `shift+home` selects to the same places (PNL-D26).
- With a Mac keyboard (`[input] keyboard = "mac"`), `alt+right` stops at a word's end; with a PC one it goes on to the
  next word's start, as today (`src/tui/shell/input/keys/bindings.ts:13`) (PNL-D15).
- `ctrl+\` and `ctrl+shift+\` find the matching bracket by typing's rule in every view: the bracket just after the
  cursor, else just before, as VS Code's (PNL-D20). `%` goes, and its rule with it.
- READ's other moves are typing's that don't edit: the arrows, `home` / `end`, the page keys, `alt` and `ctrl` with
  them, as KEY gives them (KEY-D6), and reading's (`ctrl+f space`). `ctrl+end` goes to the note's last character, in
  either view, as typing's goes to the note's end, and `shift+ctrl+end` selects to there; a line jump by its number
  (`ctrl+f 42 l`) still goes to the line's start (PNL-D35).
- A selection left in READ (SELECT's `esc`, a drag, `ctrl+k k`, `shift` with a move) is typing's: a move with `shift`
  grows it, one without lets it go; the chip says READ. The selection keeps its kind, by character or by whole rows
  (`ctrl+l l`, a text object of whole lines); a move extends it only when asked (PNL-D34).

## MODIFIED design/tui.md § Editing (plans `4.3`, `4.4`, `4.5`)

(PNL-T3, PNL-T4.) Visual mode's work goes to SELECT: Visual mode goes from READ, and its text objects, growing and
shrinking are SELECT's `i`, `o`, `g` and `shift+g`. `shift` with a move still selects, in every view and mode. Several
cursors: § Which-key panels § Several cursors. The palette commands KEY-D10 left without a key while typing (join,
reflow, unwrap, toggle case, the surrounding marks, moving the line) are SELECT's `t` entries too.

## MODIFIED design/tui.md § SOURCE view (plan `4.13`) and § The lens: live preview (plan `4.14`)

(PNL-T5.) `ctrl+k` opens CONTENT, from every view and mode; `ctrl+k k`, or `ctrl+k` twice, switches the view as
`ctrl+k` does after KEY-T7, keeping the mode, the cursor and the selection. `i`, `a`, `o` and `shift+o` are READ's only
plain letters (PNL-D12); `shift+i`, `shift+a` and `g i` go: `i`, then `home` or `end`, which go by the whole line
while you type; stepping back to the last change (`ctrl+f v c`), then `a`, does `g i`'s job.

## MODIFIED design/tui.md § History (plan `3.6`), § Files in the explorer (plans `18.1`–`18.10`)

(PNL-T2.) `ctrl+o` no longer goes back (`src/tui/shell/input/keys/bindings.ts:119`): back and forward are `ctrl+f b` and
`ctrl+f shift+b`; a peek's own are `b` and `shift+b` (PNL-D24). `ctrl+shift+n` no longer makes a folder
(`src/tui/shell/input/keys/bindings.ts:357`): it's `ctrl+f p f n`. Both keys are free (PNL-D2).

## MODIFIED design/tui.md § What's under the cursor (plans `19.12`, `19.13`)

(PNL-T5, PNL-T6.) It is `ctrl+k h`, in every view; `shift+k` goes (`src/tui/shell/input/keys/bindings.ts:207`). In the
editing views it finds a link from the text, as following a link does.

## MODIFIED design/rendering.md § Document HTML (`2.2`, HTML-D1–HTML-D4)

(PNL-T5.) HTML details keep open or closed across edits: today they reset on every edit
(`src/tui/documents/views/html.ts:14-20`). `ctrl+k f` opens or closes the details the cursor is in, from its body too,
and from the lens.

## MODIFIED design/lsp.md § The client for code (`19.x`)

(PNL-T5.) A language server's edits (renaming in code, code actions, formatting) refuse a read-only, deleted or
non-UTF-8 file first, with the reason, as note edits do (PNL-D7). Today `applyWorkspaceEdit` doesn't check
(`src/tui/documents/diagnostics/languages/workspace-edits.ts:39-65`; read, not run).

## MODIFIED design/terms.md

**Which-key panel**: a which-key popup that stays open as a mode, opened by its own `ctrl` chord: `ctrl+f` FIND,
`ctrl+l` SELECT, `ctrl+k` CONTENT. Not "panel" alone (PNL-D23): the git panel and the Problems panel are side panes.

## The keys after this workstream

### READ's keys

READ keeps, in both views: `i`, `a`, `o` and `shift+o` into EDIT (PNL-D12); `enter` following the link under the cursor,
in RENDER · READ and SOURCE · READ (PNL-D20); `escape`; the three panels' chords; typing's keys that don't edit
(KEY-D6); the function keys and `ctrl` keys that stay beside the panels (PNL-D2); `space`, for the app's keys that wait
for their panels (§ The app's keys); `?`. Where each vim key's work goes:

| READ today | After this workstream |
| --- | --- |
| `h` `j` `k` `l` | the arrows; `ctrl+f space j` / `k` |
| `w` / `b`; `e` | `alt+right` / `alt+left`; `alt+right` with a Mac keyboard (PNL-D15) |
| `0`, `^`; `$` | `home` (first non-blank, then the line's start); `end` |
| `{` / `}` | `alt+up` / `alt+down` |
| `g g` / `shift+g` | `ctrl+home` / `ctrl+end` (the last character); `ctrl+f space g` / `shift+g` |
| `shift+h` / `shift+m` / `shift+l` | `ctrl+f space shift+h` / `shift+m` / `shift+l` |
| `z z`, `z t`, `z b` | `ctrl+f space z` |
| `ctrl+d` / `ctrl+u` | `alt+pagedown` / `alt+pageup`; `ctrl+f space d` / `u` |
| `f`, `t`, `shift+f`, `shift+t`, `;`, `,`, `s`, `g w` | `ctrl+f j`; `ctrl+f f`, then `ctrl+f n` |
| `%` | `ctrl+\` |
| `/`; `n` / `shift+n`; `*` / `#` | `ctrl+f f` (a peek's `f`); `f3` / `shift+f3`, `ctrl+f n`; `ctrl+f w` / `shift+w` |
| `[ [` / `] ]` | `ctrl+f g shift+h` / `ctrl+f g h` |
| `] f`, `] a`, `] o`, `] t` and their `[` | `ctrl+f g m`, `g a`, `g o`, `g t` and their `shift` |
| `] l`, `] s`, `] d`, `] c` and their `[` | `ctrl+f g k` (a peek's `k`), `g s`, `g e` (also `f8`), `g g`; `shift` |
| `g ;` / `g ,` | `ctrl+f v c` / `shift+c` |
| `g d`, `g y`, `g shift+i`, `g r` | `ctrl+f g d` (also `f12`), `g y`, `g i`, `g u` (also `shift+f12`) |
| `g f`, `g x` | `enter`, `f12`, `ctrl+f k f` |
| `g t` / `g shift+t` | `ctrl+tab` / `ctrl+shift+tab` |
| `shift+k` | `ctrl+k h` |
| `v`, `shift+v`; Visual's `o`; `v i w` | `ctrl+l`, `ctrl+l l`; `ctrl+l s`; `ctrl+l i w` |
| `y y`, `y`; `y p`, `y r`, `y l` | `ctrl+c`, `ctrl+l c`; `ctrl+l y p`, `y r`, `y k` |
| `z p`, `z h` / `z l` | `ctrl+k v s`, `v left` / `v right` |
| `z =`, `z g`; `z a` | `ctrl+k s c`, `s a`; `ctrl+k f` |
| `u` / `shift+u` | `ctrl+z` / `ctrl+y` |
| `q` | `ctrl+w q` (PNL-D20) |
| a count | digits in a panel (PNL-D5) |
| `shift+i`, `shift+a`, `g i` | `i`, then `home` or `end`; `ctrl+f v c`, then `a` |

`u`, `shift+u`, `g t` and `g shift+t` go because a direct key does each one's work (PNL-D12); `ctrl+d` and `ctrl+u`
because KEY kept them in the read view for its phase alone (KEY-D6). `q` goes as they do (PNL-D20), in a floating
window too: it closes on `esc`, and the scratch, which `esc` never closes, on `ctrl+w q` (PNL-D34). The commands only
those keys ran go with them, and a binding naming one says what does its work now; a user's own binding of a removed
key is theirs, and read (PNL-D34). `:` stays until
running a command has a place of its own, as `?` stays; `tab` doesn't step through links again, `ctrl+f g k` does
(PNL-D20).

### The app's keys that wait for their panels

They stay as they are until their panel is designed (PNL-D13), 44 rows of the key table:

- windows and panes: resize mode (`space w r`); the explorer, the outline and footnotes (`space e`, `space o`,
  `space n f`);
- git: the panel (`space g g`), the change's preview, undo, stage and unstage (`space g enter`, `space g d`,
  `space g s`, `space g u`), this branch's commits (`space g l`), the line's web link (`space g w`);
- Settings: UI settings, theme, glyphs, readable width, zen mode, the cursor row's highlight, line numbers, mouse
  (`space u u`, `space u t`, `space u g`, `space u shift+w`, `space u z`, `space u l`, `space u n`, `space u m`);
- problems: the problems bar and marks (`space u d`, `space u shift+d`), the Problems panel (`space v p`), this file's
  problems (`space f q`);
- the scratch: open it, on the right, add, delete an entry, clear it (`space s s`, `space s r`, `space s a`,
  `space s x`, `space s d`);
- the views: the lens (`space n l`), its size (`+`, `-`, `=` in the palette since KEY-D10);
- the notes folder: reindex, folder info, give or take `.slipbox/`, symlinks answered, which copy a folder's links open,
  the vault's name (`space v r`, `space v i`, `space v m`, `space v shift+m`, `space v l`, `space v shift+v`,
  `space v n`);
- slipbox itself: background work, about, reload the configuration, messages, all keys and commands, report a problem
  (`space b`, `space a`, `space v c`, `space m`, `?` and `space ?`, `space r`).

A `space` chord whose action one of the three panels holds goes with that panel's task, D274's groups shrinking with
them; `space k e`, editing the cell, goes with the `space k` group, the cell's edit button and the palette keeping its
command (PNL-D19). Another 28 rows of the key table have a direct key and no panel entry; they stay until their panels
too: the window chords but resize mode (`space w v`, `s`, `h` / `l`, `j` / `k`, `w`, `shift+h` / `shift+l`, `shift+j` /
`shift+k`, `x`, `q`, `o`, `=`, `>` / `<`, `+` / `-`); the tab chords (`space t c`, `t`, `n`, `p`, `1…9`, `shift+h`,
`shift+l`, `q`, `m`, `o`, `shift+q`); save and save all (`space f w`, `space f shift+w`); wrapping long lines
(`space u w`); quitting (`space q q`). Each side pane keeps its single-key shortcuts (PNL-D13).
