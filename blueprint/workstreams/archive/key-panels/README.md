---
status: consolidated
created: "2026-12-06"
---

# PNL: Which-key panels, and READ without vim keys

The second phase of slipbox's keys (KEY-D1). After KEY, each view, RENDER and SOURCE, has two modes, READ and EDIT; READ
still has the read view's vim keys, and everything else is a `ctrl` key, a function key or a `space` chord. This
workstream adds which-key panels: which-key popups that stay open as modes, each on its own `ctrl` chord, holding the
actions by what you want to do. Three are decided: `ctrl+f` for finding and going (FIND), `ctrl+l` for selecting, the
clipboard and several cursors (SELECT), and `ctrl+k` for operations on the content (CONTENT). With them in place, READ
loses its vim keys but `i`, `a`, `o` and `shift+o`, and the panels become both views' keys. Settled with the maintainer
on 2026-12-06, over the table of every action's keys that KEY started from and the grouping of those actions into
panels, the three panels' letters in a letter pass the same day (PNL-D1 to PNL-D16, and PNL-D17 on choosing a key, from
2026-12-02), and the design's open points answered the same day too (PNL-D18 to PNL-D23); the maintainer approved
building it on 2026-12-06.

**Built, and consolidated on 2026-12-09.** Every task is done: PNL-T1, how a panel behaves, PNL-T2, FIND, PNL-T3,
SELECT, PNL-T4, several cursors, PNL-T5, CONTENT, PNL-T6, READ without vim keys, with the maintainer's answers to its
open questions (PNL-D35), and PNL-T7, the docs and consolidation, done with KEY's last task. design.md's changes are in
the root (design/tui.md § Which-key panels, new, with READ's keys and the app's keys that wait for their panels; § Modes
and dispatch, § Overlays, § Screen layout, § The cursor, § Editing, § SOURCE view, § The lens, § History, § Files in the
explorer, § What's under the cursor; rendering.md, lsp.md, terms.md and how-it-works.md), and requirements.md's in the
root's requirements (Keys, Editing, Reading); the `space` chords and vim keys the rest of the design still named are the
panels' paths now. The roadmap's item is ticked and the folder archived. Its decisions stay here under their PNL IDs;
each root decision one of them changed has a dated note naming it (§ The decisions it reopens, in notes.md). The text
below is the workstream's as it was built: the root's design is what holds now.

- [requirements.md](requirements.md): its goals, what it builds on, its acceptance criteria, its changes to the root's
  requirements.
- [design.md](design.md): its changes to the root's design, applied at consolidation, the three panels' trees, and the
  keys after it.
- [decisions.md](decisions.md): PNL-D1 to PNL-D35.
- [notes.md](notes.md): how it came up, what was weighed and left, where it meets other work, and the decisions it
  reopens.
- [tasks/](tasks/README.md): the work, a task per file.

"Which-key panel" is this workstream's term for the panels, kept apart from the side panes the root's design already
calls panels: the git panel, the Problems panel (design.md § MODIFIED design/terms.md).

## Goal

Every action of a file's content reached from a few `ctrl` chords that show what comes next, in both views and both
modes, without vim's keys: a panel stays open while you work in it, names itself in the status chip, runs only its own
keys, and leaves on `escape`.

## Scope

In: the rules every panel follows; the `ctrl+f`, `ctrl+l` and `ctrl+k` panels, their trees, letters and behaviour;
several cursors, which SELECT brings; READ without vim keys, each one's work given to a panel entry or a direct key;
the docs and consolidation.

Out: the other panels, each later with its own design and letters (PNL-D1): tabs (`ctrl+t`) and windows (`ctrl+w`), on
which the maintainer has plans, then problems, git, the scratch, the views, the notes folder as a whole, slipbox itself,
Settings, and a place for running a command; the app's 44 keys that wait for them, on `space` and `?` (PNL-D13); each
side pane's keys; a direct key for toggling a task, none yet (PNL-D10's note).
