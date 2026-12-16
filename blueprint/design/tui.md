# The TUI

The reader — it browses, renders, selects and copies text, holds several notes and follows external changes (D26, D137)
— and the editor: task checkboxes, hand-off to `$EDITOR` or a running nvim, SOURCE view and the lens (live preview),
each typed in as a desktop editor types (KEY-D2), saving, autosave and the conflict prompt (D134, D144). Every write to
a note goes through one path ("Writing notes"); besides notes it writes its own state and the scratch.

**Every key is in [keys.md](../../docs/manual/keys.md).** This document covers how the parts behave.

Code, in `src/tui/`:

| File | Role |
| --- | --- |
| `app/runtime/app.ts` | shared state (tabs, windows, buffers, panes, overlays, messages) and feature wiring |
| `app/clipboard/clipboard.ts` | serial clipboard helpers, immediate OSC 52 and quit cancellation |
| `app/runtime/contracts.ts` | independent host, buffer-view, tab, pane, overlay and startup records |
| `app/runtime/startup.ts` | initial session/UI restoration and first-window/explorer admission |
| `app/settings/ui-state.ts` | UI defaults, including the configured URL display policy |
| `app/notifications/messages.ts`, `toasts.ts` | message deduplication, draw guard and notification deadlines |
| `app/notifications/first-steps.ts` | the first-steps hint (FR1) and the keys that start typing from a view |
| `documents/buffers/opening.ts` | buffer admission, path identity, graph claims and read-only reasons |
| `documents/navigation/opening.ts` | ordered note/tab opening, pinned/floating rules and navigation history |
| `documents/views/policy.ts` | new views, render eligibility, cursor placement and lazy-layout invalidation |
| `shell/screen/frame.ts` | terminal title, frame completion and recovery from drawing failures |
| `documents/tools/navigation.ts` | the four shared row-selection commands of outline, Info and footnotes |
| `app/settings/`, `workspace/session/` | keymaps, theme, UI settings/reload; saved workspaces and positions |
| `documents/views/`, `documents/editing/lens/` | view layout/scrolling, SOURCE, lens and code blocks |
| `shell/input/` | ordered keys/pastes, which-key and its panels, mouse routing/gestures, a key awaited as a character |
| `shell/overlays/`, `documents/tools/info/properties.ts` | shared floating UI; document properties editing |
| `shell/panels/`, `workspace/history/` | panel widths/filter/focus mechanics; workspace history |
| `workspace/explorer/` | Explorer state and cache; row, navigation and action mechanisms; disk reads and marks |
| `documents/navigation/` | following/linking, peek, opening and editor handoff |
| `documents/tools/` | shared active-view tools: Info/properties, outline and footnotes, including painting |
| `workspace/git/` | Git state, panel/input/selection, branch/repository views, remote operations and rebase |
| `workspace/git/views/` | diff/review/merge windows and their Git-specific interaction |
| `documents/diagnostics/` | Problems, spelling, syntax/server/linter lifecycle and language interaction |
| `windows/layout/`, `windows/drawing/` | global tabs and their split views; layout, tab strip and window drawing |
| `workspace/vaults/`, `workspace/explorer/files.ts` | active vault switching; Explorer file operations and trash |
| `workspace/search/`, `documents/search/` | vault search/tags/types; in-document find and replace controls |
| `app/runtime/watch.ts`, `documents/saving/` | graph/watch delivery; saving/autosave, conflicts and quit |
| `documents/media/`, `documents/export/`, `app/scratch/` | picture/export interaction and scratch coordination |
| `app/distribution/` | update/report interaction, restart and handover (§ Reporting a problem) |
| `actions/documents/`, `workspace/`, `shell/` | command-area implementations, joined by `actions/actions.ts` |
| `shell/overlays/palette.ts`, `match.ts` | command/help lists; shared matching and ranking |
| `documents/buffers/`, `documents/editing/` | text, history, layout caches, cursor/source/lens/completion |
| `shell/screen/` | frame composition, top/status bars and shared geometry below feature drawing |
| `shell/terminal/canvas.ts` | drawing surface and the headless TextCanvas |
| `shell/terminal/run.ts`, `opentui.ts` | the only OpenTUI binding |

## Feature controllers

App owns the single buffer map, text/undo through each NoteBuffer, shared window/pane state and the sole
`App.writeBuffer` note-write gate. It keeps controller wiring and startup/disposal order. Opening, view, initial-window,
message and frame policy use separate live capability contracts and callbacks for the existing editing, graph catch-up
and drawing clients; none imports App. App forwards the existing methods, helper exports and types. The view policy's
foreign-buffer catch-up WeakSet keeps its module lifetime. Drawing still runs inside the same nested message guard.

The `shell/input/keys.ts` and `vim.ts` entry points preserve their exports. `keys/` separates binding tables (including
ordered window/tab additions), context bindings, help/groups, aliases and terminal decoding. `vim/` separates state
records, grammar, motion ranges, operators, edit effects and replay; App keeps its one Vim state and buffers.
`mouse.ts` keeps input bookkeeping, pointer/hover state and button-down dispatch. `mouse/gestures.ts` owns the original
click history and active drag, while `mouse/routing.ts` handles overlays, the wheel and hot regions through App.
These interaction clients retain live App types; they do not load App at runtime or import their own entry point.

Panel visibility/focus transitions live in `shell/panels/focus.ts`, behind only their six current host capabilities.
`Panels` passes App through the narrow state contract and supplies the current-width predicate, so replaced pane/UI
state is read from its owner. Positions, filters,
resize behavior and active-view selection stay in their existing owners. The location selectors under
`shell/screen/topbar/` read explicit data contracts and use core's Git-operation observation; they do not load the
Git interaction coordinator. App still owns the buffers, focus and shared state and remains the note-write gate.

Feature-only state belongs to the App-owned controller; shared state and explicit startup/disposal wiring stay in
App (D235, ORG-D1). Clipboard serialization and notification scheduling have separate collaborators. Their live
capabilities expose actual needs without copying state or creating a second mock App. App-backed integration tests
retain wiring, write refusal, focus and disposal coverage.

Buffer layout bodies live in `documents/buffers/layout/`, while NoteBuffer retains text, history, marks, caches and
reset sites. Source mechanisms, lens visibility and completion context/items stay below their interaction controllers.
Peek separates contracts, presentation, synchronization and interaction with one owner for its queues/probe/caches.
Problems presentation and language protocol helpers stay below diagnostics controllers, which retain timers,
cancellation, trust and buffer identity. Feature drawing is called explicitly by screen composition; primitives do
not import their composer. Top/status bars compose data from their actual owners (ORG-T36–T38).

## Ownership verification and separate adjustments

The implemented model keeps one App buffer map and a global tab list; a tab contains one or two views
(`app/runtime/app.ts`, `app/runtime/contracts.ts`, `windows/layout/windows.ts`). Splitting shares a NoteBuffer and
undo history while each view keeps its cursor, selection, scroll and mode. Workspace session persistence stores this
tab-with-views arrangement (`3.3`, `3.15`), not windows containing independent tab lists.

The shared right tools read `app.view`: the floating editor when present, otherwise the active view of the active
tab. Panel positions are keyed by tool kind, and outline fold/scroll state resets when its buffer key changes;
per-document restoration is not promised. App keeps one active vault context while supporting home, Elsewhere,
peeks and read-only outside-vault tabs (VV, `17.10`). Local editing mutates the TUI buffer; clipboard delivery checks
focus/version and saving keeps the common synchronous write gate.

The [later work](../roadmap.md#later) retains the proposed window/tab hierarchy, document-tool context/lifetime and
version/update placement changes. Those proposals do not follow from the folder names. The original source probes
and their limits remain in the [ORG ownership assessment][org-ownership]; they are historical evidence, not a general
latency or race-safety guarantee.

[org-ownership]: ../workstreams/archive/code-organization/design.md

## Screen layout (plan `3.1`)

```text
 slipbox                    ◈ notes · main ↑2            0  0.5.0     ← permanent top bar
━━━━━━━━━━━━━━━┳━━━━━━━━━━━┳━━━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━  ← the frame's top rule
 ≡  Explorer   ┃ 1 index × ┃ 2 alpha × ┃                             ┃ +3  ← left rail (tinted) · explorer ┃ tab strip
 ◷             ┣━━━━━━━━━━━┻━━━━━━━━━━━┻━━━━━━━━━━┳━━━━━━━━━━━━━━━━━━┻━━━  ← the strip's rule, the outline under it
    ▾ notes    ┃ § Heading › Sub       R L S┃ Outline            ▤   ← window header (tinted) ┃ outline · rail
    ├─  beta   ┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
    └─  alpha  ┃ ▌ Sub                            ┃ ▾ Heading              ← explorer ┃ note ┃ outline
               ┃ Text with the █ursor on it…      ┃ └─  Sub                ← (both panes optional)
               ┃                                  ┃
        ┌─ C-f › k › links ─────────────────────┐ ┃                        ← which-key popup, while keys are pending
        │ f → Follow link      b → Backlinks: n…│ ┃
        │     Opens the link…      Lists the no…│ ┃
        └──────────── backspace up · esc cancel ┘ ┃
━━━━━━━━━━━━━━━┻━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┻━━━━━━━━━━━━━━━━━━━━━━  ← the frame's bottom rule
 RENDER │ READ  alpha.md ↻ reloaded  ● watching  → beta.md (resolved)  L12:7 40%  ← status line
```

**The frame.** Right under the top bar, a `━` rule in the `border` role runs across the top of
everything: the explorer and the tab strip, which spans the note and the outline. A second runs
under the strip, over the note and the outline, starting at the explorer's border. A
third runs across the bottom of the explorer, the note and the outline, right above the status line.
Windows' header rules and the vertical borders complete it. Where rules and borders meet, one pass
picks the box glyph from the lines that meet there: `┳` where a border starts under a rule, `┻`
where it ends on one, `┣` `┫` `╋` where it continues through, and the corners `┏` `┓` `┗` `┛`
(ascii: `+`). Borders are always the plain `border` colour; focus shows as brightness (see the side
panes). Zen mode has no frame. The lines are light by default (`ui.lines = "light"`: `─ │ ┬ ┴ ├ ┤ ┼`);
`ui.lines = "heavy"` draws them as shown here, `━ ┃ ┳ ┻ ┣ ┫ ╋`. Tables in the note are always light.

**The terminal's title** is `slipbox — <the file on screen>` (its path in its vault), else the
folder open in its place: told when it changes, its control characters stripped.

**The top bar** is permanent, including zen (VB-D3, VB-T2, #86). `draw-topbar.ts` draws its sections, each a group
of segments (`Segment`, D269):

- at the left, the branding, `slipbox` (`top:brand`, `app.about`), and right after it, when a newer version is
  available, a green arrow (`top:upgrade`, `app.about`, the theme's `upgrade_available`, VB-D7, VB-T7). No version:
  About has it;
- at the right, Where you are: explorer zoom (`top:zoom`, `explorer.focus`), workspace labelled by its vault, or home
  folder (`top:vault`, `vault.open`), branch with tracking and operation (`top:branch`, branches menu), changed-file
  count (`top:changed`, `git.focus`). The vault remains in Info. Workspace ownership remains per branch, home folder,
  home or vault fallback (VB-D4, VB-D6);
- at the right end, the permanent work count (`top:work`, `background.open`, `space b`), dim at zero and bright
  otherwise, and the messages count (`top:messages`, `messages.open`, `space m`): the messages said since the list was
  last opened (`Messages.unseen`, set back by opening it), dim at zero, `warn` or `error` when one of them is a warning
  or an error, as the status bar draws a message.

`topbar_group` supplies a section's faint background. Sections have spaces between them and Nerd rounded ends, plain
ends in Unicode and ASCII. Segments have a dim thin separator and individual hover regions. Names pass through
sanitize and widths through core/foundation/text/width.ts. Short of room, the work and messages counts shrink to their
icons, then go; then tracking, cut branch, branch and changed count give way. The branding and its arrow stay. Zoom
and workspace keep their icons and shortened names, paths cut from the front.

**About** (`app.about`, `space a`, `about.ts`): a line on what slipbox is, the version rows (full version, channel,
previous version, an available one with its release notes and Upgrade, or a package manager's command), then Start
here: all keys and commands (`help.open`) and the palette (`palette.open`), run from it with `enter`, their keys as
configured (`keysFor`), and the leader that opens the which-key, a row to read.

`Background`, owned by App, tracks task progress, start time, cancellation and supported restart/pause closures.
Its live list updates elapsed seconds once a second while open; the bar needs no spinner timer. Named commands
`background.cancel`, `.restart`, `.pause` and `.dismiss` back the list's Stop, Restart, Pause/Resume and Dismiss rows
and keys `s`, `r`, `p`, `d`. Indexing pauses between slices and reindexes the vault; export, fetch and server
startup can stop and restart; a downloading upgrade can stop until `current` moves. The list keeps five recent
outcomes (done, stopped, failed), plus older failures with errors until dismissed. Finished entries keep no closures.

About shows the full running version, channel, and the previous version recorded in the current install's
`versions/<version>/previous.json` before `current` moves. That version is information only. A newer version adds
its release notes link (`app.release_notes`, copies the address) and `app.upgrade`; other install methods show
`howToUpgrade` instead. Escape closes either popup. Narrowing preserves the previous order (VB-D7).

`ui.top_bar` is retired with a notice, removed from settings and keys. The status line has no location fallback.

**The window header** tops each window, between two rules: in a split the window's file name, then the breadcrumb, then
at its right the view buttons, and at the far right of the window at the top right, without the right rail, the
outline's `▤` (HDR-D1). In a split the name is `strong` in the active window and `dim` in the other, cut to half the
row. `ui.window_header = false` removes it, as do "Window header" in the UI settings list and the palette; zen mode, the
floating window and windows under 8 rows have none (HDR-D3). Without a header there are no header rules, the outline
starts at the top of the content, and a split window gets a plain title row (`tab` / `tab_active`). It is drawn by
`drawWindowHeader` (`src/tui/documents/views/draw-header.ts`), which `drawPane` calls.

**The view buttons** (VB-D1, KEY-D23) are ` R `, ` L ` and ` S ` in every glyph set: Render, Lens and Source. Render and
Source switch the view as `ctrl+k` does, keeping the mode; Lens opens the lens in EDIT from either view, and Render
clicked in the lens closes it to RENDER · READ. Each window keeps its own. Selected buttons use `view_read` and
`view_source`, and the Lens button, selected, typing's role, `mode_insert`; disabled buttons use
`topbar_button_disabled`, enabled buttons `topbar_button`. A click focuses the window, keeping unsaved text and typing
on in it, then runs `view.mode_read`, `view.mode_lens` or `view.mode_source`. Successful switches are silent; refusals
still explain why.

`Lens.canSwitch` is the header's parse-free availability check, `Lens.refusal` the command's refusal with its text.
Data changed since its last parse stays available until a switch checks it. Typing never parses it or switches
its presentation mid-edit. Data that does not parse, plain text and unsupported code have only SOURCE. Rendering
settings select the opening view and do not disable supported RENDER or its lens. Drawn buffers cannot switch.

The hit areas remain `mode:<window>:<read|lens|source>` for compatibility, checked and focused by the mouse.
Disabled and selected buttons keep their targets without hover. Which-key, completion popups and floating windows
occlude the header's targets as before. `modes.ts` keeps the internal `ViewMode` compatibility values (`rendered`,
`live`, `source`) without runtime imports, shared by the lens, mouse and header.

**Room** (HDR-D4). The header's row, from the right: `▤` where it is, then the buttons, then the breadcrumb between
the name and them. The buttons are three letters side by side, each with a space either side: ` R ` ` L ` ` S `, 9
columns;
at the least, the selected view's letter alone, 3. The
breadcrumb is drawn in the columns between the name and the buttons less one at each end, as now, and folds into them
as before. The buttons take the widest form that leaves the breadcrumb its least room: its narrowest form but `…`
alone — the icon and its space, `… ›`, and 8 columns of a heading, 14 columns — while the breadcrumb shows, whatever
headings the cursor is under and whatever the mode (a window's headings depend on it), so a window's form changes
only with its width (HDR-D7, HDR-D8); nothing when the breadcrumb is hidden. Past that, the breadcrumb folds further, as
`crumbLayout` does, until only `…` or nothing is left; the selected letter goes only where it doesn't fit beside the
name and `▤` (a split's window squeezed to its narrowest, about 12 columns). `modeButtons` (`draw-header.ts`) picks
the form, from the breadcrumb's least room, `crumbLeast`, beside `crumbLayout`. The name keeps its place (cut to half
the row, as now), and `▤` its.

**The breadcrumb**, on the header after the name, starts with an icon (`§`, ascii `#`) that opens the heading finder
when clicked, then the chain of headings that window's cursor is under, each cut to 40 columns. When they don't all
fit, the middle collapses into `…`: the first heading, `…`, and as many of the innermost as fit; then only the first
and the last, cut (down to 8 columns each); then `…` and the last; then `…` alone. Clicking `…` (or `ctrl+f g p`) opens
the whole path as a dropdown hanging under the header, centred across the screen, at least half its width (60 to 100
columns) and room for 8 entries between blank rows, framed like the other popups: one heading per row, each hanging
off the one above with `└─`, the current one marked `here` and selected. Typing filters it, as in every list (the
filter's row sits under the title); the arrows and `ctrl+n` / `ctrl+p` move, `enter` or a click jumps there as a
breadcrumb click does, `esc` or a click outside closes it. Clicking a heading focuses that window, puts its cursor on
the heading, and scrolls the heading to the window's first row (as far as the note's end allows). The header stays
above the first heading, so the text doesn't jump. `ui.breadcrumb = false` hides the breadcrumb alone: the header
keeps its name, its buttons and `▤` (HDR-D3). Without the right rail (below), the `▤` button sits at the header's
right end. Without a header or rail, the outline opens with `space o`.

The header has its own background, `breadcrumb_band` (`surface` blended into the page at 35%; the role keeps its
name, HDR-D1). The breadcrumb's icon is `breadcrumb_icon` (blue), outer headings `breadcrumb` (dim), separators
`breadcrumb_sep` (faint), and the heading the cursor is in `breadcrumb_current` (bold). A disabled button is
`topbar_button_disabled`: in italics in every theme, its colour halfway from an enabled one's to `surface2` (in the
terminal's palette colour 8, dim; without colour, dim; HDR-D5, HDR-D6).

Rules run above and below the header. The rule above is the frame's rule under the tab strip; the lower window of a
stacked split draws its own.

**The tab strip** sits under the top bar whenever a note is open, even with a single tab, on the
page's background like the top bar and the status line. A tab reads ` N name `: its number, the file
name with its extension, cut to 24 columns, and `↻` for 3 s after a reload; a pinned tab has a pin
(`⚑`) before its name. Each tab has a `×` to close it and a `┃` after it, joined to the rules above
and below the strip (`┳`, `┻`). The active tab is bright (`tab_active`) while the note has focus and
dimmer (`tab_active_idle`) otherwise; other tabs are `tab`. When the tabs don't all fit, the strip
shows a run of them that includes the active tab: from the first tab, scrolled just enough to bring
the active one in. A `+N` button at the far right, behind its own `┃`, counts the tabs left out;
tabs always stop before it, even when the one left has to be cut short, and clicking it opens the
tab list (`ctrl+t t`) to pick one. A tab holds the note and its outline but not the explorer, so
with the explorer open beside the content the strip starts after the explorer's border and spans the
note and the outline. The explorer runs from under the frame's top rule to its bottom rule, and
stays put when the strip appears or goes.

**Pinned tabs** (`ctrl+t m`, `space t m`, `:tabpin`) keep together at the left of the strip, in the order
they were pinned; moving a tab (keys or a drag) stays inside its group. A pinned tab keeps its note:
whatever would open over it — a link, `ctrl+p`, `:e`, the explorer — opens in a new tab instead.
Close others and close all skip pinned tabs (`ctrl+t q` closes one, being about that tab), and the
workspace keeps them.

**The status line** is about the file. From left to right:

- the view, `RENDER` or `SOURCE`, beside the mode, `READ` or `EDIT`, two segments divided by `│` (`|` in ASCII; VB-D1,
  KEY-D20); with a which-key panel open, the mode segment names it, `FIND`, `SELECT` or `CONTENT`, in the panel's role;
  SELECT with more than one cursor reads `SELECT · 3 cursors`. A third segment only when it has something to say:
  pending keys, a count as it's typed in a panel, `3 cursors` with more than one outside SELECT (PNL-D21), `RESIZE`,
  `JUMP`, the focused pane's name (`FILES`, `GIT`, `PROBLEMS`, `OUTLINE`, `FOOTNOTES`, `INFO`). The roles stay by name,
  since users' themes name them: `view_read` for RENDER, `view_source`, `mode_normal` for READ, `mode_insert` for EDIT;
  `view_lens` is no longer drawn but stays readable in a theme, as `lens` and `lens_band` do (KEY-D19's note);
- the note's path between back and forward, as an address bar's: `‹ notes/people/kenji-mori.md ›`. `‹` and `›` go back
  and forward in the focused window's history, each bright when there's somewhere to go, dim when not; hovered, one says
  where, above it (`back: home.md › Start here`; back past the vault's first place, the vault before). A click on the
  path opens the window's history above it, as a browser shows it: **Copy path** first (its absolute path; `ctrl+l y p`
  too), then the places — forward ones on top, the current one marked `●`, back ones under it, each its path and
  heading; a click or `enter` goes there (several steps at once). Cut from the front when short of room, so the note's
  own name stays; the arrows go only with it;
- a marker: `• unsaved`, `• unsaved ⚠ differs from disk` (after keeping yours in a conflict),
  `↻ reloaded` after an external change, or `✖ deleted on disk` — in symbols only (`• ⚠`) on a
  narrow screen, so the path and the position keep their room; then how many problems the file has of each severity
  (`✖ 1  ⚠ 3`; see "Problems where they are") — never what one says, which is the Problems panel's — clicked, the
  Problems panel on This file; with none, the panel's button, dim (`⚠ 0`; Nerd: an alert in a circle; ascii `!`),
  which opens it on All;
- whether external changes will show up: `● watching` (with a count of polled directories, if
  any), `⚠ not watching` when the watcher failed, `○ not watching` when it is off. It is
  dropped when the line is too short.

On the right it shows the link under the cursor and its status (`→ beta.md (resolved)`) in the rendered view (in source
mode and the lens the row is the link's own text, so none is named), then, while the explorer has the keys and its
cursor is on a `⊘` row, why that row isn't indexed (`⊘ not indexed: generated (node_modules), git-ignored`; VV-D9, D244:
`Marks.selectedWhy`) — gone when the cursor moves off, cut to the room left after the words and the link are dropped,
drawn after the mode chip when no file is open (after where you are, when the status line says it) — then the note's
words (`1,234 words`; the selection's, `12 words selected`; frontmatter not counted, each Han or kana
character a word; dropped first when short of room), then `tab N/M` when there are two or more tabs, then `L<source
line>:<column>` and the percentage (`all` when the note fits), which always shows — the source line of the text under
the cursor (a rendered paragraph's row holds several), and its column in the row's own text: a code cell's border and
padding before it aren't text, so they aren't counted. Find's progress is in its window's find row, not here.

**Find** (`ctrl+f f`) belongs to a window, so it's typed there: a row of its own under the
window header (or at the window's top when there's none), `› query` with the match count at its right
(`2/7`, `no matches`, `not a regex`) and two toggles before it, clickable and bright while on — `.*`
regex (`alt+r`) and `ab` whole words (`alt+w`), kept for the window's next search, and `⇄`
(`alt+h`), which opens and closes the replace row (below); a rule under it.
The query is plain text by default, smart case (a capital makes it case-sensitive); it matches the
note's text as a layout shows it — the look of a pane's filter. The row stays while the search is on
(`f3`, `shift+f3`, `ctrl+f n` move through the matches) and goes with it (`esc`, `:noh`); the text moves down
two rows while it's there. A window too short for it asks in a question's window (below).

**Replace** (`ctrl+r`, `ctrl+f r`, or `tab` or `ctrl+h` from the find field) is the same find row with a second
row under it: `⇄ replacement` with `replace` and `all` buttons at its right, the rule under both. It works on the
markdown, so a rendered window switches to editing first (`editor.edit_in`: SOURCE view or the lens)
and every match is a real place in the file. `tab` / `ctrl+h` and `shift+tab` move between the two
fields. In the replace field `enter` replaces the match at the cursor (or the next one) and moves on,
`alt+enter` or `alt+a` replaces them all as one undo step, `ctrl+n` / `ctrl+p` move between matches
without replacing, and `esc` closes both rows, keeping the edits and the search. While it's open the
count is of the note's text, so it's exactly what would be replaced; with regex on, the replacement
takes `$&`, `$1`–`$9` and `$$`. Opened on a selection within a line, the selection is the query;
across lines, the replacing stays within the selection's lines. Messages (`replaced 3 matches`) show
while the rows are open. The text moves down three rows.

Vim's `:s` ([keys.md](../../docs/manual/keys.md)) uses the same engine, `core/documents/editing/replace.ts`; with its
`c` flag the
same two rows ask at each match, `replace? y n a q` where the buttons were.

**Messages and questions never take a row of their own,** so the note never changes height for them.
Messages float as boxes at the top right of the content, hanging from the rule under the chrome at
the top of the window under them (its header, find and replace rows, which stay in sight),
newest on top and stacked down, four at most:
each framed in its level's colour with its glyph first — `✗` error, `!` warning, `·` info (ascii
`x`, `!`, `-`; an info message that starts with its own symbol, such as `↻`, keeps just that) —
and wrapped to three rows. Each shows 4 s (8 s an error) from the frame that first draws it — one said while slipbox
was busy, a start indexing, isn't gone before it's seen (#40); the same message again refreshes its box
rather than stacking a second. A message asks for its frame as it's said, whatever says it — a key's command, git
answering in the background (D263) — so it doesn't wait for the next key. One said while a frame is painted
(`App.whileDrawing`, around the host's whole paint) asks for no frame: OpenTUI would draw again at once for it, and
something said on every frame would keep drawing; it shows on the next frame drawn, which may be the next key's (a
spell checker's missing dictionary, said as a note is drawn). Clicking one opens the
messages list and clears the boxes. Timing is delegated to `app/notifications/toasts.ts`; App retains the messages,
visible boxes, per-click deduplication and drawing guard. If the wall clock moves back before a box's first-drawn
time, that box starts its normal lifetime again at the corrected time, keeping the next timer within four/eight seconds
rather than overflowing into repeated immediate wakeups (ORF-T1). Undrawn boxes keep their full lifetime for the first
frame. Message-history timestamps, deduplication and the ten-millisecond scheduling floor remain unchanged.
The existing timer is cleared on dismissal; its quit
behavior is unchanged. Popups and questions draw over them. On a screen too small for a box (under 30 columns), a
message takes over the status line while it shows.

**Questions** — anything slipbox asks: a name for a new note, a rename, "delete it?" — float in a
window of their own near the top of the content, framed like the lists: the question (wrapped, six
rows at most), the answer typed on its own row after `›` (its end kept in view as it grows), and
buttons at the bottom right, `OK enter` and `Cancel esc`. A yes-or-no question has no answer row and
`Yes y`, `No n` (`esc` is no too; `enter` isn't an answer). The buttons click; a click outside the
window cancels. The status line stays. Find's is in its window (above). On a screen too small for
the window (under 30 columns, or too short), a question takes over the status line — a yes-or-no
one ending `y / n` — and in zen, with neither bar, the screen's last row.

**Scrollbars.** The last column of each window is its scrollbar: a `▐` track (`scrollbar_track`)
with a `▐` thumb (`scrollbar` in the active window, `border` in the other); ascii `|` and `#`. The
explorer and the outline get the same bar in their last column while their rows overflow (the
thumb bright while the pane is focused). With wrapping off, each window's last row belongs to a
horizontal bar: a `▄` track and thumb under the text (ascii `-` and `#`), drawn when the note is
wider than the window; the row stays reserved when it isn't, so the text doesn't jump. A side pane
whose rows are wider than it scrolls sideways too: its rows are clipped instead of cut with `…`,
and its last row holds the same `▄` bar (only while they overflow). A code block that scrolls sideways has its own
`▄` bar on its last row, under its code (§ Code blocks that scroll). A picture shown at its own size that is wider than
its room has its own `▄` bar on the row under it
(§ Pictures in a window). Every bar can be clicked and
dragged; in a side pane that focuses the pane and pins its scroll, like the wheel. A horizontal
wheel or trackpad scrolls a side pane sideways as it does the note.

**Hover.** Buttons (the header’s mode buttons but the selected and the disabled), tabs and their `×`, `+N`, breadcrumb
headings and icon, the top bar's vault and branch, the
status path and which-key entries are drawn in the `hover` role while the mouse is over them. Rows in lists and
panes show their selection instead. After each frame what's under the pointer is worked out again from where it
last was, moved or clicked (`Mouse.rehover`, D261), and the frame drawn again once when that changed: whatever
came under a still pointer (the git panel's rows as git answers, a tab moved, a mode button a click there left
switchable once the mode changed back) shows its hover, not the one before it.

**Viewport-only (plan `3.2`).** Only rows on screen are drawn, and a layout is computed once per
width and cached on the buffer. A drawing failure never takes the app down: the screen says so on
its first row, it is reported once as an error message and the last frame's geometry is kept (tests
fail on it instead). A window narrower than 8 columns isn't drawn.

## The cursor

A reading cursor sits on the rendered text, in READ, its moves typing's that don't edit (PNL-D12).

- **Position:** a (row, column) pair, where a row is a rendered row and the column is a display column at the start of a
  grapheme, and the place in the source it shows (KEY-D4): its line and its column in that line, read from the row's
  spans ([rendering.md](rendering.md) § The layout IR); on a cell that maps to nothing, no place, and the cursor goes by
  its row and column. `cursor.ts` holds the motions as pure functions over the layout: characters, rows with a goal
  column, words (vim's word classes, each CJK character a word, empty rows as stops), row start and end, top and bottom,
  headings, and paragraphs (blank rows).
- **How it looks:** drawn by slipbox, not the terminal: the `cursor` role on its character,
  and the `cursor_line` band on its row (`space u l`). Under `NO_COLOR` the cursor is inverse
  video.
- **Scrolling:** the view keeps `ui.scrolloff` rows (default 3) between the cursor and the
  edges. The page keys, and `alt+pagedown` / `alt+pageup` by half a page, move the cursor with the view. The mouse wheel
  moves the view, and pulls the cursor along only as far as it must — inside a tall lens too,
  so the cursor is never on a row the lens hides.
- **What follows from it:** the link under the cursor is the one link commands act on; `ctrl+l y r` and `space s a` use
  the cursor row; find lands on the match; a click sets the cursor.

**READ's moves** (PNL-D12) are typing's that don't edit: the arrows, `home` / `end`, the page keys, `alt` and `ctrl`
with them, as KEY gives them (KEY-D6), and reading's (`ctrl+f space`). A count is typed in a which-key panel, before an
entry (PNL-D5).

- `home` goes to the line's first non-blank character, then, pressed again, to its very start, as VS Code's does, in
  every view and mode (PNL-D8). On a source row (SOURCE view, the lens) it's the source line's, over the rows it wraps
  onto, as typing's is. `shift+home` selects to the same places (PNL-D26).
- With a Mac keyboard (`[input] keyboard = "mac"`), `alt+right` stops at a word's end; with a PC one it goes on to the
  next word's start (PNL-D15).
- `ctrl+\` and `ctrl+shift+\` find the matching bracket by typing's rule in every view: the bracket just after the
  cursor, else just before, as VS Code's (PNL-D20). In RENDER they go by the text (`brackets.ts`), from the
  cursor's place as SOURCE view goes from its offset, and land on the cell the match's place maps to (snapped inward,
  below); on a cell that maps to nothing they do nothing. `ctrl+\` doesn't split, anywhere. These go by a Markdown
  note's text: a data file's RENDER keeps its messages pointing to SOURCE view.
- `ctrl+end` goes to the note's last character, in either view, as typing's goes to the note's end, and `shift+ctrl+end`
  selects to there; a line jump by its number (`ctrl+f 42 l`) still goes to the line's start (PNL-D35).

**Selection.** A selection is an anchor plus the cursor. It's made by `shift`+movement, in every view and mode, by
SELECT (`ctrl+l`; § Which-key panels), or by a drag; SELECT's `s` swaps the ends, and `esc` clears it. A selection left
in READ (SELECT's `esc`, a drag, `ctrl+k k`, `shift` with a move) is typing's: a move with `shift` grows it, one without
lets it go, `left` and `right` at its start and end (a selection by whole rows, its first row's start and its last row's
end; `selectionEdge`); the chip says READ. The selection keeps its kind, by character or by whole rows (`ctrl+l l`, a
text object of whole lines); a move extends it only when asked (PNL-D34). Copied text is the rendered text, which is
what you saw. A double-click on a link follows it once: the second click, landing in the note it opened, is swallowed.

**Into the lens and SOURCE view:** a switch of view from a rendered row keeps the cursor's place, as a row of the file's
text keeps its character: `i`, `a`, `o`, `shift+o`, `ctrl+k k` and `space n l` open the lens or SOURCE view
with its cursor on that character. One press goes into EDIT (KEY-D19): `i` types before the character, `a` after it.
Back in RENDER, the cursor goes to the cell of the place the lens's or SOURCE view's cursor was on, or the next
drawn cell on its line; where its line draws none after it, to its line. A cell that maps to nothing switches by the
cursor's line.

**From a place to its cell:** the cell whose source holds the place, so any place in `&amp;` is the `&` drawn from it. A
place on a character RENDER doesn't draw (a link's brackets and address, `**`, `[[`, an escape's backslash, a table's
delimiter row) snaps inward: the cursor and a selection's start to the next drawn cell, a selection's end to the
previous one, on the nearest line that has one when its own line has none that way (KEY-D14).

**Selecting by the text:** `alt+o` / `alt+i` grow and shrink a selection by the text's structure (`visual.grow`, EG-D7),
its ends taken to cells as above. Each step grows past any node that draws no more than is selected (a list item draws
what its paragraph does: its bullet maps to nothing). Text objects, SELECT's `i` and `o`, select by the text
(`structure.ts`), those taken by whole lines in SOURCE view (a section, a list item, a fenced block, a function, a
paragraph, brackets' inside on lines of their own) by whole rows, by the object's own kind (`selectObject`), the others
by characters, whatever was selected before: a word after whole rows is the word, as vim's `iw` after `V` is. On a cell
mapping to nothing, a text object and `alt+o` select the whole rows of the top-level block whose lines hold it (a list,
a table, a picture, a diagram); `alt+i` from there is the cursor alone again. Selecting to the note's top or bottom
(`ctrl+shift+home` / `ctrl+shift+end`, `alt+shift+home` / `alt+shift+end`, `ctrl+shift+up` / `ctrl+shift+down`,
`shift+cmd+up` / `shift+cmd+down`) goes onto the first or last row, on its first or last character with a place (past a
heading's bar), where `ctrl+f space g` and `ctrl+f space shift+g` go to its first non-blank: the selection starts or
ends on the text. Where that row has none (a picture, a table's border), the cursor goes onto it as `ctrl+f space g` or
`ctrl+f space shift+g` does, the view showing it, and the selection's range starts or ends on the text all the same: a
selection so made (`Selection.inward`) takes an end on a cell that maps to nothing as the nearest character inside it
that has a place. In SELECT the note's other top and bottom keys (`ctrl+home` / `ctrl+end`, `ctrl+up` / `ctrl+down`,
`cmd+up` / `cmd+down`) select as their `shift` forms do. A selection is drawn and copied by its range in the file
(KEY-D14): every visible cell whose place falls between its ends, so one between two places in a wrapped table cell or a
records table takes in that cell's text alone, not the other columns' text read in between. Copying gives those cells'
drawn text: row by row, each row's trailing blanks dropped, the rows joined by line breaks, an empty row between two
that have selected cells kept as an empty line, and a row of decoration (a code block's frame) left out, as is a row
drawn empty for a line with text (a picture's own rows, a code block's closing frame). Empty rows on both sides of rows
left out (a picture, a diagram, a code block's frame) make one gap, as many empty lines as their longest run: paragraph,
diagram, paragraph copies as the first, one empty line, the second. Empty rows with nothing left out between them, such
as two in a code block, stay as they are. A cell slipbox draws between two selected cells of its row (a wikilink's ` ›
`, a table's padding and inner border) is selected with them; one before the first or after the last on its row (a
bullet, a table's outer border) isn't. A selection with an end on a cell that maps to nothing, but for one made by
selecting to the note's top or bottom (above), and a line-wise one (`ctrl+l l`), go by their rows and columns.

**A drag** (KEY-D16, amended) goes by mode: in EDIT, the lens and SOURCE · EDIT, a drag, a double click or a triple
click only selects, and `ctrl+c` copies it, a drag past a row's end taking its last character, as a desktop editor's
does; in READ, in either view, a drag copies what it selects on release. A click on the text of the window typed in, or
on its header's view buttons, keeps typing there; any other click ends it, the lens closing.

## Buffers, views, tabs, windows (plan `3.3`)

Notes open as buffers, shown in tabs, with one split (D141):

- **Buffer:** one open file, with its source, parse, and layouts by width — and, for a note that asks for a picture
  (its own, or an embedded note's), by its window's room for pictures, its height, and the pictures it shows at their
  own size (§ Pictures in a window), so two windows on one note each size its pictures for themselves. A block that
  asks for a picture is kept in the block cache with what its pictures were sized for, and laid out again where that
  differs; other blocks are kept as before, and a note that asks for none isn't laid out again when only its window's
  height changes. Buffers are internal: there is no buffer list. They're keyed by path, so a note deleted on disk
  keeps its buffer.
  A file opened before it exists starts empty and clean (`newFile`, D267): its tab shows its path and `[new]`, beside
  the usual dirty mark once typed into. Quitting untouched asks nothing and writes nothing; unsaved text uses the
  usual warning. Saving makes its parents and file, removes `[new]` and says `saved <path>`. Another program's file
  at that name is a disk conflict, even if it appeared during the first write; writing over it needs confirmation.
  The conflict command can reopen this conflict while the new buffer is still clean.
- **View** (a window): a buffer plus its own cursor, top row, selection, find and history.
  Two windows may show one buffer.
- **Tab:** one window, or two in a split, with an orientation (side by side, or stacked) and a ratio (the first window's
  share). `ctrl+t c` (`tab.new`) in a split moves this window out into a tab of its own, the split gone; with one
  window, it opens its note in a new tab. Resize mode (`space w r`, or a `ctrl+w` step) changes the ratio, or the
  explorer or outline width, or the Problems panel's height, when one is focused: a split's ratio kept in the
  workspace, the widths and the height for the vault, across its workspaces.
  Side by side falls back to stacked below 80 content columns (a fixed width, not `ui.narrow_width`), and a stacked
  split too short for two windows (under 6 rows) shows only the active one. With a split, each window names its note on
  its header, bright in the active window (on a row of its own when the header is off). Pane widths stay between 12
  columns and half the terminal, and
  together leave the note at least 24; a split's ratio stays between 15% and 85%.

## Positions (plans `3.4`, `3.5`, `3.15`)

**Views store source anchors, not rows** (D98):

- **Top of the view:** the nearest heading above it, plus an offset and a fallback line, plus which
  row of that source line it is (a wrapped paragraph's, a table row's), so a resize and back
  returns the same top. A table's rules belong to the lines beside them (the header rule to the
  delimiter line, the bottom rule to the last row), so a cursor on one stays on it. On a reload the heading is
  found again by its slug and its occurrence index (else the first heading of that slug); if no heading has the
  slug, the absolute line is used, clamped (D98; `core/workspace/session/position.ts`).
- **Cursor:** the same kind of anchor for its row, plus which wrapped row of that source line it's on, plus its column,
  and its place's column in that line where it has one (KEY-D4), so a resize puts it back on the same character, taken
  to its cell as § The cursor says and looked for on its line alone; the row and column stay the fallback where the
  place no longer maps.
- **Selection:** its fixed end is kept the same way, so a resize or a pane toggle keeps it on the
  same text (whole-row selections take whatever the rows hold after re-wrapping).

Rows are re-derived on every re-layout (a resize, a reload), and the anchors are then refreshed from where they landed.
So text an agent inserts above doesn't move you, and removing your heading later falls back to a current line, not a
stale one. While typing, a cursor past a line's last character stays past it through a re-layout; going back to READ
reads where typing stopped before it lets go of that, so a re-layout still pending at `escape` (the index done, a
grammar loaded, in the background) can't put it a character short.

**The cursor's place on a reload** (KEY-D4). A reload moves it by the reload's own change: the one stretch from the
first character that differs to the last, as the reload finds it for its undo step. A place before that stretch stays
where it is, and one after it moves by the lines added or removed, so the cursor stays on its character; a place inside
it has its line moved as the anchor's line is (with the heading above it). A line's rows are found by an index built
once per layout, each source line's first and last row whose spans carry a place on it: by the spans' lines, not the
rows', since a row carries its first span's line. A records table's labels, repeated for each record, point at nothing,
as a bullet does: on one, `i` and `a` go by the record's own line, and the cursor is put back by its row and column.

**Saved state:**

- **Reading position** per note, cursor included, in `positions.json` in the state dir: one file for the machine,
  each note by its absolute path and the vault it was read from (D76; [roots.md](roots.md) § State by vault).
- **Workspaces** (WSP-D1, WSP-D2): a workspace is the tabs and the active one, the pinned ones, splits with their
  orientation and ratio, and each window's note, cursor and history (its last 50 places each way). A vault keeps its
  workspaces in its `session.json` (the `Session`, `tui/workspace/session/session.ts`), found in this order: in home,
  one per folder opened by name (below); else the branch's, once left; else, in home, home's own; else the vault's last
  tabs, whatever branch left them (a vault without git, a detached head, which keeps none of its own, a branch not yet
  left). Beside them, shared by them: the explorer's and the outline's visibility and widths, the Problems panel's
  height, UI setting overrides, the palette's recent commands, the recent notes and the nvim picked for send. A
  workspace is restored when slipbox starts with no note named, no path or a folder (`slipbox ~/notes`), if
  `ui.restore_session` is on; a file named opens that file alone (DF-D11). UI setting overrides and recent commands on
  every start.
- **Each branch's workspace** (`5.9`; D153): in a git checkout each branch has the workspace it had when it was left
  (the 30 left most recently). Started on a branch, slipbox opens its tabs; a switch to another branch while it runs
  brings that branch's back — unless a note is unsaved, which stays open (said so). A branch it has none for keeps
  what's open, which becomes its own.
- **Each folder of home's workspace** (VV-D2): each folder of home opened by name (`slipbox ~/notes`, a folder
  revealed; the 30 left most recently) has a workspace of its own beside home's own (its top's), so each brings back
  its own tabs; one it has none for opens its own note ([roots.md](roots.md) § Home). The top bar names it
  (`◈ notes`).

## History (plan `3.6`)

Each window has back and forward stacks of `{note, top, cursor}`, 200 deep, kept in the workspace (50
each way) so they go on after a restart. Following a link, jumping to a heading and opening a note
all push onto them. The history list (`ctrl+f v v`) shows the whole timeline and jumps anywhere in
it, and under it the notes read lately in other tabs and sessions: a note opened in a tab of its own
starts a timeline of its own, and is still found there. The status line's `‹` `›`, around the path, are back and
forward with the mouse; the path, clicked, lists the window's timeline (see the status line, above).

## Going into a vault (plans `17.10`, `17.14`, `21.10`)

The TUI is always in one vault ([roots.md](roots.md)): a folder holding a vault marker, home (`~`, a vault without one),
or Elsewhere, the rest of the file system, one place for the machine (VV-D1–VV-D3); each with its workspaces, its own
(`21.8`; D76, WSP-D1). The current vault is the one whose tabs are shown. **Choosing a file or folder of another vault
asks to go into it** (VV-D4, D270; `switchVault` in `tui/workspace/vaults/vaults.ts`): `enter` or a double-click on
another vault's row in the explorer, a file of another vault opened from the explorer or with `:e` (a path, a pointer;
`intoOther`) or by its path (`ctrl+f p e`, the switcher's), `o` in a peek (§ The peek), the git panel's `o` on a
repository, a checkout or a branch's worktree (Open), a named folder picked from `ctrl+f p shift+v` or from the top
bar's vault, clicked (WSP-D4), a folder link that leads out of the vault (revealed in its own vault, D81). The TUI
becomes that vault's, as if started there — its config, its index (refreshed), its watcher, its reading positions and
your workspace there, whose tabs come back, with the note open (at its heading). What git said of the vault left is
forgotten — its files' states, the git panel's files, where its branch stood, those opened up — and the git panel's
message box is emptied: a message typed in one vault is never committed in another. **Every way in asks first** (D270),
back (`ctrl+f b`) into the vault before too: `Go into kestrel? Your tabs there replace these` — Go (`vault.switch_go`,
`g`), Stay (`vault.switch_stay`, `c`, `esc`) and, going to a file not from a peek, Peek at it (`vault.switch_peek`,
`p`): read there, read-only, nothing switched. Staying keeps the trail, and from a peek its `o` asked, the peek. A vault
made (`Give it .slipbox/`, `:init`) or made part of the one holding it is gone into unasked (`how.made`): that was what
was asked. What waits on the switch, a folder link's folder revealed, git's word that the note isn't on the branch, a
new note made in a nested vault typed into or a data file's section gone to by a link's `ctrl+click`, runs once it went
and what it opens is in (`how.after`): the note it opens once that's shown — read on a disk thread, the keys waiting for
both — never when its read is given up (`esc`) or fails (said); with none asked for, once the tab shown or the vault's
own note is, read or not, so the folder revealed keeps the explorer. Past the tab shown, behind the tabs no key waits
for, it's dropped once a key was taken since the switch: it would take the keys from what you're typing. Never in a
vault left since, nor while quitting. Peeked at instead, it runs once the peek has the file: the section gone to there;
a new note isn't typed into a peek, which is read-only. Leaving saves the one before as quitting does. Unsaved notes ask
Save all and go, Discard and go, or Stay (VB-D4), the one question then; all saves must succeed before leaving. Release
the outgoing buffers, parses, index and pending work; keep return history only as paths and positions, restoring from
disk. The properties editor closes first, writing its edits into the note — or, while it asks, nothing switches.
**Looking never moves you** (VV-D7): following a link into another vault, a backlink from one and another vault's search
hit open a peek instead, going there a choice (§ The peek).

**Back returns.** Back (`ctrl+f b`) from the first place in a vault goes to the vault before, at the note and place
you left; each switch is remembered, so a chain of them unwinds one by one. From a vault gone into from a tab kept from
a peek, back goes into the vault it was kept in.

**The zoom follows** (VV-D5, VB-D1): the explorer's unfolded folders are kept by their absolute paths, then given the
new vault's keys; a zoom holding the new vault stays, the folders down to the vault unfolded; one not holding it zooms
out to the common parent (§ Side panes); where the tree can't show the vault (its path has a hidden folder, the hidden
names not listed: a worktree in `.claude/worktrees/`), the zoom moves to the vault. Started in a folder outside every
vault (`slipbox /srv/x`), Elsewhere's, or in `~`, home, nothing opens over the explorer: the launcher of D50 is gone.

**The vaults** (`ctrl+f p shift+v`, `:folders`, `vault.open`; `slipbox vaults`) list every known vault, named or not,
most recent first. Home's folders appear as home workspaces, and worktrees group under their repository. `/` starts
filtering; `enter` goes into the selected vault or home folder. Pointer lookup remains independent (VB-D5).
**Which copy** a folder's links open (`space v
shift+v`, `:folders-default`, `vault.default`; `slipbox folders default`): this folder's copies — its repository's, a
clone with a `.slipbox/` name of its own among them (DF-D30) —, else a pick of the folders with two. **Names** here, on
`space v i`, the Info view and messages are each vault's name as
pointers give it — its `.slipbox/` name, else its repository's remote's — else its path (`~/…`); a named worktree as
`name@branch` (`21.9`); home `~`; Elsewhere `Elsewhere`.

**The background auto-index** (`20.9`; D61): while nobody is working — no key or click for `index.idle_seconds`, no CLI
command from an agent as long, this vault's own index done — the TUI walks home a slice at a time and builds its
index, then indexes each vault found in it, so backlinks from vaults never opened appear by themselves (VV-D2;
[roots.md](roots.md) § Home, § The index). Its place is kept: it resumes where it stopped, and a pass done, the next is
a day later. `[index] background = false` turns it off, the TUI then walking home alone while home is open;
`slipbox index --home` runs it now.

**Moves made elsewhere** (`21.11`; D78): an editor, a file manager or an agent moving notes — seen by their text as they
go and come in one batch of the watcher's — broke links that pointed where they were: the relink is offered once for the
batch, its preview open (`old/plan.md moved to new/plan.md: 1 line of links broke — the relink, to look over`), nothing
written unasked; typing, or with something else open, it's a message instead. **A folder named the old way**
(`[[research:x]]`, `[t](research:x.md)`, when a folder this machine knows has that name) is no link: followed, it says
so, with the pointer that is one; `ctrl+k a` writes it (a markdown link, its heading or block kept).

**A named folder moved by hand** (`21.8`; D76): opened where it went — its id or remote at a new path, the one copy that
was elsewhere gone — its workspaces, scratch, trash and reading positions come along, nothing asked; a message says so
("`<name>` moved here from `<path>`: …came along"), and if the move broke links in or out of it, their fix is
previewed at once (`relink`'s, `20.17`). A worktree `git worktree move` took elsewhere is found by git's name for it.
Anything less sure — an unnamed vault, two copies gone — starts fresh.
**A second copy of a named folder** (`21.6`, `core/workspace/vaults/folders.ts`): opened where another copy of it is
here too — one
`.slipbox/` id, or one remote — the TUI asks once "`<name>`: 2 copies on this machine — which do links to it open?",
the first found marked `links open it now`; the answer is remembered, and `esc` keeps the first, not asking again. A
copy gone (moved here, a drive unplugged) is no choice: not asked; nor is one whose place holds another folder now
(D279, [roots.md](roots.md) § Named folders), which `:folders-default` and the vault's Info mark `not here`.

**A git repository is a vault by itself** (`20.3`), and so are an Obsidian vault and a zk notebook (`21.1`; D69): any
folder holding a vault marker (`walk.root_markers`). Opening a file in a repository opens the repository, from its top
— nothing asked, nothing written into it; a repository inside a vault is a vault of its own, its row marked in the
explorer. `.slipbox/` gives one settings of its own (`slipbox init`; `--private` keeps it out of git), and a name
pointers use when asked (`slipbox init --name`, `space v n`, `:name`). `space v m` (`:init`, `vault.init`) in a vault or
home makes the explorer's selected folder (or this note's) a vault of its own (§ Files in the explorer); in Elsewhere it
offers the folder opened a `.slipbox/` — "`<folder>` is a folder without .slipbox/ — give it one?" — committed with it
like any file, and the TUI goes into it with the note open.

## Renames (plans `17.15`, `7.1`–`7.4`)

`ctrl+f p r` (`:rename <path>`, `:mv`) asks for the note's new path, the old one typed already — a folder there, or a
path ending in `/`, moves it into that folder ([links.md](links.md) § Renames and moves; DF-D4, DF-D21); the explorer's
`r` for the selected note's, file's or folder's new name, `m` for a folder to move it to (18.x, below); `space v n` for
the vault's new name; `ctrl+k r` (`f2`) in a note for a new name of the heading the cursor is under (the outline's `r`,
its selected heading's; `11.9`); `ctrl+f k r` (`:relink`) relinks this note's links broken by a move it saw (`20.2`);
`:convert-links` (`20.1`) makes every note's links plain paths (`:convert-links <note>`, one note's) — each link several
notes answer to a row of its own at the top, `pick notes/x.md:3`: `enter` lists its notes, and the one picked comes back
as part of the preview. Each shows its **preview** first (D143, D52, D63): a list of every line it changes, in every
vault (`notes/index.md:3 [plan](plan.md) → [plan](roadmap.md)`), with the git trees that already have changes and the
links skipped at the top; `enter` carries it out, `esc` leaves everything as it was. What it does is `slipbox mv`'s,
`name`'s, `rename-heading`'s, `relink`'s and `convert-links`'s ([cli.md](../../docs/manual/cli.md) § Moving, copying and
deleting). **Refused while a file it rewrites or moves is unsaved** (a moved folder's notes included). After it, the
open notes it changed are reloaded, and a window on a renamed or moved note shows it under its new path, its history
following — every note of a moved folder alike.

**Undo** (`7.4`; D152): `ctrl+f p shift+u` (the explorer's `shift+u`, `:undo-rename`) takes back the vault's last
rename, move, naming, heading rename, relink, conversion to path links or replace in every note — made here or by the
CLI (`slipbox mv`, `name`, `rename-heading`, `relink`, `convert-links`, `replace --all`) — as `slipbox undo` does
([cli.md](../../docs/manual/cli.md) § Moving, copying and deleting): its preview first
(`undo: notes/first.md → notes/alpha.md`, each line the other way), then every file as it was and what moved back where
it was, open notes following it back. Refused when a file it wrote has changed since. The renames are a stack in the
vault's state (the last 20): undo takes the newest, and there is no redo; the rename is done again (D152). In a git
checkout each rename records its branch and is undone only there (`5.9`; D153). `u` puts back a delete; `shift+u` a
rename.

## Files in the explorer (plans `18.1`–`18.10`)

The explorer makes and changes files by keys and by buttons, on the selected row — a note, a file, or a folder
(D149):

- **New:** `n` a note (`ctrl+f p n` too, as everywhere), `shift+n` a folder, in the selected folder or beside the
  selected file; the title's two buttons do the same (Nerd: a file and a folder with a plus; unicode `+`, `+▸`).
  which-key in a pane names its actions as help does ("New note here"), and a pane's own key sequence waits for its
  second key, whatever the note binds its first to.
- **Rename (`r`) and move (`m`):** `r` asks for the new name, in its folder (the old one typed); `m` picks a folder
  from a **tree** of the vault's (`18.8`): the vault first, each folder folded or unfolded as the explorer has it
  (whether or not it holds folders), the folder it's in unfolded and selected (marked `here`); `←` / `→` fold and
  unfold; typing filters to the matching folders under their parents,
  all unfolded, `enter` taking the first match. A folder being moved, and what's in it, isn't offered. Both go through
  the rename's **preview** above: every link to it — and, for a folder, to anything in it — fixed, links between notes
  that move together left as they are, what the walk doesn't list (pictures, hidden files) moving with its folder.
- **Delete (`d`):** asks first (a yes-or-no question: `y`), saying how many links from other notes will break, then
  moves it to the vault's **trash** (in its state, never in the folder). `u` puts back what was deleted last;
  `ctrl+f p t` (`:trash`) lists the trash, `enter` restoring an item — refused when something is at its place again; its
  last row, **Empty the trash…** (`up` from the first; `trash.empty`, `:empty-trash`, opens the list on it), asks —
  "Empty the trash? Its 3 items go for good: none can be restored." — and `y` removes, for good, the items the list
  showed (one deleted since stays), as `slipbox trash empty --yes` does after its listing (DF-D14). The trash keeps
  nothing past 30 days: an older item is removed, its folder too, whenever the trash is next read or written — listed,
  restored from, deleted to (`core/workspace/mutations/files.ts`, `listTrash`, `TRASH_DAYS`). An open note deleted shows
  its last text,
  marked deleted; restored, it's reloaded. Refused while a note it takes is unsaved.
- **Copy, cut, paste (`y`, `x`, `p`):** `p` pastes into the selected folder (or beside the selected file): a copy —
  `name-copy`, `-2`… when pasted beside the original, the copy's links as written — or what was cut, moved (the
  preview, links fixed). Going into another vault forgets what was copied or cut, and `u`'s last delete.
- **The selected row's menu:** while the explorer has focus, the selected row has one button at its end, under the
  title's buttons: `…` (Nerd: three dots; ascii `...`). It opens a menu hanging from it (`.` opens it by key, from the
  row), titled with the row's name, each entry with its key in the explorer, which picks it there too: for a folder
  "Zoom
  in here" (`z`), "New note here" and "New folder here", then "Rename", "Move to…", "Copy", "Cut", "Copy path"
  (`shift+y`, the row's whole path), for a folder "Give it .slipbox/" (a nested
  vault's: "Make it part of the vault holding it"), "Paste … here" (when something is copied or cut), "Delete" (a nested
  vault's: "Delete the vault"). `enter` or a click does the selected one; `esc` or a click outside closes it. A name
  that doesn't fit beside the button widens the tree: the explorer's horizontal scrollbar appears, and scrolled to its
  end the name ends just before it. A row the vault open's walk leaves out, inside its folder (D278; § What the walk
  leaves out, changed), has the button too, its menu the file operations alone: "Zoom in here" for a folder, then
  "Rename", "Move to…", "Copy", "Cut", "Copy path", "Delete" — no new note, no `.slipbox/`, no paste.
- **A nested vault's row** (`18.7`) is a folder of this vault: `r` renames its folder and `m` moves it — links into it
  by path fixed here and in the vaults that reach it, its own relative links out fixed, its id and name kept (it's
  recorded at its new place); `d` deletes it whole, saying so ("the vault outreach (outreach/, 12 notes)") with the
  links into it — by path or by its name — that break. Its menu has "Rename the folder" and, beside it, "Name it"
  (`shift+r`, `R` in the menu): `slipbox name` for it, its folder left where it is.
- **A folder made a vault, and back** (`18.11`): `v` on a folder asks for the new vault's name (a distinct one typed:
  `halden-logs` for `logs/`), then a preview — links are paths (`20.2`): relative and filesystem ones reach across
  the new boundary as they are, and one written from the vault's top (`/…`) that would now mean the other vault is
  rewritten to reach what it did, shown there — a wikilink by a name across the boundary, or by a path from the top, too
  (`21.3`) — as `slipbox init <folder>` does ([cli.md](../../docs/manual/cli.md)); enter makes it.
  `shift+v` on a nested vault's row previews the way back (such links rewritten the other way), and enter puts its
  `.slipbox/` in the trash. The row turns
  into a vault's or a folder's, selected. In Elsewhere, `space v m` offers the folder opened a `.slipbox/` and goes into
  it (§ Going into a vault).

Every one of these has a key too, so which-key lists them (`18.13`, D274, PNL-D19): FIND's `ctrl+f p` for a file, a note
or not (new, rename or move by path, move, delete, copy, cut, `shift+y` a copy beside it, the trash and restoring from
it), `ctrl+f p f` for a folder (new, rename, move, delete, copy, cut, paste), `space v` for a vault (make one, make it
part of the vault holding it, rename it). With the explorer focused, its own keys act on its selected row, and a
which-key panel's entries on the note's window, where the focus goes (PNL-D7, PNL-D27); elsewhere they act on the
current file, its folder, or this vault — made part of the vault holding it, it's left for that vault, the file still
open. What they do is the CLI's `rm`, `mv`, `cp`, `init` and `deinit` ([cli.md](../../docs/manual/cli.md)).

## Following links

The forms a link takes, and how each resolves, are [links.md](links.md) (D68); here, what following each does. A link
that leads out of the current vault — into another vault, a vault nested in this one, home or Elsewhere — peeks at
what it leads to, going there a choice (VV-D7; § The peek):

| Link | Following it |
| --- | --- |
| `[t](note.md)`, `[t](note.md#heading)` | opens the note, at the heading (by its slug or text) |
| `[t](#frag)` | jumps within the note |
| `[t](/docs/plan.md)` | from the vault's top (`21.2`); nothing there, the filesystem's path |
| `[t](plan)`, no extension | the file as written, else the note `plan.md`, else the folder (zk's links, `21.2`) |
| `[t](docs/)`, a folder | revealed in the explorer, unfolded and focused (out of the vault: going into its own) |
| `[t](not-yet.md)`, `[t](not-yet)`, a note not written yet | the new-note prompt, its name typed: `enter` makes it |
| a broken link whose file moved | says where it went (`17.12`): `ctrl+f k r` relinks it — a move never resolves it |
| `[t](../other/x.md)` | another vault's note: a peek at it (`17.9`; VV-D7) |
| `[t](slipbox://notes/x.md#h)` | its folder's copy here (`21.7`), at the heading; not here: said; two: picked |
| `[t](slipbox://kestrel@agent/x.md)` | that branch's checkout or worktree; else git's file, read-only, `#h` unchecked |
| `[[name]]`, `[[name#h]]`, `![[dal.png]]` | within its vault (`21.3`): name, path or alias; a tie lists them |
| `[t](other.md#frag)` | opens relative to the note; `#^id` at the block (`20.1`); a bad `%` read as written |
| `[t](n.md#setup-1)` | the second "Setup" (GitHub's numbering); an id first (`{#id}`, `<a id>`), then text |
| `[[n#Setup]]`, `[[n#Install#Linux]]` | the heading by its text (several: the first, said); a path of headings |
| `[t](run.py#L42)`, `#L42-L50`, `#L42C5-L45C10` | opens the file at line 42 (as in a code comment's `run.py:42`) |
| `https://github.com/me/repo/blob/main/x.md` | this repository's own: the file in this copy (a backlink); else a URL |
| `https://…` | copies the URL; opening a browser over SSH would be wrong |
| `file://…`, `~/x.md`, `/home/me/x.md` (out of the vault) | a peek at the file, in whichever vault holds it |
| attachment `![x](x.png)` | copies the path (drawn under its link where the terminal draws images, 12.x) |
| a picture online `![x](https://…)` | `images_remote = "ask"`: fetch it — this once, or its site — then drawn (12.12) |
| footnote `[1]` | jumps to the definition |
| tag `#dome/shutter` | lists the notes with the tag (its nested ones too, `#dome/shutter/…`); enter opens one |

**Tags** (`1.6`): `ctrl+f t` (`:tags`) lists the vault's tags, each with how many notes carry it — a nested tag
indented under its parent, whose count includes its children's — and picking one lists its notes; `:tag name` goes
straight there. A note's tags are its frontmatter's `tags:` and the `#tags` in its text ([links.md](links.md) § Tags;
D53).

**Writing a link** (`21.5`; D83): `ctrl+k i` (`:link`) lists this vault's notes and files, the note itself not, and
writes a link to the one picked as the vault's convention writes one (`21.4`; `slipbox link`) — a markdown link with the
note's title as its text, or a wikilink by name where the name reaches the note from here, else by its path from the
vault's top — a top-level note's path being its name, a relative path (`../plan`). Typing, it goes at the cursor;
reading, after the word under the cursor (out of a link or a code span), a space before it, saved at once. Not in a data
or text file: links are written in a vault's notes.

**How a link landed** (D86): the status line's link under the cursor says it when a tie
decided it — `→ [[Pie]] (resolved, the shortest path of 2 named so)`; and a note coming or going that sends a link by
name elsewhere (a nearer `Pie.md`, a note named like an alias) is said in a message: `[[Pie]] in Home.md reaches
Pie.md now, not Recipes/Baking/Pie.md` — never only when a link breaks or heals.

A link landing on a line (`#L42`, a block's `^id`, a problem, a search hit) lands where that line is shown: in the
rendered view, a line inside a paragraph that wraps lands on the paragraph, not the block after. The backlinks list
shows a link from another vault by its path (`21.9`): from home (`~/app/design/plan.md`), else absolute; following it
peeks (§ The peek).

`enter` follows the link under the cursor, or else the row's first link; `ctrl+f k t` follows it into a new tab, as a
browser's ctrl+click does, and `ctrl+w f` (`ctrl+f k s`) into the split; a link out of the vault peeks there too. In
SOURCE view and inside the lens, where rows are the markdown itself, `enter` and `ctrl+f k f` / `s` read the link around
the cursor from the text (`[text](url)`, `![alt](path)`, `[[name]]`, `21.3`); in a text file, a URL or a path naming a
file of the vault (`16.10`); a click there places the cursor for editing. A click follows a link only when it lands on
the link: blank space past a row's end or below the note, which the cursor is clamped from, follows nothing.

The explorer's and the outline's selections stay on the note or heading they select when an agent
adds or removes notes or headings (a selection is kept by what it is, not its row). A reading
position under a repeated heading (a log's `## Weather` entries) keeps its entry when one is
prepended: the anchor also records the heading's occurrence counted from the bottom and the row's
text, and keeps whichever count still finds that text.

## The peek

**Looking never moves you** (VV-D7; `tui/documents/navigation/peek.ts`): a link that leads out of the current vault —
into another vault, a vault nested in this one among them, home, or a file outside every vault, by a path, a pointer or
a wikilink — opens a peek, never a switch (D50's switch on following a link is gone). So does a backlink from another
vault (`ctrl+f k b`, `ctrl+f g u`), another vault's hit in the search widened with `ctrl+a`, and `ctrl+f k t` or the
split's follow on such a link. `:e` with a path or a pointer, the explorer and `ctrl+f p shift+v` still go there:
choosing, not looking (VV-D4; § Going into a vault). A folder link out of the vault is revealed in its own vault, as
before (D81), going into it, from a peek too.

- **The window:** the floating window (`3.20`) of kind `peek`, a virtual buffer of the file's text (`peek:<path>`, never
  read from or written to the disk again, never a place remembered), read-only (`a peek is read-only — o goes there, to
  edit it`). A note is rendered, a data or code file shown as its kind opens; a binary file isn't peeked at, said so. A
  file reached through a link its place hasn't followed isn't read: the peek holds `Not read here: … isn't followed in
  kestrel`, `t` keeps nothing, and `o` goes there, where opening it asks; a link of the current vault's on the way asks
  first, as opening it would ([roots.md](roots.md) § Links followed only when you say so). Its `elsewhere` holds its
  vault's name and the vault's graph and path there: the layout reads its links and embeds in that graph, and
  `followLink` resolves them there (`tui/actions/actions.ts`). Its size: the screen's width less an eighth (at least
  four columns) and four more for its margin, and the main area's height less a tenth (at least a row) and two more,
  centred; `z` (`peek.fill`) the whole content area, no margin; again, back. Titled `kestrel › docs/architecture.md`, `~
  › todo.md` in home, `Elsewhere › /etc/hosts` outside every vault, the path cut from the front when it doesn't fit
  (`peekTitle`), so the vault and the file's name stay; its bottom border `o go there · t keep as a tab · z fill · k /
  S-k links · b back · esc closes` (`z smaller` while it fills the screen, `b back` while it has somewhere to go back
  to, the links named while there's room). The top bar keeps the current vault (the status line, while the bar is
  hidden), the status line's path being the peek's (`kestrel: docs/architecture.md`).
- **Keys:** the peek's keymap (`DEFAULT_PEEK_KEYS`, over the note's): `o` `peek.go`, `t` `peek.tab`, `z` `peek.fill`,
  `b` / `shift+b` back and forward inside it (PNL-D24), `k` / `shift+k` the next and previous link, and `f` finds in it
  (PNL-D35); `esc` closes it (a find first), as every floating window. The moves, the selection and `ctrl+c` as in any
  rendered note. The keymap has no table of its own in the config: a key for its commands is bound in `[keys]`.
- **`o` (`peek.go`):** into its vault as a switch does (`switchVault`, at the cursor's place in the peek), the trail
  kept, so back (`ctrl+f b`) comes back; asked first, as every switch is (D270), Stay leaving you in the peek; unsaved
  notes ask to save all, discard or stay instead. Outside every vault, into Elsewhere, the file editable there (VV-D3).
  On a tab kept from a peek, from the palette: the same, into that file's vault.
- **`t` (`peek.tab`):** a tab here of the file (`buffer`'s path-keyed buffer beside the vault), at the peek's place. A
  file of another vault is read-only whenever it's open here (`markElsewhere`: `read-only here: kestrel's — go into
  kestrel to edit it`), the workspace's tabs bringing it back so; its tab marked `kestrel: architecture.md`, its links
  read in its vault. One outside every vault is read-only too (`read-only here: Elsewhere's — o goes there, to edit
  it`), marked `Elsewhere`; `o` goes into Elsewhere. Back (`ctrl+f b`) from the vault gone into from such a tab goes
  into the vault it was kept in, its tabs.
- **Links inside it:** one to the peeked note's vault moves the peek there, the place left kept: `b` back, and `shift+b`
  forward, inside the peek (`peekStep`; a file gone since is dropped, said). One to the current vault closes the peek
  and opens there, in the tabs, as a link does. One to a third vault, or outside every vault, moves the peek there too.
  A wikilink by a name that vault has no note of, or a path not written yet, is said, never made: notes are written in
  their own vault. In a file outside every vault, its paths are read from its folder (`b.md` as `./b.md`), its wikilinks
  said to need a vault.
- **Backlinks:** under a Markdown note, after a rule, `Linked from (n):` — each a link from the note's folder to the
  line linking here (`[~/notes/index.md:41](<../../../notes/index.md#L41>) — architecture`), followed as any link in
  the peek; a file's name holding `<`, `>`, `%`, `#` or a control character has them percent-encoded in the link, and
  a control character shown as its escape (`\n`) in its text; none: `Linked from: no note links here.`
- **Worked out on a thread** (D259; `core/workspace/graph/backlinks-jobs.ts`,
  `core/workspace/graph/backlinks-worker.ts`): the note shows at once, and
  meanwhile `Linked from: reading kestrel's index…` — or, its vault without an index here, `Linked from: kestrel has no
  index here yet — building it; they're shown when it's done.` The list takes that line's place, the peek laid out
  again, if the same peek still shows the note (a rename that gave this TUI a new reach meanwhile changes nothing);
  moved on, kept as a tab or closed, it's dropped. Back at a place (`b`, `shift+b`), the list it showed there is
  shown again at once, the cursor on its row, until the thread's comes again. The list shows first; the graph here is
  caught up after. At each peek the thread opens the vault afresh: the links it follows asked first whether they answer,
  as the walk wants them asked (VV-D6; what one thread asked, another doesn't know); its walk, its index caught up with
  what changed since and written again, or built; then the note's backlinks, other vaults' links in among them, code
  comments' too (their grammars loaded there), a link another slipbox's index holds without a line left out. Its `Reach`
  records no root in the machine's list (`record: false`) but knows those it finds; the peek records the roots in and
  around the vault on the main thread, before asking (its reach's `nested: "none"`). The other vaults its links reach it
  reads alone (`readOnly`), this TUI's own among them: their indexes, their redirects and the commit they caught up with
  are written by their own requests, never there; nor is one parsed whole for a name (`thorough: false`), as where a
  link into one lands is no backlink of this note. A vault nested in it built for the first time is the exception — but
  not this TUI's own vault, which the request names (`own`). Each request carries what this thread knows, taken as the
  thread's own (`walkContext`, as the walk's threads' do, T12): the root markers your config names — else its walk finds
  other vaults than this one does — its environment, and the followed links' answers. One request runs at a time. A
  peek's newest waits behind the one running, an older one waiting dropped. A newer peek's request takes back what runs
  for another vault — its thread let go, what it parsed kept in the parse cache: a catch-up taken back waits again,
  after the peeks'; a peek's is answered null (its peek is gone), and its vault's catch-up asked again, to wait. What
  runs for its own vault it waits for: that work is its own, and the index it writes is read at once. A request taken
  back mid-run may have written its vault's index: the next answer for that vault that reads it says it was written. A
  vault is caught up once at a time: the catch-ups of a vault (a kept tab's, a graph reached for a link, each its own)
  ride on the request of that vault that runs, or that starts, every one answered by its one run, waiting again if it's
  taken back. The thread stopped (slipbox quitting, another vault gone into) asks nothing again. A temporary file older
  than an hour beside a vault's index, its redirects or its heads, left by a thread let go of mid-write, is swept before
  the next write of it (a write takes seconds; a network share's clock may be minutes off this machine's). Home with an
  index of another version's counts as none; one of this version whose every note changed since is caught up. An answer
  has no size cap: a note linked from thousands lists them all. The thread stops a minute after its last answer, when
  you go into another vault (whatever it works on is for the vault left, or for the one gone into, whose index is the
  main thread's from then on: what it parsed is kept in the parse cache), and when slipbox quits; it's started anew when
  the environment it was started in changed. Home without an index: `Linked from: ~ has no index here yet — o goes
  there, and finds them.`, none built — home's is built in slices while nobody works (VV-D2). Elsewhere's: `no backlinks
  in Elsewhere — it has no index; a note in a vault or home has them.` The thread failing: `Linked from: not worked out
  — <why>.`, and every request riding on that one hears so; the notes the graph here lacks are then parsed here, as when
  the index can't be written — home's excepted, the background index's (VV-D2).
- **Its graph here:** the graph the peek reads its links and embeds in is the one this vault reaches it by
  (`Reach.graphAt`, opened on the main thread: its walk and its index read), given a reach of its own. The TUI's `Reach`
  is never `thorough`: a link by a name the vault has no note of is laid out unresolved, not looked for by parsing the
  vault whole first. Instead, a graph it opens for a link whose index is behind its walk — notes it lacks, notes gone it
  still lists, their links counted here (`indexBehind`) — or that has none, is caught up on the thread, its index built
  (home's excepted; `tuiReach`'s `opened`), so a name only those notes declare is found a moment later (D259) — as is a
  third vault a peeked vault's links reach, held by that vault's reach. Not this TUI's own vault, reached from another's
  links: its index is its own graph's, and its state this thread's. A vault taken from the machine's list first (a
  search of every vault, a relink) is caught up once a link reaches it, and recorded as seen then. A graph opened anew
  for changed settings asks nothing more (`Reach.reopen`): its answer came just now. Home's notes a graph here still
  lacks (one come since the thread's walk) are never parsed here, nor asked again: they wait for home's next peek
  (VV-D2) — asking again would never end for a note slipbox can't read; nor is home's graph built again for them unless
  its index was written since the graph was built (`Graph.indexChanged`: by its thread, a run another answer rode on,
  the background index, the CLI), which may hold them. Each answer brings the signature of the walk the thread made (its
  notes' paths, mtimes and sizes, its other files, its folders, the vaults in it; the graph's own kept by its
  generation): when it differs from the graph's, or the graph has notes it didn't parse and isn't being parsed here, the
  links that vault follows are asked here too, and the graph is opened again in place from the index the thread wrote,
  its redirects read again (the thread may have found moves); the roots in and around it are found again only when the
  vaults in it changed, each found being recorded in the machine's list (a graph a link opened, with no reach of its own
  yet, is given one then, once, after its rebuild — not by an answer that changes nothing); and every view is laid out
  again: the peek's and a kept tab's read through it, and this vault's own notes may reach a note of it by a name it has
  only now. The answer brings the signature of the settings it was read with too, those a graph reads (its walk's: a
  theme or a key changed opens nothing anew): when they differ from the graph's, the graph is opened anew with them,
  every buffer reading through the old one given it (`Reach.reopen`; the vault gone, the old one kept), since a graph's
  settings are fixed when it's made. A vault's catch-ups run one after another, each against the graph held for it by
  then (this TUI's reach as it is then, or a peeked vault's), so an answer that comes while another's waits on its probe
  never opens anew a graph already let go of. A rebuild that fails leaves the backlinks shown. When that index couldn't
  be written, or the thread failed, its notes are parsed here as this vault's own are (`parseInSlices`,
  `tui/app/runtime/watch.ts`): a slice at a time, a big one on the parse threads, stopped once the graph is let go of. A
  tab of another vault's file — kept from a peek, back with the session — asks the thread to catch its vault up too,
  with its first view (`makeView`; a buffer read for an edit alone asks nothing, a split nothing more), its index built
  if it has none (`keepCaughtUp`). A rename that gives this TUI a new reach (a vault made or unmade, this vault's config
  renamed) gives every buffer of another vault's file that vault's graph as the new reach opens it, and asks its
  catch-up (`reachedAgain`), or none, its file no vault's other than this one any more (a vault unmade). The TUI's
  reached graphs write nothing of their vaults' here (`readOnly`): no index, no redirects, no commit caught up with, no
  `git diff` run here to find moves — but home's walk, kept as every graph on the main thread keeps it, never on the
  thread (`Graph.keepsWalk`). The thread does it all, off the keys, and each answer has the graph's redirects read
  again. A vault nested in this one without an index is opened and built on the thread, not parsed whole here
  (`nested: "open"`). Once the thread has written another vault's index — the peeked one's, or one nested in it it built
  (`others`), each stamped indexed in the machine's list — this vault's backlinks from other vaults are read again, the
  machine's list with them, whatever the indexes' mtimes say (a coarse clock gives a rewrite the mtime it had), and
  what's worked out from them (its `generation`: the Info view's count); every view is laid out again whether or not the
  graph there changed (`othersChanged`), and the explorer's rows are made again, a vault's saying whether it has an
  index. A third vault's graph, held by a peeked vault's reach, is caught up only while that vault's graph is held
  itself.
- **Mouse:** a click on a link out of the vault peeks; `ctrl+click` (`link.go`, the terminal's ctrl with a click) goes
  there at once, a peek skipped; within the vault it's a click. A click outside the peek closes it.

The git panel's files of another checkout open in the diff window, not a peek (§ Git), though VV-D7 and VV-D10 had a
worktree's file there in one.

Not done:

- The first peek into a vault opens its graph on the main thread, as `Reach` opens one: its config, its walk, its index
  read (never caught up with git there: its thread does that) — and again, from the index its thread wrote, when the
  vault changed. A big vault holds the keys while that's read (0.15 s for 5,000 notes whose index is 65 MB): a vault's
  entries sent between threads measured slower than read from disk (D259).
- A peek open isn't updated while its vault changes, nor is its graph watched: the next peek reads it as it is.
- A tab of home's file, home without an index here, reads its links as home's walk names its notes, their aliases
  unknown, until a peek into home once the background index has built its index: nothing parses home whole here.
- Each peek's thread reads every other vault's index again for the links into this one, and walks each vault its notes
  name (`[[name:note]]`), reading its index, though a link into another vault is never a backlink of the note; a cache
  across peeks, by each index's mtime, as the main thread's `Reach` keeps, is for later.

## Side panes: explorer (plan `3.7`), history, the git panel, Info, outline and footnotes

Each side has one panel, which shows one of its views at a time; its rail has a button per view,
bright while that view shows. Clicking a view's button shows the panel on it (and focuses it), or
hides the panel when that view already shows. Each view keeps its own position while another shows
(selection, scroll, sideways offset and filter text) and gets it back when it returns; on its first
showing the explorer reveals the current note and the history selects `here`. The explorer's rows
changed while it wasn't shown (a note revealed, the view zoomed out to hold it, its folder gone, a
path selected), its selection goes where they say when it returns (`Explorer.later`), not to the
index it had, another row's now — not in another vault, nor under a filter, whose rows (every note
matching it) are the same whatever the view; a path it's asked to select while hidden is looked for
in its tree, not under the filter of the view shown. The git panel keeps to its rows by what they
are (D261). The views are a
registry (`LEFT_VIEWS`,
`RIGHT_VIEWS` in `panels.ts`) and more will come on both sides, each with its own rows, drawing and
keys.

- **Explorer (left, `≡`): one tree, the view a part of it** (VV-D5; `tui/workspace/explorer/explorer.ts`). The view
  (`explorer.top`, absolute) is a folder: its rows are what's in it. In the vault open, the vault's own tree from there
  (`rootTree(sub)`): the walked notes, directories first, with the files `files.show` lists beside them — by default
  (`all`, D271) every text file, shown with their extension and their own icon (`auto`: every text file in a repository,
  where code lives — a vault whose top holds `.git`, `.slipbox/` or not, D272 — and the data files — JSON, YAML, TOML,
  INI, CSV — in a notes vault, `.slipbox/` without `.git` beside it); `a` toggles the other way and back, to notes and
  data files while every text file is listed, else to every text file (`16.5`, "Files beyond notes" below; the line at
  its foot says which, below), `shift+h` to the hidden names too and back (below) — the walk's folders, nested
  vaults by their rows. Anywhere else — above the vault, beside it, in another vault, a nested one's folder — the folder
  is listed a level at a time, never walked (`outsideRows`): its folders, then its files as this vault's `files.show`
  lists them (`auto` worked out from the listed folder's own vault), hidden ones left out unless `files.hidden` is on,
  `.git` always (a busy folder is listed, VV-D8; below). Such a folder is read off the main thread (T12; `Listings` in
  `tui/workspace/explorer/listings.ts`, `core/workspace/walk/listing.ts`), so one on a disk that answers slowly never
  freezes the keys or the screen: on one of the two disk threads (§ A slow disk), apart from the walk's, its entries the
  explorer lists
  (a hidden name, while they aren't listed, never read) and what its rows and marks say of each (a folder or a file,
  where a link leads, a vault's key, name and branch, one you may not read, a busy folder) — a link's answer, and so its
  mark, still read here from the answers kept. Kept, at most 256 folders besides those the tree last showed (let go of
  once a tree is built, never while it's being built), a listing is read again in the background as the tree is built
  again once it's a second old, or under other settings (`[walk]`, `files.hidden`). A folder the watcher saw change
  is read again once its listing is a second old, the tree built again then for it (`Listings.changed`): nothing
  else may build it: a file gone would stay listed, one come unlisted. Its rows are replaced only when it says
  something new (compared by a digest the thread makes of all they're built from: its entries, whether its vault is a
  notes vault, its links' scope), the selection kept on the row it was on — and a row the explorer meant to select in a
  folder not listed yet (`-`'s folder it came from, a note revealed: `Explorer.wanted`) selected when it comes, unless
  you moved the selection since. A folder moved is let go of, the folders it left and came into read again, and a file
  operation in the vault reads its folders listed this way again: an answer read before is dropped; one read under
  settings changed since (another vault gone into) is read again at once. So is one showing a vault not indexed yet,
  however lately it was read, once that vault's index is written (`onIndexWritten`), which its row says: a read of it
  under way, a first one too, is dropped. The folders an operation of slipbox's changed (what it deleted, restored,
  copied, renamed, moved or made: where it went and where it came; for a path made two deep, the folder its first new
  folder came in) are read at once, a key's own read (`Explorer.afterOp`): the keys after it wait until a listing of
  each is taken, `esc` gives up waiting, and what it selects is selected then. An answer dropped meanwhile (the walk's
  filter moved, an index written) leaves them waiting for the read asked in its place. A key never acts on a row a
  listing from before the operation shows: a file gone, or a neighbour where a file came back that the walk let go of
  meanwhile (the watcher's word of a delete, late). Each entry is asked one access check, a folder
  its markers and, a busy name, whether it holds a note; another disk mounted there (the mount table, read at most every
  five seconds) is listed by its name alone, never looked at — a folder or a file as its folder's entry says (a file
  bind-mounted, a container's `/etc/hosts`). A listing has a whole walk's ten minutes, counted from when a thread takes
  it: one at a time on each thread, the others wait in one line, each going to a thread once it's free — never behind a
  folder that doesn't answer while the other thread is free. Stopped (the TUI quitting), a listing asked or waiting is
  refused, never a thread started again for it. Until a folder's first listing answers, nothing is under it but, in the
  vault's own tree, the rows the walk gave; after 150
  ms a dim `listing…` row says it's being read, and one that can't be listed says why, in `l`'s words (`can't read: it
  isn't there`; `can't read: no answer in time`): rows that only say something, never opened or marked. On one, nothing
  acts on its own path (opening, zooming, copying its path, renaming, moving, deleting, copying or cutting it, a vault
  made of it: `ON_THE_ROW`); the rest does as on any row of its folder (moving, folding it, a new note or folder there,
  a paste, a restore, the menu). One that failed is read again a minute later (`RETRY_MS`), not at every rebuild; a
  folder listed before whose thread gives no answer when it's read again stays as it was listed. A folder `l` refuses as
  its folder's listing said it (you may not read it) has that listing, and its own, read again (`Listings.again`),
  nothing else in its folder: one you may read now unfolds at the next `l`. A test's App, not the TUI's, lists at once
  here (`AppOptions.listOffThread`). There the vault open is a row, highlighted (`sidebar_active`), its tree under it
  while unfolded; another vault is a row with the vault's icon (`◈`, Nerd: a bookshelf; `17.13`, D51) in a folder's blue
  (`sidebar_root`, for `[colors]` to set; `sidebar_vault`, its old name, read as it: DF-D22), its name dimmed after the
  folder's when they differ, its branch among its marks (below). A row's path is its path in the vault for what the
  vault's own tree holds, else absolute (`outside`), and so is a folder's key in `expanded`; none of this vault's file
  operations act on an `outside` row (a paste, new note or new folder there says `another vault's folder: select a
  folder of this vault`), but one `walk.exclude` leaves out (D246, below). **It starts** at the folder opened (`slipbox
  x/y`: y, in vault x; `prepare`'s `folder`), set once the notes are open, so the note shown outside it leaves it be;
  opened on a note, at its vault. In Elsewhere it has no tree of its own: every folder is listed a level at a time, by
  its whole path, the view starting at the folder opened. **The breadcrumb**, on the row under the pane's title, says
  where the view is: `~` for home when the view is in it (else `/`, home by its name), then each folder down to the view
  and a `›`, the view always among them; a vault with its icon, the vault open highlighted, the view bold. Past the
  view, dimmed, the trail (`explorer.trail`): the folders it can zoom back into — the view zoomed out from, or where you
  went when it zoomed out by itself — kept while the view is on their way. Too long for the pane, the trail gives way
  first (from its end, its first folder cut short, kept while four columns are left), then the folders above the view,
  from the start, to `…`. A click on a folder of it zooms the view there (`xcrumb:<path>`); on `…`, to the nearest
  folder given way, so each click goes a folder higher (#104). **Zooming** on purpose (`zoomTo`): `z` (`zoom_in`) on a
  folder or vault, a file's folder on a file; `-` (`zoom_out`, nvim-tree's and oil's key for the parent) a folder up,
  the folder left unfolded and selected; nothing above `/`, said. **By itself** (`zoomToHold`), only outward: going
  somewhere outside the view — a note opened, followed to, gone back or forward to, revealed (`ctrl+f p v`), a folder
  link followed, a vault gone into — zooms the view out to the common parent of the view and the place, only their two
  paths unfolded (what was unfolded in the old view kept, every other folder folded), the trail at the place. Not for
  what the tree doesn't list (a hidden folder's file while hidden names aren't listed, `.git`'s always: `listedDown`),
  nor the scratch; the explorer's first showing, a workspace's tabs restored, and the filter's `esc` reveal the note
  only inside the view. **A folder gone:** the view and the trail go with a folder slipbox renames or moves
  (`followMove`, from `Renaming.apply`, as the folds do); one deleted, or gone outside slipbox, gives way to its nearest
  folder still there once a stat made off the main thread as the tree or the breadcrumb is built again says it's gone
  (`keepToWhatsThere`), the view's said (`~/x isn't
  there any more: the view is on ~`). **Keys on a row:** `enter` (or a double-click) folds or unfolds a folder and the
  vault open's row, opens a note as a tab (or switches to the tab already showing it), asks to go into another vault
  (VV-D4, D270; § Going into a vault); `l` unfolds any folder or vault in place, another vault's listed a level at a
  time, its rows not this vault's to change. **Outside the vault open's own tree** (#104) — above it, beside it, another
  vault's, what its walk leaves out — rows are drawn dim (`sidebar_outside`), but the note open; the keys that would
  change one say why not (`rename: app is outside this vault — go into its own to change it`; the vault open's own row
  its own words), but what its walk leaves out inside its folder, renamed, moved, copied and deleted as any of its
  files (D278; § What the walk leaves out, changed); `h` folds an unfolded folder or vault, else the folder holding
  the row (when it's a row of the view); `o` replaces the current window's note (on a folder, unfolds it), and `s`
  opens it in the split's other window. Moving the selection, or a click on a note, only selects; a click on a folder
  folds or unfolds it. New notes and folders, renames, moves, deletes, copies: "Files in the explorer", above. **Any
  folder you may read:** a
  folder you may not read says why when it's opened on, unfolded or zoomed into — as its folder's listing read it, else
  asked as a key's own read (§ A slow disk): `can't read ~/x: you may not read it (no permission)`, nothing unfolded;
  a file you may not write — it, or its folder, for the save's rename — opens read-only (`buf.readOnly`), said at once
  and when typing is refused (`notes/a.md is read-only: you may not write it (no permission)`). Gone with VV-D5: `..`
  and climbing above the vault, the other roots beside the tree (the one opened, those pinned, a loose file's folder:
  the view holds them now), `:pin-root` (`vault.pin_root`, its `roots.json` in the vault's state no longer read). Not
  done: Windows' drives and shares above everything (VV-D5), with native Windows; the breadcrumb's top is `~` or `/`.
- **What the walk leaves out, listed** (VV-D8; `tui/workspace/explorer/explorer-disk.ts`). In each folder of the vault's
  own tree the explorer shows — the view's, and each unfolded under it — what's on the disk that the walk didn't give is
  read off the main thread, as a folder outside the vault is (`fromDisk`, from `Listings`; the walk's verdict on each
  entry made on the listing's thread: § A slow disk), a link aside (§ Links followed only when you say so,
  [roots.md](roots.md)), and a hidden name unless they're listed (below). What the walk leaves out — `node_modules` and
  the other busy folders (D237: ignored, or no note at their top; a notes `build/` is the vault's own), what
  `.gitignore` or `walk.exclude` leaves out, home's skip list — is a row by its absolute path (`outside`, its `leftOut`
  the reason `exclusion` gives), listed a level at a time as a folder outside the vault, changed only as plain files
  (below), never made a note in (`a folder this vault doesn't index: select one it does`) — but what
  `walk.exclude` leaves out, your own setting, takes a new note, a new folder or a paste as a typed path into it does,
  said `not indexed` (D246: `Files.newItemBase` gives the row's folder when `Graph.notIndexed` says so of the row's
  path; a busy folder, a `.gitignore`'s, home's skip list or a vault there is refused as before); a file of it opens
  from the explorer, and by `:e` the same way (D249), never indexed; a note of it a link reached (`20.8`) is listed
  there, not under a folder of the vault's own. What it hasn't reached — a folder it couldn't read, home's folders
  before its walk, a folder or file come since the walk — is the vault's, by its path in it (`unwalked`), listed from
  the disk until the walk has it: so a top-level folder of home unfolded before home was ever walked lists what's in it
  at once. `rowPath` gives a path at or under what the walk leaves out its absolute path (a hidden one only in home);
  the view zooms out by itself to hold such a file (`zoomToHold`: only a hidden folder's isn't, the hidden names not
  listed, `listedDown`), and the view's own folder can be one (`ownView` null). The busy folders whose names start with
  a dot (`.venv`, `.cache`) are hidden, listed only with the hidden names.
- **What the walk leaves out, changed** (D278). A row the walk leaves out inside the vault open's folder, whatever the
  reason — `.gitignore`, a busy folder, `walk.exclude`, a hidden name, `.slipbox` (`always skipped`), and in home its
  skip list, a mount and what's on it, a file that's no note or text — names an item (`ExplorerPaths.leftOutItem`, by
  its path in the vault, `leftOut` its reason): renamed, moved (the picker lists the folders the vault indexes), copied,
  cut and deleted as plainly as it is, never made a vault (`make root: tmp is left out of this vault (.gitignore) —
  only renamed, moved, copied or deleted from here`). Not a row above or beside the vault, another vault's — one nested
  in what's left out, and all in it (`notOwn`, from the folders' listings; on another disk never looked into) — what's
  under a link, or a link the walk didn't take. The core plans it (`planNoteRename`, `planFolderMove`, `copyPath` with
  `own`; the CLI's `mv` and `cp` the same, but for `.slipbox` and `.git`, refused there as `slipbox's and git's own
  folders aren't notes`): nothing in it rewritten, nothing of its own links fixed — the index holds none of them; where
  the walk leaves it out too (hidden, busy, always skipped) it may go, as nothing indexed leaves the index that way, and
  a note the index holds (one a link reached in it) keeps today's refusals; moved where the walk takes it, it's indexed
  there, said `now indexed` (`RenamePlan.comesIn`, `walkLeavesOut`; a folder by walking the vault again), and a copy
  there is too. Delete asks first, saying `It isn't in the index (.gitignore).` instead of the links that break, and
  moves it to the vault's trash (`u` restores it). An unsaved note in it is matched by its whole path, as one opened
  from what's left out has no path in the vault: neither deleted nor moved until it's saved; an open one moves with its
  folder (`Renaming.followed`).
- **Hidden names, listed unless turned off** (D250, D271; `files.hidden`, the explorer's `shift+h`). Off, nothing whose
  name starts with a dot is listed (`listsName`). On, the default since D271 — `files.hidden` in your config or a
  vault's, or a UI setting (`hidden_files`, `uiDefaults`) changed by `shift+h` (`toggle_hidden`, the command
  `explorer.toggle_hidden`, `:hidden`) or the UI settings' list, kept for the vault as the others are; it says
  `explorer: hidden files shown` or `… not shown` and keeps the selection on its row (`Explorer.toggleHidden`) — they're
  listed as the walk's other left-outs are: in the vault's own tree a hidden folder or file is a row by its absolute
  path, its `leftOut` the walk's reason — `hidden`, or `.slipbox`'s `always skipped`, said `slipbox's own folder` —
  whatever the walk knows of it (a hidden folder a note was made in, among `graph.dirs`, is only that row, the note in
  its rows); a folder of them listed a level at a time, the reason carried down. Listed a level at a time anywhere else
  (above the vault, another vault's, Elsewhere), a hidden name carries the same reason itself (`hiddenOut`). `.git` is
  never listed. So each is `⊘`, and the status line says `hidden` (D244). `rowPath` gives a path at or under a hidden
  name its absolute path while they're listed (in a vault; in home always), but a hidden file reached keeps its path in
  the vault. A hidden file opened from its row in a vault is reached (`20.8`; `reachHidden`, `Graph.reachFile`), as `:e`
  reaches it: indexed from then on, its row `●` — a reached file under a left-out folder is (`Graph.known`) — its folder
  still `⊘`, and hidden names hidden again, it stays in the vault's tree by its path there, as one reached always was;
  in home, whose walk never takes a hidden folder, and in `.slipbox`, it opens unreached. The walks — home's and every
  vault's — are unchanged: only what the explorer lists changes. The switcher, the explorer's filter, search and find
  list what's indexed, as for the busy folders: a hidden file only once reached. Hidden again, a view in a hidden folder
  (not the vault's own way to it) goes out to the folder holding it.
- **The line at its foot: why it lists what it does** (D272; `ExplorerFileRows.filesNotice`, `drawNotice` in
  `tui/workspace/explorer/drawing/panel.ts`). Under the tree, a rule joined to the border (as the git panel's footer
  has) and a dim line, as the explorer's other notices are (`listing…`, `no matches`), naming the setting that changes
  it: `every text file: git repository · [files] show` when `auto` lists every text file because the vault's top holds
  `.git`; when the vault open's files are left out, how many of its text files — not counting those `files.include`
  lists anyway, nor those `files.exclude` leaves out — and why: `12 files not listed: notes vault · [files] show`
  (`auto` in a notes vault), `… for now (a) · [files] show` (`a`), `… · [files] show` alone (`files.show` set to
  fewer). Nothing when nothing is left out and git isn't the reason, as with the default (`all`). Worked out once for
  each tree built (`Explorer.filesNotice`), drawn at every frame. Where it doesn't fit on one row it takes a second,
  the words wrapped, a setting's name (`[files] show`) never split and a row never starting or ending with the `·`;
  where two rows of words aren't enough, the reason is cut short (`…`) on the first and the setting has the second to
  itself. On a pane narrower than the setting, or shorter than eight rows, it isn't drawn, the tree keeping its rows.
  Not a row of the tree: never selected, clicked or scrolled.
- **A row's marks** (VV-D9; `tui/workspace/explorer/marks.ts`, drawn by `drawTree`). At a row's right, in columns that
  line up: the index's state in the last (`indexGlyph`, `INDEX_ROLE`) — indexed `●` (`sidebar_mark`: dimmer than a
  name), indexing `◐` (`info`), not indexed `⊘` (`sidebar`), can't read `⚿` (a lock in Nerd; `warn`), a problem `⚠`
  (`warn`), ascii `*`, `~`, `-`, `#`, `!`; git's mark two columns before it (`5.11`; D154): a file's state — `M`
  modified, `+` new (untracked or added), `R` renamed, `!` in a merge's conflict (`git_modified`, `git_new`,
  `git_conflict`) — or a folder's with one in it (`markGitFolder`, `•`; `o` in ascii, where `*` says indexed); and,
  between the name and those, dimmed and ending a space short of git's column, what describes the row (`describe`): a
  vault's branch when it's a repository's top, a worktree's after `⎇`, a link's target and whether it's followed
  (`→ /mnt/disk/data`, then `not followed`, `just looking` or `not answering` while the walk doesn't go through it — in
  a folder out of the vault open, by the rule of the place it's in, unfolded only once asked; `Marks.describe`, from
  `Following.describe`), its place cut from the front to fit, the state kept (`RowMarks.fit`); a folder of home where
  another disk is mounted, `another disk` (VV-D2, [roots.md](roots.md) § Home). Each glyph is one column wide in every
  set (`core/rendering/theme/glyphs.ts`, `mark…`); none is an emoji. A vault's other name stays after its folder's
  (`17.13`); a row with its menu's button shows no marks. The index's state: a folder of the vault's own tree is
  indexed, or indexing while home is unwalked, while the walk hasn't reached it (`unwalked`; past home's cap, not
  indexed), or while a note in it waits to be parsed (`app.indexing`, `graph.pendingPaths`); what the walk leaves out
  (`leftOut`) and every folder in it, unfolded there or zoomed into (`outsideRows` carries `leftOut` down, to a vault of
  its own), a busy folder anywhere (`busyFolderAt` for one outside the vault open: the rule of D237, asked once per row
  drawn), a link not followed or not answering, and a note too big (`walk.max_file_size`) are not indexed; the vault
  open's row is indexing while its index is built, else indexed; another vault's is indexed when its index is on the
  disk, indexing while the background index builds it (`AutoIndex.status.current`), else unmarked; a note or file in
  what the walk leaves out that was reached (a link to it, a hidden one opened) is indexed. A folder you may not list
  and a file you may not read: can't read; a link whose target isn't there: a problem. A file's row carries one only
  when it isn't its folder's. **Why a row is `⊘`** (D244) is said in words, never on the row — there's no width for it —
  but on the status line while the explorer's cursor is on it, and in Info for the file on screen (its row's reason, or
  its folder's): the rule that marked it says which it is (`Marks.index` gives the rule and what it read; `Marks.why`
  the words), never a second guess. A busy folder: `generated (node_modules)` when it holds no note at its top,
  `git-ignored` when its repository ignores it, both when both hold (`busyWhy`, D237's two things); a folder in it says
  the busy folder's name, carried down with the reason (`TreeRow.leftOutAt`). What `.gitignore` leaves out,
  `git-ignored`; `walk.exclude`; a hidden name listed (D250), `hidden`; home's skip list: `hidden`, `home's Downloads`,
  `a system folder (Library)`, `git's own folder`; `on another disk`; a link: `a link not followed` (looked at or not),
  `a link followed, its disk not answering`, `a link to a folder holding the vault`,
  `a second link to a folder followed already`; a note `over walk.max_file_size`; a folder of home past its walk's cap,
  `past home's limit of 5,000 folders` (or its notes'). What the disk says of a row (`Facts`: access, a broken link, the
  size, a vault's index and branch) is its folder's listing's (`Marks.listedFacts`), read with it off the main thread,
  again when the listing is: never for the rows
  out of sight, so the pane's width for its sideways scroll keeps the index's column for every folder and vault, and a
  file's mark only the disk gives may take a name's last columns. Never either for the row of a folder where another
  disk is mounted (VV-D2), nor by `rowPath` or a left-out row's check for a marker: one that stops answering would hang
  the tree. Unfolded, what's in it carries `another disk` down as any left-out folder's rows carry its reason, read as
  you asked; only a mount point's row says `another disk`. git is asked for its marks in the background, a moment after
  anything changed (a save, the watcher, a file operation, a branch switch, going into another vault — which drops the
  old vault's marks at once); asked while a question is still out, it's asked again once that one's answered, so a stage
  or a commit is never answered by a question from before it.
- **History (left, `◷`, `ctrl+f v v`):** the active window's timeline, newest first: each place's
  note name and line, the current one marked `here` and selected when the view opens. A click
  selects an entry; `enter` or a double-click jumps there, the places before it becoming back and
  those after it forward. Under it, **recent here**: the notes read in other windows and
  tabs and in earlier sessions — every note with a reading position (`slipbox history`'s list),
  and every open tab's — not already in the timeline, newest first, up to `ui.history_limit` (100;
  0 lists none): each with when (the time today, else the day), or `tab N` when it's open in
  another tab; `enter` opens one in this window. The heading is stepped over. The history never
  scrolls sideways: a name too long for the pane beside its hint is cut (`…`), the hint kept.
- **Source control (left, `±`): the git panel**, by mouse as by keys, its keys shown (GIT-D8;
  `tui/workspace/git/views/panel/gitpanel.ts`, the panel's state, rows and keys, `app.gitPanel`;
  `views/panel/presentation.ts`, its standing, buttons and footer;
  `state/`, Git read scheduling and base/staged caches through live controller capabilities;
  `views/branches/reads.ts` and `rows.ts`, branch data and row construction;
  `views/branches/worktrees.ts`, App-backed interactive worktree prompts;
  `tui/workspace/git/views/panel/gitview.ts`, the working tree's sections;
  `tui/workspace/git/views/branches/gitbranchview.ts`, the branches; `tui/workspace/git/views/branches/gitreposview.ts`,
  the repositories; `tui/workspace/git/views/panel/draw-git.ts`; `tui/workspace/git/views/panel/gitmouse.ts`).
  `space g g` (`git.view`) opens and focuses it, again closes it, as `space e` does (GIT-D12); the status line's mode
  chip says `GIT` while it has the keys. Shown again (opened, or its view picked on the rail), git is asked again about
  all it shows (`GitPanel.shown`). **Its top**, as the pane's rows allow: from 10 rows, the repository (`Git.repoName`:
  the vault's name, else the main checkout's folder's) and its branch, a click (`git:head`) the status line's branches;
  from 13, under it, where the branch stands — `↑5 ↓2 on main`, its own base's figures (GIT-D10; `↑0` shown too), then
  its upstream's: `↑1 origin/main`, `in step with origin/main`, `not pushed` (no upstream), `origin/x is gone`; `HEAD
  detached` when it is; from 18 (17 without that line), **the message box**: a frame titled Message, its text wrapped,
  its last three rows shown, `ctrl+enter commits` in it while empty; a click (`git:box`) or `i` (`message`) types in it
  (`GitPanel.typing`, keys to `messageKey`: typed, `backspace`, `ctrl+w` and `ctrl+backspace`, `ctrl+u`; a paste, every
  line), `ctrl+enter` commits what's staged with it in the background, as typed: a line starting with `#` is its own
  (`commitLater`, the box emptied when it's in), `enter` takes it to the floating editor, `esc`, `ctrl+c` and `ctrl+g`
  leave it, as a click anywhere else does. **The buttons**, flowing over as many rows as they take while eight rows are
  left under them (`buttons()`): Commit (and the count staged), Amend, Review (while a change isn't staged or a file is
  untracked), `Resolve N` (while files are in conflict), Pull (the count behind, once there's an upstream, not when it's
  gone), Push (the count ahead; Publish with no upstream), Fetch, Stash, and while a merge or a rebase is under way
  Continue, Skip (a rebase's) and Abort — each running its key's action; Commit with the box empty opens the editor,
  Amend starts from the box's text when it has one. Then the filter's row (`/`), the rows, and at the foot, under a
  rule, the keys of the row selected (`footer(row)`; with none, commit's and fetch's, and `shift+r continue…` while
  something is under way), or, under the pointer, a button's or a row's button's key and what it does (`pointedAt`), or,
  typing in the box, its keys.
- **Its rows** (`rows()`), each section under a heading that `enter`, a click, `l` and `h` fold (`GitPanel.folded`;
  the merged and older branches, the other repositories and home's folded to begin with): **Conflicts**, **Staged**,
  **Changes**, **Untracked** (`26.2`), a line saying `nothing uncommitted` when they're empty; **This branch against
  main** — what the branch changed against its own base, committed or not, its untracked files and conflicts
  (`changedLater`: the merge base, `git diff --name-status -M` against the working tree, the status's new files), asked
  again whenever git has news, none on the base itself; **This file: name** — Its diff against main (`git.diff`), Its
  history (`git.history`), Who changed this line (`git.blame`), for the note on screen in this checkout, not while
  filtering; **Branches**; **Other repositories** (VV-D10). Headings are rows: the selection moves through them, and
  on one, `s`, `u` and `d` act on its files (`sectionAction`), in one call of git's: Changes' and Untracked's staged,
  Staged's all unstaged (by path, never `git reset`, so a merge under way stays one), Changes' discarded after asking
  (`Discard every change that isn't staged, in 2 files? …`; untracked files stay; refused while one is unsaved). A
  heading's buttons are always drawn at its end: `−` on Staged, `+ ↺` on Changes, `+` on Untracked, `+ New` on
  Branches. Each file has its state letter in its colour (`M`, `A`, `D`, `R`, `U`, `?`) and its folder dim; a rename
  staged, `R old.md → new.md` (moved to another folder, both paths whole); `l` opens a file up into its changes (a
  staged file's against the last commit — a staged rename's against the name it had there, `textsOf` reading the
  last commit by `from` — a changed one's against what's staged, as on disk), `h` folds it; its diff (a click, `enter`)
  and the review (`v`) read the same texts. git takes each path as that file (`literalArgs`: `--literal-pathspecs` on
  the commands given paths only, never in the environment, which a hook would inherit), so `Why?.md` or `:a.md` never
  names another. A rename is unstaged whole, both its paths. A change is staged as `git add -p` does: the index given
  its text with that change made (`hash-object`, `update-index`), so nothing else in it moves. A file unsaved here isn't
  discarded: git works on the file on disk; a change of a read-only file (one you may not write) isn't either, said
  before asking and again once answered (`b.md: not discarded — …`); an untracked file discarded goes to the trash, as
  the explorer's `d`. git's answer comes in the background, again whenever it has news; `23.6`'s guards apply in a
  vault not trusted (D175).
- **Its keys** (`[keys.git]`, `DEFAULT_GIT_KEYS`, actions `GIT_ACTIONS`): `j`/`k`, `g g`/`shift+g` move; `enter`
  (`open`) a file's or a change's diff in the diff window (GIT-D2, `showWorkDiff`: a staged one's against the last
  commit, a changed one's against what's staged, an untracked file's all added; `esc` back to the panel), folds a
  heading, opens up a branch or a repository; `o` (`go`) opens the file at its change, goes into a branch's worktree
  (a branch without one: its menu) or a repository, or into a checkout at a file of its own (VV-D4); `l`/`h` open up
  and fold; `s`, `u`, `d` stage (a conflict's file: marked resolved), unstage, discard after asking (on a branch, a
  worktree removed, a gone one pruned at once); `a`/`shift+u` everything; `c`/`shift+c` commit and amend (the box's
  message one commit at a time: `ctrl+enter` again before git answers is said, not run, `committing`); `f` fetch, `p`
  pull, `shift+p` push, `z` the stashes (`fetch`, `pull`, `push`, `stash`, each running `git.fetch`… so the palette's
  are the same); `v` the review (`review`), `x` the merge screen on the conflicted file selected (`resolve`), `shift+r`
  a rebase onto the base, or while a merge or a rebase is under way its continue, skip and abort (`rebase`; `continue`,
  `skip` and `abort` are actions with no key); `n` a new branch, `m` Merge… on the branch selected; `.` the row's menu;
  `/` filters files, branches and repositories by name — `enter` keeps the filter and acts on the row, `esc` clears it
  before it leaves; `q` closes, `esc` leaves. The explorer's keymap has none of git's: its `p` pastes and its `z` zooms
  in.
- **By mouse** (`gitmouse.ts`; each row a hot region `git:row:<i>`, its buttons `git:act:<i>:<action>` before it): a
  click selects a row and does what `enter` does, a double-click what `o` does (a heading, a branch, a repository only
  toggle; a click on a branch's line, label or buttons' row only selects); the pointer on a row (and the row selected)
  shows its buttons at its end — a working file's `+` or `−`, `↺` but on Staged and Conflicts, `⧉` its diff; a
  change's `+`/`−`, `↺`; a branch's file's, a "This branch against" file's and a repository's file's `⧉`; a
  repository's `›`, going in. A right click (button 2) opens the row's menu at the pointer (`GitPanel.menu`): for a
  file, its keys' actions with their keys, then Show it in the explorer, A note for the agent… (the scratch's capture
  of the file at the change, `formatEntry`, typing after its note), Copy its path; a branch's, a repository's, their
  own; a heading has none. The glyphs are `Glyphs.git`'s (`● ⎇ ✎ ◆ ✓` marks, `+ − ↺ ⧉` a row's buttons, `✓ ⟳`
  commit's and fetch's; ascii `* & ~ ! =`, `+ - x d`, `* @`).
- **Its rows by what they are, not where they were** (D261; `tui/workspace/git/gitsteady.ts`, `Steady`, as
  `GitPanel.steady`): each row has a key whatever its place (`rowKey`: its kind and what it's of — a file by section and
  path, a branch by name, a change by its lines, hashed, so one edited is another; rows alike, such as two changes alike
  in a file, are told apart by their order, `keysOf`, as `watch.ts` tells headings apart). As git answers, rows come, go
  and are sorted under the pointer and the selection, and the panel keeps to them: **the selection** stays on its row,
  moved to its new place — scrolled to, unless the wheel scrolled the panel away from it (kept as it is) or the pointer
  rests on the rows (its row's line wins); every writer goes through `GitPanel.select` (a key that moves it, which shows
  it though the wheel had scrolled the panel; a key that acts on its row, a click, a right click, the panel following a
  file staged to where it went) or `place` (the panel's own pick, kept at its place: its own keys, `esc` and the filter
  leave it there); one that doesn't say (a view's selection restored) is taken as it is, and the explorer, revealing a
  note while it isn't the view shown, leaves the panel's selection alone, as the panel, answering while the explorer is
  shown (a file staged followed), puts its own where it comes back to (`leftPositions`), finding its row among its own
  rows (`GitPanel.filter`, the panel's filter, not the explorer's). A row gone a moment (a file's changes while git's
  answer is read again) is still the one, the selection back on it when it's back, for a second (`A_MOMENT`); longer,
  the row in its place is the selection's, and one back after longer with no frame drawn meanwhile is let go of all the
  same; the moment is the row's (`lost`: its key, and since when), so another row picked meanwhile — by a key, the
  panel, or a writer that didn't say — starts afresh. Of another repository (outside one, another folder's list: the
  view's once its repositories are found, the last one's drawn until then, `RepoView.listedDir`), nothing selected or
  pointed at before is looked for, between frames too (a key or a click before its rows are drawn does nothing, but on a
  pick made there since, which its first frame follows too); in a checkout, the explorer's zoom changing changes
  nothing, its rows the checkout's; another note open changes nothing (This file's rows are known by what they do).
  **The row under a resting pointer** stays on its line (`settle`): the pointer holding the rows (on them, not their
  scrollbar's column, reported since they showed, the mouse on), the scroll is set so that row is where the last frame
  drew it, past the list's end if it must, blank under it until the pointer leaves — not when the view was scrolled,
  filtered or navigated by a key since, nor in another repository, nor when its line is no longer the list's (the
  panel's top grew over it). Gone from the rows (a file staged by its `+`), it isn't kept for: the rows move as they
  come — kept in place, the rows arriving above it, the Staged a file goes to, would go out of sight. Below the last
  row, the last is kept where it is, so no row above it comes under the pointer; one gone a moment is kept to while the
  pointer doesn't move, the moment its own (an earlier row's goes with its anchor). Rows gone above it at the top, it
  moves up. **Between frames**, a click, a right click and the footer take a row's hot id (`hotRow`) to the row the last
  frame drew there (`rowAt`, `hotNow`), and a key to the row drawn selected, the panel's own pick too (or the row set
  since), the filter's `enter` too; a row gone since does nothing, and says nothing (a new branch from a branch gone;
  any other row gone, `n` starts one from HEAD, and `resolve`, as its button, opens the merge screen on this note when
  it's in conflict, else on the first file in conflict). A key that moves the selection moves it from there; the panel's
  own keys leave it, and its pick, as they are. After each frame what's under the pointer is worked out again from where
  it last was (`Mouse.rehover`, § Hover), and drawn again when it isn't the row the frame drew by (`gitHover`), so its
  hover is the frame's. Scrolled past the list's end, the scrollbar counts the blank, and the wheel down, with nothing
  more to show, leaves it as it is.
- **The Branches section** (GIT-D9; `gitbranchview.ts`, `core/workspace/git/branches/gitbranches.ts`): the local
  branches
  (`branchesLater`: `for-each-ref` with each tip and its date, `worktree list --porcelain -z` for where each is checked
  out — a folder's name may hold a line break; a git before 2.36 refuses `-z`, and the list is read as lines then,
  which form a git takes asked once and kept by its path (`worktreeRecordsLater`) — a folder gone marked `prunable`),
  ordered by `orderBranches`: the branch here (`●`, `here`, by the folders' real paths), those checked out in a
  worktree (`⎇`), those touched in 30 days (`OLD_MS`), the newest first; then folded under **Merged or older (n)**
  those merged into their base and the older — never one here or in a worktree. Merged is asked once a base
  (`for-each-ref --merged=<base>`: a branch merged into its kept base, else into any of its candidates, never the
  `main` or `master` fallback). Each row's figures, asked for the rows drawn (`statsOf`, again when git has news):
  `↑ahead ↓behind on base` (`rev-list --left-right --count base...branch`, against each candidate, the nearest kept), a
  worktree's uncommitted files `✎n` (`status --porcelain` there; here, the panel's own), `◆` for a worktree's work to
  review (uncommitted, or ahead and not merged), `✓` merged, `folder gone`; short of room, the base's name goes first,
  then the behind, the name kept to 28 columns. **Opened up in place** (`opened`): its worktree's folder (or `its
  folder is gone`), its buttons — Open (into the worktree, VV-D4, at the note open here when it has it), or Check out
  here (`beforeCheckout`, `git switch`) and Open in a worktree (one made in `[git] worktrees`'s folder, or one typed,
  then gone into); Merge…; Remove… for a worktree; Prune for a gone one — always in the same places, so a click never
  lands on one moved under the pointer; then its worktree's uncommitted files (`Uncommitted (n)`) and its commits'
  files against its base (`Against main (n)`, `git diff base...branch`), each a diff in the diff window (against the
  merge base, a renamed file's under the name it had there and titled `old → new`, or, uncommitted, the worktree's
  last commit). A file read from disk for a diff (`readForDiff`, the working tree's and the repositories' too) is read
  as git keeps it: a link is the path it leads to, never followed; past 8 MB, or not a regular file, it isn't read and
  the diff says why. Its menu (`.`, a right click): its buttons' and Compare
  against…, A new branch from it…, Copy its name.
- **A new branch** (`n`, `+ New`; `newBranch`): its name (`check-ref-format --branch`, said when git won't take it),
  where it starts (this branch, the bases listed there are, every other branch, or a commit typed; `n` on a branch's
  row, and its menu's A new branch from it…, start from that branch without asking), and where it goes: In a new
  worktree (the default, `worktreeFolder`), In a new worktree, in another folder…, Check it out here (unsaved notes
  first), Just make it. In a worktree, one command, `git worktree add --no-track -b <name> -- <folder> <from>`
  (`newWorktreeLater`): git makes the branch before it looks at the folder, so a branch it made for a folder it then
  refused is deleted again; else `git branch --no-track <name> <from>`, then `git switch` (no hook in a vault not
  trusted, `gitArgs`); its base kept (`keepBase`); it's opened up and, once a list of the branches asked for since is
  shown (`listed`; with git's news faster than it lists them, an answer overtaken by a newer question is shown meanwhile
  — never one from before, a failure or another repository's), selected, its section unfolded to it (one just made from
  its base is merged, so folded with the older ones) — with the git panel showing, nothing done in it since the branch
  was asked for (`GitPanel.touched`, a key, its filter's too, a click or the wheel: the panel keeping its selection
  within rows that went isn't you), the Branches shown and the panel's filter matching it; else it's left as you put it.
  Selected, it's brought into sight (the panel unpinned). A checkout — a switch, a worktree made or removed — runs in
  the background (`checkoutLater`) with ten minutes to finish, not fifteen seconds: a big tree, or a trusted vault's LFS
  filters, take a while; stopped, the message says what it may have left (a worktree half checked out, a folder partly
  deleted). Refused, git may have done some of it, so the branches are asked again all the same: a worktree removed and
  its branch kept (`git branch -d` asks for it to be merged into its upstream, or, with none, here — not into its base);
  a worktree made by Open in a worktree and refused by a hook once checked out; a branch made and its switch refused,
  shown as a made one is, HEAD seen at once either way (a hook can refuse once it's switched); a worktree stopped
  partway, or refused by a hook once checked out (`git branch -D` can't delete the branch a worktree has), whose branch
  is still there (`newWorktreeLater`'s `left`: a branch there before is never one it made) keeps its base and is shown,
  git's refusal said and nothing claimed done. What git answers is drawn as it lands: a message asks for its own frame
  (D263), and a list opened once git answers asks for its own (`Overlays.openListLater`: Compare against…, Remove…'s
  question, Merge…'s menu). An answer that comes once you've gone into another vault only says itself — nothing gone
  into, opened up or selected there (`still`: `Vaults.visits`, counted each time a vault is gone into, so one gone into
  again is another visit) — and a list opened once git answers never opens while something else has your keys since it
  was asked (`Overlays.busy`, where `Input.dispatchKey` sends them: a question, a key sequence begun, a window over the
  note, typing in a note, the commit's message or a filter, a which-key panel or the mark it waits for, resizing panes —
  not where they went as it was asked), where a key meant for that would answer it: it says so, and you ask again. Nor
  is a worktree made by Open in a worktree gone into then: `o` goes into it.
- **Remove…** (`remove`): refused, said why, for a worktree with uncommitted files (`not removed: ~/x has 2
  uncommitted files — commit or discard them there first`) and for a branch not merged into its base (`… isn't merged
  into dev — 1 commit of its own; merge it first`); else asked — Remove it, keep the branch; Remove it and the branch
  (`git worktree remove`, no `--force`; `git branch -d`). git deletes a worktree's ignored files with it, unasked, and
  an ignored note is still the vault's (D61): never refused for them, the question names them — `also deletes 2
  ignored notes and 1 other ignored file: local/draft.md, local/b.md, .env` (`ignoredLater`: `git status --ignored`,
  an ignored folder looked into, links not followed, a thousand files at most; a busy folder's, such as
  `node_modules` or `dist`, never listed). The worktree you're in — by the folders' real paths, so one opened through
  a link to it too (`realPath`; a branch is `here` the same way) — and the main checkout aren't removed from here.
  **Prune** forgets the worktrees whose folders are gone (`git worktree prune`).
- **Merge…** (`mergeMenu`): The links it would break (`showMergeReview`, `20.21`, against the branch's own base), Merge
  it — run where the base is checked out, here (unsaved notes first) or in its worktree (`git merge --no-edit`, in the
  background; in a vault not trusted no hook, `commit.gpgSign=false`); a conflict said, `git merge --abort` named — or,
  checked out nowhere, said so; Into another branch… among those checked out here or in a worktree.
- **The repositories in the view** (VV-D10, GIT-D11; `tui/workspace/git/views/branches/gitreposview.ts`,
  `core/workspace/git/gitrepos.ts`) are found under the explorer's zoom (`explorer.top`, else the vault) three folders
  down (`reposUnder`, `REPO_DEPTH`), 2,000 folders at most, in the background: not into a hidden folder, a busy one
  (`busyFolderAt`, VV-D8, D237) or a repository, whose folders are its own; a checkout's `.git` makes it one, and a
  worktree found beside its main checkout is grouped under it, by its repository's shared git folder (`groupRepos`,
  `repoKey`). Found again each time the panel is shown (`RepoView.again`). **In a repository**, its own panel, and after
  it, folded, **Other repositories (n)**: the view's others; on their rows, their own keys (`enter`, `l`, `h`, `o`, the
  menu) are theirs, the panel's (the message, commit, fetch, …) the panel's. **In a vault that isn't one** — home, a
  vault without git, Elsewhere — they're the panel: a line saying `~/work holds 3 repositories` (or that it holds none),
  then each repository's row; in a folder of home, the view not home itself, the rest of home's repositories (looked for
  from `~`) folded under **More in home (n)**. Each row says, at its end, its checkouts' uncommitted files (`✎n`), its
  main checkout's ahead and behind its upstream, or `clean`, `◆` when a worktree has uncommitted files, `asking git…`
  meanwhile: `git status --branch` asked per checkout (`checkoutStateLater`) for the repositories drawn and the
  checkouts of those opened up, again when git has news or the panel's shown again. **Ordered** by what needs attention,
  as far as git has said (`attention`): a worktree with uncommitted files, uncommitted files, ahead of or behind the
  upstream, clean, then not asked yet; then by name. **Sorted so only as the panel's drawn** (`GitPanel.drawnRows`), and
  not while the pointer is on the panel's rows (D261): on a row or between them, where the last frame drew them
  (`gitRows`, against where the mouse last said it was, `Mouse.at`), the mouse on, and reported there since the rows
  showed and since the mouse came on — a pointer that hasn't moved since holds nothing. Until then a repository stays
  where it was drawn, under the pointer, and for a key, a click or the footer between frames (`RepoView.ordered`: the
  order last drawn for the folder they were found in, so a view still showing the last one's list keeps it, and its own
  is sorted). The repositories the filter hides are ordered too, in their place when it's cleared; a folded section's
  aren't sorted; one found since comes after. The hold ends when the pointer leaves the rows or the mouse is turned off,
  never on a key. Sorted differently, the selection stays on its row — a repository's, or a checkout's or a file's of
  one opened up, as the last frame drew it — and scrolls into view; where the panel put it (`place`: the first row when
  it's shown, the filter's first match), it stays in that place until a key moves it, a key acts on its row, or a click
  picks one (`select`); `esc`, the filter and the panel's own keys (commit, push, …) leave it there. Rows that come or
  go are kept to by what they are, as all the panel's rows are (above: its rows by what they are). **Opened up in
  place** (`enter`, a click): each checkout's row, the main one `●`, a worktree `⎇`, by branch and folder, and its
  uncommitted files, each a diff against its last commit in the diff window. **`o`** goes into a repository (its first
  checkout), the checkout selected, or a checkout at the file selected (`switchVault`, VV-D4); `enter` on a checkout
  too. The filter keeps repositories by name. Not done: the panel asks again when it's shown, not when the terminal gets
  the focus back (VV-D10).
- **The branches' menu**, from the top bar's branch (`top:branch`) or the status line's (`status:branch`), in a
  repository: the branches list (`openBranches`) with Pull (while
  there's an upstream not gone; its count when behind), Push (or Push, and track it on origin), Fetch and The git panel
  before the branches. A switch refused (`checkedOut`) still reads HEAD and the files again: a hook can refuse once
  it's switched.
- **A change's sign in the gutter**, clicked (`gsign:<line>`, GIT-D12): a menu at the sign — `line 12, against what's
  staged`, Revert it (`r`, `revertChange`: as `git.change_undo`, unsaved, one undo step), Stage it (`s`, `stageSign`:
  the index given the change's lines as they are now, an untracked file staged whole, refused while the file is
  unsaved), then the change's lines, `-` and `+`, eight at most.
- **Commit** (`26.3`): `c` (or Commit with the box empty) writes the message for what's staged in the floating editor,
  `shift+c` amends the last commit (its message to start from); `#` lines say what's staged and are left out (when a
  line of the message to start from begins with `#`, the guide's begin with `;`, or the next of git's marks:
  `commentFor`, as `core.commentChar = auto`), `ctrl+s` commits (in the background: a hook can take a while), `esc`
  leaves it, and the focus goes back where it was. An empty message, or a hook refusing, is said in git's words and the
  editor stays. In a vault not trusted the commit's hooks don't run and it isn't signed — the repository's own config
  could name what runs — and both the editor and a message say so.
- **Filter (`/`, in the explorer, the history, the outline, Info and the footnotes; Problems' All tab, below):** a
  `› text` row at
  the top of the list, a rule under it (joined to the pane's border), then the list —
  while the pane has focus (a note has no `/`: its find is `ctrl+f f`); typing narrows the rows (`/`
  on a view that kept its filter resumes it). The explorer keeps the tree: the notes whose path
  matches, under their folders (all unfolded), the matched letters highlighted, the selection on the
  first note. The history keeps the entries whose path matches. The outline keeps the
  headings that match under their parents (folds ignored), the selection on the best match. Info keeps the rows
  whose name or value matches, under their sections, unfolded. The footnotes view keeps the footnotes whose label
  or text matches. The arrows and
  `ctrl+n` / `ctrl+p` move, `enter` or a click opens (in the explorer and the history, a
  double-click; the filter clears), `esc` clears it. `ctrl+p`
  stays the flat quick-open across the vault.
- **Info (right, `3.19`):** what the file on screen is — the right panel's views all show that file, and follow it.
  Sections that fold (`h`/`l`): **File** (its path, the vault it belongs to — home, or Elsewhere — its kind, size,
  modified time, words and reading time, lines, encoding and line endings, saved or not; `index`, only when it isn't
  indexed: why, as the status line says it of its explorer row — its own `⊘`, or its folder's, D244; a file no row
  lists, under a hidden folder (`.git`, home's `.config`), as its row would: the walk's reason for its path, D249),
  **Properties** (the frontmatter's keys and values, nested maps indented under their key), **Tags** (its own,
  frontmatter's and text's), **Links** (links and how many are unresolved, backlinks, headings, footnotes, tasks done;
  how links are written here, `21.4` — `writes`, its `path` and `.md`, then `from` what said them, or each part's source
  after it, `y` copying it whole). `enter` opens what a row names: a property's line in the frontmatter (SOURCE view:
  its own line; rendered, the row that shows it), a tag's notes, the links or backlinks list, the outline or the
  footnotes view; any other row copies its value, as `y` does. The vault's own information — its name and the other
  copies of it this machine knows (`21.6`), its notes, index (when it was written, what was reached outside the walk,
  `20.10`; home's cap) and watcher, the background index — is `space v i`'s window: a vault isn't a file. Names are a
  column a third of the pane at most, values cut to it (no sideways scrolling). `/` filters (see Filter). `ctrl+f p i`,
  the `ℹ` button, `slipbox stat` (its `root`, `name` and `properties` too). `e` edits the properties (below).
- **The properties editor** (`3.20`; D151): `e` in the Info view, or `ctrl+k p`, opens the note's frontmatter —
  YAML or TOML, as the note has it — in a floating window over the others: framed, titled "Properties — note (YAML)", as
  tall as its text. Inside is a window like any — a view of a buffer that isn't a file — in SOURCE view, on the page's
  background as a window is (its frame darker; every floating window's alike), with every editing key there is; the keys
  and commands act on it while it's open. `esc` from READ, or `:q`, closes it, writing its text back when it
  changed, and a click outside its box does too (that click does nothing else: a tab or a pane under it isn't reached);
  `ctrl+s` (`:w`) writes it back and keeps it open, as does `:wa` (after a yes to a question below too). Quitting
  (`ctrl+q`, `:qa`, `:x`) closes it first, writing back — `:q!` doesn't. The write is one edit to the note — its text
  goes back over the frontmatter's bytes as one splice, never parsed and re-serialised (`7.6`; D148), one undo step
  there — and the note is saved. A note without a frontmatter gets one first; an emptied one is removed. Text that
  doesn't parse asks before it's written (no keeps you editing, and the app open), as does a frontmatter changed in the
  note meanwhile. Following a link from inside it closes it first, as do a split and "in the split": they're of the
  window under it. A note deleted on disk, or not valid UTF-8, has no properties editor (nor is it written into, gone
  meanwhile), as typing into it is refused. Never a reading position, nor in the history.
- **The scratch** (`8.3`; D229): `space s s` opens it as `[capture] open_in` says, or the UI settings' Scratch opens.
  `"float"`, the default: a floating window framed as the properties editor's, but of the scratch's own file and a
  window like any inside — rendered, the lens to edit it, `ctrl+k` its markdown — three quarters of the screen and in
  the middle of it, its size fixed as entries come. `ctrl+w q` or `:q` close it, back where you were, what was typed
  saved (a save refused, the file changed on disk meanwhile, keeps it open); `esc` ends a selection, a find and the
  lens, as in any window, and never closes it (D268). `"right"`: the tab's window on the right, side by side — in a
  split already, its other window takes it — and `ctrl+w q` there closes that window, saving it too. `space s r` opens
  it on the right whatever the setting. The scratch's file is made, empty, when it isn't there yet: it opens to be typed
  in before anything is captured. A capture in the TUI (`space s a`, a code cell's `ctrl+k c s`) opens it on the new
  entry — `**When:**`, `**At:**` its reference and `**Note:**`, a line each after a hard break; its lines, when there
  are some, fenced between them, a blank line either side; a rule (`---`) before it when there's anything above — typing
  after `**Note:**` in the lens (or the source, as `[editor] edit_in` says); on the right, the cursor goes there. A
  selection in the rendered note is captured as written (`-`, not the `•` drawn): the words selected when its lines hold
  them so, else those lines; a code file's with its language. A `**Note:**` left empty is dropped, with the hard break
  before it, as the scratch closes, as the TUI adds the next entry, and from `ctrl+l y s`'s copy (`dropEmptyAsks`). What
  `slipbox capture` adds, the same shape, shows in an open scratch (the file is polled) and opens nothing.
  - **Its entries** (D268): the lens opens on one whole (the part between two rules, § The lens). `ctrl+l y shift+s`
    copies the entry under the cursor, an empty `**Note:**` left out; `space s x` deletes it with its rule (the one
    before it, or the first's after it), one undo step, saved.
  - **Its places** (D268): an entry's `**At:**` code span is a link (`ref`), underlined; followed (`enter`, a click),
    its file opens at its first line — the vault's top its paths' start — or where its lines are now when they moved.
    Each place with lines fenced after it is checked against its file (`stalePlaces`; read again when the file
    changes, at most every two seconds): its lines still there, nothing; found elsewhere, `lines 42–51 moved: now
    44–53`, `ctrl+k a` offering to point the `**At:**` there; found nowhere, `changed since captured`; its file gone,
    said. Each a warning on the `**At:**`, in the Problems panel and the bar. A review's diff isn't checked.
- **Outline (right):** the current note's headings, indented, foldable (`h`/`l`). While not
  focused it follows the cursor's section, and `enter` jumps to the heading.
- **Footnotes (right, `3.17`):** the current note's footnotes, in the order the note first refers to them (as GFM
  numbers them), then the ones nothing refers to: `[label]` and the definition's text (the definition's label), and
  at the right how many references it has (`2×`), `unused`, or `no definition`. `l` unfolds a footnote into its
  references, each with its line and that line's text; `enter` (or a click) jumps to the definition or that
  reference — in a rendered window onto the reference or definition as drawn, in SOURCE view to the text. While not
  focused it follows the cursor: the footnote the cursor's line refers to or defines. It never scrolls sideways: a
  long row is cut, so its count stays. `/` filters (see Filter). `space n f`, its button, `:footnotes`;
  `slipbox footnotes <note>` gives the same ([cli.md](../../docs/manual/cli.md)).
- **Adding and changing footnotes** (`3.18`; D150): they're the note's own markdown, GFM's — `[^N]` where it's cited
  and `[^N]: text` at the end, as Obsidian writes them. `ctrl+k n` (or `a` in the footnotes view, or the `+` on
  its title) asks the text in a question and adds both: `[^N]`, the next free number — one past the highest numeric
  label — after the word the cursor is on — while typing, at the cursor; in a rendered window, that word found in its
  paragraph's source by how many times it came before, since a rendered row knows its source only by line (never
  inside a link's or code's syntax: after it); `[^N]: text` into the block of definitions that ends the note, after
  its last, else after a blank line. Definitions are never reordered. In the view, `e` edits a footnote's text (its
  definition becomes one line), `r` renames its label in every reference and its definition, `d` deletes both after
  asking: each changes the text it names and nothing else. Each change is one undo step and is saved at once, as a
  task's tick is; the cursor stays where it was. A CRLF note's new lines are CRLF. A note
  deleted on disk, or not valid UTF-8, is refused (`… — not editing`), as typing into it is.

Each pane starts with its view's title ("Explorer", "History", "Source control", "Info", "Outline", "Footnotes") and a
blank row before the list — the explorer's breadcrumb, there — panes under 8 rows skipping both. The explorer runs from
under the frame's top rule, beside the tab strip. The outline starts right under the tab strip too, beside the note's
windows: their headers and rules stop at its border (which meets the header's rule in `┫`), and its title sits
level with the window header. The outline's button (`▤`) is on the right rail, bright while the outline is open.

**The rails** (`ui.left_rail`, `ui.right_rail`, both on by default) are columns of buttons at the
edges, one button per row from the top. Each is a tinted column (the `rail` role, a shade darker than
the page), 3 columns wide, with no border: the frame's rules run over it unbroken. Without colour
(NO_COLOR) there's no tint, so a rail is 4 columns with a border on its inner side, joined to the
rules it meets. Each is generic: a place for buttons, whatever they open.

- **The left rail** runs from under the top bar's rule to the frame's bottom rule, its first button level with the tab
  strip. It holds the left panel's views, the explorer's `≡`, the history's `◷` (ascii `~`) and source control's `±`
  (ascii `+`), the panel opening beside it. Without it, `≡` is the top bar's and the history opens with `ctrl+f v v`.
  (The Problems panel, at the bottom, opens from the status line.)
- **The right rail** runs from under the tab strip's rule, its first button level with the window header. It holds the
  right panel's views: the Info's `ℹ` (Nerd: an i in a circle; ascii `i`), under it the outline's `▤`, then the
  footnotes' superscript (Nerd: `x²`; unicode `¹`; ascii `^`); the panel opens beside it. Without it, `▤` sits at the
  window header's right end, and the Info and the footnotes open with `ctrl+f p i` and `space n f`.

Every width (the panes, the note, the narrow cutoff) is shared out after the rails' columns.
Zen mode hides both.

Focus shows as brightness (without colour, as an underline), never as a coloured border: a pane's
title is bright (`pane_title_active`) while the pane has focus and dimmer (`pane_title`) otherwise,
and the active tab is bright (`tab_active`) while the note has focus and dimmer (`tab_active_idle`)
otherwise. All of them stay bold, so nothing shifts.

Both trees show depth by indentation plus dim tree lines (the `tree_guide` role): `├─` into each
child, `└─` into the last one, and `│` where an ancestor has siblings still to come (ascii: `|`, ``
` ``, `-`). The outline marks headings that have sub-headings with fold markers of its own (`▾` /
`▸`; ascii `v` / `>`); the explorer marks folders with its folder glyphs. The wheel scrolls a pane
without moving its selection, and the pane stays where the wheel left it until it is focused,
revealed or opened, the note scrolls, or the outline's note changes; and a click anywhere in a pane
focuses it.

Both are windows for `ctrl+w h` / `ctrl+w l`, and each has its own keymap: `[keys.explorer]` (the history's too),
`[keys.git]` and `[keys.outline]`.

**Narrow terminals (plan `3.14`).** Below `ui.narrow_width` (90) columns (and never beside the note below 50, the room
for both panes and the note's 24), and in zen mode, both panes open over the content on demand (6 columns wider than
their width, leaving at least 6 of the note) and close after a pick. The wide-terminal preferences (`ui.sidebar`,
`ui.outline`) are kept separately, so widening the terminal brings them back. Tables that cannot fit become records
([rendering.md](rendering.md) § The table allocator). Click targets under an overlaid pane (a breadcrumb heading, the
`▤` button) are off while it's open, and the rules it covers stop at its border, which joins them with `┳`, `┫` and `┻`.
Over the note, a pane's border and margin belong to it (clicks there focus it); the side panes take clicks and the wheel
before the note's borders and scrollbars, and the outline, drawn over the explorer, before the explorer.

## Reporting a problem

`space r`, `:report` or help's "Report a problem" (`help.report`) opens the report: what you'd write in the bug form,
with what slipbox knows already in it, in the floating window (`3.20`) as a commit's message is (RPT-D1). Its text is
the report exactly as it will leave; nothing leaves until you send it, and you send it, never slipbox (RPT-D3).

**The window.** Kind `report`, a virtual Markdown buffer (`report`) in SOURCE view, made as the commit's is: outside
the app's buffers, so it's never in the unsaved list that stops a quit, never autosaved, never in the history or the
session. The `Reporter` (`app.report`) keeps the buffer and its view while the window is closed. Titled "Report a
problem"; its bottom border says ` ctrl+s sends it or adds the screen · esc · q leaves it ` (never the floating
window's "writing back"); the status line names it `report`, with no "unsaved" mark, since it's never saved anywhere.
A new one opens typing, on the title's line (empty, the line after the guide); the first `esc` leaves typing, the next
leaves the window, and focus goes back where it was opened from (the explorer, say). Opened over the merge screen of
the conflict prompt's (m), that question is asked again once typing stops, as for any conflict that comes while you
type — never over the report as it opens typing, where the title's letters would answer it. Opened again, it's
as it was left, not typing. Its text, the title typed:

````markdown
<!-- Nothing has left yet. The next line is the title; ctrl+s sends it all, or adds the screen first. -->

Links lose their anchors

### What happened

### What you expected

### Steps to make it happen

### Version

0.5.1 (the installer's, stable channel, linux-arm64 build, Bun 1.3.1)

### Installed with

the installer (install.sh)

### Platform

Ubuntu 24.04.1 LTS (Linux 7.2.9), arm64

### Terminal

ghostty 1.2.0, TERM_PROGRAM herdsman 0.2.0, TERM xterm-ghostty, 236×60, inside herdsman, over SSH
````

- The headings are the bug form's own labels (`.github/ISSUE_TEMPLATE/bug_report.yml`), so what's copied or posted
  reads as an issue the form made, and the address's fields are read back from it (below).
- Every fact is text like the rest: cut a path or a name you'd rather not share. `ctrl+z` undoes, as anywhere.
- `esc` leaves it; opened again, it's as you left it, the facts kept as edited. The draft is kept in memory only,
  never written to disk by slipbox, until `gh` has posted it or slipbox quits. (A copy you make is a copy: when no
  clipboard takes it, it's the state folder's `clipboard.txt`, as every copy's, and said.)
- `ctrl+s` (`:w`) is `file.save`, which in the report runs `help.report_send`, the menu (§ Sending), changed or not.
  The buffer's own save — which an edit that saves after it calls too (a link put in, a footnote added) — has nothing
  to write, and opens nothing. Never said as "saved" or "sent". A task toggled in it flips in its text. `:w!`
  (`file.save_force`) on any virtual buffer is `:w`, and `App.writeBuffer` refuses a virtual buffer: the floating
  window's text is never written to its name on disk (said). A task toggled in a read-only window — a peek, a
  hover — is refused, said, its file never written from there.

**Reading it back.** The copy and `gh` send the text as you left it, the generated guide taken out (and for `gh`, the
title line, which becomes its title); nothing in them is moved or joined. Only the address maps the text onto the
form's fields, by one rule, which also says where an added screen goes:

- Headings count only outside fences (```` ``` ```` and `~~~`, any length): a screen holding `### Version` is the
  screen's text.
- A section is a form label's `###` heading, matched exactly, to the next one. A heading of your own (`### Logs`), or
  a label renamed, is text of the section above it; a label twice, the two joined; a label deleted, its field empty;
  the order is yours.
- The generated guide comment is left out of the copy and `gh`'s body only as generated; edited, it's kept as text
  (GitHub hides a comment anyway). Before the first label, a comment is never the title, nor text the address would
  lose.
- The title is the first line with text before the first label, a comment aside. A comment opens its line, as an HTML
  block does, anywhere outside a fence — after a quote's `>` or a list item's marker too, and, in a line one holds, a
  `<!--` later in it; `<!--` later in a paragraph's line is the line's own text (CommonMark), the title's as
  typed. Nothing in a comment, nor the rest of a line one starts, is a label or opens a fence; in a section it's the
  section's text, as written. Text after a comment's end on the title's line is the title; what's before the title
  there stays in `gh`'s body, so the body never opens a comment it doesn't close. Any other text there belongs to no
  field: the address would lose it, so the menu says so and offers the copy and `gh` only (below), until it's moved
  under a heading.
- What slipbox sees: its generated outer fence is taken off for the address (the form fences that field itself);
  fences you wrote, and text around them, are kept — and any line that could end a fence (a note's own in the screen
  or the place, or yours) is indented four spaces there, which no fence's end may be (CommonMark), so nothing in it
  ends the form's own block early, whatever fence GitHub picks. The copy and `gh` keep it as written.

**The facts** (`core/application/distribution/report.ts`, RPT-D1), the same as `slipbox report` prints:

- **Version:** `VERSION`; how it was installed, in a word ("the installer's", "Homebrew's", "a release put in place by
  hand", "from source or built by hand"), since the form's dropdown may not fill from the address (RPT-D3); the channel
  only for the installer's install (`readChannel`, which says stable when there's no file, so never asked of
  another); the release's platform (`RELEASE.target`); Bun's version.
- **Installed with:** the form's own wording: "the installer (install.sh)", "Homebrew" (`installedBy`), "from
  source" (no `RELEASE`); a release's binary put somewhere by hand says so in words of its own.
- **Platform:** the system's name and version (Linux's `/etc/os-release` `PRETTY_NAME`, else its `NAME` and
  `VERSION`; macOS's `SystemVersion.plist`), the kernel (`os.release()`), the processor (`process.arch`), and WSL when
  it's there (`core/foundation/platform/wsl.ts`): `Ubuntu 24.04.1 LTS in WSL (Linux 5.15.167.4-microsoft-standard-WSL2),
  x64`.
- **Terminal:** what the terminal answered when asked who it is (OpenTUI's `capabilities.terminal`, from XTVERSION;
  the TUI only), `TERM_PROGRAM` and its version, `TERM`, the size in cells, the multiplexer and SSH. The multiplexer is
  OpenTUI's when it names one, and the environment's (`TMUX`, `ZELLIJ`, `STY`, `HERDSMAN_ENV`, `HERDR_ENV`, each set
  and not empty), each once: OpenTUI's `none` or `unknown` never hides what the environment says. The terminal's own
  name is the XTVERSION answer's alone (OpenTUI's `from_xtversion`), else none: `TERM_PROGRAM` says it apart. Nothing
  known at all, "not known". SSH is `SSH_CONNECTION`, `SSH_CLIENT` or `SSH_TTY` set, or
  OpenTUI's `remote`. These are presence only: an address, a socket path or a session's name is never written.
- Each value from the environment or a file is sanitized (`2.9`) and cut to a line.

**What you saw, if you add it** (RPT-D2). slipbox keeps two things when the report opens, and puts neither in it:

- **The screen as text:** the frame drawn after the command ran — the palette, help or the which-key popup that ran it
  closed, the messages showing as they were — drawn as every frame is and kept as text too, onto a `TextCanvas` of the
  screen's size (`tui/shell/terminal/canvas.ts`) beside the terminal's canvas, that frame only; the window opens on the
  next. Its rows, with their trailing blanks cut. A picture isn't text, and isn't in it. Keys after the command wait for
  that frame (a quarter of a second at most, and then no more), so a paste or keys sent at once go to the report, never
  the window under it; `:report screen` and `:report where` asked before it both add theirs. A frame whose drawing
  failed is kept as the screen that says so, and the report opens all the same: it's wanted most then.
- **Where you were:** the window's file (its path in the vault, else from home, `~/…`; a peek's, its vault's name and
  its path there), the cursor's line number and
  how it was shown (rendered, source, the lens open; nothing said for a file that isn't a note), then that line's
  text: `handbook/operations-handbook.md, line 3, rendered`. A window with no file (a hover, none open): "no file was
  open".

`:report screen` or `:report where` (`help.report screen|where`), or the menu, adds one to the report, in full, in a
```` ```text ```` fence longer than any run of backticks inside, so a note's own fences can't end it, under a first line
of its own (`The screen, 236×60, as the report opened:`, `Where it was:`). It goes at the end of the `### What slipbox
sees` section as § Reading it back finds it, before the next label wherever that section is; with no such section, a new
one at the end of the text. A fence left open anywhere outside one makes that end unclear: it's refused, saying to close
the fence first, so the screen never lands inside another field or another fence. It's one undo step: `ctrl+z` takes it
out. Added is its first line being in the text, outside any fence (the same words in a note's line, inside an added
screen or place, don't count): deleted, it can be added again; there, the entry is gone and the command says so. Opened
again, the window keeps what was added; the screen kept is the newer one.

**Sending** (`ctrl+s`, `:w`: `help.report_send`; RPT-D3, RPT-D4). A menu, "Send the report — nothing has left yet",
each entry with its key and run as its command (`help.report_send browser`, `help.report screen`, …); only those this
machine can do, each saying what it does with what (the address's what it leaves out). Text that belongs to no field
heads it, said, and `o` and `a` aren't there:

| Key | Entry | Shown |
| --- | --- | --- |
| `o` | Open the bug form in your browser, filled in | a browser can be opened here |
| `a` | Copy the bug form's address, filled in | always |
| `v` | Copy What slipbox sees, to paste into its field | it doesn't fit in the address |
| `c` | Copy the report, as Markdown | always |
| `g` | Post it with gh | `gh` on `PATH` |
| `s` | Add the screen as text | not added yet |
| `w` | Add where you were | not added yet |

- **The address** is `https://github.com/<repo>/issues/new?template=bug_report.yml` and a parameter per field, by the
  form's ids (`title`, `version`, `install`, `platform`, `terminal`, `happened`, `expected`, `steps`, `output`),
  encoded as `URLSearchParams` does. No `labels`: a reporter can't label, and the form labels it `bug` itself.
  `install` is passed though a dropdown may not take it from the address (RPT research, Gaps): Version says how it was
  installed too. `<repo>` is the release's (`RELEASE.repo`), else slipbox's own, `remziduzagac/slipbox` (RPT-D7).
- **Its plan** (`core/application/distribution/report.ts`: the address, what it leaves out, and why), made when the menu
  opens, the length
  measured on the encoded address: at most 5,000 characters (RPT research: about 5,500 survives GitHub's sign-in
  redirect). In order: every field; else every field but `output`, which `v` copies; else the title and the facts;
  else the facts alone; else none but the template. `o` and `a` say what they leave out ("filled in but What slipbox
  sees: v copies it"), and `c` copies everything. Text that belongs to no field (§ Reading it back) leaves `o` and `a`
  out, said. So does a fence left open, where each field ends isn't clear, and a comment (`<!--`) left open anywhere,
  which GitHub would hide the rest behind, the facts among it (the menu's first line says which); the comment also
  stops `gh` and an added screen.
- **One copy at a time:** each entry puts one thing on the clipboard, never two in a row; another asked for while one
  is being made is refused ("still copying — wait for it"). `o` copies nothing when the
  browser opens; when it can't, it copies the address and says what's still left out (`v`, `c`). Each copy is said
  as `App.copy` says it — by OSC 52, which a terminal never confirms; by the system's tool; or written to
  `clipboard.txt` — and a copy refused (the clipboard busy) is said, never claimed.
- **The browser** (`core/foundation/platform/browser.ts`): `open` on macOS; in WSL, `wslview`, else `explorer.exe`;
  elsewhere `xdg-open`
  when there's a display (`DISPLAY`, `WAYLAND_DISPLAY`); none over SSH, where a browser would open on that machine,
  not yours — the entry isn't shown, and `a` copies the address to your terminal's clipboard (OSC 52). Run as an
  argument vector (`13.2`) by the host's `runDetached`, nothing read from it; its exit waited for five seconds, one
  that hasn't answered by then taken to have opened it: a failure copies the address instead and says why
  (`explorer.exe` answers 1 when it worked: not taken for one). A link to the web is still copied, never opened
  (§ Following links, unchanged): this is the one place slipbox opens a browser, because it's what you chose.
- **gh** (`core/application/distribution/gh.ts`): nothing is run until you choose it. Then the account, as gh will use
  it, without the
  network (no question opens for keys typed meanwhile, counted from the key that asked, so one sent with it counts
  too: a `y` among them would answer it — said, `ctrl+s`, `g` asks again): a token in `GH_TOKEN` or `GITHUB_TOKEN`
  comes before what gh keeps, so then it's "the account of GH_TOKEN (not checked)"; else the account gh keeps
  (`gh config get -h github.com user`); neither, and it says `gh auth login` first; gh not answering in five
  seconds, or not starting, said as that. gh is run as every helper is
  (`core/foundation/platform/tool-process.ts`: its output capped, its process group stopped at its deadline and when
  slipbox ends), with
  `GH_PROMPT_DISABLED=1`, so it never waits on a question of its own. The report closed meanwhile, or something
  opened over it, and nothing is asked over that: said, `ctrl+s`, `g` asks again. A
  yes-or-no names everything: `Post "<title>" on <repo> as <account>? Anyone can read it.`, the title and text read
  once the account is known, and on yes those are posted — `gh issue create --repo github.com/<repo> --title <title>
  --body-file -` (github.com by name, as the account was read and the bug form is, whatever `GH_HOST` says), the text
  after the title on its input — from the home folder (never the vault's, so no folder's settings reach it), waited
  for up to a minute. While it posts, the window is closed and the report can't be opened or posted again ("posting
  the report with gh… — wait for it"). Done: the issue's address said, the draft dropped. Failed: gh's first lines
  said, the draft kept. No answer in a minute: gh killed, the draft kept, and said that it may have posted — look at
  the issues before posting again. No title, or no What happened, and it asks for them first.
- The window stays open after the browser or a copy, to send again another way.

**Commands.** `help.report` (`space r`, `:report`; CLI: `slipbox report`) opens the report, or with `screen` or
`where` adds that to it; `help.report_send` (`ctrl+s` and `:w` in the window; no CLI) opens the menu, or with
`browser`, `address`, `seen` (`v`), `copy` or `gh` sends that way. `:report`, a space typed, lists its arguments;
each command refuses an argument it doesn't know. Outside a report, `help.report_send` says how to start one, and
`help.report screen|where` opens it with that added. `help.report_send` is your own config's only
(`VAULT_FORBIDDEN_COMMANDS`, as one that runs a program): a folder's `[keys]` or `[aliases]` can't bind it
(design/trust.md § What runs).

**From the CLI** (RPT-D5). `slipbox report` prints the facts as the bug form asks them, a line each, and the form's
address filled in with them; nothing typed, no screen. It's run before any vault is looked for (as `--version` is):
no config of a vault read, no state written, nothing reaching the network. `--json`: `{ facts, fields, body, url }` —
`facts` structured (`version`, `channel`, `installedBy`, `release`, `bun`, `system`, `terminal`), `fields` by the
form's ids (`version`, `install`, `platform`, `terminal`), `body` the facts' sections as Markdown, ready for `gh issue
create --body-file`, and `url`. The terminal's size is stdout's when it's a terminal, else left out; the CLI never asks
the terminal who it is. The skill for agents (`core/application/distribution/skill.ts`) names it: an agent writing an
issue runs `slipbox
report --json` first.

Code: `tui/app/distribution/report.ts` (the `Reporter`, `app.report`: the window, the frame and place kept, the menu,
sending), `core/application/distribution/report.ts` (the facts, the report's text, reading it back, the address's plan),
`core/foundation/platform/browser.ts`, `core/application/distribution/gh.ts`, `cli/report.ts` (`slipbox report`,
dispatched by `cli/cli.ts` before the session); the host's `terminal()` (`tui/shell/terminal/run.ts`) hands the TUI a
plain copy of OpenTUI's answer, so nothing else touches OpenTUI.

## Overlays

One list component serves every picker. Like every floating window, it has a margin in its own
colour around its border, one row above and below and two columns at the sides, since a cell is
about twice as tall as it is wide (the explorer and outline over the content get two blank columns
past theirs), so the content behind never runs up to the edge.

- **Pickers:** quick switcher, heading picker, links, backlinks, history, tabs, theme and glyph
  pickers (with live preview, D95; `esc` restores), UI settings, messages, info, and keys. The quick
  switcher lists recent notes and files first (kept for the vault), the previous one on top, so
  `ctrl+p enter` goes back. A query starting with `#` (VS Code's) lists the workspace's symbols instead
  (`19.14`): in a code file, its servers' (`workspace/symbol`), asked as it's typed, each with its kind and
  `path:line`, the last query's answer the one shown; in a note, or where no server gives them, the vault's
  headings, slipbox's own symbols. `enter` opens the file there. A query starting with `/`, `~/`, `./` or `../` is a
  path instead (#104): its folder listed and completed as by path, below, each file's place previewed. Find in every
  note (`ctrl+shift+f`, `ctrl+f shift+f`) lists each line with the text or regex as `path:line` with the
  line, an open note searched as it is now. Its question takes the window's find toggles, said in it: `alt+r` and
  `alt+w` flip them there.
- **A file by its path** (#104; `ctrl+f p e`, `file.open_path`; `tui/shell/overlays/open-path.ts`): a list whose filter
  is a path, read as `:e` reads one — `~` home, a relative one from the vault's top. It's split at its last `/`: the
  folder before it is listed, its folders first, by name (hidden names as `files.hidden` lists them, or once the name
  begun starts with `.`), the entries holding the name begun after it, as every list matches (§ Filtering below).
  `tab` completes the path to the selected entry; `enter` goes into a folder, the list open, or opens a file through
  `file.open` — another vault's asked first (D270; § Going into a vault); `ctrl+w` goes back a folder. `enter` with no
  entry to pick opens the path as typed, `:e` saying why when it can't. A folder a link not followed leads to (VV-D6;
  `Following.blocked`, else `blockedThere` by the rule of the place holding it) isn't listed: one row says where the
  link leads, `→ ~/out  not followed`, and `enter` on it asks as the explorer does (follow it, just look, no); followed
  or looked at, the list comes back with the folder listed. Folders are read on the disk threads the explorer shares
  (T12, SD-D2; `diskThreads`), each once while the list is open, and one at a time across every list of paths: a folder
  typed while another is read waits for it (`reading ~/x… once ~/y answers`), so one that doesn't answer holds one
  thread, never both. `reading ~/x…` until it comes; why when it can't be (`~/x: it isn't there`, `no answer in
  time`). `:e` reads `~/` as home too.
- **Replace in every note** (`25.4`, D155; `ctrl+shift+h`, `ctrl+f shift+r`): what to find — the window's find, or a
  selection on one line, typed already — then what with, then the rename's preview of each line it changes in every
  note and every file the explorer shows (`slipbox replace --all`'s, `--files` as the explorer has them). `enter` does
  it, `esc` leaves everything; `ctrl+f p shift+u` takes it back, as a rename. A match across lines is one row, each
  break a `⏎`. Refused while a file with a match is unsaved: what's open isn't what's on disk.
- **Search** (`6.5`, `6.9`; `ctrl+f s`, `:search words`): the vault's notes ranked by the words as they're typed — as
  `slipbox search` ranks them ([search.md](search.md); [cli.md](../../docs/manual/cli.md) § `search`) — each a row:
  `path:line`, the section's heading and the line, its words marked, `+n` for the file's other sections with some of
  them. `enter` opens it on that line (rendered, at the line's start; in SOURCE view, on the word). The index is the
  app's to keep: opened (or made) as the vault opens and brought up to the files in idle slices — the list says
  `the folder is being indexed: n of m files…` the first time, and fills when it's done — then each file again as the
  graph hears it change (a save here, the watcher, a rename, a CLI write). An unsaved note is searched as it's shown, in
  place of what the index has of it. With `[search] engine = "scan"` the files are scanned, and the title says so; in
  Elsewhere, which has no index, search says so
  (`Elsewhere has no index to search — search finds in a vault or home: space v v goes into one`; VV-D3). **By vault**
  (`20.16`, `21.10`; D64, D79): `ctrl+a` widens it to the folders linked to or from this one, their hits under a
  `linked folders` divider as `path:line` (`21.9`: from home, else absolute); again, to every vault this machine knows
  (`other folders`); again, back to this one. The title says which. `enter` on another vault's hit peeks at it, at that
  line (§ The peek).
- **Filtering** (`3.16`): each space-separated word as typed — its letters together, never one by
  one — and every word, in any order (`hand oper` finds `handbook/operations-handbook.md`); smart
  case, word by word. Ranked by where each word lands: in the label over its description, in the
  file name over its folders, at a word start, earlier; the shorter first. The explorer, the history
  and the outline filter the same way. Highlights follow the original text even where lowercasing
  changes its length; the explorer lights the note's name where a word matched it.
- **Keys:** as in [keys.md](../../docs/manual/keys.md) § In lists and prompts: the arrows, `tab` and
  `ctrl+n`/`ctrl+p` move (wrapping around), `enter` accepts, `esc` cancels. The wheel scrolls the
  list three rows a notch (the selection moves only to stay in view), a click picks, and a click
  outside closes the list. A counter in the bottom border shows `n/m`, and an empty list says "no
  matches" or "nothing here".
- **Groups and footers:** a list may have group headings (dim, bold capitals, with a blank row
  before each but the first and a full rule under each; never selected, moving skips them) and a
  footer. The footer is always four rows under a rule, so the list doesn't jump (on a short screen
  it's left out before the list gets under four rows): the selected entry's name
  (bold), its explanation in normal text (wrapping to a second row), and its other bindings
  ("also", as keycaps). Explanations are the `desc` of each command in `core/application/commands/areas/*.ts`:
  a plain sentence saying what it does ("Moves the cursor to the end of the row").
- **Keycaps:** key bindings are spelled out (`ctrl+f`, `shift+f3`, `ctrl+l y k`, `esc`) and each
  binding is its own keycap (`keycap` role; `keycap_selected` on the selected row), so the space
  inside a sequence (`ctrl+l y k`) can't be mistaken for the gap between bindings. In help at most three
  show, in columns sized per section so they line up down it; the palette has two fixed columns
  (the first key, the first alias), aligned across the whole list; plain bindings come before variants
  (such as the selection-extending ones), and the rest are shown in the footer. On a narrow screen
  the columns that don't fit are dropped from the row (help's footer still lists the extras). The
  columns have no names: they are simply the first, second and third way to do it.
  Without a keycap background (`NO_COLOR`), the columns are separated by `·`.

Help and the palette list the same commands for different jobs, in the groups of [keys.md](../../docs/manual/keys.md)
(`COMMAND_GROUPS` in `core/application/commands/catalog.ts`), in that document's order. Every command has a group (a
test checks it);
one no group claims would still be listed, under "Other", last:

- **Help (`?`, `space ?`, `:help`)** is for learning the keys: every command with all its bindings, then what works
  inside the explorer, inside the history, inside Problems, while filtering a panel, inside the outline, inside Info,
  inside the footnotes, in resize mode, and with the mouse. Filtering keeps the groups; `enter` runs a command (the
  other entries are reference only). Opened from a pane or with a selection, it starts at that section ("Inside the
  explorer", "Inside the history", "Inside the git panel", "Inside Problems", "Inside the outline", "Inside Info",
  "Inside the footnotes", "Selection & copy"), with its heading at the top. A new panel view gets its own section.
- **The palette (`:`, `ctrl+shift+p`)** is for doing things. Empty, it lists the commands last run from the
  palette or help (the last 5, kept for the vault) and then every command by group (except the
  internal `esc` handler); typing ranks the best match first,
  without groups. Each command shows its first binding and first alias.

**The `:` prompt** is the palette and a command line at once. An exact alias from `[aliases]` (`:q`,
`:vs`, `:theme dracula`) always wins, and an alias taking an argument lists completions (notes,
themes, glyph sets) once a space is typed. Move to a candidate and `enter` applies it; `enter`
without moving runs the alias bare (`:theme` opens the theme picker, `:e` the note picker).

**The which-key popup** lists the next keys of a pending sequence, across the keymaps active in the current state. It is
framed like the other popups: a bordered box on the overlay background, with the pending keys and the group's name as
its title (`C-f › k › links`), the hint (`backspace up · esc cancel`) in its bottom border, a blank row inside above and
below the entries, and the same margin; it sits centred just above the bottom of the content area. A prefix of one key,
which no popup above it lists with its explanation (`ctrl+w`), has its explanation in the title too, after a colon
(DF-D31, PNL-D12; `groupExplanation` in `tui/shell/input/input.ts`). The box widens to hold that title, as far as the
screen allows (past the entries' 140 columns), and a title still too long is cut with `…`. On a short screen the blank
rows go first, then the explanations (the blank rows never show without them); entries that still don't fit are counted
in the bottom border (`+3 more`), and with no room at all the popup isn't drawn. The entries are in at most three
columns, as many as fit. Each column is sized to its own entries, so a long explanation in one never spreads the others
apart. If the rows would lose explanations, try shortening the widest text columns (to twenty cells at minimum) to fit
more columns and retain explanations. Each entry is `key → name` with a short, dimmed explanation underneath:

**A which-key panel's popup** is the which-key popup, framed as the others are, with these differences: its border is in
the panel's role (`panel_find`, `panel_select`, `panel_content`); its title names the panel and the level (`ctrl+f › g ›
go to`); its bottom border says that the top level's other keys still work, beside the hint: `esc leaves · ? list` at
the top, `top keys work · backspace up · esc leaves · ? list` in a subgroup, the box as wide as the hint as far as the
screen allows. It stays while the panel is open, shrinks to the chip after the first action, and `?` shows it again (§
Which-key panels). A pending sequence's popup (`space`, `ctrl+w`, `ctrl+t`) is as described here.

- **For a command:** its `desc` in `core/application/commands/areas/*.ts`.
- **For a group:** from `[groups]`: its explanation under its name, or, for a prefix of one key, in the popup's own
  title.

Keys with the same action share one entry, letters first (`j down`); groups come before commands,
and a group without a name reads `+more`. It shows at once for the leader, and after
`input.which_key_delay_ms` for other prefixes, never with `input.which_key = false` (resize mode's
popup shows regardless: it is that mode's only cue). `backspace` goes up a level; `esc` cancels.
Groups read `+name`; clicking an entry presses its key, and the popup covers what's under it (clicks
on its background do nothing). It also shows in resize mode (titled "resize", with "keys repeat ·
any other key leaves").

The leader's groups are named for what they act on (D274; `DEFAULT_GROUPS` in `tui/shell/input/keys/help.ts`), and hold
the actions whose which-key panels are still to come (PNL-D13, PNL-D19): `space n` **+note**, the lens and the footnotes
pane; `space f` **+file**, save, save all and this file's problems; `space v` **+vault** (its copies, its name,
`.slipbox/` in or out, the Problems panel, reindex, info, the configuration reloaded, symlinks answered); `space g`
**+git**; `space u` **+ui**; `space s` **+scratch**; `space w` and `space t`, the windows and tabs; `space q`, quitting.
The groups whose actions a which-key panel holds went with them: `space /` to FIND, the folders of `space d` to `ctrl+f
p f`, the links of `space l` to `ctrl+f k`, the code's `space c` and the cells' `space k` to CONTENT. A key moved
between groups kept its letter. The palette has no leader key: `:` and `ctrl+shift+p` open it, and About and help list
it.

**The first steps' hint (FR1).** The first time slipbox starts on a machine with a note open, `showFirstSteps`
(`app/notifications/first-steps.ts`, called from `run.ts` once the start's reads are settled) says how to begin: a
sticky box (`Message.sticky`, kept out of the messages list and its unseen count) that stays until the first key
(`Messages.dropHint`, from `Input.handleKey`). Its key is `i`, which types at once in either view (KEY-D3, KEY-D19):
from RENDER in the lens, or in SOURCE view as `[editor] edit_in` says; it names none while you type already, or on a
note that can't be edited (`typingKeys`). Shown once: a `first-steps` file in the state folder is written as it shows.
The terminal checks and the screenshots start with that file in place (`SessionOptions.firstSteps`). A key or a click
handled before it would show, or a note that cannot be edited, changes it: with input before it, the hint is neither
shown nor recorded, so the next start shows it; for a note that cannot be edited it names no typing keys (nor does the
"not bound" message). A click on the hint puts it away and opens no messages list. It stays past the four-box limit. The
"not bound" message names the same keys.

**The message sink (plan `3.13`).** Config warnings, walk errors, watcher problems and command
feedback all go to one place: a floating box briefly, the messages list permanently (the last
500).

**The dialog** (`tui/shell/overlays/dialog.ts`) asks a question with controls of its own: a select, and checkboxes when
it has any. The update offer is its first (distribution.md § The update offer), and a restart's question about notes
unsaved its second (distribution.md § Restarting). Framed like the other popups, its title in its top border, it shows
its text, wrapped; its select's choices, one a row, the one chosen marked `●` and the others `○` (`(*)` and `( )` in
ASCII's glyphs); its checkboxes, `☑` or `☐` as a task's (`[x]`, `[ ]`), one the chosen choice doesn't take dimmed; and,
under a rule, what the row under the cursor does (as many rows as the longest help needs, at most three, so it keeps its
height). Its keys are in its bottom border: `enter: do it · space: tick · esc: not now` (`space` only with checkboxes;
`esc` says what it does: `not now`, `cancel`). The marks are glyphs of each set (`choiceOn`, `choiceOff`).

- `↑` / `↓`, `j` / `k`, `tab` / `shift+tab` and `ctrl+n` / `ctrl+p` move the cursor over the choices, then the
  checkboxes, wrapping; on a choice, the cursor marks it.
- `space` ticks or unticks the checkbox under the cursor; a dimmed one is ticked, and the choice it goes with marked.
- `enter` does the choice marked, with the checkboxes as they are; `esc` cancels, as the dialog says.
- A click on a choice marks it and does it; a click on a checkbox ticks or unticks it, as `space` does; a click outside
  is `esc`.
- Every dialog drops the keys, pastes and clicks that arrive before it's first drawn and in the half second after, by
  when they arrived (each its own time, taken as it's queued), not when they're handled: one meant for a note, or for
  the dialog that opened it, never answers it.

## UI settings

These are the `space u` toggles and pickers (list in [keys.md](../../docs/manual/keys.md)):

- theme and glyphs
- readable width (the text column capped and centred)
- zen (no chrome; panes only on demand)
- the cursor-row band
- source line numbers in a gutter (on by default)
- the problems bar, and the problems marked in the text (below, "Problems where they are") — the bar and the numbers
  on a shade of their own down the window (`gutter`, halfway from the page to the window header's shade, the two
  framing the text), then a column of the page's before the text
- the window header (no key of its own: the `space u u` list, or the palette; HDR-D3)
- the breadcrumb on it (likewise)
- wrapping (below)
- code blocks too wide: scrolled sideways or wrapped (no key of its own; below)
- link URLs
- mouse capture
- spelling (below)

**Commands run by your shell (`25.7`; D155).** `:!cmd` and `:{range}!cmd` ([keys.md](../../docs/manual/keys.md), "Your
shell") run what you type, never what a vault brings: a folder's config can't bind `shell.run` or `shell.filter`
([configuration.md](../../docs/manual/configuration.md), "What only your own file can set"; D166). It runs by `$SHELL
-c` in the vault's folder, `SLIPBOX_ROOT` and `SLIPBOX_FILE` in its environment, in a process group of its own so
stopping it stops what it started; the TUI goes on meanwhile, `running: cmd` said. `:!cmd`'s standard error goes through
its standard output's pipe, so the window lists what it prints in the order it reached the pipe: `/bin/sh` points the
shell's standard error at its standard output and becomes it (D264). (A program that holds its output back off a
terminal still writes it late.) A filter's lines are its standard output alone, and the window a failed one opens lists
the two as they were read. Each stream is decoded as a stream, so a character cut across two reads stays whole. What it
prints is kept to 2 MB (the window says so when cut short), a filter's output to 32 MB; the window is a list — each line
sanitized, filtered as typed — whose `enter` on a `path:line` of the vault opens it.

**Spelling (`25.6`, D157; `ctrl+k s o`, `[spell] enabled`).** A note's misspelt words are marked (`spell`: underlined)
in every view — source, rendered and the lens — as `core/documents/diagnostics/spell.ts` finds them: its prose, word by
word — not its front matter, code, HTML or maths, a link's address, a wikilink, a tag, a URL or an email, nor an
abbreviation (`API`), an identifier (`camelCase`, `snake_case`, `x86`), a path or a dotted name (`file.ts`) — checked
against its languages' dictionaries, a word any of them knows being right. Its languages are its front matter's `lang`
(`lang: tr`, `lang: [tr, en]`), else `[spell] languages`; English and Turkish come with slipbox, any other is yours or
the system's ([configuration.md](../../docs/manual/configuration.md) § Spelling dictionaries); a language with none is
said once. Hunspell, as WebAssembly, runs on a thread of its own (`core/documents/diagnostics/spell-thread.ts`, D232):
it builds each dictionary there the first time, and checks there the words a note's checker has no answer for yet; the
window is drawn again when the dictionaries are there, and again as answers come. A word not answered yet isn't marked:
one just typed is marked a moment later, and the marks already shown stay meanwhile. Source rows mark a word by its
offsets; a rendered row finds it among the prose of its spans (not code, a URL, a tag). A find's match or the selection
shows over a mark. `ctrl+f g s` / `ctrl+f g shift+s` go to the next / previous one where the window shows it, `ctrl+k s
c` lists the one under the cursor's suggestions — each language's best in turn, asked of the thread, the keys after
waiting for them — and puts the one picked in its place (an edit, one undo step, left unsaved), `ctrl+k s a` adds it to
your words (`~/.local/share/slipbox/spell/words.txt`, one a line, what `slipbox spell --add` writes): every dictionary
loaded takes it at once. `slipbox spell` is the CLI's.

**Wrapping off (`space u w`, `alt+z`, `ui.wrap = false`).** Each note is laid out at its natural width:
first very wide, then at its widest real row (trailing spaces, rules and right-aligned
decorations such as a code block's language label don't count), never narrower than the pane.
Paragraphs stay on one row and tables keep their natural column widths. Each window then scrolls
sideways: the view keeps the cursor 4 columns from either edge (a quarter of a narrow window), a
horizontal wheel or trackpad scrolls it 6 columns a notch without moving the cursor, clicks land on
the column under the pointer, and the offset is clamped when the window changes size. Full-width
elements (code block backgrounds, rules, heading bands) span the natural width, so a code block's
language label sits at the note's right edge. Wrapping off takes precedence over readable width,
zen's cap and `render.max_width`: the text is never narrower than the pane, so it isn't centred.
The first layout is 2000 columns wide and only the first 1500 count, so a note wider than that
still wraps there; a run of one repeated character more than 20 columns wide ending a row counts as
a rule (so a titled rule such as the properties header counts only up to its title).

**Persistence.** Changes apply at once and are remembered for the vault, across its workspaces, with the config value
each one overrode: yours, in slipbox's state, never in the vault's settings or your config (WSP-D1); on every start
(with a path too). At the next start, or on a config reload, an
override is kept only while that config value is unchanged. Editing the config therefore always
wins, and the TUI never writes your config.

### Code blocks that scroll

With wrapping on, a code block too wide for its room in a rendered note keeps its lines whole and scrolls sideways
on its own (`[render] code_wrap = "scroll"`, the default; D233; the layout's side: rendering.md § Blocks and inlines).
The window doesn't move; paragraphs, lists, quotes and tables wrap as ever. Code blocks in lists, quotes, callouts
and embedded notes do the same, as do the code a diagram or maths falls back to, code in the scratch and in a hover,
and a Mermaid diagram too wide to draw at its closest.

- **What shows.** Each row of the block shows its block's width of its line from the block's offset, its gutter and a
  container's indent before it fixed. `‹` in the gutter says text of the row is out of sight to the left (its
  indentation alone doesn't count), `›` in the block's right margin that some is to the right. The block's last row
  holds its `▄` bar under its code, only while the block overflows; a diagram gets a row for it.
- **Its offset** is the window's, by the block's first line and how many blocks before it start there (an embed's are
  all at one line), kept while the window shows the note — scrolled away, the lens opened and closed, a resize (then
  clamped) — and dropped when the window shows another note. It isn't saved in the workspace.
- **The cursor drives it.** A move that leaves the cursor in a block's code keeps it 4 columns from either edge (a
  quarter of a narrow block), as the window does with wrapping off: `right` `left`, the words, `end`, a jump, a click.
  `home` goes to the code's start, past its gutter; on the gutter or an indent, nothing is hidden and the block stays.
  Moving off the block leaves its offset as it was. A move up or down keeps the cursor's column on the screen (its goal
  is a screen column), so it goes straight through a scrolled block, and down a scrolled block's lines without moving it
  — unless a shorter line pulls it back to show the cursor.
- **The mouse.** A sideways wheel or trackpad over a block, or the wheel with `shift`, scrolls it 6 columns a notch
  without moving the cursor; elsewhere the wheel does what it did. A click or a drag on its bar moves it there. A block
  the mouse moved stays where it was left — a re-layout (a linter's answer, the watcher) doesn't bring it back to a
  cursor in it — until the cursor next moves. A click lands on the character drawn under the pointer.
- **Find** brings a match past the edge into sight, the whole match where it fits, else from its start.
- **Copy** takes the rows' text, and a row is a whole line: never only the part on screen. Cut and paste are the
  lens's and SOURCE view's, which show the Markdown.

Not here: SOURCE view and the lens draw the Markdown, which `ui.wrap` alone wraps; with wrapping off a note is laid out
at its natural width with every line of code whole, and the whole window scrolls (above), a block only following it —
it never scrolls on its own then. `code_wrap = "wrap"` wraps each long line at the block's width, its rows after the
first marked `↪`, as `slipbox render` always does. The code view's cells are the file, broken at their structure
(code-view.md § What it looks like), not a code block.

## Pictures in a window

A note's picture is sized for the window it's in: fitted to it (rendering.md § Blocks and inlines), or at its own size
by choice. What the window shows at its own size, and its pictures' rest, are kept by `tui/documents/media/pictures.ts`;
the sizes are worked out by `tui/documents/media/images.ts`; the rows laid out by
`core/rendering/layout/markdown/render.ts`; the drawing done by `tui/documents/views/draw-pane.ts`,
`tui/shell/terminal/opentui.ts` and `tui/shell/terminal/placeholders.ts`; the commands are
`src/core/application/commands/areas/motion.ts`'s, done in `tui/actions/documents/actions-view.ts`.

- **What it's fitted to.** The window's room: its text columns less what's before the picture (a list's indent, a
  quote's bar, an embed's frame) — with wrapping on, the layout's room for the block; with wrapping off, the
  window's, not the note's natural width — and its rows less the caption rows, however many its alt text
  wraps to, and the one-row gap for a drawable picture (LC-T1). Its rows are the window's as they are with find's row
  closed, so opening find doesn't size it again.
- **At its own size.** A click on a picture — pressed on the cells it's drawn in, not the blank beside it, a quote's bar
  or its scrollbar, and released without moving — puts the cursor on its first image row and shows it at its own size;
  another click fits it to the window again. The press is the picture's before the cursor is placed, and never counts
  toward a double-click; like any click, it ends a selection. The release finds the picture by its file, should the note
  have been laid out again since the press. One that moves becomes a selection, as a drag from those rows always did. A
  drawing slipbox made is no such picture: a click on it places the cursor. `ctrl+k v s` (`picture.size`, PIC-D3) does
  the same from its `▣` line, which the cursor reaches as any row, and `ctrl+f g k` as a link. A picture whose two sizes
  are one (it fits whole) stays as it is, and the message says so. With the lens open, a click changes its size and
  leaves the cursor, and the lens, where they are: on the picture's line, the lens would show its markdown instead.
  Where no pictures are drawn (a terminal that draws none, `[render] images = "never"`), `ctrl+k v s` says so rather
  than where to go; on the `▣` line of a picture not drawn (not found, not fetched), why; with the lens open or in
  SOURCE view, where it acts. CONTENT's `v` group names `s`, `left` and `right`.
- **Scrolled sideways.** Wider than its room, it scrolls as a code block does (§ Code blocks that scroll), its frame
  rows a block of their own — its `▣` rows aren't in it, but name it, so the cursor on them never moves its offset: a
  sideways wheel or trackpad over it, or the wheel with `shift`, 6 columns a notch; its `▄` bar, on the row under it,
  clicked or dragged; `ctrl+k v left` and `ctrl+k v right` (`picture.scroll_left`, `picture.scroll_right`, PIC-D3) a
  quarter of its room a press, from its `▣` line. The sideways offset stays where it was left; cursor placement does not
  reset it. Its rows are frame rows, blank under the picture: no `‹ ›` marks, nothing copied, nothing found.
- **How long.** It's the window's, by the picture's file as found (an SVG's own file, not its rasterised PNG; a
  picture on the internet by its address): kept while the window shows the note — scrolled away and back, the lens
  opened and closed, an edit or an agent's write that moves it, a resize — and dropped when the window shows
  another file, opened or gone to by its history, a code file or a source view included. It isn't saved in the
  session; a window split off starts with its pictures fitted. The same file
  twice in a note is at its own size in both places, each at its own (two Obsidian sizes, two sizes). Its sideways
  offset is kept as a code block's (by its line and how many blocks start there), clamped as the window narrows.
- **A window resized** fits its fitted pictures again; one at its own size stays so, its offset clamped, and once
  it fits whole its bar goes — it's still at its own size should the window narrow again. Once a window has been
  drawn, a change to its size that changes the size of a picture in sight holds its pictures back, whatever the
  protocol, until the size has rested 120 ms, then draws them at the size it ended at: a separator dragged sends
  Kitty each picture once. A resize that leaves every picture in sight its size (a panel opened beside a picture
  bound by its width) holds nothing back, nor does a picture shown at another size by a click. The rest is the
  window's own, beside the rest after quick scrolling, and checked before Kitty's placeholders, which never wait for
  scrolling; for that rest, a step sideways is a picture's own offset or the window's, never a code block's.
- **Wrapping off.** The window scrolls sideways as a whole (§ Screen layout). A picture is fitted to the window, not to
  the note's natural width. One at its own size scrolls with the window, with no bar of its own: the window's sideways
  extent reaches its right edge, the prose laid out as it was, and `ctrl+k v left` and `ctrl+k v right` then scroll the
  window. Pictures are drawn, cropped, while the window is scrolled sideways, where they used to wait for its left edge.
- **The layout's key.** The window's own key, which places its cursor and top again, includes its pictures' key, so
  a toggle that leaves the note's rows as many is still seen. The lens keeps the note's render around it while its
  block is typed into; it's made again when the pictures' key changes, as when the width does.
- **The cost.** With Kitty's placeholders, a picture is sent once per size: a resize sends it once, after resting;
  shown at its own size, once; scrolled sideways, never. With sixel, a view's pictures are drawn again as it
  scrolls, down, up or sideways, as before; each frame encodes the part that shows, at most the window's pixels —
  more than a 12-row picture took, no more than a window's. Decoding doesn't change.
- **Not pictures here:** drawings slipbox makes (Mermaid, maths, `12.16`, `12.17`) keep their sizing, at most 60
  rows; a click on one does what it did.


## Configuration reload

The configuration reloads **by itself** when a config file is saved: the user file, the enclosing
vaults' files (`20.7`; D12, D62) and the vault's own are polled every second (or every `watch.poll_ms`, if that is
shorter). `space v c` (or `:config`) reloads on demand. A reload applies what changed, live:

- **keys, leader, aliases, groups:** keymaps rebuilt; unknown commands, unknown actions in
  `[keys.explorer]`, `[keys.git]`, `[keys.outline]`, `[keys.footnotes]`, `[keys.info]` and `[keys.resize]`, and keys
  with an unknown modifier, are reported
- **theme, glyphs, UI defaults:** applied, replacing the UI overrides kept of the changed values; a
  changed `ui.split_ratio`, `ui.sidebar`, `ui.outline` or pane width resets the live value
- **`[colors]`:** re-applied to the current theme
- **render settings:** every note re-laid out
- **walk settings:** the vault re-walked, re-indexed and re-watched
- **watch settings:** the watcher restarted

A broken file is reported in the message sink: a wrong value keeps its default and the rest of the
file applies; a file that doesn't parse at all keeps what it said before (its last good contents),
so a typo saved mid-edit changes nothing until it's fixed.

## Writing notes

Every write goes one way (`writeBuffer`; D142): the file is replaced atomically (a temp file in the same
folder, then a rename) keeping its permissions; a symlinked note is written through to its target,
and a target outside the vault is refused (`7.5`) — in home, a link you followed is written through wherever it
leads, and in Elsewhere what the file system allows (VV-D6; [roots.md](roots.md) § Links followed only when
you say so); the watcher is told the write is its own; the buffer reloads, its windows keeping their anchors, so the
cursor stays put. A virtual buffer (`3.20`: a note's properties, a commit's message, a peek, a report) is no file:
`writeBuffer` refuses it, said, and `:w!` on one is `:w`, its own save (RPT, found by its review). A read-only buffer
(`buf.readOnly`: a file you may not write, another place's file kept as a tab, a window read through a link not
followed) is refused there too, whatever the save, `:w!` included, and said with its reason (`a.md not written: …`);
`Saving.save` refuses it first, before a change on disk is asked about or the save rules touch its text.

**Task checkboxes** (`4.11`) are the first write. `ctrl+k t`, or a click on the checkbox, flips the task
item holding the cursor — the innermost, from any of its rows; in SOURCE view and the lens, the one holding the
cursor's line, found in the parse — as a one-byte edit to the file's bytes, so a BOM, CRLF endings and even invalid
UTF-8 survive untouched. If the file changed on disk since it was shown, it is reloaded instead and nothing is written
(its lines may have moved). With unsaved changes it flips the mark in the text on screen instead — an undo step, left
unsaved ("done ✓ (unsaved)") — never on disk under them. In a read-only window — a peek, a hover, a file as it was in
git — it's refused, said: that file is never written from there.

**Handing off to another editor** (`4.1`, `4.2`, `4.12`; D145) comes in two kinds, both opening the note at
the cursor's source line. `ctrl+f p shift+e` steps aside: the renderer suspends, the editor
(`[editor] command`, else `$VISUAL`, `$EDITOR`, `vi`, given `+line` or `file:line` when it's a
known editor) runs in this terminal once the main screen is back, and when it exits slipbox resumes — its screen
written back before anything else — and reloads the note if it changed. `ctrl+f p s` sends the note to an editor
already running elsewhere and doesn't wait; the watcher shows its saves as they land. From the properties editor,
either closes it first (its text written back) and hands off its note at the top; from a hover, which isn't a file,
nothing is handed off.

**The nvim preset** (`[editor] remote = ["nvim"]`, the default) finds that editor itself. Every
nvim since 0.9 listens on a socket in `$XDG_RUNTIME_DIR` (or `/tmp/nvim.$USER/…`), named `nvim.*`;
slipbox asks each for its working directory and current file, leaving out sockets nothing answers
on. The one picked before for this vault is used while it answers (kept for the vault); else the
only one running; else a picker, "Send to which nvim?", listing each by folder and file, the one
working where the note lives first. `ctrl+f p shift+s` always opens it. The note goes over in two
commands, since nvim's `--remote` takes no `+line`: `--remote {file}`, then `--remote-send
<C-\><C-N>:{line}<CR>` (the line alone, so a file name never becomes keys).

Other editors take templates (D159): `remote` is a list of commands run in order, each waited for before
the next, stopping at the first that fails (`code -g {file}:{line}` is one); `{server}` in one is
the picked nvim's socket. Every template is split into arguments and `{file}` / `{line}` filled in
inside them, never through a shell, so a file name can't become a command; a template without
`{file}` gets the file appended, except a remote one.

## SOURCE view (plan `4.13`)

`ctrl+k k`, or `ctrl+k` twice (`view.source`, `:source`), switches a window's note between its raw markdown and the
rendered view, RENDER, keeping the mode, the cursor and the selection (KEY-D21, PNL-D10), and the header's Source and
Render buttons (`view.mode_source`, `view.mode_read`) switch it as `ctrl+k k` does (HDR-D2, KEY-D23); the status chip
reads `SOURCE`. It is another layout of the same note (`core/rendering/layout/code/source.ts`; D146), so everything
built on the layout works the same in both: the cursor keys, find, selecting and copying, the mouse,
wrapping, line numbers, the scrollbars. The cursor stays on its source line across the switch, and the outline and
breadcrumb keep working. Their headings are the parse's while the text is saved; while it's being edited they're scanned
from the text, each ATX heading line read the way the render reads it (a line with markup parsed alone), so their text
and slugs — and a `#fragment` followed from SOURCE view — are the render's.

**Its modes.** SOURCE view has the two modes RENDER has (KEY-D17). It opens in READ: the coloured source, typing
nothing, its keys READ's, as in RENDER (PNL-D12), with a block cursor. EDIT types, with the terminal's bar cursor:
READ's editing keys go into it in one press at the cursor's character, and `escape` goes back to READ, never out of
SOURCE view (KEY-D19). A file with no rendered view opens here in READ, its Render button disabled (KEY-D18).

A source line is a row, wrapped at the last space that fits (wrapping on) or kept whole (off); the text column is the
window's full width, readable width aside. Highlighting is per line for what a line says alone: frontmatter, headings,
rules, quote bars, list markers and task boxes, fenced code. Over it, a note's **inline styles** are drawn as the render
draws them, their markers kept (SIS-D1, SIS-D2; `core/rendering/layout/code/source-styles.ts`): the text between `**`
in the `strong` role and bold, between `*` or `_` in `emphasis` and italic, between `~~` in `strike` and struck — in a
heading, the heading's colour with the attribute added and its band behind — `==highlighted==` text in `highlight` on
its band, inline code, a link's text in `link` and its address in `url`, a wiki link's target as an address and its
alias as `wikilink` (`embed` or `image` for `![[…]]`), a footnote mark, a tag, maths, inline HTML's tags, a table's
pipes and delimiter row in `table_border`. The markers — `**`, `_`, `~~`, `==`, `$`, a link's brackets and parentheses,
`[[`, `|`, `]]`, `[^`, an escape's backslash, an Obsidian comment whole — are in `markup`, dimmer than the text (the
theme's comment colour; `mono`, dim), keeping the style's attributes. Only colours and attributes change: the text, the
rows and their offsets are those of the layout without them, so the cursor, a selection and find work as before.

The styles are the render's parse's (SIS-D4): the note cut at every place it can be cut with the same parse as whole
(`chunkStarts` at a size of one line: a block, or the few that must go together), each piece parsed by the render's
processor, a piece using a label another defines parsed again with a stand-in definition, as `parseMarkdown` does. So
emphasis spans a paragraph's lines and a quote's (past each line's `>`), `snake_case_words` and a `*` in a code span
stay plain, an unclosed `**` stays as typed, and `2*3*4` reads as the render reads it. A piece's styles are kept by its
text in the layout's cache (`SourceCache.styles`): a keystroke parses the piece it changed, and a line added above moves
no cut below it. A piece the buffer's parse holds already (`ParseCache`, the render's chunks, each a run of pieces) is
read from it, never parsed again. Each line's styles are part of its row's signature in the row cache, so a row is made
again only when its styles change.

Off the screen's thread for a big note (SIS-D5): when more than `BACKGROUND_PARSE` (128 KiB) of the note isn't in
either cache, stand-in parses counted, nothing is parsed for the layout; the pieces not styled yet keep the light
highlighting (code spans and links by pattern), the note's parse goes to the parse workers (`parseAhead`), and the
window is drawn again when it lands — the layout made meanwhile kept under a key of its own, gone with the parse. The
workers parse the note's chunks, then those using a definition another chunk holds, with their stand-ins (SIS-D7); a
piece's stand-in parse is read from the render's chunk holding it. What's still missing past the budget once the
workers are done (a piece's stand-ins its render's chunk didn't need) is parsed here. Text the workers failed on keeps
the light highlighting until it changes; a virtual buffer, which isn't sent to them, is parsed here.

`[render] source_styles = false` (SIS-D3) turns the styles off: the light highlighting of before, its code spans and
links by pattern, a line at a time.

Fenced code uses its declared language's syntax colours over code-block shading, retaining comment and string context
across lines. Unknown languages retain code-block shading (#81). The gutter keeps git and problem signs; The line
numbers are the source lines' own: `[ui] relative_numbers` is no longer read, a file setting it told so (KEY-D15). The
current line uses `cursor_line`; READ draws a block cursor, EDIT uses the terminal's bar cursor, hidden on leaving EDIT
or covering it with an overlay. Every row records, for each cell drawn, the offset in its source line it shows — a tab
is spaces up to the next stop, all mapping to the tab; a wide character is one cell two columns wide; a control
character shows as `�` and never reaches the terminal; a CRLF's CR isn't shown — so a cursor column maps to an exact
place in the text, which editing (next) builds on.

## The lens: live preview (plan `4.14`)

Editing a rendered note happens in **the lens** (D147): whole blocks around the cursor shown as their markdown between
two rules, the rest of the note rendered above and below it. Where you're looking is source; nothing is half rendered.
Its rules are heavy (`━`, ascii `=`) whatever `ui.lines` says, in the `lens_edit` role (green, bold), so they stand out
from the frame and from a note's own rules; the top one is labelled with its lines (`━━ editing · lines 12–18 ━━`). A
block is a top-level node (a paragraph, a heading, a table, a code block, a quote) or a list's top-level item, each with
the blank lines after it, so the blocks cover the note.

**The session.** The lens is EDIT in RENDER (KEY-D17). `i`, `a`, `o` and `shift+o`, READ's only plain letters (PNL-D12),
open it on the cursor's block and type at once, where they say: `i` before the cursor's character, `a` after it
(KEY-D4), `o` / `shift+o` on a new line below or above; `i`, then `home` or `end`, which go by the whole line while you
type, types at the line's start or end, and stepping back to the last change (`ctrl+f v c`), then `a`, where typing last
stopped (`[editor] edit_in = "lens"`, the default: D224). No second press: the lens has no Normal mode (KEY-D19). `space
n l` (`:live`) and the header's Lens button (`view.mode_lens`) open it too, typing at the cursor. `escape` closes a
popup, then the selection, then goes back to RENDER · READ, which closes the lens (KEY-D19); the header's Render button
(`view.mode_read`) closes it too (KEY-D23). The chip reads `RENDER · EDIT` (KEY-D20). `ctrl+k k` takes it to SOURCE ·
EDIT at the same place, typing on, and from SOURCE · EDIT opens it on the cursor's block (KEY-D21). With `edit_in =
"source"`, an editing key switches the window to SOURCE · EDIT and types at once: SOURCE view has nothing to show first.
Copying is `ctrl+c`. A new note opens in it, typing after the title (KEY-D18).

**Its tint.** The rows of markdown between the rules have a background of their own (`lens_band_edit`, a green tint over
the page — a code block is darker), so the whole area reads as the lens, not just its edges.

**Its look** (KEY-D19). The lens is always typing, so it has one look: the top rule's label `editing · lines 8–13`, its
rules and label in `lens_edit`, its rows tinted `lens_band_edit`. The roles `lens` and `lens_band` stay readable in a
theme, unused, so no theme fails to load (KEY-D19's note).

**Its air.** One blank row sits outside each rule: where the rendered row next to it is already
blank (the gap after a block), that's it; otherwise a blank frame row is added, so the lens never
touches a heading band, a table or a code block. Like the rules, these rows are frame rows.

**Its size by hand.** Grow the lens (`lens.grow`) takes the next block in (the one above, at the note's end), Shrink the
lens (`lens.shrink`) drops the block farthest from the cursor, both from the palette (KEY-D10); the size it comes to is
kept as the lens moves — it slides at that size rather than growing, sections or not — until Lens to its own size
(`lens.reset`) lets it size itself again, or it closes.

**Its size.** It opens on the cursor's section whole when it fits within `[editor] lens_max` of the window (half): the
innermost one around the cursor — its heading and everything under it to the next heading of its level or higher, a
subsection with it — not padded. A rule (`---`) divides as a heading does: the blocks between two rules, or between a
rule and a heading, are a part, the innermost of all (a scratch's entry, D268). A section too tall for it, or text
before the first heading and no rule, is its blocks: it opens on the cursor's block and takes in the neighbours (below,
then above) until it has `[editor] lens_min_rows` rows of markdown (6), so a one-line paragraph isn't a sliver and small
moves don't reshape it. It never splits a block. An edit inside it (typing, a palette command) keeps its lines, grown or
shrunk by the edit; typing that reaches past an edge (a join at its last line, a backspace at its first) extends it to
the cursor, so the cursor always sits on a source row and an edit goes where you see it. A change from elsewhere, read
in as a reload (an agent's write), reopens it on the cursor's block at its opening size, typing going on, never
stretched by the lines the change added. The cursor placed on a line outside it (a search's next match, undo) moves it
there first.

**Moving while it's open.** The cursor stays in it, and the lens always types. Moving inside changes nothing; an arrow
past its rule goes to the line beyond, the lens sliding on to its block, typing on (KEY-D27): into a section that fits,
the lens takes that section whole, and elsewhere brings the next block in, dropping the far ones once it's taller than
`[editor] lens_max` of the window (half). With `shift`, selecting, the lens takes the selection's lines whole, as for a
selection carried into it; a line no block holds (a JSON file's root brace) stops the arrow, as the note's ends do; the
page keys stop at its rules. A jump (a search, the outline, `ctrl+home` / `ctrl+end`, a click, `cursor.goto_line`) moves
it to the block landed on. It keeps its height on screen: when it moves or grows, the page scrolls under it, so your
eyes stay in one place. A click in the rendered text outside it moves it there, the clicked line staying under the
pointer (the lens's height on screen is the keyboard's rule; a click keeps what you clicked); the wheel scrolls the page
freely, the lens riding with its text.

**A block taller than the lens** (plan `4.15`) scrolls inside it: the lens shows `lens_max` of the
window, the rest of the block out of sight above and below, counted on its rules (`↑ 21 lines`,
`↓ 24 lines`), and the rendered text around it stays on screen. Moving through the block scrolls
the lens to keep the cursor two rows from its rules; the wheel over the lens scrolls inside it, and
at its end goes on to the page. Growing to its minimum never pulls in a neighbour too big for it:
a heading next to a long code block stays a small lens until the cursor moves into the block. The
hidden rows are still in the layout — motions, find and editing see all of the block — and only
the drawing, clicks, drags and scrolling map screen rows around them (`Lens.screenRows`).

**How it's drawn.** It is composed, not re-rendered (`core/rendering/layout/markdown/live.ts`): the render with the
lens's rows swapped for source rows (which carry `srcMap`, so everything in [Editing](#editing-plans-43-44-45) works in
it) and its rules as frame rows (`decor`: the cursor steps over them, find ignores them, they map to no text). The source
rows carry a note's inline styles as SOURCE view draws them (SIS-D6), the lens's blocks parsed alone: a reference or
footnote whose definition is outside them shows plain there. While it's being typed into, the render around it is reused
— the rows after it renumbered by the lines added or taken away — so a keystroke never re-parses the note (plan `15.1`'s
per-block re-layout, for the lens; D120). Closing it, or an edit reaching outside it, lays the note out afresh —
re-parsing only the chunks the edits touched and re-rendering only their blocks.

**Another note in the window.** A note reached from the lens, by following a link or by back and forward, opens in READ,
so the lens doesn't stay open on it (KEY-D25).

## Files beyond notes (plan `16.x`)

slipbox opens any text file in the vault, not only notes (D107). `core/documents/model/filetypes.ts` puts each file in a
group by its
name: **notes** (the vault's `walk.extensions`), **data** (JSON, YAML, TOML, INI, CSV/TSV), **text** (everything else:
code, logs, `.txt`), or **binary** (images, archives…, by extension — and a text-named file holding a NUL in its first 8
KB), which never opens. A path in the vault that a symlink leads out of is read only once you've said to follow the
link, or to just look this once: asked the first time it's opened, the CLI refusing it until then (VV-D6;
[roots.md](roots.md) § Links followed only when you say so).

A note is read by its format's reader (`core/documents/model/readers.ts`, `16.2`; D110): each parses into the same mdast
tree — so the index, the render, the lens and the outline work alike for every format — and says
what SOURCE view reads off the raw lines: its headings and the link around the cursor. Markdown's is
the only one (`16.16`, `16.17`; D112): Org and AsciiDoc files open as text.

- **Opening.** A data or text file opens from the explorer, `ctrl+p`, `:e path`, or a link to it
  (`[config](cfg/app.toml)`, `[run](run.py)`, `[editor](cfg/app.toml#editor)` at that section; binary links
  still copy their path). `:e path` opens a file written a moment ago too, before the watcher has told the index:
  the vault learns of it then, as the watcher would have it — if the walk takes it. One git-ignored or under a
  hidden folder is reached (`20.8`): opened, and indexed from then on, as a link to it would; one in a busy folder
  (`node_modules`…), `walk.exclude`, `.git` or `.slipbox` or, in home, what its skip list leaves out isn't the vault's:
  it opens, polled while it's open, and is never indexed (VV-D8). `:e` opens it as the explorer opens its `⊘` row — by
  the row's path (`Explorer.rowPath`), through `App.open`, the same call (D249) — by its path from the vault's top or
  its whole path; one in a vault nested in this one goes into that vault, as its row does. Info says why it isn't
  indexed, a file no row lists (under a hidden folder) by the walk's reason for its path (`Marks.whyAt`).
- **Data files open rendered** (`16.11`–`16.13`, D108; [rendering.md](rendering.md) § Data files), with
  SOURCE view a key away and the lens editing a card at a time: in YAML and JSON a key with the
  plain values listed right under it (`defaults` and its settings), in TOML and INI one key — never
  padded with pieces of the next card, and moving to the next card rather than gathering them. A
  table's records are blocks of their own: in a CSV or TSV the lens is `lens_min_rows` records
  around the cursor, sliding a record at a time, never the whole table. A data file that doesn't
  parse opens in SOURCE view, the error said each time it opens (a link, `:e`, history); one that
  stops parsing while edited goes there when typing ends (never mid-typing: an open quote is
  normal while a value is typed), and `ctrl+k k` renders it again once it parses (`16.14`).
- **Text files open in SOURCE view**, highlighted by their language; no markdown headings are looked for in them. They
  have no rendered view: `ctrl+k k` and the lens say so and stay in SOURCE view; the header's Read and Lens
  buttons are disabled, a click saying so (HDR-D2). A window that was in SOURCE view only
  for such a file renders again when it opens a note (a link, `history.back`). **Code in a language the code view maps**
  (`24.9`: the 13 grammars with definitions; D125, D130) opens as a notebook instead — its comments and documentation
  as prose, each definition a cell with buttons, its imports folded, every token as written — and `ctrl+k k` switches
  it to SOURCE view and back; editing opens the lens on the cursor's line, doc comment or imports, or SOURCE view
  (`[editor] edit_in`), as for a note. `[render] code = false` opens it in SOURCE view.
  The same disabled buttons apply to data that doesn't parse and code configured as source.
  [code-view.md](code-view.md) has the view.
- **Source code through tree-sitter** (`16.6`–`16.9`, `16.18`–`16.23`; D109, D123: TypeScript, TSX, JavaScript, Python,
  shell, Lua, Go, Rust, Swift, HTML, CSS, SCSS, PHP, Dockerfile, Vue, Svelte, Astro, Ruby, C, C++). A `.h` is C's
  (D123). Each language's grammar (the wasm from the language's own npm package, built for this runtime — `bunfig.toml`
  keeps their native install scripts off — or, where npm has none, built from its source into `grammars/`, D121) loads
  the first time a file of it opens, never at start-up; until it lands, the file shows as any text file, and it draws
  again when it does. Grammar loading, parsing and extraction of spans, outline, errors, comment links, embedded
  languages and the code model run together in `core/documents/syntax/syntax-worker.ts`, on one thread for the process
  (`core/documents/syntax/syntax-thread.ts`, as the spelling thread is), stopped when slipbox quits.
  `tui/documents/diagnostics/languages.ts` schedules the first pass on open and debounces later passes for 150 ms. It
  installs only a reply for the same buffer revision and request; superseded work is cancelled, and leaving the vault or
  quitting lets go of every pass. The layout uses its last answer. Its bounded mailbox
  (`core/foundation/workers/worker-requests.ts`) holds eight requests and 16 MiB of their input; a caller past that
  waits its turn. A pass's deadline counts from when the worker is handed it: twenty seconds, as the spelling thread's,
  since a pass is a whole source's and can't be batched as a big note's parse is (a 3.7 MiB minified bundle took 4.3 s
  on a fast machine, idle, and missed a five-second deadline with its cores busy). A source is at most 4 MiB
  (`SYNTAX_SOURCE_LIMIT`, D252); its answer has no cap of its own, its size following the source's (a span a line of a
  long string or comment can make it several times the text). Failures keep readable source and are reported once per
  revision. One that was the thread's (the deadline, a crash, a thread that can't start) is tried again when the file is
  opened again, as a big note's parse is (15.1); the code's own (the worker's error answer) waits for an edit or a
  reload. Graph comment-link lookup keeps its separate existing 256 KiB file guard. A local 596,670-byte TypeScript
  fixture (10,001 lines) took 107 ms to parse plus 195 ms for outline, spans, comment links and code-model extraction; a
  296,670-byte Python fixture took 41 ms plus 92 ms (2026-10-18, one run; #177). These measurements motivate moving
  extraction as well as parsing off the UI thread. The retained structure serves:
  - **Highlighting.** highlight.js still colours each line; tree-sitter adds what a line can't
    know alone, that it starts inside a string or comment opened above (a template string's middle
    lines, a docstring, a block comment).
  - **Outline and breadcrumb.** The file's definitions — functions, classes, methods, types,
    interfaces, enums, Rust's structs, traits, impls and modules; Swift's classes, structs, enums, extensions, actors
    and protocols (by their keyword); C's functions, prototypes, structs and typedefs, C++'s classes, namespaces and
    methods; Ruby's modules and `self.` methods; PHP's traits; a Dockerfile's stages (`build (node:22)`); a
    stylesheet's rules, `@media` and mixins; a page's headings (by their text) and its ids (`#about`) — as headings
    nested by where they sit, from a query per language. `space o`, `]]` and the breadcrumb use them as a note's.
  - **A file in several languages** (`16.22`; D122). A page's `<script>` and `<style>`, a Vue, Svelte or Astro
    component's template, script and style, Astro's frontmatter: each part is parsed with its own grammar — `lang="ts"`,
    `lang="scss"`, an HTML script's `type` (JSON is highlighted, not parsed); Astro's scripts are TypeScript. Each part
    is an outline entry (`script setup lang="ts"`, `template`), its definitions under it; its lines are coloured in its
    language (the lines its tags are on, the page's); its strings, comments, links and syntax errors are where they are
    in the file. The grammars of a component's parts load with its own. A PHP file's HTML is coloured as HTML.
  - **Syntax errors** (syntax only: no types, no lint). Where the parser found an error or had to
    invent a missing token, the text is underlined (`syntax_error`), counted in the problems bar, and its line
    number is red when numbers show; the status line counts it (`✖ 1`), and the Problems panel's This file says
    what it is. Never while typing — a half-typed line is always broken — and only for
    the text as it is now: after an edit the marks come back when the new parse lands.
  - **Links in comments** (`16.10`): URLs, and paths with an extension that name a file of the
    vault — relative to the file, then to its vault's top, where a repo's paths start (a leading `/` too) —
    `path:42` at that line. No wikilinks: code has none. They're drawn as links, `enter` follows
    them (a path in a string too: an import's is worth following), and they count as backlinks
    of what they name — the vault's code grammars load in the background as it opens (`20.19`), so they count
    before any code file is opened, and a rename or move rewrites them.
- **Editing and saving** work as for notes: the same undo, saves, autosave and conflict prompt; an
  agent's change to an open file reloads it.
- **What lists them.** The explorer and the switcher show what `files.show` says (`all`, the default since D271: every
  text file; `renderable` — notes and data files; `notes`; or `auto`: `renderable` in a notes vault — `.slipbox/`
  without `.git` beside it — and `all` elsewhere: a repository, where code lives, its top holding `.git`, `.slipbox/`
  or not (`autoWhy`, D272); home; Elsewhere), plus `files.include` patterns, minus `files.exclude`; the explorer's `a`
  toggles the other way and back (`renderable` from `all`, else `all`), a line at its foot saying why it lists what it
  does (§ Side panes), and its `shift+h` hides the hidden names or lists them again (`files.hidden`, D250; § Side
  panes), which the switcher never lists unless reached. The explorer, the tabs and the history show every name with
  its extension (the switcher lists paths), notes' too (`home.md`, `halley.toml`): the formats sit side by side, and
  the extension says which is which. Folders show whether or not anything in them is listed, so a new or empty one is
  there to open and create in.
- **New notes and folders** (`ctrl+f p n`, `:new`; `ctrl+f p f n`, `:mkdir`; `n` and `shift+n` in
  the explorer): a name, from the current note's folder — or the explorer's selected folder when it
  has focus, or the vault's top with a leading `/` — and folders on the way are made. `.md` is added
  unless the name has a known extension (`.toml`, `.py`…). A note starts with its title (`# Name`),
  opens, and is typed into on the line after the blank one, in the lens or SOURCE view as `edit_in` says (at once:
  making it was the editing key's first press); an existing file just opens. Nothing is made outside the vault, through
  a symlink or otherwise. A note in a vault
  nested in this one is made there and opens in that vault; one under a folder the walk leaves out (`walk.exclude`)
  is made and opens, but isn't one of the vault's notes (nor its folder one of its folders), as the walk would say —
  and its message says so, as every later save's does (`created drafts/x.md (not indexed: walk.exclude)`, D246;
  [roots.md](roots.md) § The walk).
  **A name another note has** (`17.5`) would make `[[name]]` reach either: the prompt comes back
  with a distinct one from the new note's folder (`projects-alpha`, then `-2`…), and says where the
  other is; typing the name again makes it anyway — a suggestion, not a rule.

## Editing (plans `4.3`, `4.4`, `4.5`)

Editing is EDIT, in the lens or SOURCE view, and it is typing alone: no Normal or Visual mode inside it (KEY-D2,
KEY-D17). `i`, `a`, `o` and `shift+o`, READ's only plain letters (PNL-D12; [keys.md](../../docs/manual/keys.md)), start
typing: in either view, and go into EDIT in one press at the cursor's character: from RENDER the lens opens (`[editor]
edit_in = "lens"`, the default: D224), else SOURCE view (KEY-D3, KEY-D19). A level of indentation is the file's (`25.1`;
D155): its `.editorconfig`, else its own lines, else its language
([configuration.md](../../docs/manual/configuration.md) § Indentation: `.editorconfig`). `ctrl+\` and `ctrl+shift+\` go
to the matching bracket (`core/documents/editing/brackets.ts`, `25.3`; PNL-D20): of its kind, the pairs nested between
counted, across lines, by the text alone — a bracket in a string or a comment counts too, as in vim. In SOURCE view the
bracket at the cursor and its match are marked (`bracket_match`); while typing, the one just before the cursor. The
buffer's `source` is the truth; every change is `NoteBuffer.edit`, one undo step each, but typing's: a step of typing
closes when the cursor moves other than by typing, when a command runs, or at `escape`, as `ctrl+z` closes one; a
palette command run while typing is its own step, apart from the typing around it (KEY-D26). The cursor is a place in
the text found through the source layout's `srcMap` (`editing.ts`), so tabs, wide characters and wrapped rows edit
exactly where they show.

**SELECT does Visual mode's work** (PNL-D9). READ has no Visual mode: its text objects, growing and shrinking are
SELECT's `i`, `o`, `g` and `shift+g`. `shift` with a move still selects, in every view and mode. Several cursors:
§ Which-key panels § Several cursors. The palette commands KEY-D10 left without a key while typing (join, reflow,
unwrap, toggle case, the surrounding marks, moving the line) are SELECT's `t` entries too.

**Desktop keys while typing** (DF-D15, KEY-D6). Typing's keys are a desktop editor's (`editing.ts`, `insertKey`), and
any key typing doesn't use goes on to the normal keys (KEY-D7). `ctrl+z` and `ctrl+y` undo and redo without leaving
typing: what was typed so far closes as a step of its own, the undo or redo runs, and a new step opens at the cursor, so
text typed after an undo ends the redo, as in a desktop editor. The page keys move the cursor a window's height less two
rows, over rows of text only (the lens's rules stop them, as they stop the arrows), and in SOURCE view scroll the view
as far, as reading's page keys do; `ctrl+home` and `ctrl+end` go to the note's start and end, as `cmd+up` and
`cmd+down`. `shift` with any of typing's moves (the arrows, `home` and `end`, the page keys, the word keys, the `cmd`
arrows and `ctrl+a` / `ctrl+e`) selects: the window's selection, anchored where the cursor was, its ends between
characters as the cursor is while typing, so the character after its end is neither drawn in it nor taken
(`typedSelection`). With one, a character typed, `enter` or a paste (`ctrl+v`, or the terminal's own) replaces it;
`backspace`, `delete` and typing's other deleting keys (`ctrl+backspace`, `alt+backspace`, `ctrl+u`, `ctrl+d`,
`ctrl+delete`, `alt+delete`) delete it; what it replaces or deletes isn't copied, so a paste over it puts what was
copied before. `ctrl+c` copies it and `ctrl+x` cuts it, to the clipboard and the register. `left` and `right` go to its
start and end; any other key lets it go and does what it does; going back to READ drops it. These keys are fixed, as
typing's others are (`ctrl+s` among them), not a keymap's; each `ctrl` key named also has its `cmd` version (KEY-D11).
Typing's keys besides:

- **Moving:** `ctrl+left` / `ctrl+right` the row's start and end, beside `home` / `end` (words keep `alt+left` /
  `alt+right` and `alt+b` / `alt+f`); `ctrl+up` / `ctrl+down` the note's top and bottom, beside `ctrl+home` /
  `ctrl+end`; `alt+up` / `alt+down` the previous and next paragraph (in code, block); `alt+pagedown` / `alt+pageup` half
  a page; `ctrl+g` go to a line; `ctrl+\` and `ctrl+shift+\` the matching bracket.
- **Selecting:** `shift` with a move selects as far as it moves (KEY-D6): `ctrl+shift+left` / `ctrl+shift+right` to the
  row's ends (by word, `alt+shift+left` / `alt+shift+right`), `ctrl+shift+up` / `ctrl+shift+down` to the note's top and
  bottom, as `ctrl+shift+home` / `ctrl+shift+end` and `alt+shift+home` / `alt+shift+end` (Windows Terminal keeps the
  `ctrl+shift` pair for its scrolling), `alt+shift+up` / `alt+shift+down` by paragraph; `ctrl+l l` the line, and
  SELECT's other entries (PNL-D9); `alt+o` / `alt+i` grow and shrink by the text's structure; select all (KEY-D12).
- **Editing:** `ctrl+d` and `ctrl+delete` delete to the line's end; `ctrl+backspace` to its start, as `ctrl+u` does;
  `alt+delete` the word after; `ctrl+enter` / `ctrl+shift+enter` open a line below and above; `tab` / `shift+tab` indent
  and outdent the selection, and `ctrl+]` indents it, or the line with nothing selected; `ctrl+/` comments the
  selection.
- **The clipboard:** with nothing selected, `ctrl+c` copies the line and `ctrl+x` cuts it.
- **Finding:** `ctrl+f f` find (FIND, PNL-D8), `ctrl+r` find and replace, `f3` / `shift+f3` the next and previous match.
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
  `ctrl+shift+s` save all, `alt+z` wrap long lines, `ctrl+f`, `ctrl+l` and `ctrl+k` their which-key panels, as in READ,
  `ctrl+k k` the source or the rendered view (PNL-D10), `ctrl+w` the window keys, `ctrl+t` the tab keys, and any other
  key typing doesn't use goes on to the normal keys (KEY-D7).

Keys are handled one at a time, in order (`Input.handleKey` queues them, a paste too), so a burst of typed keys or a
paste never interleaves with a command still running.

The commands KEY-D10 names run from the palette on the selection, else the cursor's line, typing going on after
(KEY-T3): joining the lines the selection covers (one it only reaches the start of isn't one of them, as for `tab`), the
selection going once they're joined (from the last line, "no line below to join"), reflowing the paragraphs it touches,
moving its lines, the selection kept on them; toggling case changes the selection whole, kept, else the character after
the cursor, which the cursor then passes; deleting or changing the surrounding marks asks for the mark next, as a prompt
reads one key (`vim.awaitChar`, read while typing as in READ; the chip says `mark to delete?`, `mark to
change?`, then `( to what?`), `escape` cancelling, and any other key not a character cancelling and doing what it does
(`ctrl+s` saves). Their pair is the nearest around the cursor, or around all of the selection: the one around its start,
then the next out until one holds it, never one after its start (quotes further on the line). The cursor and the
selection stay on the same text. From a selection the palette starts with `'<,'>` typed, and a command's name after it
is matched against all the commands, run on the selection; reflow's and unwrap's aliases, after a range or alone, take
what the command reads (a range, then reflow's width): other words after them are a command's name, matched (`reflow
paragraphs`), or, matching none, the command's to say what it takes. Run from READ, in either view, such a command goes
into EDIT at the cursor first (`editingFor`), its edits a step of their own. A selection made in READ is carried into
EDIT before such a command runs (`carry.ts`): from RENDER the window switches by `edit_in`, in SOURCE view it stays,
typing starts there, and the selection's text is selected as typing selects it, so the command takes it and typing goes
on after, as above. SOURCE view's is its characters, from the first to after the last, a line-wise one's lines whole.
RENDER's is the selection's range where both its ends have a place (KEY-D14), else from the first character with a place
among the cells it covers to the last, the last one's source whole (an entity, an escape: `&Eacute;` for `é`), so
`ctrl+l l`'s rows take their lines. The lens opens on all the lines it takes, however many: taller than its maximum, it
scrolls inside (§ The lens: live preview). Only these commands carry it: the others go into EDIT at the cursor, the
selection let go as typing starts. A lens grown or shrunk after typing is laid out again first, for the blocks the step
goes by. A command that ends typing's undo step (its own `endStep`: moving, joining, reflowing, the surrounding marks)
leaves typing in a new one, as `ctrl+z` does (`settleTyping`): what's typed after it is one step, the command's before
it; `App.run` closes typing's step before any command, so a command is a step apart from the typing around it (KEY-D26).

**The shell filter** (`:{range}!cmd`, `!` on a selection; § Commands run by your shell) acts in the view and the mode
it's run from, never going into EDIT (KEY-D28): from READ, in either view, its lines change in place, the note shown as
the view shows it, the cursor on the first, and `ctrl+z` undoes it; from EDIT typing goes on after it. Run from RENDER
it doesn't switch the window by `edit_in`. Vim's substitute (`:s`) does the same, save with `c` (KEY-D28's note): asking
at each match, it switches a rendered note to the editing view by `edit_in`, whose cursor and highlights show the match
it asks about, which the rendered view can't, and typing goes on there after it. The merge screen's `e`, for settling a
conflict by hand, goes into EDIT at the conflict: from RENDER the lens typing (`edit_in`'s view); in SOURCE view, typing
starts there.

**Typing's keys in detail.** With nothing selected, `ctrl+c` copies the line with its break and `ctrl+x` cuts it (a last
line without a break takes the break before it instead), the cursor on the line that takes its place, or on the line
before when none does; `ctrl+v` then puts that whole line above the cursor's, the cursor keeping its character, as
desktop editors paste a copied line, and over a selection the text alone. SELECT's `l` (`visual.select_line`) selects
the line from its start to the next line's, and again the next line too; a selection grows to the lines it covers, which
for one ending at a line's start, as for `tab` and `ctrl+/`, leaves that line out. In READ, in either view, it selects
whole rows. `ctrl+enter` and `ctrl+shift+enter` open a line as READ's `o` and `shift+o` do (`openLine`): on an empty
list item, `enter` ends the list, while they keep the item and open the next below it. `tab` / `shift+tab` and `ctrl+]`
indent and outdent a selection's lines, a blank line left alone, and `ctrl+/` comments them, the same text staying
selected. `ctrl+d`, `ctrl+delete` and `alt+delete` at a line's end join the next line, as `delete` does. `alt+up` /
`alt+down` move by paragraph, as vim's `{` / `}` do: past any blank lines, then the paragraph, onto the blank line after
it. `ctrl+\` and `ctrl+shift+\` match the bracket just after the cursor, else the one just before it, in every view
(PNL-D20; § The cursor). A key typing passes on leaves typing on, unless it takes the focus from the window, which ends
typing there: READ, the lens closing. A cursor it moves, or text it changes, is a move: the insert starts again there
and the completion popup closes. Either is settled once the key has acted, wherever it acted from: the palette or find's
prompt as it closes, a binding once its pause passes. The window keys that resize (`ctrl+w >` …) resize a step without
resize mode, whose keys are typing's. `escape` and `ctrl+[` close the completion popup or end a snippet's stops, then
let go of the selection and find's highlights together, then go back to READ (KEY-D19); `ctrl+c` copies. Two escapes in
one read (`ESC ESC`, a quick double press from a terminal without the newer keyboard protocol, which sends `alt+escape`
so too) are one `escape` (`keyName`), so they stop typing as one does; the protocol's `alt+escape` (`CSI 27;3u`) stays
itself.

**Select all** (KEY-D12): `edit.select_all` selects the whole text, keeping the cursor at its end: while typing as
typing selects, to the last line's end (a final line break ends that line); in RENDER by the text, as SELECT selects by
character, from the first character it draws to the last, the ends snapped inward as its own selections' are (§ The
cursor), so it's drawn and copied by its range (KEY-D14); a RENDER that doesn't go by places (a data file's), from
the first row's start to the last row's end. `cmd+a` runs it, the palette too, and `ctrl+a` when `[input] keyboard` is
`"pc"`: the normal keymap's defaults bind it, and typing passes it on to them. Its `shift` pair, `ctrl+shift+a`, is then
no move's: the keymap's defaults leave it out, and typing passes it on. With `"mac"`, `ctrl+a` is the line's start
(D128), and `ctrl+shift+a` selects to it. The default, `"auto"`, is `"mac"` when slipbox runs on macOS or over SSH
(`SSH_CONNECTION`, `SSH_CLIENT` or `SSH_TTY` set, as slipbox tells SSH elsewhere: the host then says nothing of the
keyboard), else `"pc"`; a PC reaching slipbox over SSH sets `"pc"` for `ctrl+a` to select all, and until then has
`cmd+a`, the palette and `ctrl+home` then `shift+ctrl+end`. A change to it takes effect with the config's reload.

**`cmd` keys** (KEY-D11): each `ctrl` key of the keymaps (the normal one and a pane's) and of typing works with `cmd` in
its place too. The dispatcher, after an overlay and a pane's filter, takes a `cmd` key that does nothing of its own
there, neither typing's, resize mode's, nor bound or a sequence's start in the keymaps consulted (by default or in
`[keys]`, as the keymaps would run or wait on it), as its `ctrl` twin, when the twin does something: `cmd+left` and the
other arrows, `cmd+a`, and a user's `cmd` binding keep theirs, and a `cmd` key with no twin is not bound by its own
name. A `cmd` key a Mac terminal sends as a `ctrl` key (Ghostty's `cmd+left` `^A`, `cmd+right` `^E`, `cmd+backspace`
`^U`) arrives as that key there; sent as itself, it twins as any other: `cmd+backspace` is `ctrl+backspace`, which
deletes to the line's start while typing, as `ctrl+u` does, and is bound nowhere else. `ctrl` keys standing for
something else have no `cmd` version: `ctrl+a` and `ctrl+e` (the `cmd` arrows) and `ctrl+[`, `ctrl+h`, `ctrl+i`,
`ctrl+m`, `ctrl+j` (a terminal's escape, backspace, tab, enter and line feed), so `cmd+[` isn't escape. Overlays (lists,
prompts) take no twins. The terminal reports Cmd as `super` through the newer keyboard protocol slipbox turns on; a
terminal that keeps a `cmd` key, or speaks no such protocol, never sends it, and its `ctrl` key works. Which keys kitty,
Ghostty, WezTerm and iTerm2 keep is in [research/terminal-cmd-keys.md](../research/terminal-cmd-keys.md). Whether the
terminal speaks the protocol is its answer to slipbox's question for it, not a sequence's form: the protocol keeps the
arrows', `home`'s, `end`'s and the page keys' older form (`CSI 1;9D` is `cmd+left`). Without it, xterm's modifier codes
9 to 16 are Meta, which iTerm2 sends for Option with those keys (`CSI 1;10H` is option+shift+home): `alt`, never `cmd`
(`keyName`).

A changed note is **unsaved** until `:w` / `ctrl+s` (D138): `• unsaved` by its path in the status line,
`•` on its tab; undoing back to the saved text makes it clean again. Saving goes through
`writeBuffer` (atomic, inside the vault) and keeps the file's BOM and line endings — a CRLF file
gets CRLF for new lines too; a file that isn't valid UTF-8 can't be edited or saved over. Parsing
waits until something needs it (the rendered view), so typing never re-parses the note; while it's
unsaved, SOURCE view's outline comes from a quick scan of the text's headings.

**Outside changes and conflicts** (`4.5`, `5.5`–`5.7`). A clean note that changes on disk reloads,
and the reload is one more undo step: `ctrl+z` brings back what was there before an agent rewrote it (and
`:e!`, dropping your changes, is undoable the same way). A note with unsaved changes that changes on
disk opens the **conflict prompt** (D139), which each choice answers with its key. While you're typing (into
it or any note) it waits: a message says the file changed, and the prompt opens with the first key
after typing ends — not the `escape` that ends it — so
letters meant for the text never pick a choice. The watcher's word is checked against the file: one it says came or
changed that is still as the note was read or saved — its text, its BOM, whether its bytes are UTF-8 — changed
nothing (a folder it only now watches, a link followed, says each of its files came). It is neither reloaded nor asked
about, and is left as a reload leaves it: no conflict kept or waiting over a change the file no longer has.

- **(l) Load theirs** — the file's version; yours is one `ctrl+z` away. While it's read (a key's read, on a slow disk a
  while), nothing asks again: the note is the file's once it's read, and is read again if the file changed after the
  read. `esc` giving the read up leaves both as they were, and what would have asked meanwhile asks then.
- **(k) Keep yours** — the status line says `⚠ differs from disk`; autosave stays off for it, and
  saving asks first (**y** write over it, **n** not now, **d** see the diff). `esc` does the same. Answered, the
  prompt doesn't nag: after (k) Keep yours, later changes on disk don't open it again, since saving is where it asks;
  `ctrl+f p c` reopens it (D139).
- **(d) Diff** — yours → theirs, `-` and `+` lines with context; closing it returns to the prompt.
- **(m) Merge** — a three-way merge by lines against the version you started from (`core/workspace/git/merge/merge.ts`):
  what only one side changed is taken, the same change once, and different changes to the same
  lines are marked `<<<<<<< yours` / `=======` / `>>>>>>> theirs` (with the note's own line endings).
  The result is unsaved (one undo step); the file is theirs now, so `:w` writes it without asking.
  Autosave never writes the markers: with conflicts marked, it stays off until you save.

`ctrl+f p c` reopens the prompt. When a list or prompt is already open, a message says so instead.
`:w` on a note whose file changed since it was loaded opens the prompt rather than writing over it;
`:w!` writes over it.

**Autosave** (`4.7`, `5.6`, `5.10`; D138, D140, D153): a changed note is saved after `[editor] autosave_ms` (30 s; `0`
turns it off) without a key pressed — not while you're typing, not after (k) Keep yours until a saved, confirmed write,
not over a file changed on disk (the conflict prompt comes instead), not with a merge's conflict markers in it, not a
read-only one (passed by, not refused on every pass), and not while git holds its `index.lock` (a commit in progress: it
tries again later; in a worktree or submodule, the lock in the git directory its `.git` file names). Nor once slipbox
has quit: an idle clock still running then saves nothing and reads nothing. **Hand-offs save
first** (`4.10`; D145): `ctrl+f p shift+e`, `ctrl+f p s` and a capture into an open scratch write unsaved changes before
the other side reads the file; `ctrl+l y a` saves every unsaved note before it gathers the context bundle (`9.7`; D32),
which it copies: the note, what it links to and what links to it, as `slipbox context` writes it
([cli.md](../../docs/manual/cli.md) § The scratch and the context bundle), as far as `[context]` says. One that can't be
saved (it changed on disk meanwhile) stops it, nothing copied: `context: x.md changed on disk while unsaved — C-f p c
resolves it first`. An export (`ctrl+f p w`, or `ctrl+f p shift+w` for notes picked in order: `10.x`) saves them the
same way before it reads the notes; [export.md](export.md) has the rest.

Quitting with unsaved changes is refused (`:q!` quits anyway); a signal still quits.

## External changes (plans `5.1`–`5.4`)

The watcher subscribes to exactly the directories the walk includes: one non-recursive watch per
directory, sharing the walk's `WalkFilter` (D40). Events are debounced
(`watch.debounce_ms`) and settled by `stat`, on a disk thread (D137; § A slow disk). The graph follows the watcher's
news, updated from each batch rather than rebuilt (`5.8`; D137).

- **Changed:** a note without unsaved changes reloads silently (plan `5.3`), as one more undo
  step. Its anchors keep your place, and the change is surfaced at once with `↻ reloaded` and a
  message (plan `5.4`). Other open notes re-lay out only if they link to it. A note with unsaved
  changes opens the conflict prompt instead ("Writing notes").
- **Reloaded by hand** (`ctrl+f p shift+r`, `:reload`; DF-D6): a note without unsaved changes is read from disk again,
  as a change is. One with unsaved changes whose file is as it was loaded asks `Discard your changes to <note>? It's
  loaded from disk again: ctrl+z brings them back.`: `y` loads the file as `:e!` does (one more undo step), `n` or `esc`
  keeps your text, and autosave is left as it was (the conflict prompt's `esc` would turn it off for the note: (k) Keep
  yours). A file that did change, or was deleted, opens the conflict prompt.
- **Deleted:** the buffer keeps showing the last version, marked `✖ deleted on disk`.
- **Created or deleted notes:** these change link statuses, so every layout and the explorer
  refresh. A red link turns resolved when its note appears. A note written and removed between two of the watcher's
  looks is said deleted all the same: a layout drawn meanwhile may have found it on the disk (a path link resolves by
  its file before the index knows it), and draws its link red again.
- **New directories** are watched through their whole depth, except in home before its walk ([roots.md](roots.md) §
  Home): there only those in a folder asked for by name (one you opened, a tab's brought back) are; one new at home's
  top is watched alone, a note moved into one it sees is followed there, and the rest is the walk's. A folder gone takes
  the notes and the other files known in it with it. A `.gitignore` change rescans, and open notes that changed during
  the rescan reload.
- **Files no watcher sees** — outside the vault (the scratch in the state dir), in what the walk leaves out, in home's
  skip list, and one the graph knows that the watcher doesn't take (`VaultWatcher.sees`: reached, `20.8`, in a folder it
  doesn't watch, hidden or ignored in one it does, or no note in a folder it polls) — are polled while open
  (`Watch.poll`), never one read through a link not followed (VV-D6). One the graph knows, changed, is told to it as the
  watcher would tell it, through the feed (held while git writes), once a change, as the graph has it (note or file),
  and the watcher told it's heard a note (`VaultWatcher.heard`), so its sweep doesn't say it again; one it can't stat (a
  folder on the way locked, made a file) is gone, never an error. One told gone that comes back, reached before (20.8),
  is reached again, as opening it reaches it. A build the watcher is synced to tells it of every open note changed
  before, the watched too, the same way, through the feed (`Watch.rebuilt`), after what the feed is applying (a branch's
  tabs built for as its switch is seen: `VaultFeed.whenApplied`), and a batch reloads each open note once. A file the
  graph comes to know while it's open is the vault's from then, its window, unsaved text and undo kept (`App.claim`: at
  each build, at a change to that file, as it's read again, and at each poll): a note a branch brings, its tab back
  before the batch that brings it; one in a folder of home walked since; one reached. Never one changed on disk since it
  was read: the poll reads it again first. A link forgotten, the notes open through it are no longer the vault's and
  read-only, and news of them heard late is dropped while their path still goes through the link; the link followed
  again, its target answering (`Following.lift`), they're writable — in a vault only once it takes them, as a write
  there never lands outside it; in home and Elsewhere at once — one changed meanwhile read again first. One read through
  a link not followed is never written (`App.writeBuffer`), nor read through it to toggle a task or to ask about a
  change out there (the conflict prompt).
- **What git does lands as one change** (`5.9`, `5.10`; D153): while git holds its index lock (a checkout, a merge, a
  rebase, a commit) the watcher's news waits; when it lets go, everything it changed is applied together. HEAD is
  looked at each second and with each batch: when it moved, `switched to branch feat` — and that branch's tabs back
  (above). Mid-rebase (its `rebase-merge` or `rebase-apply` folder there) HEAD is detached between steps, or while
  stopped on a conflict: not read as moved until the rebase ends, when its branch moved on — no switch away and back.
  The files a branch switch brings and takes for a few seconds after aren't taken for moves (`17.12`): a note only one
  branch has comes and goes, nothing moved. The index records the branch it was written on, so at the next open an
  index from another branch pairs no vanished notes as moves either. A pull or merge on the same branch is no switch:
  a rename it brings is a move.

### Bun's watcher, and what covers its gaps

Found while testing, on Linux and then on macOS. Bun's `fs.watch` drops some events, so the watcher has backstops:

| Bun does not report | Covered by |
| --- | --- |
| a directory renamed out of the vault | each tick stats the watched directories: one gone is reported |
| on macOS, anything just after a watch is added or removed | each tick: a directory whose mtime moved is listed again |
| the old name in a rename (`g.md → h.md` only reports `h.md`) | re-checking known notes in that directory |
| a note moved to another directory under its name | re-checking known notes with that file name |
| anything on dot-files, `.gitignore` included | `.gitignore` mtimes polled each tick |
| a directory containing a broken symlink (it errors) | that directory is polled instead, with a warning |

**The second look.** On macOS one FSEvents stream serves every watched folder, and Bun restarts it "since now" each
time a watch is added or removed: at start, and whenever a folder comes or goes, nothing anywhere is reported for a
moment. So each tick stats every watched directory on a disk thread, a hundred a request (§ A slow disk; a tick whose
answer hasn't come asks nothing new; the check that each still exists took that stat already), and
lists one again only when its mtime moved since what it held was last known. What it holds that isn't known (a note,
an attachment, a folder, adopted with all inside) is pending as if its event had come, and so is what's known there
and gone; the debounce settles them with the events that did come. A folder that changed after the walk began, which
the walk may have read before its watch began, is listed on the first tick — unless the walk stamped it as it listed
it (home's walk, `Graph.dirStamps`) and its mtime and ctime are still the stamp's: the walk read it as it is, however
long after the walk began. A folder read within 2 s of its last change is listed again on each tick until that change
is older, since a coarse clock (FAT's, HFS+'s) can give the next change the same mtime. In a folder listed, not walked
(`~`, `/`), the second look takes in notes only. A note rewritten in place moves no folder's mtime: the sweep finds
that.

The tick runs every `watch.poll_ms`, and every 15th tick sweeps all known notes, a hundred a request, each asked when
the last answers. A change counts
when a note's mtime or size differs, so a rewrite in the same second is still seen. Attachments (any
non-note file but editors' temporary files) are reported too, re-laying out only when the attachment
index actually changes, so `![x](image.png)` images change status as they come and go; a note that
appears or grows larger than `walk.max_file_size` is skipped (and dropped from the index), as the
walk would. Events come coalesced (a burst of writes in one folder may report one file), so a
batch also re-stats the known notes in each folder that had events. The TUI's own writes (notes,
the scratch) are ignored once, then forgotten, and only while the file still has the stamp (mtime
and size) the write left: an agent's write landing right after a save is a change, not ours.

**Degrading loudly (plan `5.2`).** Exhausting the watch limit (`ENOSPC`, `EMFILE`, `ENFILE`)
produces one error message, `⚠ not watching` in the status line, and polling of open notes.

## The lint surface (plan `3.21`)

[LC-D1](../workstreams/archive/lint-and-captions/decisions.md) (#91) filters the presentation after the run, keeping
every raw
finding. `lint.follow_view = true` hides MD013 on paragraphs, lists and quotes when `ui.wrap` is on, table rows always,
and fence interiors when wrapping is on and the active code-wrap setting is `wrap`. Other block kinds and fence
delimiters keep their findings.
`lint.ignore = []` names rule IDs never shown by default. Both are safe in vault settings. Visibility follows setting
changes without rerunning lint. Both Problems tabs explain hidden counts by reason; `a` runs `problems.show_all`,
revealing even ignored rules, and toggles back. Counts, marks and lists use the findings shown.

slipbox runs the linter you already use and shows what it finds where it is; it ships no rules of its own
(D160). By default that's `markdownlint-cli2`, found as a language server is (`19.21`, D164: the vault's own
`node_modules/.bin` in a vault you trust, `PATH`, your installs), else installed into slipbox's own folder the first
time it's needed, pinned (`[lsp] auto_install`; "installing markdownlint-cli2@0.23.3 into slipbox's own folder…"), and
run on slipbox's Bun: with the vault's own markdownlint config when it has one (the linter finds it), else with
`~/.markdownlint-cli2.jsonc`. In a vault you don't trust (`23.5`; D174), a note under a markdownlint config that is
code (`.cjs`, `.mjs`) or names code to load (`customRules`…) isn't linted, said once.
`[lint] enabled = "auto"` lints only where one of those configs is — markdownlint's defaults are no one's rules for
notes; `"on"` lints anyway, `"off"` never. `[lint] command` runs another linter, the files appended, as long as it
prints markdownlint-cli2's lines (`path:line[:column] MD013/line-length what's wrong`) — only your own config can
name it, never a vault's (D166).

- **A note** is linted once its text is the file's: when it opens, and 300 ms after each save — never while it's
  unsaved, since the linter reads the file. Its findings show only for the text they were found in: typing hides
  them until the next save's run. A finding is a warning among the file's problems ("Problems where they are"):
  counted in the bar and on the status line, its line's number in `warn`, the Problems panel saying what
  (`⚠ 3:5  line-length: Line length [Expected: 80]  markdownlint MD013`).
- **The vault** is linted when the Problems panel's All tab opens: its **Lint** section lists the findings by note, and
  a note's own run keeps its rows current. `enter` on one opens the note at that line (in SOURCE view, its column); on a
  note's row, at its first.
- **A linter that can't run** (not installed, failing without a finding, too slow, or ended by a signal) is said once,
  and not tried again until the config changes.
- **A run printing more than slipbox reads** (16 MiB, [lsp.md](lsp.md) § Finite tool runs) shows none of its findings,
  since a list missing some would pass for whole: said once for that note (`lint: inbox.md: stdout output limit
  (16 MiB) exceeded; partial output discarded — this run's findings aren't shown`), the note not linted again until its
  next save, and lint kept on. The vault's run stops at the first such batch, its **Lint** heading saying why
  (`Lint — not shown: …`). Quitting cancels the runs under way, unsaid.

## What's under the cursor (plans `19.12`, `19.13`)

`ctrl+k h` shows what's under the cursor in a floating window, in every view, rendered — a code file's language server's
hover (its type, its docs; D161), or, on a note's link, where it lands (the heading's section, the block, the lines, the
note's start); read-only, `esc` closes it. In the editing views it finds a link from the text, as following a link does.
A heading or block that isn't there is said, as following says it — `No heading "pricing" in prd/route-sharing.md: the
link opens the note at its top.` — above the note's start, where following opens it, the window titled with the note's
path alone (DF-D26). `ctrl+f g d` (also `f12`) goes to the definition — the server's; a single one opens at once, in
this vault, or outside it in the vault that holds it, or Elsewhere, gone into as `:e` goes (VV-D4: a dependency's types
outside the project among them), several are a list — and in a note it follows the link. `ctrl+f g u` (also `shift+f12`)
lists the references, each `file:line` with the line's text, to pick from; in a note, its backlinks. `ctrl+f g y` goes
to where its type is defined, `ctrl+f g i` to what implements it (`19.13`; Helix's `goto-type-definition`,
`goto-implementation` features): one at once, several to pick from. A file with no server says so, and `slipbox doctor`
says which it would have; a server that doesn't find these, so too.

**What a server changes** (`19.15`) is made through the buffers — never written behind them — each file's edits
one undo step. A file no window shows is saved after (through the same atomic write as every save), so what an agent
reads on disk is the edit's; one shown is left for its saving, `• unsaved`. Before each of these, and each hover or
jump, the file's servers are told its text now rather than after the pause, so the answer is for the text as it is.

- **`ctrl+k r`** renames the symbol under the cursor: the server's name for it typed already, then a preview of every
  line it changes in every file, before and after — `enter` makes it. In a note, it's the heading rename (`11.9`).
- **`ctrl+k a`** lists the code actions for the cursor's line — every server's, the preferred ones first, each with
  its server — asked with the problems on that line as each server gave them. One chosen: resolved first when it came
  without its edit, its edit made, then its command run by its server, which may ask slipbox for an edit in turn
  (`workspace/applyEdit`), made the same way. In a note, slipbox's own fixes for the line come first, server or not:
  a fragile link named for sure (`[[Pie]]` → `[[Recipes/Baking/Pie]]`), saved at once.
- **`ctrl+k shift+f`** formats the file as its server does (the first that formats), one undo step; left unsaved. The
  server is asked to indent as slipbox works the file's indentation out (`25.1`, § Editing): its `.editorconfig`, else
  its own lines, else its language's — `tabSize` that step (a tab's width where it's tabs), `insertSpaces` unless it's
  tabs; never a fixed 2 (DF-D8).

**Completion** (`19.16`) shows as a code file is typed, under the cursor (above it with no room below): at once after
one of its servers' trigger characters (`.`), else once a word is begun and typing pauses (100 ms). Up to ten items,
each with its detail dimmed, the best first — by how well the word typed so far matches, then the server's order. Typing
on narrows the list without asking again, unless the server said its list was partial; a word ended (a space, an
operator) closes it. `tab` or `enter` puts the chosen item in — its edit if it has one, else its text over the word —
then its other edits (an import at the top), the cursor staying on its text. **A snippet** (`25.8`, D155; slipbox says
it takes them) is expanded first (`core/documents/editing/snippet.ts`, LSP's grammar): a choice its first, a variable
its value (`TM_FILENAME`…), each new line indented as the line, a tab as the file indents, a stop written again given
its placeholder's text. The cursor goes to its first stop, the placeholder marked as selected: the first key typed
replaces it (a backspace takes it), and its mirrors follow what's typed. `tab` goes to the next stop, `shift+tab` back;
`$0` (else the snippet's end) is the last, and ends it — as do leaving typing (`esc`, `:e!`), the cursor leaving the
stop, and an edit cutting across one. The stops follow the text, an import added above included. Only the last ask's
answer is shown: one arriving after a later ask is dropped. **Signature help** shows after `(` and `,` (as the server
names them): the signature on a line above the cursor, the active parameter marked; `)` or leaving typing closes it.
Both are typing's, and leaving it closes both. A paste closes the completion as a word ended does: the next `tab` or
`enter` never writes over what was pasted.

**A link's target** (`20.13`) in a note is completed by slipbox itself, server or not: right after `](`, the files the
link could reach — this vault's notes and files by their path here, other vaults' notes (as of their last index; not
home's) by theirs (`21.9`: from home, else absolute), the note itself not — each with its full path beside it, this
vault's first. What's typed narrows by either form. `tab` or `enter` writes it as the vault's convention writes a
markdown link's path (`21.5`: relative or from the vault's top, with or without `.md`), encoded as a link's path is
(`a%20b.md`); another vault's, its pointer when a named folder holds it that doesn't travel with this one (`21.7`), else
the path from the note. Right after `[[` (or `![[`), this vault's notes and files, each shown as the wikilink would
write it — a name where it reaches the note from here, else its path from the vault's top (a top-level note's being its
name, a relative path: `../plan`) — with its path beside it. Typing past the target (`)`, a space, `]`, `|`, `#`) closes
it. The list is built when the target starts and kept while it's typed, and where an indent moves the target (what's
before it, the indent aside, unchanged); another target, on its line or another, the cursor gone there, gets its own. A
server's answer on its way as it's built — to a `[`, `]` or `(` before it, where the server asks at those — is dropped,
never put in its place. A paste closes it, and the next key typed makes it again. Its notes are as they were when it was
built, this vault's and other vaults' (as last indexed) alike. While what's typed matches nothing it shows nothing, and
the keys act as with no popup, until a backspace brings a match back. Closed (`ctrl+e`), accepted, or replaced by
`ctrl+n`'s words, it's dropped, and a key typed after in the same target builds it again. Built per key, it would read
every other vault's index each time; building it works out each folder's pointer name once (`PointerMemo` in
`core/workspace/links/write-link.ts`), not once per note, and puts it in order once. A word typed on from an earlier one
is matched only among that one's matches, the longest such word's (a backspace's is a shorter word typed before), none
past a non-match: each word matches whole, and a capital only makes it match as typed, so nothing else can. With a word
typed, the best 500 are shown, and every match is kept to narrow from. Same keys as above.

**A word from the open files** (`25.5`): `ctrl+n` while typing with no popup showing completes the word before the
cursor, as vim's does, server or not, in a note or a code file — the open files' words that start as it does, two
letters or more, each once: this file's first, from the cursor on and then around from the top (`ctrl+p`: back from the
cursor, then around from the end), then each other open file's, named beside it. Typed in lower case, any case matches
(find's smart case). The word the cursor is in isn't offered, nor the word as typed. Typing on narrows the list; a
character no word has, a move, or a backspace past where the word began, closes it. A server's ask waiting on a pause,
or its answer still on the way, is dropped for it; a trigger character closes it and asks the server. Same keys as
above.

A file tree-sitter has no outline of (`16.8`: YAML, Java, Kotlin…) takes its language server's symbols as its
outline and breadcrumb (`19.14`), nested as the server nests them, asked for when it opens and again after each change
reaches the server. Where tree-sitter has one, it stays: it's there at once, and leaves out the variables and
properties a server lists.

## Problems where they are (plans `19.8`–`19.11`)

A file's problems, from every source alike (D167), show where they are, in SOURCE view, the lens and the rendered view:
its syntax errors (`16.9`; in SOURCE view and the code view, while you're not typing, for the text as it is; DF-D10),
the linter's findings (`3.21`; for the text they were found in), a note's own (`11.5`: a link that reaches nothing or
several notes, a `#heading` or `#^block` its note hasn't, git's conflict markers; while the note is as saved, since the
vault's index has the file's), its language servers' (`19.1`; for the text they were found in — typing hides them until
they answer again; once a server has answered, its syntax errors stand for tree-sitter's — in a vault you don't trust,
each in its safe mode until you answer whether you trust it — asked once, the first time it matters:
[trust.md](trust.md) § Trusting a vault; D174, D177), and its linters without a server (`19.19`, D163: one reading its
input on the text as typed, 500 ms after typing pauses; one reading the file after each save, its findings hidden while
the text differs). Each has a severity: error, warning, information, hint. `[diagnostics] severity` (`warning`) is the
least that shows, so a vault's notes not written yet — information — don't mark every page; `"info"` shows them too.

- **The bar** (`space u d`, `[diagnostics] bar`): a column beside the text while line numbers are off. On the row a
  line starts on — in the rendered view, the row its text starts on, or the next one drawn — the worst problem
  starting there by its sign, in its colour (`✖` `error`, `⚠` `warn`, `ℹ` `info`, `·` a hint; the Nerd set's icons;
  ASCII `E W I .`), then how many when more than one (`+` past 9). With `"auto"`, the default, it takes its three
  columns once a file has had a problem, and keeps them while the file is open, so the text doesn't move as problems
  come and go; `"on"` keeps them always, `"off"` never. With line numbers on there's no bar: a line's number takes
  the worst one's colour, bold, and stands for the sign. A click on a sign — or on such a number, where a problem
  starts — opens the Problems panel on This file at that problem (the worst there), the note on it, the panel with
  the keys. No ruler on the right: the Problems panel's This file tab says where in the file they are.
- **The marks** (`[diagnostics] marks`): where each problem is, underlined in its severity's colour
  (`problem_error`, `problem_warn`, `problem_info`; a syntax error keeps `syntax_error`), for the problems at least as
  bad as its level: `"error"` (the default), `"warning"`, `"info"` (all), or `"off"`; `space u shift+d` cycles off →
  errors → warnings → all (an older `true` reads as all, `false` as off). SOURCE view and the lens know each
  character's place: the problem's own characters. The rendered view knows each piece of text's line: a link's
  problem marks the link as drawn, any other the text its lines became. A link that reaches nothing or several notes
  keeps its own colour and underline whatever the level (`link_unresolved`, `link_ambiguous`), and the Problems
  panel's chosen problem is marked whatever it is (below).
- **The status line**: how many of each severity (`✖ 1  ⚠ 3  ℹ 2`), on any line; what each says is the Problems
  panel's (below).

Both switches are UI settings (`space u u`), remembered as the others are.

## The Problems panel (plan `1.7`)

A panel across the whole width at the bottom, under the windows and the side panes, over the frame's bottom rule —
a third of the rows, at least twelve where that's under 40% of them. It resizes as a window does: with it focused,
resize mode's `j` / `k` (`ctrl+w +` / `-`, `space w r`) make it a row taller or shorter, and its rule drags; `=` puts
it back to a third; its height is kept for the vault, and never leaves the note under four rows (a screen too short
for three keeps the note; its keys still work). Its first row has its two tabs, the chosen one bright, a click on a
title switching (`tab` / `shift+tab` too), the tab's filter after them (`/`: `› text`), and a close button at its
right end; then, a blank row above and below it, the tab's list. The panel has the keys while focused (`PROBLEMS` on
the status line), `esc` handing them back to the note and `q` closing it.

- **This file (n)** (`space f q`; a click on the status line's problems, or on a sign of the bar): every problem of the
  file on screen, from every source ("Problems where they are", at `[diagnostics] severity` and up), in the order they
  come, a blank row between them: on its first row the severity's sign, `line:col`, the message, and who found it dimmed
  at the right (`slipbox unresolved`, `markdownlint MD013`); under it the line's text, its leading blanks dropped, the
  problem's part marked as it is in the note. `/` filters them — by place, message, who found it or the line's text —
  `enter` going to the first match, the filter cleared. It follows the file on screen and opens on the problem at or
  after the cursor's line. Moving through it (`j` / `k`, a click) takes the note there, the panel keeping the keys, and
  marks that problem in the note with a background (`link_focus`), whatever `marks` says, while the panel has the focus;
  `enter` (or a second click) goes there, the note taking the keys, a place pushed onto its history.
- **All (n)** (`space v p`, `:problems`; the status line's `⚠ 0` when the file has none): what's wrong in the vault, the
  count leaving its orphans out. A heading per kind, with its count, that folds: **Broken links** (the unresolved-link
  set: each link that reaches nothing, and why when there's a reason, such as an unknown folder), **Ambiguous links**
  (each that reaches several notes, and how many), **Fragile links** (each won by where it's written — the nearest or
  the shortest of several of its name — and the path that names its note for sure, `ctrl+k a` writing it), **Lint**
  (`3.21`: the linter's findings, when one runs — see "The lint surface"), **Conflicts** (`5.12`, D154: during a merge,
  each file git says is unmerged, at its first `<<<<<<<` marker; `x` on one opens the merge screen, § Git), **Orphans**
  (`9.5`, D27: the notes no other note links to — another vault's links count, a note's own don't — each opened by
  `enter`). Under the first three, the notes with such links, and under a note its problems: the line and the link as
  written, in the link's colour (a finding: its line, rule and what's wrong). `enter` or a click opens the note there in
  a tab of its own — or switches to the tab showing it, a place pushed onto its history — the cursor on the problem's
  line, on the link as drawn (in SOURCE view, on its text); a note's row (an orphan's too) opens at its first. As in the
  explorer, `o` opens it in this window instead, `s` in the split's other. It takes the explorer's keys (`l` / `h`
  unfold and fold a section); `/` filters — its `› text` after the tabs' titles — keeping the problems whose note, line
  or link matches (a conflict or an orphan by its path) under their headings, unfolded; a note's change shows at once.
  Each opening lints the vault again (`Lint (n) …` while it runs); `slipbox problems` gives the same (`--lint` for the
  findings).

The same key, the panel open there and focused, closes it; open and not focused, it focuses it.

## Git (plans `5.11`–`5.14`, `26.x`)

`space g g` opens the git panel (`git.view`, GIT-D12; § Side panes): its keys act on what's selected there, and what's
about the cursor's line stays out of it (`ctrl+f g g`, `ctrl+f g shift+g`; a click on a change's sign in the gutter).
What git knows of the vault is measured against each branch's own base, from where this branch left it (the merge base)
— what an agent's worktree changed, ready to review (D154, GIT-D10):

- **`:changes`** (`git.changes`): the files this branch changed, committed or not, and the new ones — `M a.md`,
  `+ c.md`, `R notes/new.md  from notes/old.md`, coloured by state. `enter` shows a file's diff; `esc` there comes
  back to the list. The panel's **This branch against main** is the same list, kept in sight.
- **`:diff`** (`git.diff`; the panel's This file → Its diff against main): this note's diff, as it is now (unsaved
  changes too), in the diff window (below). `enter` on a line goes there.
- **`:worktrees`** (`git.worktrees`): the repository's checkouts — the main one first, this one marked `●` — each by
  its branch. `enter` goes into the vault there, at the same note when that branch has it (VV-D4). The panel's
  Branches section has them on their branches, with what each holds (§ Side panes).
- **`:merge-review`** (`git.merge_review`, `20.21`; D66): before a merge, the links it would break. A merge picked —
  this branch into its own base (GIT-D10, `Git.baseOf`; else `[git] base`, `main` or `master`), or another branch into
  this one — and git's tentative result is checked (`slipbox merge-review`): each broken link by its note and line,
  what broke it ("`main` moves `a.md` to `docs/a.md` — the fix: `docs/a.md`"), yellow when there's a fix, red when
  there isn't. `enter` goes to the link (a note only the other branch has, said so); `esc` comes back to the branches.
  Nothing broken, a message says so. A branch's Merge… in the panel offers the same, into the branch's own base.

**Each branch's own base** (GIT-D10; `core/workspace/git/gitbase.ts`): a branch's base (`chooseBase`, `baseFor`) is the
one kept for
it in `bases.json` (slipbox's state, by repository: its shared git folder's real path, `repoKey`) — by a new branch's
From, or Compare against… — when it's still there; else the nearest of its candidates (`candidates`): `[git] bases`
(default `["main"]`), with `[git] base` when set, a base listed there measured only against those before it
(`["main", "dev"]`: dev against main, main against none), the nearest the one that leaves the branch fewest commits of
its own (`git rev-list --count c..branch`; a tie, the first); else `[git] base`, main or master. Null for the trunk
itself. A base is a branch's name (a remote-tracking one's such as `origin/dev`, a tag's, or a commit's; D255) before
git is given it (`refName`, as
`git check-ref-format` has it, the one rule for every name slipbox hands git; `refusedName` says why one is refused):
`[git] base` and `[git] bases`, a vault's own config's too, are checked as the config is read, anything else left out
and said; a kept one is checked before use; and git is given each after `--end-of-options`. `Git.baseOf` asks it once
each time git has news, `Git.fallbackBase` `[git] base`, main or master the same — never on every frame that draws it;
the panel, This branch against main, Merge…, `:merge-review` (`openMergeReview`: this branch into its own base, as
D154's amendment of 2026-10-17 settles it) and the rebase onto the base use it; `:changes` (`openChanges`) and `:diff`
(`showDiff`) ask afresh each time, off the screen's thread (`Git.baseLater`, § Asynchronous git reads). The CLI's
`changed` and `diff` choose it the same way (D255): `--base`, else the branch's own (`baseFor`), else `[git] base`, main
or master; `data.baseChosen` says how (`given`, `kept`, `nearest`, `configured`). `merge-review` merges the branch it
names into `--into`, else HEAD.

**A base asked for** (D255; `core/workspace/git/gitbase.ts`): `resolveBase` (`resolveBaseLater` on the screen) takes
what was typed — never an option, a space or a control character — and keeps a branch, remote branch or tag by its plain
name (`plainName` of git's `--symbolic-full-name`: `refs/heads/dev`, `heads/dev` and `dev` are `dev`, `HEAD` the branch
checked out, `origin` its default branch), anything else (`HEAD~3`, `ORIG_HEAD`, a short hash) as the commit it names: a
kept base never moves with HEAD, and the branch itself is refused however it's spelt (`full`). Opening the screen with
`--base <ref>` (`tui/shell/terminal/run.ts` `prepare`, `baseAtOpen`) keeps it for the branch checked out there before
the screen is taken: a ref that names nothing is said in a line, exit 3; a detached HEAD, the branch itself or no
repository keep nothing, said as the screen opens (`AppOptions.notes`, `warnings`). Compare against… lists the local
branches, then the remote-tracking ones (`remoteBranchesLater`: `refs/remotes/`, their `HEAD`s left out), then **A
branch, tag or commit…**, a prompt checked the same way. With a remote-tracking base (`isRemoteTracking`: under
`refs/remotes/`, loose or packed), This branch against ends with when the fetch that last moved it ran (`remoteMovedAt`:
its reflog's last entry, in the repository's shared folder; `· updated 2 h ago`, or `· as of the last fetch` where git
kept no record, as for a branch a clone made), whether it's remote asked once each time git has news.

What's on request (the changes, a diff, the worktrees) asks git there and then; the explorer's marks and the panel's
rows are asked in the background (D154; § Side panes).

**After a merge or a pull** (`20.21`; D66): HEAD moving on its branch isn't a switch — the tabs stay. Git's renames
between the two commits are evidence of moves; when there are some, the folder is read again (the watcher may not have
brought the merge's files yet, #40) and a message says so ("branch main moved on: git moved 2 files — …"), and each
link broken by one says where its file went, in Problems (`space v p`) and when followed; `ctrl+f k r` relinks a
note's.

A jump to a line inside a rendered paragraph (a diff's line, a conflict, a finding, `:42` and `ctrl+g`) lands on that
line's text, not the paragraph's first line or its row's end.

**The working tree's git** (`26.x`: the gutter's changes, the git panel, commit, blame and history, branches, the
review, the remote and stash, the merge screen, pulling and rebasing) is the TUI's alone: none of it has a CLI
equivalent, its commands marked as interactions, since an agent runs `git` itself (D156). The review against the base
has one (`slipbox changed`, `diff`, `worktrees`, `merge-review`; [cli.md](../../docs/manual/cli.md) § Git). A git
client's whole range stays out: interactive rebase, cherry-pick, submodules, managing remotes, a commit graph, a
forge's pull requests (GIT-D1).

**Branches** (`26.5`; `git.branches`, the palette's, and the branch where you are clicked): the local branches, this
one marked `here` and selected; `enter` checks one out, and "A new branch from here…" asks its name and makes it where
HEAD is (`git switch -c`; a name git won't take is said). Unsaved notes first: saved, then the switch; or kept as typed
(a file the switch changes is then a conflict to settle on saving); or nothing done. git refusing — a change of yours
it would overwrite — says why in its words. A switch done is git's own (`5.9`, "Each branch's tabs"): each branch keeps
its tabs. The git panel's Branches section makes branches with their worktrees, and removes them (§ Side panes).

**Blame and a file's history** (`26.4`, `22.1`; the panel's This file, and the palette's Who changed this line,
`git.blame`, and This file's history, `git.history`): blame shows who last changed the cursor's line — the commit, its
author, its day and its whole message — in the floating window. It blames the last commit, never the working tree
(whose blame could run a repository's filter): the cursor's line is found there through a line diff, and a line changed
since is said to be not committed yet. The history lists the file's commits, newest first, followed back through its
renames (one from before shows the path it had); `enter` on one reads it as it was (read-only, a note rendered) or
shows its diff to the text as it is now, `enter` on a line going there.

**The working tree's changes** (`26.1`; `[git] signs`): a file's lines changed against what's staged — its text as it is
now, unsaved typing included (`core/workspace/git/gitsigns.ts`) — are signed in the gutter: `▎` added (`git_sign_add`),
`▎` changed
(`git_sign_change`), `▁` lines deleted below the line (`▔` above the first; `git_sign_delete`), each role the explorer's
or a diff's colour halfway to the page, so the signs don't pull the eye from the text (D225). A rendered row joining
several lines takes their strongest; the blank row between two blocks, no line of the file, has none (#41).
`[git] signs_at` places them (D225): `gutter_right`, the default, the gutter's
last column, the one before the text — with no gutter (no line numbers, no problems bar), a file that has had a change
gets a column of its own and keeps it, so the text doesn't move; `gutter_left`, the gutter's first column, the window's
margin before the problems bar and the line numbers, there with or without a gutter; `window_right`, a column kept at
the window's right edge by the scrollbar once the file has had a change, the text a column narrower. What's staged is
asked of git (`git show :path`, with `23.6`'s guards where the vault isn't trusted, D175) in the background, again
whenever git has news; a file git hasn't is every line added, one it ignores has no signs; line endings don't count,
nor does a byte order mark (git's text has it, the buffer keeps it apart): a change's lines never carry it, and staging
one keeps the index's.
`ctrl+f g g` / `ctrl+f g shift+g` go to the next and previous change (around the ends); the palette's Preview the change
(`git.change_preview`) shows the one on the cursor's line as a diff in the floating window, and Undo the change
(`git.change_undo`) undoes it — its lines as staged put back, one undo step, left unsaved. A click on a change's sign
does both from a menu (§ Side panes).

**The diff** (GIT-D2; `core/workspace/git/merge/merge.ts` `diffView`, `core/rendering/layout/diff/diff.ts`,
`tui/workspace/git/views/changes/diffview.ts`): `:diff` (the panel's This file diff too), a file's diff from `:changes`'
list, the git panel's `enter` on a file or a change, a branch's or another repository's file in the panel, a history
entry's diff to now, the conflict prompt's (D)iff and the overwrite question's "(d) Show the differences first" draw one
way, in the floating window, as wide as the screen less its margins.

- **Compared:** the two texts without their line endings or a byte order mark (`comparable`): CRLF is LF, as git has
  it for a checkout that turns LF into CRLF and as the gutter's signs have it, so a CRLF file's diff against git's LF
  is its changed lines, not all of them. What changed of them, and of the final line break (when both texts have a
  last line), is a dim row of its own, as git says `\ No newline at end of file` (`unseenRows`, D245): the line endings
  (`\ line endings: CRLF → LF`, or `mixed`) and the mark (`\ byte order mark removed`) before the diff's first row, at
  line 1; the final line break (`\ no newline at end of file`, `\ newline at end of file added`) after its last, at
  the last line — whether or not a line changed too; alone, the diff's only rows. The command line's `git diff` says
  it instead of rows: "only the line endings (CRLF → LF) changed from main".
- **Found:** hunks of lines by the Myers diff (`core/foundation/text/myers.ts`), as git's xdiff finds them, which every
  diff, the
  gutter's signs, blame and the three-way merge use: the common head and tail trimmed; the lines only one side has set
  aside as changed, whatever else is (a rewrite costs a read); the rest searched from both ends at once for the
  shortest edit's middle, each half the same way (Myers' middle snake: O((N+M)·D) time, O(N+M) memory). Past a cost of
  the square root of the lines (256 at the least), a search takes the furthest point either end reached as its middle:
  a correct diff, coarser than the shortest; past a budget of work, what's left is replaced whole. Inside a hunk, the
  removed lines are paired with the added ones, in order: the pairs that make the hunk most alike, none less than half
  alike. How alike two lines are is twice the words kept over the words of both; punctuation is diffed but not counted,
  and two lines of punctuation alone are alike. Only a pair whose words in common could make it half alike is diffed by
  word, the likeliest first, until 100,000 tokens are spent (`PAIR_TOKENS`); the others aren't paired. A hunk past
  2,500 removed lines times added ones pairs in place, the first with the first; two lines past 4,000 tokens between
  them are never paired (`MAX_TOKENS`). A pair is diffed again by word: a word is letters, marks, digits and `_` (a
  Chinese or Japanese character on its own), and white space and every other character are tokens of their own. A
  changed run loses the white space at its ends, unless that's all it is, and runs with only white space between them
  are one.
- **Drawn** (`layoutDiff`): a row a line, its sign and a space before it (`-` in `diff_del`, `+` in `diff_add`), its
  text highlighted as SOURCE view highlights it — a note's Markdown over the whole text, so a fence's or the front
  matter's lines read as theirs, its inline styles (SIS-D6) parsed only in the pieces holding a line shown, a
  definition in a piece not shown found by its line's pattern, within SOURCE view's budget (`styledSource`): each
  text's parse and layout cache kept by the app between layouts (`DiffStyles`), a big text's parse sent to the parse
  workers and the diff laid out again when it lands; code a line at a time, only the lines shown. A changed row is on
  its sign's tint (the row's `fill`, each span's `bg`), its changed words on `diff_del_word` or `diff_add_word` — found
  cell by cell, by the offset each of the highlighted row's cells shows (`srcMap`), so a tab and a combining mark after
  it shift no mark; an unchanged row isn't
  tinted. Each group — hunks whose context meets, or leaves a line between, are one — is under `@@ line N`
  (`diff_head`), with up to three unchanged lines around it. The unchanged stretches between groups, before the first
  and after the last fold to `▸ N unchanged lines` (`dim`); a stretch of one line is shown instead. `enter` on a fold
  opens it, the cursor staying on its row. What no line shows is its `\ …` row, `dim` (`acrossRow`, as a head and a
  fold are drawn).
- **Long lines** scroll sideways as a code block does (D233). With wrapping on and `[render] code_wrap = "scroll"`,
  the rows are one block, their text from the gutter's end; the heads and folds stay put (`part: "top"`), and a last
  row holds the scrollbar. The cursor, a sideways wheel and `shift` with the wheel scroll it. `code_wrap = "wrap"`
  wraps a long line, `↪` in the gutter of its rows after the first; wrapping off, the rows are whole and the window
  scrolls.
- **The window:** a read-only buffer with a layout of its own (`NoteBuffer.drawn`), its text a line a row. It has no
  gutter, line numbers on or not, and no SOURCE view or lens: switching says "a diff is drawn one way". `enter` on a
  line closes it and opens the file there, when the file is there and in the vault; the conflict prompt's, a branch's
  and another repository's go back instead. `esc` and `:q` go back to what opened it: the git panel, the changes'
  list, the prompt. Two texts the same are said ("no differences from main"), and go back; two whose only change no
  line shows open on its rows (above), `enter` on one going to its line. The wheel over the floating
  window scrolls it, never the window or the side pane under it.
- **Roles:** `diff_add` and `diff_del` have a `bg`, the line's tint: their colour 12% of the way from the page in a dark
  theme, 14% in a light one; `diff_add_word` and `diff_del_word` are the same colours 32% and 34% of the way. The
  terminal's theme can't mix its sixteen colours with the page: a diff's lines have their sign's colour alone, and the
  changed words are bold and underlined, as without colour (`NO_COLOR`). A span's background role (`Span.bg`) gives its
  bold and underline as well as its colour (`rendering/layout/style.ts`), so the words are marked where there's no tint
  to give.

**Before and after** (GIT-D2; `core/foundation/text/blockdiff.ts` `blockDiff`, `core/rendering/layout/diff/blockdiff.ts`
`layoutBlockDiff`): a note's diff (a file the walk reads as a note) in every window a diff opens in, unless
`[git] diff = "source"` (default `blocks`).

- **Its blocks** (`noteBlocks`): the note's top-level nodes as the parse has them, a list a block per item (a nested
  list's items blocks of their own after their item's own lines), a table a block per row (the header's with its
  delimiter row). A line no node covers that isn't blank is a block as written.
- **Found:** the line diff, as the source diff's. Each run of hunks is widened to the nearest cut on each side of it,
  in the unchanged lines around, that splits no block of `from` or of `to`; a run of unchanged lines with no such cut
  before the next hunk joins the two. Groups with no more than a line of text between them are one, and a line of text
  before the first or after the last is taken in. In a group, the blocks the same on both sides are found by their
  text; between them each removed block is paired with the added one most like it (`pairLines` with `prose`: white
  space is one, so a paragraph wrapped again differs only in its words), none less than half alike — within the pairs'
  budget of tokens (above), so a note rewritten whole shows its blocks removed and added at once. Two blocks past
  `MAX_TOKENS` together (a fence of about 150 lines) are compared by their lines instead (`diffByLines`: twice the
  lines kept over the lines of both, each line a token of the budget; D245). A pair is a change, the rest removed or
  added whole; the unchanged blocks in a group are shown between, unframed. Each pair's lines are diffed too
  (`pairDiff`): where each line before is now, and, for a pair compared by its lines, its changed lines (their runs of
  the block's text, `delLines` and `addLines`) and, in each changed line paired with one like it (`pairLines`), its
  changed words. The window finds the blocks the first time it draws them: a diff opened on its lines (`[git] diff =
  "source"`) never pays for them.
- **Drawn:** each group under `@@ <the heading it's under in to>  (line N)`, or `@@ line N` above the first heading
  (`diff_head`). A change is two frames as wide as the window, however narrow (the label cut to fit), `before` and
  `after` on their top rules (`git_sign_delete`, `git_sign_add`), lightly formatted: a heading's text in its colour,
  emphasis, strong and struck text in theirs, a link or a wikilink as it reads, inline code and maths without their
  marks, a list's marker (its bullet, its number, a task's box) with its text hung under it — a lead too wide for the
  frame loses its indent, then itself, before its text is cut — a table's row its cells between `│`, a quote with its
  bar, a fence, the frontmatter and anything else as written. A CRLF note's CR isn't shown, and its line break in a
  paragraph is a space, as an LF one is. Each cell knows the offset in its block of what it shows,
  so the words the pair doesn't share are on `diff_del_word` in the first and `diff_add_word` in the second; a node
  whose source changed where none of it shows (a link's target, `**` added) is marked whole. A pair compared by its
  lines is drawn whole too, its changed lines' cells on `diff_del` or `diff_add` and their changed words on the
  stronger tint; a changed line drawn as written (code, the frontmatter) has its row's padding tinted to the frame's
  edge, so a blank line added shows. A block added or removed whole is one frame, `added` or `removed`, its text on
  `diff_add` or `diff_del`. The unchanged stretches between groups, before the first and after the last fold to `▸ N
  unchanged lines` (blank, they're nothing); `enter` on one shows its blocks. What no line shows is its `\ …` row,
  `dim`, before the first group and after the last (`blockDiff`'s `unseen`). No new roles: the frames' rules are the
  gutter signs' roles, the marked words the diff's.
- **The window:** its text a unit a line — a head, a fold, a line of a block shown, with a `-`, a `+` or a space and
  a space before it, as the source diff's rows read, a `\ …` row — and each layout row's `src` its first word's unit;
  `enter` goes to the unit's line: a `before` line's, found by its pair's line diff, where it is in the `after` block
  if it's unchanged, else where its run of changes is (the line after it, inside the block), as the source diff's
  removed lines go (D245); a removed block's, where it was. `tab`
  (`git.diff_view`, the diff window's own keymap, `DEFAULT_DIFF_KEYS`) switches between the blocks and the lines, the
  cursor on the first line's row at or after the line it was on; a code file's diff says it has only its lines. The
  review's and the merge screen's keymaps have it too: there, `tab` switches each hunk, or each side against the
  base, for the rest of the review or of the file's screen (`reviewSwitch`, `mergeSwitch`).

**Side by side** (GIT-D7; `core/rendering/layout/diff/splitdiff.ts` `layoutSplitDiff`): a code file's diff (anything not
a note) where each side gets at least `SPLIT_MIN` (80) text columns — the window less a sign and a space before each
text, ` │ ` between (the left's `›` in its first column) and a column after the right's text (`splitColumns`) — unless
`[git] diff_layout = "unified"` (default `auto`); `"split"` puts it side by side however narrow. `from` on the left,
`to` on the right (`splitRows`): an unchanged line on both; in a run of changes, each removed line beside the added line
it's paired with (the k-th paired of each), those paired with none beside each other in order, a side with no line
blank. A changed side is on its sign's tint up to the rule, its changed words on the stronger. The heads, the folds and
the `\ …` rows span both. Each row's `src` is the unified row it stands for (the right's, else the left's), so the
window's text, `enter` and the folds are the unified diff's, and a resize between the two layouts keeps them.

- **Scrolling:** both sides scroll by the one offset, as a code block's rows do (D233). A row's `scroll` (`CodeScroll`)
  gains `right`: where its second text starts, after the first's `total` columns, padded, and what's fixed between; that
  text is drawn `total - w` columns to the left as well as by the offset (`scrolledCol`, `scrolledInSight`,
  `unscrolledCol` in `rendering/layout/ir.ts`), each text showing its own `‹` and `›`. The cursor stops on the texts up
  to the right's end, and moving it reveals its side. With `[render] code_wrap = "wrap"` each side wraps in its column,
  `↪` on its rows after the first; wrapping off, the rows are whole and the window scrolls.
- **The code view's cells folded** (`cell.fold_unchanged`, `ctrl+k c d`): every cell with no line changed against what's
  staged (the gutter's signs, `26.1`) folds to its header and every one with one opens, the cursor on the first that
  changed; with every unchanged cell folded already, every cell opens. A file with no change says so and folds nothing.
  Only on that key: a diff doesn't fold the cells by itself.

**Reviewing a change** (GIT-D3; `core/workspace/git/review/gitreview.ts`, `tui/workspace/git/views/review/review.ts`):
`v` in the git panel (`[keys.git]`'s `review`), its Review button, `:review` or `git.review` walks the working tree's
changes against what's staged — the gutter's hunks (`gitChanges`), the files as they are on disk — across every file
`git status` has changed and not staged, and every untracked one, as wholly added, in one path order across both
(`localeCompare`). A folder (a submodule's), a file gone or binary (a NUL in its first 8,192 characters), an empty
untracked file and a tracked one with no version staged are left out; a deleted file is one hunk, all removed. Each hunk
is shown in the floating window, as wide as a diff's: a row with its file, its lines (a deletion's, the line before it)
and its place (`change 2 of 3 here, 5 of 9 in all`, a new or deleted file said, what was done with it), a row of its
keys, then its diff as every diff is drawn (`layoutDiff`): its lines as staged and as they are, with up to three of the
file's lines on each side (`hunkView`), each row at its line in the file. The window is a screen of parts
(`layoutScreen`, `rendering/layout/screen.ts`): text rows and diffs, a line of its text each, the review's own keys over
the note's (`reviewKeys`, `DEFAULT_REVIEW_KEYS`, as a peek has its own). A note's hunk is its blocks before and after
(`asBlocks`, `[git] diff`) — the file with this change undone against the file as it is (`hunkBlocks`), so its
paragraphs are whole, no head and no folds (`blockDiff`'s `heads` and `folds` off) — and its lines where only blank
lines changed; a code file's lines go side by side where there's room (`sideBySide`, `layoutScreen`'s `split`, a part
that changes something). `enter` goes to the line of what's under the cursor (`srcAt`: a block's span carries its line's
unit), as in the diff window; the window is as tall as its rows.

- `y` (`git.review_keep`) stages the hunk as the git panel's `s` stages a change (`stageChange`): found again among
  the file's changes now (`findChange`: the same lines as staged and now, where it was — at its line in the file, or
  its place in what's staged, whichever didn't move; the same lines elsewhere are another change), since the index or
  the file may have moved under it. Each hunk the review reverts or keeps moves the file's others with it (`movedBy`):
  where they're looked for, and the lines drawn around them. A new or deleted file is staged whole.
- `x` (`git.review_revert`) puts the hunk's lines back as staged, in the file's buffer, as one edit — the part of the
  text that differs — so one undo step there, and saves it at once (`Saving.save`, so `App.writeBuffer`); a save
  refused (the file changed on disk) leaves it unsaved, said (`reverted, but not saved — :w saves it`). A read-only
  file (one you may not write) is left as it is, nothing put in its buffer, said (`a.md: not reverted — …`). A file with
  unsaved typing is never written over: the hunk is skipped, said, and the review goes on. The edit is made on the
  disk's text: a buffer without unsaved typing that wasn't read again since the file changed (the watcher off, or not
  yet run) is read first. A new file goes to the trash, asked first (`Files.deleteItem`); a deleted one comes back as
  staged (`discardFile`); a file outside the vault is refused, as slipbox writes only inside it.
- A file changed since the review read it is left as it is by `y` and `x`, and said (`changed since the review read
  it`): the hunk not found where it was, a deleted file there again, a new file's lines not those shown.
- `c` (`git.review_note`) asks for a note, then adds an entry to the scratch without opening it (`Scratch.add`): the
  file and the hunk's lines (`path:from-to`), its diff fenced, and the note (`hunkEntry`).
- `n` and `p` (`git.review_next`, `git.review_prev`) move; `enter` (`git.review_go`) ends the review and opens the file
  at the line under the cursor, else the hunk's first (refused on a deleted file, `x` bringing it back, and outside the
  vault); `esc` ends it. `tab` (`git.diff_view`) draws a note's hunk as its lines, or as its blocks again, as in
  the diff window, for the rest of the review.

After `y`, `x` or `c`, the review goes on to the next hunk not yet dealt with, after it and then from the start; with
none left, it ends. Its end, however it comes, says what it did (`tallyText`): `review: 1 kept (staged), 1 reverted,
1 note for the agent in the scratch — C-l y s copies it; 2 left as they were` — `ctrl+l y s` named when a note was
written, whatever the key is now. Nothing is committed.

**The remote and stash** (`26.6`; GIT-D4; `core/workspace/git/branches/gitremote.ts`, `tui/workspace/git/gitremote.ts`):
the git panel's keys and buttons and the palette's commands, none of `space g`'s. `f` (`:fetch`, `git.fetch`) fetches —
the branch's remote, else origin, git's own choice; `p` (`:pull`, `git.pull`) pulls, fast-forward only (`git pull
--ff-only --no-rebase`), and where both sides moved asks merge or rebase (below); `shift+p` (`:push`, `git.push`) pushes
the branch to its upstream (`git push --end-of-options <remote> refs/heads/<branch>:<its ref>`, the remote and ref as
`%(upstream:remotename)` and `%(upstream:remoteref)` name them; a remote, branch or ref whose name isn't one git takes —
one that starts with `-` among them — is refused before git is run, said, as a base rebased onto is, `refusedName`, by
`refName`'s rule). A branch with no upstream is asked "Push it to origin/<branch>, and track it there?" (`-u`): origin,
else the only remote; with none, or several and no origin, said how to set one. Each is asked for, none on a timer,
nothing in the background reaching the network; each runs in the background, one at a time ("git is still fetching" to
another), a message saying it's under way and how it went: "fetched: main is 3 commits behind origin/main — p pulls
(:pull)", "pulled: main fast-forwarded to 1a2b3c4", "pushed main to origin/main". Before a pull, unsaved notes are saved
or kept, as before a branch switch (`beforeCheckout`); HEAD moving on is then the feed's (`5.9`, `checkHead`): no
switch, the tabs stay. A failure is git's own words (`gitReason`): a remote's refusal (`[rejected] main -> main (fetch
first)`, with "fetch them (f) and pull (p) first"), else its `fatal:` or `error:` line and the files it names, else a
conflict.

git runs without a terminal: `GIT_TERMINAL_PROMPT=0`, so a login git can't make with what it has fails at once ("could
not read Username for '…': terminal prompts disabled") rather than wait at a prompt; and ssh in batch mode
(`GIT_SSH_COMMAND="ssh -o BatchMode=yes"`), which asks no password or passphrase, unless you set your own
(`GIT_SSH_COMMAND`, `GIT_SSH`, or `core.sshCommand` in any of git's config). Credential helpers still answer. A failure
that's a login (`needsLogin`: prompts disabled, permission denied, a host's key) adds "git in a terminal can log in (git
fetch), then try here again". git's words are read (a pull's "Not possible to fast-forward", "Everything up-to-date", a
conflict), so the commands slipbox reads them from — the remote's, the stash's, a merge's and a rebase's, the branch
merged in the git panel, the merge review — run in git's English (`inEnglish`: `LC_ALL=C`, no `LANGUAGE`). A command
that prints more than slipbox reads (16 MiB) is stopped, and said so (`failureOf`). In a vault not trusted, a push runs
no hook, its pre-push neither, and the remote's commands refuse a program the repository's own config names for the
remote ([trust.md](trust.md)).

`z` (`:stash`, `git.stash`) lists the stashes, newest first (`git stash list`), under "Stash the changes…" and
"Stash the changes, untracked files too…" (`--include-untracked`), each asking a message (none: git's own, `WIP on
main: …`); `enter` on a stash offers Pop it, Apply it, and Drop it… after asking. A stash is acted on by its name as
listed and only while that name still holds its commit: one saved meanwhile (an agent, a terminal) renumbers them, and
the pick is refused, said why. Saving and bringing one back change the files: unsaved notes are saved or kept first.
git's "No local changes to save" is said as nothing to stash; a conflict, in git's words, the stash kept.

Where you are shows a branch with an upstream ahead of it and behind it (§ Screen layout: the top bar), as of the last
fetch:
read from `git status --branch`'s first line, asked with the status in the background whenever git has news
(`statusLater`), so after a fetch, a pull, a push, or HEAD moving.

**Pulling where both sides moved** (GIT-D6; `core/workspace/git/branches/gitremote.ts` `pullLater`,
`tui/workspace/git/views/review/rebase.ts`): a pull that can't fast-forward (git's "Not possible to fast-forward") asks:
`(m)` merge the upstream into the branch (`git pull --no-rebase --ff --no-edit`: git's own message, never an editor;
`--ff` over a `pull.ff = only`), `(r)` rebase the branch onto it (`git pull --rebase`; over files changed, asked to
stash them first, below), `(n)` nothing. Selected is what git's config says (`pullDefault`): a rebase where
`branch.<name>.rebase`, else `pull.rebase`, is true or a kind of rebase, else a merge.

**Rebasing onto the base** (`git.rebase`, `:rebase`, `shift+r` in the git panel — its `rebase`): the branch rebased onto
the base's tip — the branch's own (GIT-D10, `baseOf`), else `[git] base`, main or master (`baseBranch`) — after asking,
with how many commits each side has (`aheadBehind`); unsaved notes saved or kept first, as before a pull. On the base,
detached, or with nothing new on the base: said, nothing run.

**A rebase over files changed** (D247; `core/workspace/git/branches/gitrebase.ts` `changedTracked`, `stashFirst` in
`tui/workspace/git/views/review/rebase.ts`): git won't start a rebase over tracked files changed, staged or not, so
slipbox asks first instead of saying git's refusal. `shift+r`'s question becomes "Stash your changes, rebase agent onto
main, put them back? 2 files changed; its 3 commits replayed after main's 1 new."; the pull's `(r)` asks "Stash your
changes, rebase main onto origin/main, put them back? 1 file changed." Yes runs the rebase with `--autostash` (`git
rebase --autostash`, `git pull --rebase --autostash`): git stashes them, rebases, and puts them back, as changes not
staged (a new file stays staged). No: nothing runs. The files are read with `git status --untracked-files=no
--ignore-submodules=all`, as git's own check sees them; a clean tree asks and runs as before. Unsaved notes saved after
`shift+r`'s question may change a file: then the stash is asked about there. Untracked files stay git's to judge, as
without slipbox: its autostash doesn't take them, and it rebases past them, refusing in its words only where one would
be overwritten (`The following untracked working tree files would be overwritten by checkout: n.md`), the changes
stashed put back first. A rebase that stops at a conflict keeps them stashed until it ends, continued or aborted. Where
putting them back conflicts, git keeps them in the stash, as `autostash`, and marks the files in conflict. slipbox knows
it by the stash the rebase left behind — the newest stash's commit before and after (`withAutostash`, `stashKept`),
never git's words, which change between its versions — and also when a continue, a skip or an abort ends the rebase: the
end's message says so, naming the entry and the files (`rebased agent onto main — your changes conflicted going back, so
git kept them in the stash, stash@{0} ("autostash"): 1 file in conflict (b.md) — x in source control settles it
(:resolve), then drop the stash (z)`).

**A merge or a rebase under way** (`core/workspace/git/branches/gitrebase.ts` `operationOf`), or a cherry-pick or a
revert begun in a terminal: read from git's own files, no git run — `rebase-merge/` (`msgnum`, `end`, `head-name`),
`rebase-apply/` (`next`, `last`; `applying`, a `git am`, is none of slipbox's), `MERGE_HEAD` and its `MERGE_MSG`,
`CHERRY_PICK_HEAD` or `REVERT_HEAD` with the commit `MERGE_MSG` names (a revert's subject, unquoted), and `sequencer/`
alone, a series between its commits, a cherry-pick or a revert as its `todo`'s next line says — again when git has news
or half a second on (`operationNow` in `core/workspace/git/branches/operation-status.ts`). The cache is weakly keyed by
its caller, uses the same Git generation and clock, and is explicitly invalidated after an operation settles. Where you
are says it after the branch (§ Screen layout): `rebasing 2/5`, `merging`, `cherry-picking`, `reverting`
(`operationText`). `shift+r` then offers, as a question with keys titled by what's under way (`operationTitle`:
`Cherry-picking "Retry with a budget"`): `(x)` the merge screen on a file still in conflict, `(c)` continue
(`git.continue`, `:continue`: `git rebase --continue`, `git cherry-pick --continue`, `git revert --continue`, or `git
commit --no-edit` for a merge; refused, said which, while a file is in conflict), `(s)` skip (`git.skip`, `:skip`: `git
rebase --skip`, `git cherry-pick --skip`, `git revert --skip`; a merge has none), `(a)` abort (`git.abort`, `:abort`:
`git <kind> --abort`; asked first, as a rebase is: "Abort the cherry-pick? main goes back as it was before it, and
what's settled so far is lost."). The git panel has the three as buttons meanwhile: Continue, Skip (not a merge's) and
Abort, each saying what it does (`OPERATIONS`).

Each runs in the background, one git command at a time with the remote's (`runInBackground`), without a terminal or an
editor (`GIT_TERMINAL_PROMPT=0`, `GIT_EDITOR=true`, `GIT_SEQUENCE_EDITOR=true`: a commit settled on the way keeps its
message). After it, HEAD is seen and git asked again; a stop at a conflict says where (`the rebase stopped at commit 1
of 2: 1 file in conflict (src/sync/retry.ts)`, `the cherry-pick stopped: 1 file in conflict (b.md)`) and opens the merge
screen on its first file; a stop for another reason is said in git's words, with `shift+r`'s choices named; the end is
said (`rebased: the rebase is done`), a merge screen of git's still open closed. Neither the merge screen nor the pull's
question (above) opens over typing — in a note, a window or the git panel's message — or over a question or a list
already open, whose keys would take letters meant for those (`busy`, as the conflict prompt waits, `5.5`): said instead,
with the key that opens it (`x in source control opens the merge screen (:resolve)`; `p in source control (:pull) asks
how to bring them together`). In a vault not trusted, `gitArgs`'s guards hold — no hook runs (a rebase's `pre-rebase`, a
merge's `pre-merge-commit`), no merge driver — and nothing is signed (`commit.gpgSign=false`); said.

**The merge screen** (GIT-D5; `core/workspace/git/merge/conflicts.ts`, `tui/workspace/git/views/review/mergescreen.ts`):
`x` on a file in conflict in the git panel (its `resolve`, or its Resolve button), `x` on a conflict in the Problems
panel's All tab, `:resolve [file]` or `git.merge_screen` — the file named, else the conflicted file selected in the
panel, else this note when it's in conflict, else the first that is — opens the file's buffer (read again first when git
changed it on disk and it has no unsaved changes) and reads git's markers (`parseConflicts`): `<<<<<<< label`, yours,
`||||||| label` and the base where git wrote it (diff3, zdiff3), `=======`, theirs, `>>>>>>> label`; a marker that
doesn't close, or a `=======` outside a conflict (a setext heading's), is text. The markers give the conflicts, so what
was settled by hand stays settled. git doesn't widen its markers for a side with a seven-character `=======` line in it
(a setext heading's underline), so a conflict with more than one `=======` that could part the sides — after diff3's
base marker, where there's one; one before it is yours — can be read more than one way (`Conflict.ambiguous`): the
index's stages choose the one way whose yours is in stage 2 and theirs in stage 3 (and a marked base in stage 1). With
no stage that does, or more than one way that fits, the conflict is ambiguous: its card shows it as marked, and `o`,
`t`, `b` and `shift+b` are refused, said, `e` settling it by hand. A complete set of markers inside a fenced code block
— the fence open from before the `<<<<<<<` to after the `>>>>>>>` — is an example of git's markers, text, unless neither
side's stage holds those lines, which makes them git's own conflict in a code block (`readConflicts`). Each conflict's
base where the markers don't hold it comes from the index's stage 1 (`withStages`): yours is found in stage 2, and
theirs in stage 3, where the stretches before put it (else wherever it is), each mapped back onto stage 1 through that
side's changes (`toBase`, a boundary inside a change widened to the whole of it), the two ranges joined. Line endings
and a byte order mark aren't compared, finding a side or diffing it against the base: the index holds LF where a
checkout (`eol=crlf`) has CRLF. Where neither has it (the stages gone), there's no base. A file in conflict with no
marker (one side deleted it) is said, with `s` in the git panel to mark it resolved — its buffer unsaved, `:w` first, as
`s` stages the file on disk. `enter` on a conflicted file in the panel shows its diff, not the screen.

The screen, in the floating window as tall as a peek's, a conflict at a time: its number, its line in the result and
how it's settled; the keys; while a rebase is under way, that yours is what's rebased onto and theirs the commit
replayed; the base's lines; yours, then theirs, each under its marker's label as a diff against the base, whole (no
folds) — with no base, all added — a note's as its blocks before and after (no head, no folds), a code file's side by
side where there's room; then the file as it will be (`resultView`): each conflict settled (its lines `+`) or still
marked, two lines around it, under a head naming it and how it's settled, the stretches between folded. Its own keys
(`mergeKeys`, `DEFAULT_MERGE_KEYS`):

- `o`, `t`, `b`, `shift+b` (`git.merge_ours`, `_theirs`, `_both`, `_both_theirs`) settle the conflict — yours, theirs,
  both with yours first or theirs first — and go on to the next one not settled.
- `e` (`git.merge_edit`) puts the result in the file's buffer as one edit — the conflicts not settled still marked,
  `markers` set so autosave doesn't write them — and opens the file at the conflict, in the mode the editing keys use
  (`[editor] edit_in`: the lens by default). `x` in the git panel (or `:resolve`) reads what's left of it onto the
  screen again. A read-only file (one you may not write) gets nothing put in it, the screen kept, said
  (`a.md: not edited — …`).
- `a` (`git.merge_agent`) asks for a note and adds the conflict to the scratch (`conflictExcerpt`): its lines in the
  file, three lines around it, the base between the sides as diff3 writes it; a note left empty is "a merge conflict:
  settle it, keeping what each side meant".
- `n`, `p` (`git.merge_next`, `_prev`) move between conflicts; `tab` (`git.diff_view`) draws a note's sides as their
  lines, or as their blocks again, as in the diff window.
- `w` (`git.merge_save`), and `ctrl+s` and `:w` there (`file.save` sends them to it, as the commit editor's), once
  every conflict is settled: the result into the buffer as one edit, saved through `App.writeBuffer`; refused, said,
  while one isn't, when the buffer changed since the screen read it, or when it's read-only (a file you may not write:
  nothing put in it, `a.md: not saved — …`). A save refused (the file changed on disk) puts the buffer back as the
  screen read it, so nothing's in it the screen doesn't show, and says `x` reads the file again; the conflict prompt's
  merge (below) leaves the result in the note, unsaved, its prompt saying how.
- `s` (`git.merge_stage`) once saved: the file read again first — one changed since it was saved, or with markers
  still in it (a side's own lines can hold them), isn't staged, said — then `git add` the file, which marks it
  resolved; the next file in conflict opens, else what comes next is said (`shift+r` continues the rebase, or
  concludes the merge).
- `esc` closes it; what's settled is kept for the file while its text is the same, and opening it again brings it back.

The conflict prompt's (M)erge (`5.5`), where its three-way merge leaves a conflict, opens the same screen on the note's
text as loaded (the base), as typed (yours) and on disk (theirs) (`fromMerge`, from `mergeChunks`, which `merge3` is now
built on): `w` puts the result in the note, measured against the text on disk from then on (`NoteBuffer.rebase`), and
saves it; `esc` goes back to the prompt; `s` is git's alone. A merge with no conflict is applied as before, unsaved.

Not done: the diff window's, the review's, the merge screen's and the peek's keymaps have no table in the config
(`[keys.git]` is the git panel's): their commands are bound in `[keys]` only, as the reference set's full config does
for `git.diff_view`.

**Settings** (the manual's configuration chapter lists them with the rest): `[git] base`, `[git] bases` (default
`["main"]`, each branch's own base guessed among them, GIT-D10), `[git] diff = "blocks" | "source"` (a note's diff,
default `blocks`), `[git] diff_layout = "auto" | "unified" | "split"` (a code file's, default `auto`), `[git]
worktrees` (default `"{parent}/{repo}-{branch}"`, `worktreeFolder`: `{parent}` the folder holding the main checkout,
`{repo}` its folder's name, `{branch}` the branch's made safe for a folder's — `/`, `\`, `:` and the like a `-`, no dot
or dash at its ends, `branch` when nothing's left — `~` home, a relative path from `{parent}`; GIT-D13), `[git] signs`
and `signs_at`. `git.worktrees` is your own config's alone (`USER_ONLY`: it says where slipbox makes folders, outside
the vault). `[keys.git]`, the git panel's keymap, is a key table as `[keys.explorer]` is.

## Which-key panels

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
  READ stays in READ, SELECT's paste is in EDIT. A paste while a panel is open: SELECT pastes over its selection, then
  leaves; FIND and CONTENT ignore it, with the panel's line (PNL-D18).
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
  open (`App.view`, `src/tui/app/runtime/app.ts`), whatever has focus.
- **Editing entries refuse a read-only, deleted or non-UTF-8 file first** (PNL-D7), with the reason, in every panel,
  before any box or prompt opens. Note edits refuse them (`applyNoteEdits`, by `cannotEdit`), and so do the language
  server's ([lsp.md](lsp.md)).
- **The mode shows** (PNL-D3): the popup's border takes the panel's colour, and the chip names the panel. The roles are
  `panel_find`, `panel_select` and `panel_content` (PNL-D23), each with a fallback in a 16-colour theme.
- **Inside lists and prompts** no panel opens: their keys stay theirs. A list keeps `ctrl+k` as "previous item"
  (`Overlays.key`, `src/tui/shell/overlays/overlays.ts`); a prompt deletes to the line's end with it, as shells do,
  beside the `ctrl+w` and `ctrl+u` it already takes; the explorer's, outline's and problems' filters keep moving up a
  row with it. In the find box, `ctrl+l` puts a cursor on every match and closes the box (§ `ctrl+l`).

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
an entry breaking the letter rule is said and left out. The rules are tested on a small test panel too, which `f9` opens
only while `SLIPBOX_TEST_PANEL` is set (the terminal check's way in, no user's). Another panel's chord switches from
inside one.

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
  first non-blank character, then to the line's very start (§ The cursor).
- **Find in all files:** the command once called "Find in every note" searches every note and every file the explorer
  lists (`find.vault` in `src/tui/actions/documents/actions-find.ts`, by `explorer.shownFiles()`), so its title is "Find
  in all files". Replace in every note reaches the same files (`src/core/workspace/mutations/replace-files.ts`), so
  it's "Replace in all files" (PNL-D28).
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
- **Replace's matches:** after the replace row closes, the search is kept (`Overlays.key`,
  `src/tui/shell/overlays/overlays.ts`), so `ctrl+f n` and `f3` step through them. With the row open, it steps with
  `down` / `ctrl+n` and `up` / `ctrl+p`, `enter` replaces one, `alt+enter` all
  (`FindControls.replaceFieldKey`, `src/tui/documents/search/controls.ts`).
- **Reading** (`ctrl+f space`) is reading with one hand on plain keys, the job of READ's vim keys, in both views. Its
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
- **Both views.** SELECT is how you select in RENDER too; its copies give the text as you see it. In RENDER,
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
- **Left out:** indent, outdent and comment keep their keys. Copying as Markdown (`y m`) isn't in slipbox yet.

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
  From the lens it goes to SOURCE · EDIT (KEY-D21).
- **`r`** is `f2`'s command as it is: the symbol under the cursor wherever the language server finds it, and in a note
  its heading (`lsp.rename` in `src/tui/actions/documents/actions-lsp.ts`, which hands a note to `heading.rename`).
  "Rename the heading" stays in the palette and the command line. `r` over a link renames the section's heading, not the
  linked note. With unsaved changes it saves, then shows the preview.
- **`f`** is a new command: it folds or unfolds the cell, the HTML details, the code view's run of imports, a diff's
  unchanged lines or, once built, the section the cursor is in, the innermost when they nest, and says "nothing to fold
  here" otherwise. "In" goes by source lines, a body included. When the body the cursor is on folds away, the cursor
  moves to the header, as it does for cells (`Code.cellAction`'s fold, `src/tui/documents/views/code.ts`); in the lens
  it stays, and a diff's lines only open (PNL-D33). Folding the cells that didn't change acts on the whole note, so it
  stays in `c`.
- **`h`** finds a link from the text in the editing views too, as following a link does.
- **Views:** in SOURCE view, `f`, `c` and `v` switch to RENDER first, as SELECT's `m` switches to SOURCE view, where the
  file has one: on a file with no rendered view (CSS, plain text) `f` asks for no switch and says `nothing to fold
  here`, as `c` asks none of a file with no cells (`foldHere`); in the lens they act on what the lens holds, whose
  layout has its cells and details.
- **Pictures:** every `v` entry acts on the picture whose rows hold the cursor.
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

### READ's keys

READ keeps, in both views: `i`, `a`, `o` and `shift+o` into EDIT (PNL-D12); `enter` following the link under the cursor,
in RENDER · READ and SOURCE · READ (PNL-D20); `escape`; the three panels' chords; typing's keys that don't edit
(KEY-D6); the function keys and `ctrl` keys that stay beside the panels (PNL-D2); `space`, for the app's keys that wait
for their panels (below); `?`. Each of vim's other keys went, its work in a which-key panel or a direct key (PNL-D12;
the table, key by key, is workstreams/archive/key-panels/design.md § READ's keys).

`u`, `shift+u`, `g t` and `g shift+t` go because a direct key does each one's work (PNL-D12); `ctrl+d` and `ctrl+u`
because KEY kept them in READ for its phase alone (KEY-D6). `q` goes as they do (PNL-D20), in a floating window
too: it closes on `esc`, and the scratch, which `esc` never closes, on `ctrl+w q` (PNL-D34). The commands only those
keys ran go with them, and a binding naming one says what does its work now; a user's own binding of a removed key is
theirs, and read (PNL-D34). `:` stays until running a command has a place of its own, as `?` stays; `tab` doesn't step
through links again, `ctrl+f g k` does (PNL-D20).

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

## Modes and dispatch

A window is in READ or EDIT, in either view (KEY-D17); the floating editors, the scratch and the properties editor, open
in EDIT, typed into as they open (KEY-D25). Keys reach layers, each owning some of them (D99, D105); the layers are how
a key reaches what owns it:

| Layer | Owns keys | Examples |
| --- | --- | --- |
| overlay | every key | switcher, palette, pickers, prompts, the conflict prompt |
| panel | its tree's keys at its level and above, digits, its entries' direct keys, undo, redo, `escape` | FIND |
| filter | typed text, and moving through the matches | `/` in the explorer or the history |
| typing | text, and typing's own keys; any other key goes on (KEY-D7) | EDIT: the lens, SOURCE · EDIT |
| a character | the next key, as a character | a surrounding mark, while typing or in SELECT (KEY-D10, PNL-D18) |
| resize | its own keys; any other key leaves it, then runs | `space w r`, then `h j k l` |
| pending | the next key of a sequence | `space g …`, `ctrl+w …`, `ctrl+t …` |
| pane | keys of the focused side pane | explorer, history, git panel, outline |
| floating | a peek's, a review's, the merge screen's, a diff's own keys | `o`, `y`, `t`, `tab` |
| normal | everything else | cursor, links, tabs |

Every binding names a registry command (D11), and config remaps all of them. Editing keys do nothing in READ, in either
view; the keys that start typing are READ's (KEY-D3, KEY-D19). `[keys.source]` is no longer read, a file setting it told
so: its keys are typing's own or the normal keymap's; nor is `[keys.visual]`, Visual mode gone (PNL-D12). The
conventions that settle collisions between keys (D99, D106, D128) are the user's to read:
[keys.md](../../docs/manual/keys.md) § Conventions.

**Dispatch order:** a paste first, then an overlay (a list or prompt opened from a which-key panel sits above it), then
a pane's filter while typing in it, then a `cmd` key with nothing of its own taken as its `ctrl` twin (§ Editing), then
a key awaited as a character, a panel open or not (while typing, a surrounding mark, or the mark SELECT's `t b` asks
for: `escape` cancels it, and another key that isn't a character cancels it and goes on; PNL-D18), then jump labels
while they show (EG-D3; run from the palette while typing, or from a panel's entry, a label isn't text), then — with a
panel open — the panel: its tree at the level you're in, then each level above, a digit as a count, an entry's direct
key, `ctrl+z` / `ctrl+y`, `escape`; any other key flashes the panel's line and does nothing. Then — with no sequence
pending — typing's keys (the completion popup's and a snippet's first), a key typing doesn't own going on to the layers
below; then resize mode's keys (any other key leaves resize mode and runs as usual), then a pending sequence (where
`esc` cancels and `backspace` goes up a level; so `ctrl+w h` while typing reaches the window keys, not the text), then
the focused pane's keymap (explorer, git panel or outline) — else, in a peek, a review, the merge screen or a diff
window, its own keys (`DEFAULT_PEEK_KEYS`, `DEFAULT_REVIEW_KEYS`, `DEFAULT_MERGE_KEYS`, `DEFAULT_DIFF_KEYS`) —, then the
normal keymap, where the three chords open their panels from READ and EDIT alike. A paste while a panel is open goes to
SELECT, which pastes over its selection and leaves; FIND and CONTENT ignore it (PNL-D18). A key typing doesn't own is
one with `ctrl`, `alt` or `cmd` that typing's keys don't name, or a function key; printable characters, `space`,
`enter`, `tab`, `backspace`, `delete`, `escape` and the moves are typing's. Only keymaps at or above the one holding a
binding can make a key a prefix. When a key is both a binding and a prefix, slipbox waits `input.which_key_delay_ms` for
the next key, then runs the binding.

## Known limits

- **A change of width re-wraps a whole note** (plan `15.1`): dragging a border, resize mode,
  toggling a pane, zen, wrap or line numbers, a terminal resize — about 4 ms for a thousand-line
  note and 70 ms for twenty thousand. A buffer keeps its last six widths, so going back and forth
  is cached. Edits, reloads and leaving the lens reuse what didn't change (the parse by chunk, the
  render by block, SOURCE view by line: [how-it-works.md](how-it-works.md) § Performance, measured, "Big notes";
  D120).
- **A big note's first open reads for a moment** (plan `15.1`; D120): with 128 KB or more to parse, it parses on other
  threads — the window says `reading big.md — 20,000 lines…` for about a third of a second at twenty thousand
  lines, keys wait for it, a click is dropped — then the note is drawn where it was left.
- **A save on a slow disk holds the screen for its write** (SD-D7): a note's save, a file operation, the scratch and
  slipbox's own state are written on the main thread, where their order against the watcher and quitting is kept. So
  are the reads that go with them: a save's check that the file is as read and git's lock looked for before an
  autosave (`Git.indexLocked`), a file operation's guards and a rename's reads of the files it rewrites, the stamp a
  write with none tells the watcher (the scratch's, `noteOwnWrite`), and the reads that merge slipbox's own state with
  another slipbox's (the positions, the workspace, the machine's lists as a vault is recorded, `recordLocation`).
- **The parse cache is read on the main thread** (SD-D12): it's in the cache folder, local by default, and goes with
  the parse, which stays.
- **The search index is opened on the main thread** (SD-T9): a vault gone into opens its own (`search.db`) and keeps
  it current with SQLite's calls, which wait; it's in the cache folder, local by default. Catching up after a build, it
  reads each new or changed note's text here in 12 ms slices (`IndexJob.step`), and a change the graph hears of is
  indexed here at once (`tui/workspace/search/search.ts`).
- **The upgrade check reads on the main thread** (SD-D1's note): every ten seconds, a `readlink` in slipbox's data
  folder, where its versions are; never the vault's disk.
- **A disk that never answers keeps a thread** (§ A slow disk, "Deadlines"): on a hard NFS mount a read can wait in the
  kernel for good, and ending its worker can't end it. The request is given up on and a thread started afresh; the old
  one stays until the disk answers, at most one a minute while it's gone.
- **The rest a slow disk still holds the screen for** (§ A slow disk; gathered from SD-T1–SD-T11's tasks as the
  workstream closed). Kept, beside the writes: what the start reads before the screen is up (SD-D9: your config, the
  path named, `--base`, the machine's list; in home, the workspace and whether each of its tabs' notes is there,
  `Vaults.tabFolders`); registering a folder's watch (`fs.watch`), where its events come in, which on a mount that hangs
  can hang with it; another vault's graph, built and parsed here for a peek or the reach (`parseHere`), and a file
  reached (`reachFile`); a theme's file looked for in your config's `themes` folder; an SVG's rasterised PNG looked for
  in the cache folder; the CLI's every read. Not moved, each a small read a key or a draw makes as it's needed:
  - a note not parsed yet that a key asks of alone: a heading link followed (`landingLine`), a hover's text, a note's
    links listed, a link written in the folder's convention (`Linking`), a note typed into before it's parsed;
  - a build's answer taken: whether each path changed meanwhile is there (`takeAgain`), git's renames
    (`catchUpWithGit`) and the branch it reads (`branchNow`);
  - whether a tab's file, or one a switch opens or offers a peek at, is there (`tui/workspace/vaults/vaults.ts`);
  - a link a key follows, resolved through the seam at once: its file statted and, on macOS, the folders on its way
    listed for its name's case (`onDisk`), and for a pointer what's at its folder's copy's place (`copyAt`); a link's
    way checked for `t` in a peek (`peekKeep`) and for a claim through a link (`claimThroughLink`); a file read for its
    diff from the git panel (`readForDiff`);
  - what's at a named folder's copies' places (`copyHere`, a few small files each) for `:folders-default` and the
    vault's Info, and for the question asked once a second copy comes (`askDefaultCopy`), only while it's to be asked;
  - the explorer's words for a busy folder selected (`Marks.leftOutWords` → `busyWhy`: a folder's note looked for), and
    its breadcrumb's `isVaultRoot`, kept per folder;
  - what drawing still asks as it's drawn, measured in SD-T11's log at about 340 reads over the demo vault's and the
    reference set's 167 notes, from 4,120: git's checkout looked for and read, for a hosting link and a peek
    (`core/workspace/git/git.ts`); a folder's `.gitignore`, for what the explorer leaves out (`gitignoreFor`); a vault's
    identity and remote and the named folders, for a pointer's name (`core/workspace/vaults/folders.ts`); the status
    line's words on a link's row (`Following.describe`); another note's text, for a block's line (`overlayText`). Git's
    operation under way (`operationOf`), counted there too, is the TUI's look's to keep, and the machine's list
    (`recordLocation`) is a write's, above.

## Parity with the CLI

Every command is declared in `core/application/commands/areas/*.ts` with the CLI invocation that reaches the same state
change, or
marked as an interaction: cursor, scrolling, selection, focus, panes, overlays (D11, D14). Editing keys are interactions
too: the state they change, a note's text, is reached from the CLI by `write`, `replace` and `task` (D14, D18). Git in
the editor is marked so too, though it changes state: it is the TUI's alone (§ Git; D156). Tests fail when a command is
implemented without a spec or specified without an implementation. See [cli.md](../../docs/manual/cli.md).

## Asynchronous git reads

History, blame, commit messages and old-version reads use `core/workspace/git/history/gitlog.ts`'s asynchronous forms
and
`core/workspace/git/branches/gitops.ts`'s bounded `gitReadLater`. Capability discovery is asynchronous too. Each command
allows fifteen
seconds and 64 MiB of output; cancellation or a limit returns no result and closes owned pipes/processes. Unix
cleanup includes the owned process group. Existing trust guards, literal path arguments and noninteractive sync
APIs remain. Merge stages are read in parallel; explicit branch diffs select their base asynchronously.

`tui/workspace/git/gitquery.ts` owns the current foreground request. A newer request, Escape, leaving the vault, opening
another tab or quitting cancels it. Completion checks the repository, document version and disk identity, view and HEAD
commit; staged/index reads also check the index's identity and timestamps. Results are fetched afresh, so no stale
history/blob cache is introduced. Existing content remains while a loading message is shown. The key that starts a read
waits for it, as any key waits for what it does: a list's selection, source control's and the branches' rows, a link to
another branch's file, and `esc` back to the list a diff came from all return their reads to the key, so the keys typed
after it act on what it opened. Completion requests a repaint. The base a diff is taken against is the branch's own; on
a detached HEAD, `[git] base` or main/master, and one not there is named. These reads do not change the separate
policies for git mutations.

Opening defaults (VB-D2): `render.notes`, `render.code` and `render.data` are true by default. False opens SOURCE;
RENDER and its lens remain available where supported. Legacy code `"document"`/`"source"` reads as true/false, and
`editor.edit_in = "live"` reads as `"lens"`.

## A slow disk

What the TUI reads of the vault open's disk, and of its own state, cache and config folders, it reads off the screen's
thread, so a disk that answers slowly — a network share, a drive asleep, a FUSE mount — never stops the keys or the
screen (SD-D1). T12 moved the walks it makes by itself and the listings of folders outside the vault
([roots.md](roots.md) § The index; § Side panes); this section is the rest. Writes stay on the screen's thread
(below), and what a slow disk still holds the screen for is in § Known limits.

**The disk threads** (SD-D2; `DiskThreads` in `core/workspace/walk/walk-thread.ts`, served by `list-worker.ts`, what
they answer in `disk-jobs.ts`): two, light — no index, no parser — each started on its first request. A request goes to
the first thread free, in the order asked, so never behind one that doesn't answer while the other is free; a walk
takes a thread only while the other is left for the rest, and until then waits, the requests asked after it going past
it and a second walk waiting behind it. Once it has waited a look's deadline it's passed no more: it takes the next
thread free, unless the other is walking; so does a key's build's walk from the start, every key waiting for it
(SD-T8). A background request (the watcher's looks) takes a thread only while no other background request holds one,
the rest going past it meanwhile. They answer, the same code as the thread that asks would run, through the seam
below, with what that thread knows and they can't see for themselves (`walkContext`); a path's own error is its answer,
and a request fails only when its thread does:

- `list`: a folder listed (`listFolder`, as the explorer's listings have it); for a folder of the vault open, each
  entry with the walk's filter's verdict on it (`exclusion`), made there;
- `stat`: a batch of paths, each one's kind, mtime, ctime and size, or its error's code; its links followed, or a
  link's own (`lstat`);
- `read`: a file's text, decoded as `readText` decodes it (its BOM, line endings, invalid UTF-8), with the stamp of the
  file it opened (`readTextStamped`), so a save renamed over it meanwhile is neither's; refused, as `readRegular`
  refuses, when it isn't a regular file;
- `access`: whether a folder can be listed and gone into, in `folderUnreadable`'s words;
- `walk`: the vault open's walk for a build (`walkVault`; `listDirectory` in Elsewhere; home's walk kept brought up to
  now, `homeWalk`), with its index's text and stamp.

And, for the features below, their own: `look`, a look's jobs and its stats (`look-jobs.ts`: git's state, a way checked
for a link not followed, a note's text, the answers kept for links); `open` and `gitRead`, a key's own read
(`key-jobs.ts`); `own`, slipbox's own folders (`own-jobs.ts`); `draw`, what drawing asks (`draw-jobs.ts`). None of them
loads a parser, so the threads stay light.

Every read goes through one seam (`core/foundation/platform/disk.ts`): a folder's listing, a path's `stat` and
`lstat` (its real path, whether anything is there, whether you may use it: `folderUnreadable`'s), a file's bytes. The
CLI reads through it too, on its own thread. It keeps two listings apart (SD-T1). The walk's (`readFolder`: a walk, a
disk thread's `list` — the explorer's own tree's too — the filter) takes the slow disk stood in for on every thread,
the screen's too, as since T12, so a walk or a listing put back on the screen's thread is slowed there and the checks
see it. The rest (`entries`: the watcher's listings; and every stat and read) takes it on every thread but the
screen's, where what stays (below) and a test's App read at once; a test's hold reaches the threads it asks, the
screen's too, so a held test of a feature whose read is put back on the screen's thread holds its key past the hold's
deadline (`gaveUp`) and fails.

**Nobody asked, nothing waits** (SD-D3). A read on a timer or in the background never holds a key: what the screen's
thread last knew stays, and is shown, until the answer comes — the watcher's stamps, the graph (links, backlinks,
search), the explorer's rows, an open note's text. Where you'd act on what isn't read yet, it says so: a build's row
among the background tasks (`reading the vault…`, beside `Indexing`), `listing…` under a folder not listed yet,
`⚠ disk not answering` on the status line while the watcher's look, or the TUI's look each second, doesn't answer.

**A key's own read** (SD-D4). Opening a note — as a tab, by a link, from a list, at the start — zooming into or
unfolding a folder, `:e!` and a reload by hand (`ctrl+f p shift+r`) read on a disk thread. The key waits, and the keys
after it wait their turn (`Input.handleKey`), as for a big note's parse (§ Known limits); the screen draws, `reading
<note>…` in the window the note will be in. `esc` is taken at once, out of turn: it gives the read up and leaves you
where you were. Past its deadline the read is said (`<note> didn't answer: not opened`), nothing opened. The keys typed
meanwhile are dropped when the read is given up, fails or opens nothing. A list's preview and a peek read without
holding the keys, `reading…` in the preview or the peek until it comes; a newer selection, or another peek, drops its
answer, the read itself withdrawn while it waits for a thread, else left to finish, its thread not started afresh;
they're read in the background, on one thread at most. A step back or forward in a peek stays where it is until the
place is read; a place gone since is said and let go of. A click while a read waits is dropped, as during a big note's
parse. When the session's tabs are brought back, the tab shown is read first — a vault gone into with a file named, the
tab with it — the keys waiting for it alone; then the rest in order, one at a time, in the background, on one thread at
most. None of them readable, the vault's own note opens, as when none was kept. A key that needs notes not parsed yet —
a rename's or a move's plan, the tags, the problems, the link forms, a backlinks list — waits for their texts the same
way (`reading notes…`), and nothing is planned from notes not read. The open's check of the way for a link not followed
is made with its read, a preview's and a peek's with theirs (`answerOpen`, `key-jobs.ts`): a link of the vault's that
keeps an open or a peek asks its question then, as opening it here would, and the file is read again once answered; a
note open already has its way checked again before a key shows it, since a link followed may lead elsewhere now; a
preview says it isn't followed. What a key does once its note is open — its line found, a new note typed into — waits
for it. git's keys ask their stats (git's index, `HEAD`, the note's) and whether a file is there before opening it the
same way; the stats are asked again once, in the background, when all a git read reads is in, before it's shown.

**Every answer checked** (SD-D5). A request carries what it was read for, and its answer is taken only while that
holds: the watcher's `sync`s, the graph's `builds` and the vault open, a buffer's version and stamp, the tree's
settings, the view. Otherwise it's dropped, or asked again at once when only the settings moved. A build's answer
taken, what changed in the graph while it was out (the watcher's, slipbox's own writes, a file reached) is applied
again over it, as home's refresh does. A stamp is compared with what's known when it comes: an own write recorded
meanwhile (`noteOwnWrite`) decides.

**Deadlines** (SD-D6). A deadline is set by what asked, not by the request's kind: whatever a look asks (a `stat` or a
`list`), a key's read and a folder's check have a minute; the explorer's listings ten (T12's), a walk ten;
`SLIPBOX_SLOW_DISK`'s third part shortens them all. Each counts from when a thread is handed the request; a walk's from
when it was asked, its wait for a thread included, so it's answered or failed, never left waiting. A request past its
deadline is failed and its thread started afresh for the rest; it's never read on the screen's thread instead. The
watcher's look, or the TUI's, given up on says `⚠ disk not answering` once and is asked again a minute later; a key's
read is said; a build says `reading the vault gave up: a folder didn't answer in time` and the graph stays as it was.
A look's batch — one `stat` of every path it stats and a `list` of each folder it lists, asked together — is answered
once all have; once one gives up, it's failed: what of it still waits for a thread is withdrawn, never sent, and what
of it was sent is given up, its thread started afresh. A disk thread with nothing asked of it for a minute is let go
of, and started again on the next request: a request takes the first thread free, so while a vault is watched only
the second is let go of.

**What's read where:**

- **The watcher's look** (SD-D8, SD-T3; § Bun's watcher, and what covers its gaps). The watcher keeps its state and
  logic here, and its `fs.watch` registrations, whose events come here. Each tick asks its stats a hundred a request
  (`SLICE`), each taken as it answers — the watched folders' stamps, each with its `.gitignore`'s, and the notes
  followed into folders left to home's walk — and last, in a request of their own, a `list` of each polled folder, so
  one that doesn't answer (a network mount, most often) costs only its listing, asked again at the next tick; and every
  15th tick the sweep's stats of the known notes, a hundred a request, each asked when the last answers; a sweep still
  under way at the next 15th tick goes on, and none other starts. A tick whose answer hasn't come asks nothing new. A
  folder whose mtime moved is listed again there; the settle by stat (`flush`) asks its stats there too, a hundred a
  request, each settled as it answers, and where a note that went has gone (`movedTo`); the batch goes to the feed when
  they answer, events meanwhile waiting for the next. Each entry a listing finds is judged there with it, by the walk's
  filter (`exclusion`) and a link's verdict (`symlinkVerdict`), as the explorer's are
  (`core/workspace/graph/watch/judging.ts`), the filter made once on each thread and made again once the watcher's
  moves on (`WalkFilter.epoch`: a `.gitignore` seen changed, the mount table read again). A folder registered asks its
  stamps there — its own and its `.gitignore`'s, with the next look, a hundred a request — compared, when they come,
  with the walk's that found it (`Graph.dirStamps`); one that came is listed there a folder at a time, nearest first,
  each stamped as it's listed and watched as it answers. A look given up on keeps what answered before: what it settled
  is said, what it didn't, and the folders it hadn't listed, are pending again; a tick's folder gone or `.gitignore`
  changed stays seen, the folders not stamped yet are stamped by the next look, and the next tick starts after the
  slice given up on and goes round to it, no slice across the end, so one that never answers keeps none behind it from
  being looked at. The watcher's logic is written as looks (`watch/reads.ts`), each yielding the batch it needs: one
  out at a time, a flush asked meanwhile made once it answers — or, a look in slices (a tick's, the stamps'), between
  two of its slices — the sweep a chain of its own that asks nothing while the looks are paused; the warning cleared
  only by an answer to a look asked after the pause. Its requests are the disk threads' background ones, one at a
  time, so a key's read finds the other thread (SD-D2's note of 2026-11-10). A test's watcher answers each at once, on
  the thread that asks, with the same code.
- **The TUI's look each second** (SD-T4; § External changes). One batch a second, never two out, asked as one request,
  so a look holds one disk thread — a background one, as the watcher's are, with its second batch, the feed's question
  and git's lock, so the two looks never hold both threads: git's state where the vault is, read whole there as the
  screen's thread read it — the checkout, `HEAD` and its commit, its `index.lock`, its rebase folders and what an
  operation under way leaves there; each open file of the vault's way checked there for a link not followed, the file
  statted only when there's none; then a `stat` of the open files no watcher sees, of your config's and the vault's
  `.slipbox/config.toml`, of the CLI's activity file (which the background index statted every quarter second) and of
  Obsidian's or zk's settings — their folder by whether it's there (Obsidian rewrites what's in `.obsidian/` while it
  runs), their settings file by its mtime. Your config and the vault's are read and parsed there when their stamps
  moved, and Obsidian's or zk's settings with them, a second batch. What comes back is taken against what's there then
  (SD-D5): nothing for a vault left, a file's stamp only for a buffer still open and as it was, a way only while the
  answers to links are as they were, git's state only when no question of it asked later has been answered first — so
  `HEAD` never moves back, and an operation a key read at once isn't drawn over. A batch the watcher brings asks git's
  state there before it's applied (D153), one question out at a time; while git holds its lock, the lock alone is
  asked every 100 ms, one stat out at a time. What the top bar and the git panel draw of git — the branch, the
  operation under way — and the tool's settings the links' convention says are what this look last found (SD-D13),
  never read as they're drawn; a key that acts on the operation reads it at once. A key that ran git (a checkout, a
  pull, a merge, a rebase's step) asks a look and goes on once it has answered and a switch is done, as on the
  screen's thread. Given up on, a minute on, it's said once in Messages, the status line says `⚠ disk not answering`
  as for the watcher's until a look answers, and nothing is asked for a minute (SD-D6): no look, nor the feed's
  question (its batches applied as git was last seen); a look wanted meanwhile is asked once the minute is over.
  Before a look has answered, and while it's given up on, the activity file's stamp isn't known, and the background
  index waits (20.9). A test's App looks on the screen's thread, at once, as before.
- **A note's text** (SD-T6, SD-D16). The look jobs carry it (`notes`: a note's stat and text from one open,
  `walk.max_file_size` at most, as the walk takes it; `texts`: a note's text), in a background request with a look's
  minute, read by `core/workspace/walk/io/notes.ts`, which holds no parser. The watcher's batch (`VaultFeed`): its
  changed notes and the open files it names read in one request before it's applied (`Texts`,
  `tui/app/runtime/texts.ts`), the graph parsing each from the text given (`extractRead`); one batch's out at a time,
  those received meanwhile applied after it, a note changed in the graph meanwhile (a save of slipbox's own) left as
  it is, and an answer for a vault left dropped. An open file is checked against what it holds (`asRead`) and reloaded
  from what was read, unless it was saved, read again or opened since (its stamp moved): then what was read is older.
  Given up on, the batch is said once (`⚠ disk not answering` until one answers), held, and read again a minute later,
  never here. An open file the look each second found changed, and the graph doesn't know, is read there before it's
  reloaded. The background parse (`parseInSlices`) asks the next slice's texts — up to 50 notes of one folder, so a
  slow folder holds no other's in its request — while what's given is parsed: one slice out, two slices' texts at
  most; `Graph.parseSome` parses only the notes whose texts were given (`NoteTexts`, `core/workspace/graph/texts.ts`).
  A big note's text is read there before and after its parse on the parse threads. A slice given up on is said and put
  aside a minute. What's drawn (`drawApp`), a completion and the Problems and Info panels ask of the notes
  `partially`: a note not parsed yet is its stub, every note's list is of those parsed so far, a heading link into one
  isn't checked yet, and the Problems tab's `All (n…)`, the Info panel's backlinks and convention are marked `…` until
  the parse is done. A key that needs every note — a rename's or a relink's preview (`Renaming.preview`), the tags'
  lists, the backlinks list — waits for the parse to have them all (`KeyReads.notes`): the keys after it wait,
  `reading notes…` on the status line, `esc` gives it up; a slice given up on meanwhile is said. Anything else that
  asks of a note not parsed yet reads it here, as before (§ Known limits).
- **The explorer's own tree** (SD-T7; § Side panes). The vault's own folders the tree shows — the view's, and each
  unfolded under it — are listed as the folders outside it are (`Listings`: kept, read again once a second old as the
  tree is built — one the watcher saw change, once a second old, the tree built again then for it (`Listings.changed`)
  — and however old, the tree built again for it, once a vault one shows unmarked has its index said
  written, its row's mark the listing's — `onIndexWritten`, said by a write on the screen's thread and where a peek's or
  the background index's thread's is recorded; `Listings.indexed` drops a read under way then, a first one too; drawn
  only when the listing's digest changed), with the walk's filter
  (`list`'s `own`: its settings and its epoch, the filter made once on each thread, as the watcher's judging is): each
  entry with the walk's verdict on it (`exclusion`: a busy folder's note looked for, the `.gitignore`s read, a nested
  vault's marker, all there) and a note the walk didn't give over `walk.max_file_size` said (the notes it gave there
  named to the thread, `own.walked`, never statted). Another disk mounted at an entry is never looked at: its verdict is
  its name's, `walk.exclude`'s and the `.gitignore`s' holding it (`mountExclusion`). `fromDisk` builds what the walk
  didn't give from those listings, nothing read on the screen's thread; under a folder whose listing hasn't come, or
  gave no answer, its unfolded folders are listed for their rows' marks alone, since which of them is a link the walk
  followed is that listing's to say. Every row a listing gave carries what it read (`TreeRow.listed`) — where a link
  leads, a nested vault's own name, its branch and whether its index is in the cache folder — and its marks are the
  listing's (`Marks.listedFacts`; home's own row above the view, no vault's by a marker, has its index and branch read
  here, as the vault open's row always had); a row of the vault's own tree whose folder's listing hasn't come is drawn
  as the walk gave it, by its folder's name for a nested vault, unmarked, and nothing is read for it. A folder not
  listed yet keeps the walk's rows, `listing…` first under it after a moment; one whose thread gave no answer says so
  there (`can't read: no answer in time`), read again a minute later. Whether a path is left out (`Paths.leftOut`: a
  row's path, `rowPath`, and the tree's top, `leftOutAt`) is the verdict of the listing of the folder holding each
  folder on its way; while that listing is read, by the name alone (git's and slipbox's own folders, a hidden name,
  `walk.exclude`, a folders-only pattern only for a path the walk doesn't know as a file), else not known yet. A folder
  kept unfolded, or a row to select, stored by its path while its verdict wasn't known is moved to its row's path once
  the listing says (`Paths.rekey`, as the tree is built), and back if that changes. The view and the trail are statted
  there as the tree is built — they and the folders above them, one request out at a time — and the view gives way when
  the answer says its folder is gone, only while the view and the trail are those it asked about. A zoom (`z`, `-`, the
  breadcrumb, `shift+h` out of a hidden folder), `l` on a folder whose listing hasn't come and the start's folder ask
  `access` as a key's own read (`KeyReads.folder`): `can't read …` said as before, once it answers, and what the key
  does after the zoom done only then; the start's once what it opens is in (SD-T10). A file operation of slipbox's
  lists the folders it changed again as a key's own read too (`Explorer.afterOp`, `Listings.relist`), what it selects
  selected once a listing of each is taken, by whichever read takes it: no key after it acts on a row listed from
  before it. One `Listings` keeps both sides' folders, 256 at most; a folder listed on both (a nested vault's, unfolded,
  a path in it asked) is kept once for each.
- **The vault built again** (SD-T8; `Builds`, `tui/app/runtime/builds.ts`). A reindex, the watcher's rescan, a setting
  of the walk changed, a vault gone into, a branch's tabs and the folders asked for in home read the walk and the index
  on a disk thread (`walk`, a walk's ten minutes to answer); the graph stays as it was meanwhile, `reading the vault…`
  among the background tasks, where it can be stopped. A build the TUI's graph asks of itself without a walk given —
  the rescan's, the folders asked for, a file operation's — goes there through `Graph.rebuilder`; the CLI has none,
  and builds as before. The index crosses as its text, parsed here as it is now, with the hashes of the new notes a
  move could be (a vanished note's size) read beside it, so the moves are found without a read here; home's refresh
  after its walk takes its index from the walk's thread the same way. An answer is taken only while the vault open
  and its graph are the ones it was asked under. When something else has built that graph since (`Graph.builds`:
  home's refresh), it's read once more, then taken whatever was built meanwhile, so a busy vault never keeps it out;
  a graph made anew is never read again for it. What the graph took in meanwhile — the watcher's changes, slipbox's
  own saves, a file reached — is taken in again over it, as home's refresh does (`since`). Asked again while one is
  out, it's asked once more when that answers, every ask meanwhile as one; a setting of the walk, which makes the
  graph anew, takes the place of the one out, and what a build of the graph as it was follows (`Watch.rebuilt`) still
  follows when one was asked of it too. Given up on (SD-D6): `reading the vault gave up: …; it's read again in a
  minute`, the graph as it was, and asked again a minute later, while the vault and its graph are the same, with all
  it was asked, what waited for it too, as one build — and, for a graph never built, what's asked to follow it in that
  minute: a vault gone into whose session answers then opens its own note once it's read. An answer that can't be taken,
  a step of building from it failing, is said (`reading the vault failed: …; :reindex tries again`), every key let go. A
  vault gone into has a graph never built until its first answer: the keys wait for it as for a key's build, whether a
  note was named, the tabs brought back or neither, `reading the vault…` in the status line, `esc` not letting them go,
  and the background tasks can't stop it — they'd act on an empty graph, a rename rewriting none of the links to what it
  moves. Its note opens once it's built. A key's build's walk takes a disk thread at once, as a key's read does, not
  waiting for the other to be free: the thread SD-D2 keeps free is the keys', and every key is waiting on this walk —
  going into a vault, slipbox's own folders on a slow disk (SD-T9) would otherwise hold it, and the keys, behind them.
  After a rename or a folder operation (SD-D11), the build is read there
  too, but the keys after it wait their turn, as after an open, `reading the vault…` in the status line, and `esc`
  doesn't give it up, nor can the background tasks: the write is made, and the graph must follow it. So does the
  vault walked again for a link followed or forgotten (VV-D6), its target answering as slipbox starts among them: the
  next key finds what's through it, or no longer does — a list of notes opened then, all of them. Measured at
  10,000 notes (an index of 10 MiB, a local disk): the walk and the index's text crossing hold the screen's thread
  3–6 ms, the graph built from them here 25–29 ms, 18 of it the index parsed; built here whole, as before, 54–62 ms.
  The index sent parsed would hold it 13–18 ms as it crosses, saving no more than the parse.
- **slipbox's own folders** (SD-T9). What's read of them at a vault gone into, as the Vaults window opens and as a
  link's completion asks is read there (`own`), what was read last used meanwhile. Going into a vault, its session and
  the vault's positions of before 21.8 are a key's read no key waits for: the keys go on in the vault gone into once its
  graph is first built (SD-T8), and its tabs open where they were left once it answers — not over a tab opened
  meanwhile, though the note the switch was for opens and is shown all the same, unless you opened it yourself
  meanwhile; the recents of the moment first, a UI override set meanwhile kept; its session isn't saved until then.
  The machine's positions are carried over from the vault left — moved along with a vault moved by hand, as the
  file's are — and your config is what the TUI's look last read by its stamp, neither read again. The Vaults window
  lists the vaults last read (`Vaults — reading the list…` the first time), then what the disk says, its filter and pick
  kept; a link's completion offers this vault's notes and the other vaults' last read, then theirs as read — in the
  background, one read out at a time, a list opened meanwhile taking its answer and then one more read, and built only
  for a list still open. The answers kept for links followed (`links.json`) are statted by the TUI's look and read there
  when they moved, a read older than an answer written here dropped; a write reads the file first and keeps what it
  wrote. Measured on a home answering in 100 ms an op (SD-T9's log), a vault gone into holds the screen about 5 s less,
  the Vaults window opened again not at all; what still holds it there is the writes with the reads that merge them
  (below) and the search index (§ Known limits), the vault's index being read with its walk (above).
- **The start** (SD-D9, SD-T10; SD-D15). The screen is taken first: `prepare` builds no graph, and the App asks the
  vault's first build of `Builds` as it starts (`Vaults.ask`), its walk and index read on a disk thread as SD-T8 reads
  a vault gone into's — home's with the folder opened and its tabs' (`homeWalk`). Your config, the path named, `--base`,
  the machine's list recorded and the session (for the folders of home its tabs are in) are read before, as they say
  what the screen is. What the start opens is a key's own read, made meanwhile (`openInitialWindows`): the note named,
  the session's tabs (a restart's, its window's), or, once the graph says which, the vault's own note — none, said. A
  note read before its graph is built waits for it: its window says `reading the vault…` (`Builds.awaited`), its place
  kept for the layout to come, and the keys after it wait (SD-T8's first build). `q`, `ctrl+c` and `ctrl+q` quit at
  once, out of turn, while the vault open's graph has never been built (`Builds.unbuilt`), a vault gone into's too;
  `esc` gives up the note's read, the window left empty, the vault read all the same. The explorer's view goes to the
  folder opened, and what's said when nothing opens is said, once what the start opens is in. While the session's tabs
  are coming back it isn't saved over (`Session.coming`): a quit before they came keeps them for the next start.
  Nothing acts on a graph of no notes: the search index isn't caught up with it (`Search.start`; it would let go of
  every note it holds), and home's walk asked again, the graph's errors and the offer to relink what a move broke
  follow the first build (`Builds.after`). A vault that doesn't answer in time: its note shown as its text if its own
  read answered (`awaited` no longer), its links drawn as resolved, the vault asked again a minute later and the note
  drawn again when it comes; its read given up too, both said, nothing opened. A restart is brought back the same way.
- **What's drawn** (SD-D13, SD-D17; SD-T11). A draw never reads the disk and never waits. What a layout asks of the
  disk — a link's path (a `/…` link's first folder, a nested vault's file, a file outside the vault), a name's case on
  a disk that folds it, the machine's named folders for a pointer or a hosting link and what's at a copy's place it
  would open (whether it's still that folder: [roots.md](roots.md) § Named folders, D279), an embedded note's text, a
  picture's file and an SVG's text — the scratch's places' files and the notes the Problems panel's vault lint names
  are answered from what's kept (`Drawn`, `tui/app/runtime/drawn.ts`): a path of the vault open from the walk, the
  rest from what a disk thread last answered. What isn't kept is asked of a disk thread in the background, one `draw`
  batch out at a time with a look's minute (`core/workspace/walk/draw-jobs.ts`), and the layouts — the tabs' and the
  peek's — are drawn again from their anchors (D98) when an answer changes what was drawn. Meanwhile a link is drawn as
  resolved — but one to a path the walk didn't give in a folder it listed, drawn broken as the walk says (a note not
  written yet) — a pointer as not found until the named folders come and its copy as recorded until its place answers,
  a picture's or an embedded note's place is said,
  a scratch place is said nothing of, and the vault's lint findings are shown unfiltered. A kept answer drawn two
  seconds after it was read is asked again, drawn as it was until the new one comes; one drawn sooner, once it's two
  seconds old, though nothing draws it then, so a file come where no watcher looks is drawn within two seconds of a
  draw; one of a file the watcher sees change, as it's next drawn. The named-folder list uses the same delayed refresh:
  a pointer's warning is redrawn when another process records its folder, without waiting for another key. Given up on,
  the batch is asked again a minute later
  (SD-D6). A link's questions go through one probe
  (`core/workspace/links/path-probe.ts`), the seam's at once unless the drawing answers for the layout it makes and a
  note's own problems it checks (`Drawn.during`): the CLI, a key's follow and the vault's problems read as before. The
  host's picture takes its file's mtime from the drawing and keeps it for the picture it draws; an SVG's rasterised
  PNG is looked for in the cache folder here. A test's App reads at once, here, unless it asks (`listOffThread`).

**What stays on the screen's thread** (SD-D7). A note's save (`App.writeBuffer`: its check that the file is as read,
its atomic write, its write through a link, D220, its stamp told to the watcher), a file operation with the checks its
guards make before writing, the scratch, an export and slipbox's own state are written here: their order against the
watcher's next look and against quitting is what keeps a note safe. So is what slipbox's own state reads to merge
with another slipbox's before it's written: the positions and the session saved, the machine's lists, the background
index's place. So does registering a folder's watch, and the CLI's every read. Another vault's graph, built for a peek
or the reach, is built here ([ideas.md](../ideas.md) § Roots and vaults). Parsing stays here, and with it the parse
cache (`parsed.db`). A test's App reads here, at once, unless it asks for the disk threads
(`AppOptions.listOffThread`, the TUI's, named for the explorer's listings it first covered: SD-D10).

## Vault-switch ownership (VB-D4, VB-T3–T5)

The switch resolves floating properties edits first, then asks Save all and go, Discard and go, or Stay — without
unsaved notes, Go, Peek or Stay (D270). Each choice runs its named vault.switch command. Save uses Saving.save through
App.writeBuffer and proceeds only if all saves succeed. The outgoing workspace is persisted; its geometry, completion,
snippet, buffers, views, search list and index, language timers and servers and background tasks are released before
restoration. Return history retains paths and positions only. A repeated-switch ownership test checks notes, parses and
indexes, including stale geometry.

The Vaults popup uses known roots independently of named pointer lookup. It sorts by recent use, includes unnamed
vaults and home-folder workspaces, and groups worktrees under their repository. Filtering keeps group context.

## Export from Info (#84)

For notes, Info ends with Export…; enter or a click runs note.export, as does x while Info has focus. The row shows
the note's last output path; y copies it. Successful single-note exports persist their path by note alongside the
existing last export directory. Code and data files have no Export row.


### Compact status and task lifetimes (VB-D1, VB-D3)

When space is short, the view shortens to `R` or `S`, then the mode to its first letter (`R`, `E`), before the file
name, the two segments told apart by their place and colours, and a panel's name to its first letter, `F`, `S` or `C`
(KEY-D24). Without a window the mode segment says `READ`. In zen the content starts below the permanent bar, reserving
its row. The outline button remains on the top bar if no header or right rail carries it. An upgrade remains after
dismissing its offer, but clears when skipped, installed or no longer newer. Cancelling an index warns that search and
backlinks may be incomplete and offers reindex as the retry.
