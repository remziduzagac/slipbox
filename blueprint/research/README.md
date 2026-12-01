# Research

What was learned from outside: other tools, libraries, protocols and conventions, each claim marked with how it was
obtained. Research informs the decisions but decides nothing; each file's summary names the decisions it informed.

- [prior-art.md](prior-art.md): leaf, zk, basalt, obsidian.nvim, frogmouth, nb and glow; why none occupies slipbox's
  position; render-markdown.nvim's table allocator and its flaw.
- [stack.md](stack.md): Ink against OpenTUI, OpenTUI's `Markdown` against remark, and what installing OpenTUI,
  `mermaid-ascii` and the language-server libraries showed.
- [terminal-images.md](terminal-images.md): the three image protocols, why support can't be read from `$TERM`,
  multiplexers, and the details that bite.
- [terminal-cmd-keys.md](terminal-cmd-keys.md): which `cmd` keys kitty, Ghostty, WezTerm and iTerm2 keep, which
  reach the program and how, and what that leaves of slipbox's `ctrl` keys with `cmd`.
- [link-conventions.md](link-conventions.md): how other tools give a link its meaning (roots, a leading `/`, names,
  moves), and how Obsidian and zk write one.
- [keymap-comparison.md](keymap-comparison.md): slipbox's keys beside vim's, VS Code's and Obsidian's.
- [lazyvim-helix.md](lazyvim-helix.md): what LazyVim and Helix have that slipbox lacks, ranked, with where slipbox
  stands on each.
- [ttt.md](ttt.md): ttt, a code editor in the terminal: adjacent, not a competitor; its editing and testing ideas.
- [plannotator.md](plannotator.md): Plannotator and plannotator-tui, reviewing an agent's plan and sending the
  feedback back: adjacent, with real overlap; their ideas for slipbox and its agent.
- [search-improvements.md](search-improvements.md): where slipbox's search falls short, and what would improve it,
  cheapest first: partial matches, links, word forms, typos, sections, vectors; and how to know a change helped.

- [maintenance-gaps.md](maintenance-gaps.md): verified local gaps and deferred maintenance/accessibility proposals.

- [tokyo-night-palettes.md](tokyo-night-palettes.md): the four official palettes and their semantic-role mapping.
- [source-inline-styles.md](source-inline-styles.md): how seven editors show Markdown's inline styles with the markers
  kept: dimmed, in their span's look, or hidden; unclosed markers; what users ask to switch off.
- [github-behaviour.md](github-behaviour.md): what GitHub does that the release flow and the upkeep rely on: a
  ruleset and the checks of a run by hand, a Pages deployment under a release, the site's cache, Dependabot's alerts
  in a folder.
- [outside-files.md](outside-files.md): how nine editors and note apps open a file outside the project open: where,
  with what trust prompt, what it keeps; the code editors open it in place, the vault-shaped apps refused it.
- [rendered-offsets.md](rendered-offsets.md): which of the read view's cells are drawn from the note's text, what the
  parse says about where it is, and three ways to carry each cell's place, measured on the reference set's biggest
  notes: offsets on the spans, chosen with the maintainer.
