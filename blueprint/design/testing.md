# Testing

`bun run test` runs the headless tests (`bun test --timeout 30000`), and `bun run check` adds the typecheck, the
boundary, the supply chain's gates, Biome, the workflows' and the docs' checks ([repository.md](repository.md) § The
check). CI runs them all on Linux and macOS (`.github/workflows/ci.yml`; [repository.md](repository.md) § CI).
`bun run test:terminal` drives slipbox headless through a terminal, in parallel and in CI (TT-D2–TT-D6; below). A run's
temporary
files — the tests' vaults, the CLI's — go in one folder of its own, removed when it ends (`tests/setup.ts`, preloaded by
`bunfig.toml`);
one that stopped short (`--bail`, a crash) is removed by the next run, its process gone.

## Strategy (`0.4`)

Feature owners follow `tests/core/<group>/<feature>/`, `tests/tui/<scope>/<feature>/` and `tests/cli/<area>/`;
shared fixtures and helpers live in `tests/support/`. Pure document edits stay separate from TUI buffer/view tests.
Terminal checks retain their feature hierarchy and fixtures stay under `tests/fixtures/` (ORG-D1).

Split scenarios by behavior while preserving titles, assertions, hooks, sandbox lifetime, trust/XDG resets, preload
behavior and snapshot names/content. The model harness stays separate from filesystem/process and canvas helpers;
pure tests must not import it. Handler tests call handlers directly while launcher dispatch/argument/error tests
retain process integration. Focused controllers use actual collaborators and small explicit capabilities, alongside
shared App journeys.

Selection recursively follows tests, helper dependencies, sibling snapshots, dynamic imports and worker URLs (D239).
It does not exclude App or other shared composition to manufacture a smaller scope. Compare mapped pre/post scopes
with completed runs, recording selected unit files and terminal checks separately, wall time, pass/fail/skip,
host/cache conditions and external bounds. A partial aggregate run supplies no green timing baseline; report fixture
and host failures separately. CIW-T6 and CIW-T9 retain selector/slow-case coordination.

The terminal tests form a layer beside the headless unit tests: `bun run test` drives the model,
`bun run test:terminal` drives slipbox through a terminal (TT-D6). Both run in CI, scoped to the change (D239).

The layout stage is pure, so the renderer is snapshot-tested on its output. The TUI model draws
through a `Canvas`, so it is driven headlessly: keys in, a character grid out. Only one test goes
through OpenTUI itself, to prove the adapter and real key parsing.

| File | Covers |
| --- | --- |
| `tests/core/` | width, sanitize, wikilinks, link resolution, capture, config, themes, keymap, glyph sets |
| `tests/core/rendering/layout/markdown/layout.test.ts` | Markdown snapshots, blocks, inlines and source mapping |
| `tests/core/rendering/layout/markdown/samples.test.ts` | Demo/reference layout widths and scrolling code |
| `tests/core/rendering/layout/markdown/table.test.ts` | Generated allocator budget and height properties |
| `tests/core/rendering/layout/markdown/cache.test.ts` | Highlighting bounds and render caches |
| `tests/core/rendering/layout/wrapping.test.ts` | Measured wrapping and drawn-row properties |
| `tests/core/rendering/layout/ansi-colors.test.ts` | ANSI output and terminal color conversion |
| `tests/core/rendering/layout/diff/layout.test.ts` | Block, note, split-code and screen diff layouts |
| `tests/core/rendering/media/drawings.test.ts` | Mermaid, math and picture layout |
| `tests/core/workspace/`, `tests/cli/` | vaults, walk, links/graph, mutations, search/Git and CLI parity |
| `tests/cli/` | command-area process scenarios, focused handlers and launcher/argument/error coverage |

| `tests/tui/documents/`, `tests/tui/shell/input/` | editor, source/lens, edit/save and keyboard/mouse behavior |
| `tests/tui/app/`, `tests/tui/shell/` | retained App state/watch/windows, settings, screen, overlays and terminal |
| `tests/tui/workspace/git/` | source control: worktrees, panel, marks, diff, review, merge, pull, rebase |
| `tests/core/documents/servers/client.test.ts` | Language-client protocol, diagnostics and request limits |
| `tests/core/documents/servers/discovery.test.ts` | Language tables, finding/installing servers, locks and doctor |
| `tests/core/documents/servers/manager.test.ts` | Server lifecycle, open files and restarts against a fake server |
| `tests/core/documents/servers/linters.test.ts` | Linter formats, findings, roots, execution and trust |
| `tests/regressions.test.ts` | one test per bug found in review (later: "review round/cycle N" blocks) |
| `tests/home.test.ts` | the reference set's build (`scripts/build-home.ts`): histories, extras, the checks |
| `tests/core/rendering/export/assemble.test.ts` | Export assembly, content and cross-format safeguards |
| `tests/core/rendering/export/formats/` | Word, HTML, Markdown, EPUB and PDF read back; PDF fonts and lines |
| `tests/core/rendering/export/assets/pictures.test.ts` | Raster conversion, encoded pixels and picture sizing |
| `tests/core/rendering/export/publication.test.ts` | Export marks, overwrite refusal, folders and format names |
| `tests/distribution/supply-chain.test.ts` | supply-chain gates, notices, SBOMs, workflow scope and advisories |
| `tests/distribution/release.test.ts` | release planning and the real host package built, installed and exercised |
| `tests/distribution/installation.test.ts` | install identity and uninstall planning/refusal |
| `tests/distribution/updates.test.ts` | release discovery, update checks and publication/refusal |
| `tests/distribution/channels.test.ts` | Pages bootstrap, channel selection and channel release discovery |
| `tests/release.test.ts` | previews and the Pages site: versions, tags, notes, the channel files, the workflows |
| `tests/health.test.ts` | the health check (`scripts/health.ts`): the upkeep files, signals, the issue, its workflow |
| `tests/check-docs.test.ts` | the docs' check on a repository of its own: a misspelling, a broken link, a long line |
| `tests/docs.test.ts` | the user docs and agent guide: links, anchors, commands, flags, keys; no ID; vault, not root |
| `tests/site.test.ts` | the docs' site: pages gathered from the docs map, links rewritten, the home's cards (DS) |

The export owners use `tests/support/export-fixture.ts` for their original per-file sandbox and PNG beforeAll.
`export-sandbox.ts` owns XDG setup and explicit `.slipbox` root markers, restoring the previous marker list after
its owner. An ancestor Git checkout cannot turn the loose-file examples into vault notes. The ancestor-fixture
regression drives the original overwrite scenarios beneath a controlled checkout, preserving assertions and deadlines.
The root and staging helpers close over that sandbox; the PNG remains a live binding initialized by the hook.
`export-pictures.ts`, `export-nodes.ts` and `export-readers.ts` share picture fixtures, node traversal and document
readback. Whole suites retain their titles, assertions, unit defaults and cross-format integration coverage.

CLI process scenarios use `tests/support/cli-process.ts`: each owner gets a fresh demo copy, child environment and
cleanup hooks. `tests/cli/launcher/` retains dispatch, argument/error, terminal refusal, installer and compiled-entry
coverage. The catalog guard parses the area suites and checks that every command has an executable process call,
ignoring comments and fixture strings. Reading-handler tests call the real handler with a Session, without loading
main, the dispatcher or the TUI. Export outcomes have individual tests; overwrite/force and Markdown replacement
sequences stay together. The unit default and each process deadline are unchanged.

The core split also places boundary fixtures under `tests/organization/` and pure switcher matching under
`tests/tui/shell/overlays/`. Every owner file retains its timeout and equivalent file-owned core sandbox; the support
module does not import App.

The server owners each call `tests/support/server-sandbox.ts` for their own XDG setup, cleanup and trust reset.
Local package/lock fixtures close over that sandbox. Client and manager suites share the event/wait helpers and
unchanged fake-server path in `tests/support/server-process.ts`; protocol and process assertions stay with their owners.

The rendering owners each call `tests/support/render-sandbox.ts` for their own original XDG setup, cleanup and
Mermaid preload. `tests/support/render-layout.ts` keeps the shared sample discovery and layout helpers. Both
snapshot-bearing suites live in `tests/core/rendering/layout/markdown/layout.test.ts`; its snapshot retains the same
keys and bytes beside that owner. The scope selector maps a sibling `__snapshots__` directory back to its test at
any depth under `tests/`. The cold-cache regression invokes the Mermaid case in
`tests/core/rendering/media/drawings.test.ts` twice with a controlled warm startup cache.

`tests/distribution/release.test.ts` builds a release for this machine and drives it as a user would: the packed binary
printing the skill, the release's notes, installed by the release's installer and through the Pages bootstrap,
`slipbox channel`, upgraded on either channel, removed; the bootstrap and the channel files are tested apart too, with
fake `uname` and `ldd`, on any machine. `tests/check-docs.test.ts` holds the docs' check (`scripts/check-docs.ts`) to
failing on a misspelling, a broken link or heading and a long line, and to reading only what git tracks.
`tests/docs.test.ts` holds the user docs, the README, the skill and the messages slipbox prints (a string with a space
in it) to vault for a vault, never root, plain folder or loose file, outside code and links' targets, past the names
that keep the word ([roots.md](roots.md)); root's other meanings pass: the filesystem's root, running as root, a root
cause, square roots (VV-D1).

A test file stays under 1 MiB, the most Biome checks: past it, `bun run lint` fails on it. Model collections are split
by feature under `tests/tui/`: workspace explorer/vault/search/Git, document navigation/tools/diagnostics/media, and
shell tools. Screen, settings and retained App journeys follow their feature owners, with no broad root model collection
remaining. The model owners share `tests/tui-harness.ts` (a vault copied, the TUI driven, its rows read). `bun test`
evaluates a module once a run, however many files import it, and an `afterAll` at its top would be the first file's
alone: so each file calls `makeSandbox()` at its own top, for a sandbox of its own, removed when that file ends.
Git-panel fixtures retain their separate saved-environment restoration; peek fixtures retain file-local counters and
mock restoration. These policies are shared only within their original collection, preserving each file's cleanup
lifetime.

Independent cases in mixed model owners run in focused contexts: filter matching in
`tests/tui/shell/overlays/match.test.ts`, key decoding/bindings/help in
`tests/tui/shell/input/mechanisms/keys.test.ts`, breadcrumb geometry in
`tests/tui/documents/views/header-layout.test.ts`, rendering configuration in
`tests/core/application/config/config.test.ts`, source-fence layout in
`tests/core/rendering/layout/code/source.test.ts`, and regex-worker matching/replacement in
`tests/core/workspace/search/regex-jobs.test.ts`. They keep the original suite titles and assertions; configuration
loading uses a temporary file without constructing App. Each regex owner stops its worker after its own file.
`tests/organization/tui-primitives.test.ts` checks these owners' transitive independence from App, the model harness
and drawing composition. Shared input, drawing, breadcrumb dropdown and replacement-delivery journeys remain in the
model owners; conservative dependency selection still follows App, lazy imports and worker URLs (D239).

The completed [ORF focused-test comparison][orf-focused] records equivalent assertions and full test identities,
smaller focused dependency closures and retained broad integration reach. Its completed before/after timings are
observations with uncontrolled host/cache state, not a causal speedup claim. ORF's fixture investigations and their
original failed runs remain in the archived tasks; test and product deadlines were not increased.

[orf-focused]: ../workstreams/archive/org-follow-ups/tasks/20-focused-tests.md

Regression tests follow their feature owner. Existing review-round/cycle parent titles are preserved while mixed
collections split scenario by scenario; core cases now live in tests/core and the focused organization/TUI owners, while
remaining collections migrate in their assigned phases.

**Properties, not just examples:**

- Every note in the demo vault (`examples/vault/`) is rendered at widths 24, 37, 60, 80, 101 and
  140, in the Unicode and ASCII glyph sets. No row may exceed the layout width.
- The table allocator gets 5,000 generated inputs. The allocation must never exceed the budget,
  never drop a column below its minimum when the minimums fit, and use the desired widths when
  they fit. This is the render-markdown bug and its siblings
  ([prior-art.md](../research/prior-art.md) § render-markdown.nvim's table allocator; D89).

**Generated inputs use a sound generator.** The seeded generators step with `Math.imul` and draw
from the high bits: a plain `seed * 1103515245` passes 2^53, loses its low bits, and the "5,000
inputs" were a few hundred distinct ones (the allocator's floor bug hid behind that).

### Timeout policy

**Slow is not stuck.** `tests/support/timeouts.ts` owns the unchanged 30,000 ms unit default and operation-named
existing slow budgets, each with its reason (ORG-D3, ORG-T12). `test` and `test:docs` keep matching numeric package
fallbacks, checked by `tests/organization/timeouts.test.ts`. A preload's `setDefaultTimeout` reaches the first test
file alone, so existing file-local initialization stays in place for focused `bun test` runs. Export reads retain
their 60-second file default; skill integration has 180 seconds and the release-build hook 240 seconds.

Product worker/process deadlines, CLI child-process bounds, terminal observation waits, frame/check lifetimes,
cleanup grace and CI job ceilings remain separate policies with their own owners. A compound test's aggregate time
is distinct from each CLI child's 20-second bound. The SIGTERM-resistant child check still exercises forced cleanup.
Centralizing budgets does not shorten execution or fix clock arithmetic.

A later increase requires repeated focused measurements on supported CI hosts after narrowing/splitting: record the
distribution and slowest passing run and obtain approval for the smallest justified named budget. No blanket increase
or unexplained retry conceals an assertion, fixture or deadline failure.

**A test file's time has a budget in CI** (D276, `scripts/test-times.ts`), apart from the timeouts, which stop a test
stuck: one that says a file grown slow. Each `test` job has `bun test` write its JUnit report and reads it once the
tests ran: the slowest files and tests in its log and step summary, and for each test file over its budget, naming the
file, its time and the budget, a failure on Linux and a warning on macOS, said in the step summary too. A file's
budget is `BUDGET`, 30 seconds on a Linux runner, as long as one test may take; or, for a file known to be slow, its
own in `BUDGETS` with why, as `check:size` caps a file past its limit. Each is at least twice (`HEADROOM`) the longest
its file was seen to take on Linux, up to the next five seconds, so a slower runner doesn't fail it: a file's time
there moves up to twice from run to run. On macOS each is four times Linux's (`MACOS_FACTOR`), and only warns: a
file's time there moves too much, up to eight times, to tell a change that made it slower from a slow runner. A file
over on Linux is made faster or split, or, slow for a reason, given a budget of its own with why, in the same pull
request. The log says a file within its budget but not by one and a half times (`MARGIN`), without failing: the early
sign. A report missing fails on either system. A unit test holds the budgets to files there are, each past `BUDGET`
and twice the longest its why gives.

### Waiting and measurement

**A test waits for a condition, never a fixed time, and counts work rather than timing it.** A CI runner, or a machine
busy with other work, is slower by a different amount each run. A test waits until what it needs has happened (a
watcher's event, `app.watch.whenIndexed`, `app.views.whenParsed`, `app.search.whenIndexed`), bounded only by its
timeout, which is a backstop for a stuck test and not a measure. Where a test guards against work done in the wrong
place, it counts that work: the background index's test (`15.1`) checks that the main thread parsed none of a big
note's chunks, not how long its slices took. Where it guards that the main thread keeps its turns while other work goes
on, it counts the turns taken meanwhile, never the gaps between them: a gap, against how long the work took, measures
the runner and the test process as much as slipbox. Most count a timer's turns while the work is pending (the syntax
pass on its thread, a slow `git`). The spell checker's thread is held at a point the test controls instead: asked to
(`holdBuild` in `core/documents/diagnostics/spell-thread.ts`, D262), it waits before building the test's dictionary
until the test lets it go,
once the main thread has answered its keys. Its wait runs out on its own clock, inside the test's timeout and past any
passing run, so that a main thread held until the dictionary is there fails rather than hangs. A test about a time
itself, a timeout that must stop something, bounds it with a wide margin (stopped at 0.2 s, checked under 3 s).
Timings are the benchmark's (§ Timings), read and not asserted.

The merge-review terminal check waits for the cursor's broken link to say where git moved its target before asking
for a relink. The HEAD-moved message can precede the graph's background rescan. Its fixture delays the folder that
arrives in the merge through the slow-disk seam, so waiting for the message alone exposes an empty relink plan.

**Nothing a test file leaves behind changes another's results.** `bun test` runs every file in one process, so what
loads lazily (`16.6`), Mermaid or MathJax, is loaded by whichever file asked first. A file whose output depends on one
loads it before it renders: the rendering owners preload Mermaid through `tests/support/render-sandbox.ts`, so the
samples' snapshots show their diagrams as the TUI draws them once it's in, whichever file ran before. What's drawn while
a library loads is tested in a process of its own. That child receives the owner's runtime environment explicitly: Bun's
default child environment can retain the startup cache path after the test sets a private XDG cache. A warm
inherited-cache regression exercises the cold-load case twice against the same foreign cache. Nor does a test lean on
the tests before it in its file: it makes the state it needs (a vault opened first, a state folder), so it passes alone,
filtered or in order. The vaults a file's tests open stay on the machine's list, hundreds by its end: a test whose work
reads them all (a link's target offered from every vault) runs with only its own listed (`onlyRootsUnder` in
`tests/tui-harness.ts`), or it slows with each test added before it. Every App a test makes is quit as its test ends
(`quitAtTestEnd` in `tests/tui-harness.ts`, which the harness and the Git panel's fixture call): one left running goes
on into later files' tests, its session's save, an unsaved note's autosave and a watching App's polls reading and
writing the state folder their environment names, on their thread, where a held test counts the read against itself.

**Flaky tests are fixed, or quarantined by name; never retried.** No test is retried, by the runner or by itself: one
that fails at random has a cause, in the code or in the test. It is fixed, the failure shown before the fix (in the bad
order, or on a slowed machine: `taskset -c 0` puts the process and its parse workers on one CPU) and gone after. While
it can't be, it is quarantined: a test by `test.skip`, with a `// quarantined: <issue>` comment saying how it fails,
its assertions as they were; a headless terminal check (`tests/terminal/checks/`) the same way, by its `quarantined`
field set to its issue (`"#73"`), a comment saying how it fails, its run as it was: the runner never starts it, and
reports it skipped with its issue (`tests/terminal/run.ts`). `bun test` and the runner count them as skipped, and
`grep -rn "quarantined:" tests/` lists them all; each comes back with its fix, which removes its quarantine. An
assertion is never deleted or loosened to make a test pass.

**CI runs the suite on Linux and macOS** (GR-D9), each macOS job once its Linux job passed (D273). For a pull
request, the tests its files reach (D239): on Linux, and on macOS only when it changes what differs there or carries
the `macos` label (D273; [repository.md](repository.md) § CI); the docs' tests only for one of the docs alone (D230);
no terminal check (D266). For a push to `dev` or `test`, the tests and the terminal checks for what changed since the
last passing run, on Linux and macOS whatever changed: nothing for `dev` moved to `test`
([repository.md](repository.md) § What a push tests). Every test and check in the full run, `ci` run by hand on `test`
(`full`), which a commit needs before `main` takes it and a release builds it (D251). On Linux each job runs in three
parts, a runner each: the tests by test file, the terminal checks by check file, every one in exactly one part, so a
scoped pull request's tests take about five minutes; macOS runs each whole (D275; [repository.md](repository.md) §
CI). Each test job reports its tests' times, the slowest in its step summary; a test file over its budget fails
Linux's and is a warning on macOS (D276; § Timeout policy). A pull request whose change might behave otherwise on
macOS, outside the list, takes the `macos` label. The scripts `bun run check` runs, split into jobs
([repository.md](repository.md) § CI). While working: your change's own tests and its feature's terminal check (`bun
run test:terminal <its name>`), then `bun run test:changed` for what else it reaches — never the whole suite. A
failure the full run finds is fixed by a pull request of its own, into `dev`.

**Biome formats and lints the code** (`biome.jsonc`: 120 columns, the recommended rules but the code's idioms, each
turned off with its reason); `bun run lint` fails on a warning, `bun run format` writes (GR-D7).

**Isolation.** Every test file points `XDG_STATE_HOME`, `XDG_CACHE_HOME`, `XDG_CONFIG_HOME` and
`XDG_DATA_HOME` (tools installed) at its own temp directory and drops `SLIPBOX_CONFIG` (which would
win over them), so a developer's config, editor, themes, session or list of vaults never leak into
a run; copies go to a file, never the clipboard (`SLIPBOX_CLIPBOARD=file`). TUI tests work on a
temp copy of the fixture vault, so they can write, rename and delete notes. A test that finds a tool on `PATH` sets its
own (`/usr/bin:/bin`): `bun run` puts the repository's `node_modules/.bin` first, markdownlint-cli2 among them, which
slipbox would find before its own.

**The docs are checked too** (`bun run check:docs`, `scripts/check-docs.ts`; greenrepo DOC-05). Over the text files
git tracks, less what is wrong on purpose (the reference set, the demo vault and the tests' fixtures, `LEFT_OUT`, each
with its reason): markdownlint-cli2 lints the Markdown by `.markdownlint-cli2.jsonc`, 120 columns everywhere and the
rules that are only style off; typos spells the code and the docs by `_typos.toml`, its list the project's own words,
each saying where it's from, the licence texts and snapshots left out; lychee follows the links between files and into
their headings, offline: the web's links are the weekly health check's ([repository.md](repository.md) § The weekly
health check). A test's misspelling on purpose sits between `// typos: off` and `// typos: on`, or ends its line with
`// typos: ignore-line`. Each file is given to the tools as a path, never a glob: markdownlint-cli2 and lychee both
read `plan (v2).md` or `plan [x].md` as a pattern matching nothing, and passed, silently.

## The fixture vault (`0.5`)

`tests/fixtures/vault/` has a `.slipbox/` marker and the cases the samples lack:

| Path | Exercises |
| --- | --- |
| `index.md`, `projects/index.md` | name collisions; `[[index]]` resolves per directory |
| `notes/Readme.md` + `[[README]]` | the case policy, the same on every OS |
| `notes/alpha.md`, `notes/beta.md` | headings, backlinks, aliases, relative `[[../index]]` |
| `crlf.md`, `bom.md`, `no-newline.md`, `latin1.md` | line endings, BOM, no final newline, invalid UTF-8 |
| `escapes.md` | a hostile note full of terminal escape sequences (`2.9`) |
| `cjk/日本語.md` | a Unicode file name linking out |
| `attachments/diagram.png` | `![[diagram.png]]` resolved by name from anywhere |
| `node_modules/`, `ignored/`, `*.skip.md` | a busy folder (no note at its top) and `.gitignore`d paths |
| `.hidden/`, `drafts/` | dot directories; `walk.exclude` from the vault's config |
| `nested-vault/` | a nested `.slipbox/` is a boundary, not part of this vault |
| `alias-link.md`, `outside-link.md`, `symlinked-dir` | symlinks: a duplicate (skipped), outside, directory |

`tests/fixtures/.gitattributes` sets `-text` so CRLF and BOM bytes survive checkout.
`node_modules/` and `ignored/` in the fixture are committed deliberately: the walk has to see
them in order to skip them.

## The demo vault

`examples/vault/` is slipbox's demo and the material the render tests snapshot: the invented
notes of a fictional observatory, written to keep what real notes contain (tables too wide for any
screen, unbreakable tokens, lines over the limit, every link form, CJK, emoji and RTL). Its
`about-this-vault.md` says what each note exercises; `scripts/sample-metrics.ts` measures it, so a
change to a note can be checked against what it has to keep covering. The TUI tests copy its notes
into a temporary fixture vault as `samples/` (without its marker, which would make it a nested
vault). The demo vault is named `halden` and holds two nested vaults, `outreach/` and
`outreach/school-visits/`, linked every way across (its `about-this-vault.md`, "Nested vaults"): the
material for trying nested vaults by hand, and the terminal checks of nested vaults.

## The reference set: `examples/home/`

`examples/home/` is a developer's home folder — Sam Rivera's notes, work repositories and hobbies — written so that
every feature is there in realistic use, each case in several variations and combinations. Its `README.md` sets the
person, the cast, the timeline, the vaults and the writing rules; `CASES.md` lists every case (from the commands, the
tests, the design docs and the roadmap) and the files that cover it. Halden is its sibling (`../vault`), linked from it.

**Built, not used in place.** A `.git` folder can't be committed inside this repository, so the mock repositories
(`work/kestrel`, `work/product`, `work/infra`) are committed as plain folders, their histories described in
`.build/<repo>.toml` — commits, branches, merges, a worktree, a remote. `bun scripts/build-home.ts <dir>` copies the set
to `<dir>/home` and halden to `<dir>/vault`, replays each history with git (its `main` checked to end at the folder as
committed), and makes from `.build/extras.toml` the files that can't be committed: hostile names, symlinks, a file over
the size cap, an unreadable one. The terminal checks build a fresh copy and use it as `$HOME` (`home`), and the tests
check it: the build (`tests/home.test.ts`), that the set stays complete, that every data file parses or fails as it
means to, that every note renders inside its width at four widths
(`tests/core/rendering/layout/markdown/samples.test.ts`), and that no open in place gave its folders this machine's
identity.

Each reference-set area is covered by a terminal check or explicitly left out with its reason (TT-D4).
Checks take their content from `examples/`, extending the samples when a case is missing (TT-D5).

**Git state a check makes.** A terminal check takes its notes and files from the samples, but the git state it needs
it makes itself, with git, in its own home (D241): a repository's history and branches, a worktree, a bare repository
as its remote, a conflict from a real merge or rebase, a rebase stopped. The source-control checks
(`tests/terminal/checks/source-control.ts`, and `git-diff.ts` beside it) do so; the histories the set has for itself
stay in `.build/`.

## The terminal tests (`bun run test:terminal`)

**The headless terminal** (`tests/terminal/terminal.ts`). A check's slipbox runs in a pseudo-terminal of Bun's own
(`Bun.Terminal`), its output fed to a headless xterm (`@xterm/headless`), which keeps the screen: each row's text,
each cell's colours (true colour as `#rrggbb`, the palette as its SGR code) and boldness, the cursor. It answers what
slipbox asks a terminal at start as a modern one does: the cursor's place and the device's attributes (xterm's own
answers), its colours (OSC 10 and 11, a dark scheme), and the Kitty keyboard protocol, whose flags slipbox pushes (5:
disambiguate, alternate keys). It keeps the title (OSC 0 and 2) and every OSC 52 copy, and everything slipbox wrote,
for checks of what's sent (pictures, by their protocol's bytes). Each read of the output is decoded as it comes, a
character cut at its end kept for the next, and xterm is given the text, never the bytes: xterm 6.0.0 drops a
character a read cuts after a 0x80 byte (an em dash read as `E2 80`, then `94`; xterm.js#6003, fixed after 6.0.0),
which puts the rest of its row a cell to the left, under cells slipbox then leaves as they are (T22). A byte that is no
character shows as U+FFFD, as in a terminal. A check can read the output a set number of bytes at a time
(`readSize`); one at a time cuts every character. Its widths are a terminal's that keeps grapheme clusters
whole (kitty, libghostty, WezTerm: a ZWJ family, a flag, an emoji and its selector are one cluster, measured by Bun),
not xterm's own Unicode 6 table, where most emoji are one cell and what slipbox drew past them would drift. A resize
changes both sizes and sends slipbox SIGWINCH itself: Bun's child has the pseudo-terminal as its files but not as its
controlling terminal (Bun 1.4.2), so the kernel tells it nothing — nor sends a hangup when the terminal closes, which
a check sends with `signal`. Rows are read up to the width: narrowed, xterm keeps cells past it.

**Keys** (`tests/terminal/keys.ts`) go in by name (`j`, `ctrl+q`, `alt+shift+down`, `escape`) as a terminal encodes
them: Kitty's way once slipbox has pushed its flags — `escape` is `CSI 27 u`, never the start of `alt+…`, so no key
waits on a clock — or a legacy terminal's (control characters, an escape before alt, xterm's modifyOtherKeys for what
legacy can't say). A check about the legacy path asks for that keyboard; there an escape is seen taking effect before
the next key goes. slipbox pushes its flags once the terminal has answered its questions, on a slow machine after its
first frame, so a session's start waits for them too: a check's first `escape`, sent the old way, would be read with
the key after it as `alt+` that key.

**A session** (`tests/terminal/session.ts`) is one check's slipbox: a fresh copy of the demo vault, or the reference
set built (`home`); its own config, state, cache, data, home and temporary folders (`XDG_*`, `HOME`, `TMPDIR`), with
lint, language servers and the background index off unless the check's config turns them on; slipbox started by
Bun's own path in a terminal of 236×85 unless the check asks for another size, with nothing of the environment but
`PATH`. It drives (`keys`, `type`, `paste`, `ex`, `send`, `resize`, `signal`, `restart`, `quit`) and reads (`screen`,
`statusLine`, `runs`, `styleOf`, `title`, `osc52`, `after`: what slipbox printed on its way out). A restart keeps what
the session was made with — its folders, config and terminal (asked to change them, it refuses) — and cuts off the
slipbox before once what it wrote is drawn, stopped if it still runs and its terminal closed, so nothing it or a child
writes later shows. Every check waits for the screen to agree (`until`, `see`, `status`), never a fixed time; a wait
gets at least ten seconds whatever the check asked (`SLIPBOX_TERMINAL_WAIT`), since a machine with a check on every core
is slower than the one a check was written on, and a wait that passes returns at once. What lands only once slipbox is
ready (spelling's dictionaries, loading in the background) is tried again until it does (`retry`): a key pressed early
does nothing.

**In step with slipbox.** On a loaded machine slipbox reads a key late and draws late: a check that reads the screen
right after sending keys can read the frame before them, and act on it (the link under the cursor, the line it's on). So
with `SLIPBOX_TRACE` set, slipbox writes lines beside each command run (src/tui/shell/terminal/trace.ts, run.ts).
A `key` line comes once it has handled a key or a paste, with how many frames it had painted by then. A `frame` line
comes once OpenTUI has written a frame with something newly painted in it, with how many frames had been painted. A
frame written isn't on the screen yet: the terminal reads it later. So slipbox also marks each traced frame in its
output, after the frame's bytes: a private OSC, `ESC ] 7701 ; run ; n BEL`, n the `frame` line's number, which the
tests' terminal reads in order with the rest. Each line and mark names its slipbox's run: a restart in place
(`execve`) keeps the process and the terminal, and the slipbox it starts numbers its frames from 1 again. A frame
shows a key when it's from the key's run with a greater number, or from a later run. `keys`, `type` and `paste`
return once every key sent is handled (a named key is one key, typed text one per code point, a paste one), and the
terminal has read the mark of a frame that shows the last of them. Then they wait until nothing more is written for
40 ms. The start is the same: slipbox takes the screen before it reads the vault and the note it opens, so it writes a
`ready` line once those reads are in, with the frame it paints next, and a check's start returns once the terminal has
read that frame's mark (30 s at most; a release's slipbox, `bin`, writes none). A check that looks at the start while
it's read says `noWait`. A check timed against the clock (an answer within two seconds while it indexes) says `alone`
and runs by itself after the others, where it times slipbox, not the machine.

A check that must hold slipbox mid-work has Bun preload a script of the tests' into slipbox's own process, not the CLI's
(`preload`): the spelling checks of a dictionary still loading and of one that won't load preload
`tests/terminal/spell-hold.ts`, which holds the spell checker's thread (`holdBuild`) until the check writes a file,
and writes the hold's state to another; the export checks that act while an export's staging is cleared (the window
opened then, Cancel export, a cleanup that fails) preload `tests/terminal/export-hold.ts`, which holds the first
export's cleanup (`PreparedExport.dispose`) the same way, or, with `EXPORT_HOLD_AT=publication`, its publication
once its document is in place. A check that must have git answer only after its keys (a prompt opened before git's
answer would open a question or a menu) holds git itself, never counting on the keys to beat it: `keys` writes each key
on its own, and a busy machine can hand slipbox the last after git has answered. The repository, trusted, runs an
fsmonitor that waits while a file the check writes is there (`heldGit` in `tests/terminal/checks/git-branches.ts`).

**A slow disk, stood in for** (T12, SD-D10):
`SLIPBOX_SLOW_DISK=<folder name>:<ms>[:<deadline ms>[:<stat ms>]]` makes a folder of that name take so long to list
(`slowDisk`, in the seam every read goes through: `core/foundation/platform/disk.ts`, each thread taking it once as it
starts) — a walk's listing on whichever thread lists it, the main one too, so a walk put back there is slowed; the
seam's other listing (`entries`: the watcher's, the explorer's tree) on every thread but the main one — and shortens the
walk's and the disk threads' deadlines to the third; a fourth part, when given, makes each stat and read of a path with
that folder on its way take so long too, on every thread but the main one (`<name>:<ms>::<stat ms>` gives one without a
deadline). The main thread's reads but a walk's go at once: what stays there (tui.md § A slow disk), and a test's App.
`tests/terminal/checks/slow-disk.ts` drives the TUI with it, a check per feature moved; the unit tests hold a folder up
on a thread that takes the hold, theirs or the main thread (`setFolderReader` for a walk's listing, `setReadWait` for
`entries` and a stat or a read through the seam of a path under it, each set on the thread that asks; a worker of
their own: `tests/fixtures/walk/`, which holds a stat or a read only once its test asks); `setSlowDisk` sets a
thread's slow disks, the seam's and the walk's, and a test sees what it sleeps by recording the sleep, never by timing
it. A unit test that says what goes on while a folder is read holds one named `held` until it lets it go (`Hold`, a
listing, a stat or a read alike, on every thread that takes it at once): what went on is told by what's still held,
never by a clock, which a busy machine stretches (#75). A test that shortens the disk threads' deadlines (`holding`'s
`deadline`) shortens them for the reads it means to give up alone: a read it expects to answer goes to a disk thread
that may be starting, which can take longer than 300 ms on a slow machine, so it keeps its own deadline (a key's, or
the threads' own again once the step that gave up is done). What a terminal check says comes at once is timed by the
check itself, against a bound short of the slow folder's time: `Session.until` waits at least `SLIPBOX_TERMINAL_WAIT`,
whatever it's asked.

`check:boundary` keeps the files whose reads a slow disk would hold up to the seam (SD-D12): those that read through it
alone (`SEAM_READERS`, `scripts/disk-inventory.ts`), and those still allowed to read the disk themselves, each with why
(`DISK_READERS`). It fails on a file of the list that reads and isn't allowed to, on one allowed that no longer does,
and on one, or the seam, that isn't there; only a test's small tree written for the other rules asks to be left out
(`--no-inventory`). It sees what a file imports or loads of `node:fs` and Bun's files, not a read through a helper
(`readText`, `stamp`, `readJson`) or a call to the seam made on the main thread. Those the held tests find: each
feature's held test takes the hold on the main thread too (`tests/support/tui/held-keys.ts`), so a read of it put back
there holds the test's key past the hold's deadline (`gaveUp`), and the test fails.


**The runner** (`tests/terminal/run.ts`, `bun run test:terminal [--jobs N] [--repeat N] [--keep] [--list] [--shard
i/n] [area or name…]`) runs the chosen checks concurrently, as many as the machine has cores, each in a worker process
of its own (`worker.ts`): two of Bun's pseudo-terminals in one process can cross their output (Bun 1.4.2), and a
check that crashes takes only itself down. A check has two minutes. The run goes to its end, then reports every
failure with its screen, a summary by area, and how many commands the checks ran; a check that declares a command it
never ran fails. `--repeat` runs each check that many times in the same pool, to show a flaky one. `--shard i/n` runs
the `i`th of `n` parts of the checks chosen, whole check files each, as CI's Linux jobs split them (D275); anything but
`i/n` is refused. A check quarantined (§ Strategy, flaky tests) is never started: it's reported skipped, with its issue
(T31).

**The checks** (`tests/terminal/checks/<area>.ts`) are one feature each, small related ones grouped, named by it under
one of five areas (reading, editing, navigating, links and files, the outside and code), each declaring the reference
set's areas it covers (`CASES.md`'s headings) and the commands it runs for their effect (TT-D3). Source control's —
the git panel, its branches and worktrees, the diff window, the review, the merge screen, rebasing, the remote — are
the outside and code's, in files of their own (`source-control.ts`; the diff window's later edges in `git-diff.ts`,
the first file being near its size limit): each makes its repository with git in its own folder (commits, branches,
a worktree, a bare repository as the remote, a conflict from a real merge or rebase).

The links and files area keeps its checks in `links.ts`, `roots.ts`, `named-folders.ts`, `files.ts`, `git.ts`,
`notes.ts` and `peek.ts` under `tests/terminal/checks/`. Each registers directly in `checks/index.ts`; the files
retain the area and original order of their checks. Shared screen, message, link navigation and Git fixture
helpers live in `tests/terminal/support/links.ts`, below the check collections that use them (ORG-D1, ORG-D2).

Vault switching stays in `vaults.ts`; home and its first-walk watcher checks live in `home.ts` and
`home-watching.ts`. `elsewhere.ts`, `explorer-marks.ts`, `symlinks.ts`, `vault-peek.ts` and `repositories.ts` own the
remaining vault feature groups. They register directly in the original order and areas. Shared fixtures, explorer
row marks and repository setup live in `tests/terminal/support/vaults.ts`; other check collections import those
helpers directly (ORG-D1, ORG-D2).
Vault switching and rename source mappings include all eight vault check owners, preserving their terminal coverage
after the split.

External changes and code checks register by feature in the same order: `export-entry.ts`, `problems-and-lint.ts`,
`language-servers.ts`, `watching.ts`, `agents.ts`, `save-conflicts.ts`, `configuration.ts`, `saving.ts`,
`shell-and-context.ts` and `export.ts`. Their existing areas and coverage stay with each check, including lint's
editing cases. Shared navigation and editing helpers live in `tests/terminal/support/outside-and-code.ts`, gutter
styles in `support/diagnostics.ts`, and export controls and held-publication fixtures in `support/export.ts`.
Source mappings still select their unchanged check names and areas (ORG-D1, ORG-D2).

Navigation checks register directly in their original order under `windows-and-tabs.ts`, `navigation-tools.ts`,
`finding.ts`, `palette.ts`, `open-by-path.ts`, `ui-settings.ts`, `terminal-state.ts`, `terminal-input.ts`,
`appearance.ts`, `list-interactions.ts`, `help.ts`, `index-settings.ts`, `which-key.ts` and `quitting.ts`. Their area,
names, coverage and session lifecycle stay with each check. Shared screen and cursor helpers live in
`support/navigation.ts`; theme style helpers live in `support/appearance.ts`. Source mappings retain the same name
pieces and areas (ORG-D1, ORG-D2).

Reading checks register directly in their original order under `start.ts`, `diagrams.ts`, `markdown-content.ts`,
`text-files.ts`, `data-files.ts`, `code-files.ts`, `markdown-inline.ts`, `info.ts`, `trust-and-privacy.ts`,
`markdown-blocks.ts`, `themes-and-glyphs.ts`, `status-line.ts`, `document-structure.ts`, `code-cells.ts` and
`samples.ts`. Shared navigation, outline and table-alignment helpers live in `support/reading.ts`; check-specific
helpers stay with their feature. Areas, names, coverage, session lifecycle and the code-cell exclusion reason remain
unchanged (ORG-D1, ORG-D2).

**Coverage** (`tests/terminal/coverage.ts`, tests/terminal-coverage.test.ts in `bun run test`): every command and every
area of `CASES.md` (its "By area" part) is covered by a check, or left out, with its reason, in its area's file; the
command line's own areas are left out together (tests/cli/ covers them). Each command group and each area has
an owner, the area whose task covers it, and the report groups what's uncovered by owner; a name a check or a list
gives that doesn't exist, and a left-out entry a check covers, are said too (TT-D4).

The check file `updates` (`tests/terminal/checks/updates.ts`), of the offer, `:upgrade`, and the restart with its
question about notes unsaved, driving real release builds (`tests/terminal/release-builds.ts`; where they are, which
every check's session reads, `releases.ts`): two of the checkout, built for this machine (no `--target`, which would
download Bun's runtime) with `SLIPBOX_RELEASE` defined, once a run before the workers start, when a chosen check says
`releases` — the runner tells its workers where (`SLIPBOX_TERMINAL_RELEASES`) — the second from a copy of the sources
whose `version.ts` says the next patch version, so the slipbox that comes back is the new one. A check installs the
first in its own data folder as the installer lays it out (linked, not copied), as Homebrew does (a keg and `opt`), or
put by hand, and starts it: the harness's `bin` starts a given binary in place of `bun src/main.ts`. The second is a
release served from a folder (`SLIPBOX_RELEASES_URL=file://{releases}`, its pack and `SHA256SUMS`), or from a local
server holding the pack back three seconds, for quitting during a background upgrade (its address in the session's
`extraEnv`, which a check's `setup` fills): the shell's prompt back at once, the version installed after. On Linux,
`/proc/<pid>/exe` shows the process runs the new file itself, not waiting on a child. `:restart`'s question about notes
unsaved is checked from source.

**What needs a real terminal** (`tests/terminal/herdr/`) runs in a herdr or Herdsman pane (TT-D2). The inherited
`HERDSMAN_ENV=1` selects Herdsman, otherwise `HERDR_ENV=1` selects herdr; neither set, it refuses to attach. If both
are inherited, the Herdsman context wins. The existing `test:herdr` command works with either backend. Prefer
`bun run test:herdr --tab`: it opens its own tab without taking focus and closes that tab even after a failure.
The runner can also split its own pane, or use an explicitly supplied `--pane <id>` already at a shell prompt.
Backend tests use fake executables to check both command routes, input/read calls and owned tab/pane cleanup.

The checks compare the emulator's word with a real terminal's: escape then a key, ctrl, alt and a bracketed paste;
Alt+Enter's list menu, Alt+O/Alt+I's selection growth, and Ctrl+Backspace's path navigation; names in their own scripts,
every row the pane's width, the explorer's straight border, and an important callout's cells before and after a search
redraw. Named modifier keys exercise the multiplexer/PTY/OpenTUI route, not a desktop terminal's physical shortcut
settings. Each start waits for its own traced `ready` event after the vault and opened note are in, then observes the
screen; new checks wait for the state they need. Pictures drawn by the terminal
(Kitty's graphics) aren't checked anywhere: the headless checks see what slipbox sends. The docs' screenshots are
taken in the headless terminal (D236; `bun run shots`, the root's design/testing.md § The terminal tests).

**The docs' screenshots** (DF-D19, D236): `bun run shots` (`tests/terminal/shots.ts`) drives slipbox in the
headless terminal (`tests/terminal/terminal.ts`) sized 120×34, as the terminal tests do, on the reference set or the
getting-started guide's own folder (`examples/guide/`), and `scripts/screenshot.ts` draws each screen, read cell by cell
with its colours, into `docs/images/<name>.png`: DejaVu Sans Mono, DejaVu Sans for the symbols it lacks, the two
neither has (`⧉`, `⚿`) drawn as shapes, as box-drawing and block characters are; the Unicode glyph set; the default
theme. No multiplexer and no real terminal: anyone retakes them in one run when the UI changes, a name filter retaking
only those, `--out <dir>` writing them elsewhere to compare. A run says a character no font draws. The shots are a
file per doc, `tests/terminal/shots/<doc>.ts`, each exporting its `SHOTS` (`tests/terminal/shot.ts` says what a shot
is, and gathers them), so two docs' shots are added apart; `tests/docs.test.ts` holds the pictures in `docs/images/`
and the shots to each other, each shown in a doc. The terminal answers Kitty's graphics query as kitty does
(`graphics`), so a picture is on the screen only as Kitty's placeholder cells: a shot names the pictures on its screen,
and each is drawn over its cells as the terminal draws it, fitted to its box and clipped to the rows shown;
placeholders with no picture named are left blank.

## Timings (`bun scripts/bench.ts`)

`scripts/bench.ts` generates notes of 1,000 and 20,000 lines (and one of 20,000 tasks) in a temporary vault and times
what grows with a note: opening it, moving, typing in SOURCE view and the lens, leaving the lens, a reload, a width
change, the CLI's `task`, `read`, `render`, `find` and `backlinks`, and the background index's longest slice on the
main thread. `bun scripts/bench.ts lens k20` runs only the cases whose names contain any of those words, and skips the
work of the cases it leaves out. It isn't part of `bun run check`: timings depend on the machine. The incremental
paths it measures are held to their from-scratch results by the tests ("the incremental source layout", "the chunked
parse", "the render cache", "parseAround").

**The background index** (`15.1`, `bun scripts/bench.ts "background index"`): a note of 20,000 lines with words of its
own, parsed on other threads, three passes; the longest main-thread slice of each, the parse slices and the note's
chunks put together. The test counts that work instead of timing it (§ Strategy). Measured 2026-10-12 on the VM, the
machine shared: 37 ms median (36 to 41).

**The parse cache by content** (`20.11`, `bun scripts/bench.ts "2,000 notes"`): 2,000 notes of 120 lines each, the
first copy parsed and the cache filled, then a second copy (a worktree, a clone) read with it and without it.
Measured 2026-10-03 on the VM:

| Case | Median |
| --- | --- |
| the first copy: parsed, the cache filled | 6,162 ms |
| a second copy: parsed again, no cache | 5,998 ms |
| a second copy: from the cache | 40 ms |

Filling it costs about 3% of a first parse; a second copy is read about 150 times faster.

## Manual checks that stay manual

Some things are only real in a terminal and a pair of eyes: glyph rendering in the actual font,
OSC 52 reaching the Mac clipboard over SSH, mouse selection feel. The model behind each is covered
by the headless tests.
