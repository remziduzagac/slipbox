# Language servers for code

slipbox is a client of the language servers of the code it opens (`19.x`), in the TUI and on the CLI (D161), and
of linters with no server; their problems are the file's, as its own are (D167). It serves notes to no editor:
editors' own markdown servers follow path links, a move made in an editor is repaired from the watcher, and agents
use the CLI (D67). What a vault you don't trust leaves out is [trust.md](trust.md).

## The client for code (`19.x`)

**One server** (`19.1`, `core/documents/servers/client.ts`; D170) is started on stdio in the project's top folder, its
stderr kept (the last of it says why when it fails), and initialized as slipbox: positions in UTF-16, the capabilities
slipbox uses. Its settings answer its `workspace/configuration` questions, by section (`python.analysis`), and go with
`didChangeConfiguration` once it's ready — a server asked and answered nothing checks nothing. A file is sent whole at
each change, which every server takes. Its diagnostics come both ways: sent (`publishDiagnostics`), or asked for after
each open, change and save from a server that wants that (`textDocument/diagnostic`, LSP 3.17) — an answer about an
older text than the last sent is dropped. Its log and messages go to slipbox's; an edit it asks to make (a code action's
command does) is made, through slipbox's own writes (`19.15`, `applyWorkspaceEdit`), which refuse a read-only, deleted
or non-UTF-8 file first, with the reason, as note edits do (PNL-D7). Asked to ask again (`workspace/diagnostic/refresh`,
which pyright sends), it asks about every open file; so it does, a moment later, when such a server says some work of
its has ended (`$/progress`): rust-analyzer's first answer, before its workspace loads, is empty, and without `cargo
check` (a vault you don't trust) it asks nothing after. Anything else it's asked and doesn't know gets an empty answer,
never an error — pyright crashed on that error, unhandled. Stopping it is `shutdown` then `exit`, then a kill; an exit
that wasn't asked for, once it is running, is a crash, said with its last error line. One that exits before it answers
`initialize`, or doesn't answer in 20 s, failed to start: said once, with its last error line, and not started again.
The failed start kills the child immediately, closes its three pipes, and disposes the connection, including when it
ignores graceful termination.

**Which servers** (`19.2`, `core/documents/servers/languages.ts`; D162, D165, D166): a file's language is its whole name
(`Dockerfile`), else its extension, and each language has root markers and servers — the first that applies and is found
is its main server, and add-ons, a linter's server each, run beside it where the project has that linter's config
(`eslint.config.js`, `biome.json`, `.stylelintrc`, `ruff.toml` or `[tool.ruff]` in `pyproject.toml`). A linter's server
runs the project's linter: eslint's server loads the project's ESLint (8.57 or 9, flat config or `.eslintrc`, as that
ESLint decides), stylelint's reads the project's config and its plugins, and biome is the project's own
`node_modules/.bin/biome` when it has one. Their findings, fixes and rule suppressions come as any server's
(`ctrl+k a`). Built in (`LANGUAGES` in `core/documents/servers/languages.ts`; DF-D13):

| Languages | Servers, the main first (npm: installed when missing) |
| --- | --- |
| TypeScript, JavaScript, TSX, JSX | TypeScript 7's own (npm), vtsls for an older TypeScript (npm); eslint, biome |
| Python | pyright (npm); ruff |
| Rust, Go, Lua | rust-analyzer, gopls, lua-language-server |
| bash | bash-language-server (npm) |
| JSON, JSON with comments (`.jsonc`) | vscode-json-language-server (npm), biome |
| YAML, TOML | yaml-language-server (npm), the linter yamllint; taplo |
| CSS | vscode-css-language-server (npm), stylelint, biome |
| SCSS, Less | vscode-css-language-server (npm), stylelint |
| HTML | vscode-html-language-server (npm) |
| Dockerfile, PHP | docker-langserver (npm), the linter hadolint; intelephense (npm) |
| Swift, C, C++, Ruby (`.rb`, `Gemfile`, `Rakefile`) | sourcekit-lsp; clangd; ruby-lsp |

Other languages, Java and Kotlin among them, have no server built in: one is added in your config's
`[language-server.<name>]` and `[[language]]`.

TypeScript 7 is native with its server built in (`tsc --lsp --stdio`): it's used where the project's TypeScript is 7 or
there is none, and vtsls, its own TypeScript bundled, where the project's is older. Each server's settings by default
are nvim-lspconfig's where it has some. The user's config changes them in Helix's `languages.toml` shape —
`[language-server.<name>]` (`command`, `args`, `config`, `environment`, `required-root-patterns`) and `[[language]]`
(`name`, `language-servers`, `roots`, `file-types`, `language-id`), a server's `config` merged over the defaults (and
each config file's over the ones before it) all the way down, the rest replaced, a new name added; a field of the wrong
type is dropped with a warning, and so is a known field spelled with underscores (`file_types`). A field slipbox doesn't
read is kept without a warning, so a Helix section pastes in. A folder's config may tune a known server's `config` and a
language's lists, never name slipbox's command for it: its `command`, `args`, `environment`, and any server slipbox
doesn't know, are ignored with a warning. That `config` reaches the server in a vault you trust — and some servers'
settings name programs (rust-analyzer's `check.overrideCommand`) — but not in one you don't ("Trust", below).

**A project's `.vscode/settings.json`** (`19.20`, D165) answers its servers' settings too, in a vault you trust, as
VS Code would: the nearest one at or above the server's project folder (short of `~`), read when the server starts,
as VS Code reads it — comments and trailing commas allowed — its dotted keys nested
(`"python.analysis.typeCheckingMode"` is `python.analysis.typeCheckingMode`, merged with a nested form beside it). It
goes over the config's, as VS Code puts a workspace's settings over the user's: the defaults, then your config, then
each enclosing vault's `.slipbox/config.toml` and the vault's own
([configuration.md](../../docs/manual/configuration.md)'s order), then the project's. VS Code's per-language overrides
(`"[python]": {…}`) are left out. Changed, it counts from the server's next start.

**A tool's own config files** (`eslint.config.js`, `ruff.toml`, `pyrightconfig.json`, `.markdownlint-cli2.jsonc`)
are its settings: slipbox never restates them, so the editor, CI and slipbox agree (D165).

**Where its project is** (`19.3`): the nearest folder above the file holding the language's first root marker, then
its next — `tsconfig.json` before `package.json` before `.git` — as nvim's `root_markers` have it; never `~` or `/`;
else the file's own folder.

**Where its program is** (`19.4`, D162), in order: the path the user's config gives; the project's own, in a vault you
trust (`node_modules/.bin`, `.venv/bin`, `venv/bin`, `vendor/bin`, from its folder up to its checkout's top); `PATH`;
the places the user installs tools (Mason's `bin`, `~/.cargo/bin`, `~/go/bin`, `~/.local/bin`); slipbox's own installs.
A program written for Node (`#!/usr/bin/env node`) runs on slipbox's own Bun — no Node needed — with no `bunfig.toml`
and no `.env` (`--config=/dev/null --no-env-file`): it starts in its project's folder, and Bun would otherwise run that
folder's preload and read its `.env`, whichever program it was, slipbox's own install too. A server whose program's name
is common elsewhere is taken only from the project or slipbox's installs: a `tsc` on `PATH` may be an older TypeScript
with no server. A server starts with your `PATH`, and Mason's `bin` after it when that folder exists and isn't on it
already (D222, `serverPath`): a server finds its helpers on `PATH` — bash-language-server runs shellcheck only when it's
there — and Mason installs them beside it. Mason's is one of your install folders, so it runs nothing a folder brings
with it (D172); linters keep their own `PATH` (below).

**Trust** (`23.x`, D172–D177): what a vault you don't trust leaves out, and how a vault is trusted, is
[trust.md](trust.md). For the servers, in a vault you don't trust:

- **Safe modes** (D174): rust-analyzer without build scripts, proc macros or `cargo check` on save (in its settings and
  its `initialize` options); gopls with `GOTOOLCHAIN=local` and `CGO_ENABLED=0`; vtsls never switching to the project's
  TypeScript; pyright given the venv's `site-packages`, found on disk, so its Python never runs; TypeScript's own server
  (`tsc --lsp`) only from slipbox's install.
- **Not run** (D174): a server that can't work without the project's code — the ESLint and stylelint servers (their
  config is code), ruby-lsp where there's a `Gemfile` (Bundler runs it), sourcekit-lsp where there's a `Package.swift`
  (its manifest is built and run), lua-language-server where `.luarc` names a plugin. markdownlint-cli2 skips a note
  under a markdownlint config that is code (`.cjs`, `.mjs`) or names code to load (`customRules`, `markdownItPlugins`,
  `outputFormatters`), said once.

In a vault you trust, each runs as it would anywhere else: its own defaults, the folder's settings, its own copy.

**Installing** (`19.5`, `14.11`, `core/documents/servers/install.ts`; D162, D202): a server published on npm and found
nowhere is
installed when a file first needs it — `[lsp] auto_install = false`, in your own config only (DF-D1), stops that — into
a folder of its own in slipbox's (`$XDG_DATA_HOME/slipbox/tools/<package>/<lock>/`), from the lockfile slipbox ships for
its pin (`locks.ts`, made by `scripts/lock-servers.ts`): installed frozen, so every package under it is the version and
the content (its sha512) the lock says; its install scripts off, nothing global, by slipbox's own Bun (the compiled
binary is Bun when told to be), one install at a time, into a folder beside the final one that's renamed into place when
it's done.

**Kept current** (`14.11`, D202): an install of slipbox's is current only under the lock it ships now. One under an
older lock — a pin moved, a dependency moved, or one installed before lockfiles, in the one shared folder
(`tools/node_modules`) — is behind: with installing on, it's installed again from the lock before it starts
(`updating pyright (1.1.400 → 1.1.414)…`), and the package's older folders are removed; with installing off, it runs as
it is, and `slipbox doctor` says it's not from the lockfile slipbox ships. A server found anywhere else — your config's,
the project's, on `PATH`, Mason's — is yours to update, never slipbox's. A native server is never installed: found, or
named in the config — the system is the user's.

**The servers of open files** (`19.1`, `core/documents/servers/manager.ts`; D161): one client per server and project,
started when
a file of its language in that project is first shown — installed first when it must be — and told about each such file
as it opens, again 150 ms after typing pauses (never per key), and when it's saved; a file gone when the TUI goes into
another vault, or with a rename, is closed in it. Its diagnostics become the file's problems, in the bar, the marks and
the status line ([tui.md](tui.md) § Problems where they are; D167). A server that crashes is started again and told its
files again; one that crashes more than three times in five minutes is left stopped, and said so, as is one whose
program is gone (never installed then, but for an npm one with installing on). One that can't start, or doesn't answer
`initialize`, never ran: it is said once and not started again. A server that's missing is said once: a native one to
install yourself, an npm one when installing is off. Quitting kills them; `[lsp] enabled = false` runs none.

**Several servers on one file** (`19.17`, D163): a file's main server and its add-ons all run, each doing its features —
Helix's names: `diagnostics`, `hover`, `goto-definition`, `goto-type-definition`, `goto-implementation`,
`goto-reference`, `document-symbols`, `workspace-symbols`, `completion`, `signature-help`, `rename-symbol`,
`code-action`, `format`. A main server does them all; an add-on, a linter's: `diagnostics`, `code-action`, `format`. A
language's `language-servers` in the config can limit any of them as Helix does — an entry `{ name = "ruff",
only-features = ["diagnostics", "format"] }`, or `except-features`. Every server's diagnostics are the file's (one
limited away from them says nothing); a request that wants one answer (hover, a definition) goes to the first that does
it and answers; references and code actions are every server's together, the same place once. Completion asks its
servers in turn and shows the first one that answers (a main server before its add-ons, which by default don't
complete); its trigger characters, and signature help's, are every server's together.

**Linters without a server** (`19.19`, `core/documents/servers/linters.ts`; D163, D165) are described in
efm-langserver's keys, so
a linter set up for efm pastes in — `[linter.<name>]` with `lint-command`, `lint-formats` (vim's errorformat),
`lint-stdin`, `lint-source`, `lint-severity`, `lint-ignore-exit-code`, `root-markers`, `require-marker` — and a
language's `linters` names its own. Each runs as efm runs it: through the shell, from the nearest folder holding one of
its `root-markers` (with `require-marker`, only where there is one; else from the file's project), the project's own
copy first in a vault you trust (`node_modules/.bin`, `.venv/bin`, `venv/bin`, `vendor/bin` before `PATH`); its output
and errors read together, each line by the first format matching it whole; and an exit of 0 is nothing found, unless
`lint-ignore-exit-code`. A file's linters run side by side, each one's findings drawn as it answers: a slow one holds
back no other's. A finding about another file is passed over; one about `-`, `stdin` or `<stdin>` is this
file's. Built in, each only where the project has its config: **hadolint** for Dockerfiles (`.hadolint.yaml`) and
**yamllint** for YAML (`.yamllint`). One not installed is said once (`linter hadolint: hadolint not found — …`), and
tried again when the config changes; `[lint] enabled = "off"` runs none. One printing more than slipbox reads for a
file (§ Finite tool runs) has none of that run's findings shown, said once for that linter and file, and still runs.

The errorformat read is the part linters use: `%f %l %c %v %e %k %t %n %m %r %p %s`; `%-G` for a line to pass over;
`%E %W %I %N` on one line, setting the severity where there's no `%t`; and the pattern items `%.`, `%#`, `%*\d`,
`%*[^:]`, `%\s`, `%[…]`. Multi-line formats (`%A`, `%C`, `%Z`) and the file stack (`%D`, `%P`) aren't read: a
linter whose formats need them says so when it would run.

**Live checks** (`19.23`, 2026-10-07, Linux arm64), through `slipbox diagnostics` on a file with an error, in a vault
you trust and one you don't: rust-analyzer, gopls, clangd, sourcekit-lsp, ruby-lsp, taplo, the Dockerfile and YAML
servers, hadolint and yamllint each found what they should. rust-analyzer in a vault you don't trust gave its own
findings (a type mismatch, a syntax error) without running `build.rs`; trusted, `cargo check` ran it. Each server's
own quirks, not slipbox's:

- **sourcekit-lsp**, on a Swift file outside a package, says what it finds only after the file's first change — the
  TUI's first keystroke; `slipbox diagnostics` on an untouched file hears nothing from it.
- **ruby-lsp** installs its own gems with Bundler at each start: with a system Ruby (`/usr/bin/ruby`) they must already
  be installed, since your user can't write its gem folder; and in a project with a `Gemfile` it wants its
  `Gemfile.lock`.

## Finite tool runs

Linters (the lint surface's and those above) and tool installs run through `core/foundation/platform/tool-process.ts`. A
linter's output
is read up to 16 MiB a stream, as git's is ([tui.md](tui.md)); an install's, 1 MiB. A run past that limit, past its
deadline (a linter's 30 s, markdownlint-cli2's 60 s, an install's three minutes), cancelled, or ended by a signal —
whoever sent it — is never read as findings: partial output never passes for a whole run.

- **Past the limit, or cancelled**, a linter's run is skipped: none of its findings are shown, the reason is said once
  for that linter and file, and the linter stays on. A list missing some findings would pass for complete, and a
  linter that prints a lot for one file still works for the next.
- **Too slow, or ended by a signal**, it's a linter that couldn't run, as one failing is.
- **"partial output discarded"** is said only for slipbox's own limit, deadline or cancel, and only when the tool had
  printed something. One that couldn't start says so in its own words.

Each tool starts in a process group of its own (a new session). A stop is `SIGTERM` to the group, then `SIGKILL`
250 ms later, and its readers close 100 ms after that, even when a helper in another session still holds its pipes.
When a run ends, whatever of its group is left is killed.

A group of its own doesn't get the terminal's signals, so the groups still running are tracked, and none outlives
slipbox. Its `exit` stops them (`SIGTERM`, the 250 ms, `SIGKILL`), and so do `SIGINT`, `SIGTERM` and `SIGHUP`. Where
another handler of the signal ends slipbox (the screen's, which saves first), the runs are cancelled and that handler
goes on. Alone, the groups are stopped and the signal raised again, so slipbox ends by it as before. The screen's quit
cancels its lint, linter and install runs under way. The command line's installs finish, for the next run, unless it's
interrupted. Installs still use frozen lockfiles and run no package scripts.

## Language server request budgets

The client's limits (`19.1`, `core/documents/servers/limits.ts`) keep a broken server from costing slipbox; they never
stop a
server that is only slow or busy, and never end slipbox. A request waits ten seconds for its answer, a diagnostics pull
sixty (a server may hold one through its first analysis), and `slipbox diagnostics --timeout` sets both. Past that, the
request is cancelled (`$/cancelRequest`), its caller gets no answer, and the server runs on; the first time for each
kind of request, a message says so. A newer hover, completion or signature help about a file supersedes the one before,
which is cancelled. An answer about an older text of the file than the last sent is dropped, except completion's and
signature help's: their callers keep only their last ask's answer, and signature help asked at a `(` still answers
while the argument is typed. Past 64 unanswered requests, or sixteen MiB of their parameters, more wait their turn,
said once. A cancelled request counts until it's answered or for two seconds, so a server that never answers one isn't
waited for. A request with over eight MiB of parameters isn't sent.

A diagnostics pull asked again about the same text is the one on its way. Asked because the server's state changed —
the file saved, its refresh, some of its work done — the one on its way is cancelled and a new one asked, so the
newest state's answer stands. At most eight pulls are on their way at once: a refresh, or a restart, with many files
open asks them a few at a time. An answer, or a push, keeps at most 10,000 diagnostics and two MiB of them, and leaves
out malformed ones (a markup message is kept, as LSP 3.18 has it); each is said once. Pushed diagnostics for an older
text, or for a closed file, are dropped.

A response's framing is checked before anything of it is buffered: eight KiB of headers, sixteen MiB a message. One that
can't be read stops the server, the only limit that does: the manager starts it again as after a crash, and says it was
stopped for a protocol error. Output cut off mid-message as the server exits is its crash, said with its exit code. What
a server is told (a file opened, changed, saved, closed) is never an error of slipbox's once the server has gone. These
limits concern slipbox's own work, and don't sandbox the server process.
