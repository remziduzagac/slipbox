// Command specs: search, tasks, editing, the switcher and the palette.

import type { CommandSpec } from "../contracts";

const I = null; // interaction: needs a human at a terminal

export const EDITING_SPECS: CommandSpec[] = [
  {
    id: "search.open",
    title: "Search here",
    cli: "slipbox search <words…>",
    desc: 'Notes ranked by the words as you type: "a phrase", prefix*, -not, title:, #tag, path:; enter opens one at its match',
  },
  {
    id: "find.substitute",
    title: "Substitute: s/old/new/",
    cli: "slipbox replace <note> <old> <new> --regex --first-per-line [--lines A-B]",
    desc: "Vim's :s — on this line, % the note, '<,'> the selection; g all on a line, i ignore case, c confirm",
  },
  {
    id: "find.next",
    title: "Next match",
    cli: "slipbox find <query> <note>",
    desc: "Moves to the next match after the cursor, wrapping at the end",
  },
  {
    id: "find.prev",
    title: "Previous match",
    cli: "slipbox find <query> <note>",
    desc: "Moves to the previous match before the cursor, wrapping at the top",
  },
  {
    id: "find.word_next",
    title: "Find the word under the cursor",
    cli: "slipbox find <word> <note> --whole",
    desc: "Searches for the whole word under the cursor, forward (vim's *)",
  },
  {
    id: "find.word_prev",
    title: "Find the word under the cursor, backward",
    cli: "slipbox find <word> <note> --whole",
    desc: "Searches for the whole word under the cursor, backward (vim's #)",
  },
  { id: "find.clear", title: "Clear find highlights", cli: I, desc: "Removes the find highlights" },
  {
    id: "task.toggle",
    title: "Toggle task",
    cli: "slipbox task <note> <line>",
    desc: "Ticks or unticks the checkbox of the task item at the cursor; a click on [ ] does too",
  },
  {
    id: "edit.insert",
    title: "Insert before the cursor",
    cli: I,
    desc: "Types before the character under the cursor: from READ into EDIT, the lens or SOURCE view's (i)",
  },
  {
    id: "edit.append",
    title: "Append after the cursor",
    cli: I,
    desc: "Types after the character under the cursor, from READ into EDIT (a)",
  },
  {
    id: "edit.insert_line_start",
    title: "Insert at the line's start",
    cli: I,
    desc: "Types before the line's first non-blank character, from READ into EDIT (shift+i)",
  },
  {
    id: "edit.append_line_end",
    title: "Append at the line's end",
    cli: I,
    desc: "Types at the end of the line, from READ into EDIT (shift+a)",
  },
  {
    id: "edit.open_below",
    title: "Open a line below",
    cli: I,
    desc: "A new line under this one (continuing a list), typing into it, from READ into EDIT (o)",
  },
  {
    id: "edit.open_above",
    title: "Open a line above",
    cli: I,
    desc: "A new line over this one, with its indentation, typing into it, from READ into EDIT (shift+o)",
  },
  // Reflow (EG-D12): a note's paragraphs wrapped to a width, or joined back to one line each.
  {
    id: "edit.reflow",
    title: "Reflow paragraphs",
    cli: I,
    desc: ":reflow [width] — the selection's paragraphs, else the cursor's, wrapped to the width: editor.text_width, else markdownlint's MD013, .editorconfig, 80",
  },
  {
    id: "edit.unwrap",
    title: "Unwrap paragraphs",
    cli: I,
    desc: ":unwrap — the selection's paragraphs, else the cursor's, each joined back to one line",
  },
  // Surround (EG-D8): a pair of marks taken out or changed, the mark asked for next; one is put around a selection by
  // typing it over the selection.
  {
    id: "edit.surround_delete",
    title: "Delete the surrounding marks",
    cli: I,
    desc: "Then a mark: the nearest pair of it around the cursor or the selection taken out, the text kept: (, *",
  },
  {
    id: "edit.surround_change",
    title: "Change the surrounding marks",
    cli: I,
    desc: "The mark there, then the one wanted: the nearest pair around the cursor or the selection changed: * ` turns italic into code",
  },
  {
    id: "edit.join",
    title: "Join lines",
    cli: I,
    desc: "Joins the line below onto this one with a space, or the selection's lines into one",
  },
  {
    id: "edit.cut",
    title: "Cut",
    cli: I,
    desc: "Cuts the selection — or, nothing selected, the cursor's line — to the clipboard, while typing (ctrl+x)",
  },
  {
    id: "edit.delete",
    title: "Delete the selection",
    cli: I,
    desc: "The selection taken out, not copied; with none, the character after the cursor, as delete does while typing",
  },
  {
    id: "edit.paste",
    title: "Paste",
    cli: I,
    desc: "Pastes the clipboard while typing: at the cursor, a copied line above its line, over the selection (ctrl+v)",
  },
  {
    id: "edit.toggle_case",
    title: "Toggle case",
    cli: I,
    desc: "Flips the case of the selection, else of the character after the cursor, moving past it",
  },
  {
    id: "edit.undo",
    title: "Undo",
    cli: I,
    desc: "Undoes the last change: what was typed until a move, a command or escape, or a command's own",
  },
  { id: "edit.redo", title: "Redo", cli: I, desc: "Redoes what undo undid" },
  {
    id: "edit.select_all",
    title: "Select all",
    cli: I,
    desc: "The whole text selected, the cursor at its end: cmd+a, and ctrl+a with a PC's keyboard ([input] keyboard)",
  },
  {
    id: "file.save",
    title: "Save",
    cli: "slipbox write <note> --stdin",
    desc: "Writes the file's changes to disk",
    formerly: ["note.save"],
  },
  {
    id: "file.save_all",
    title: "Save all",
    cli: I,
    desc: "Saves every file with unsaved changes, open in a tab or not",
    formerly: ["note.save_all"],
  },
  {
    id: "file.save_force",
    title: "Save over a changed file",
    cli: "slipbox write <note> --stdin",
    desc: "Writes the file even though it changed on disk since it was loaded",
    formerly: ["note.save_force"],
  },
  {
    id: "file.revert",
    title: "Reload, dropping changes",
    cli: "slipbox read <note>",
    desc: "Throws away unsaved changes and loads the file as it is on disk",
    formerly: ["note.revert"],
  },
  {
    id: "note.resolve",
    title: "Resolve a conflict with the file",
    cli: I,
    desc: "The note changed on disk and here: load theirs, keep yours, see the diff, or merge",
  },
  { id: "app.save_quit", title: "Save and quit", cli: I, desc: "Saves every changed note, then quits" },
  { id: "app.quit_force", title: "Quit without saving", cli: I, desc: "Quits, throwing away unsaved changes" },
  {
    id: "switcher.open",
    title: "Quick switcher: find a file",
    cli: "slipbox ls",
    desc: "Opens a note or file by typing part of its name, a symbol after #, or a path",
  },
  // Lists of places (EG-D2): where a pick opens, and the last list again.
  {
    id: "list.open_where",
    title: "Open the pick where…",
    cli: I,
    desc: "Asks where the list's selected place opens: here, in the split or in a new tab — the last list's, from the palette",
  },
  {
    id: "list.resume",
    title: "The last list again",
    cli: I,
    desc: "Opens the last list of places again as it was: its query, its rows, the one selected",
  },
  {
    id: "outline.pick",
    title: "Find a heading in this note",
    cli: "slipbox outline <note>",
    desc: "Jumps to a heading by typing part of it",
  },
  {
    id: "palette.open",
    title: "Command palette",
    cli: "slipbox commands",
    desc: "Runs any command by name, or an :alias",
  },
  {
    id: "file.open",
    title: "Open a file",
    cli: "slipbox render <note>",
    desc: "Opens a note or file by its name or path (:e)",
    formerly: ["note.open"],
  },
  {
    id: "file.open_path",
    title: "Open a file by its path",
    cli: I,
    desc: "Asks for a path (~ is home), its folders and files completed as you type; opens the file, as :e does",
    formerly: ["note.open_path"],
  },
];
