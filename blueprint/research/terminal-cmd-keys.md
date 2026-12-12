---
status: current
created: "2026-12-02"
---

# Research: the Cmd keys Mac terminals pass on

Which `cmd` keys kitty, Ghostty, WezTerm and iTerm2 keep for themselves out of the box, which reach the program, and
how a program learns Cmd was held. Asked by [KEY-T2](../workstreams/archive/typing-keys/tasks/cmd-and-select-all.md) for
KEY-D11 (every `ctrl` key has a `cmd` version) and KEY-D12 (select all).

Provenance: each terminal's own documentation, or its source where the documentation doesn't list the keys, read on
2026-12-02 (*docs* and *source*, with where). Nothing was run in these terminals: no Mac was at hand. The defaults are
the ones on macOS, and a later version may change them.

- **kitty:** its configuration reference, <https://sw.kovidgoyal.net/kitty/conf/>, the shortcuts it marks as macOS's.
- **Ghostty:** its keybind page, <https://ghostty.org/docs/config/keybind>, says the defaults come from
  `ghostty +list-keybinds --default`; they were read in `src/config/Config.zig` on its `main` branch, the default
  keybinds and the "Mac-specific" block among them.
- **WezTerm:** <https://wezterm.org/config/default-keys.html>, and the `enable_kitty_keyboard` option's page.
- **iTerm2:** its menus' key equivalents in `sources/MainMenu/Base.lproj/MainMenu.xib`, and its global keys in
  `plists/DefaultGlobalKeyMap.plist` with their actions named in `sources/Keyboard/iTermKeyBindingAction.h`, on its
  `master` branch; its CSI u page, <https://iterm2.com/documentation-csiu.html>.

## Summary

- **Cmd reaches a program only through the kitty keyboard protocol,** as its `super` modifier; slipbox turns the
  protocol on and names the key `cmd` (*docs*: kitty's reference names Super as macOS's Cmd; WezTerm honours the
  protocol only with `enable_kitty_keyboard = true`, off by default; iTerm2's CSI u page points programs to it).
- **Every terminal keeps a set of `cmd` keys** for tabs, windows, copy and paste, find and the font's size, and passes
  the others on. Copy, paste, find, the new tab, closing and quitting are kept by all four, so `ctrl` stays the key that
  always works (KEY-D11).
- **iTerm2 keeps nearly every `cmd` letter** for its menus (*source*): little but `cmd+b` and a few punctuation keys is
  left, and its documentation doesn't say whether it reports Cmd through the protocol.
- **Ghostty sends three `cmd` keys as `ctrl` keys** (*source*, "natural text editing"): `cmd+left` as `^A`,
  `cmd+right` as `^E`, `cmd+backspace` as `^U`. These are KEY-D11's keys "a Mac terminal sends a `ctrl` key for".
- **Ghostty keeps `cmd+a` for its own select all** (*source*), and iTerm2 its menu's (*source*): there, select all is
  the palette's, or `ctrl+home` then `ctrl+shift+end` (KEY-D12).
- **A few of Ghostty's keys are kept only when Ghostty can act** (*source*: `performable`): copy with nothing selected,
  undo with nothing to undo, find's keys, `cmd+k` and `cmd+j` pass on otherwise.

## What each keeps

### kitty

Kept (*docs*): `cmd+c`, `cmd+v`, `cmd+f`, `cmd+h`, `cmd+k`, `cmd+l`, `cmd+m`, `cmd+n`, `cmd+q`, `cmd+r`, `cmd+t`,
`cmd+w`, `cmd+,`, `` cmd+` ``, `cmd+enter`, `cmd+1` to `cmd+9`, `cmd+0`, `cmd+plus`, `cmd+equal`, `cmd+minus`;
`cmd+up`, `cmd+down`, `cmd+home`, `cmd+end`, `cmd+pageup` and `cmd+pagedown` scroll. With `shift`: `[`, `]`, `d`, `i`,
`w`, `/`, `minus`, `equal`; with `alt` or `ctrl`, a few more. Everything else is passed on: `cmd+s`, `cmd+z`, `cmd+a`,
`cmd+p`, `cmd+o`, `cmd+x`, `cmd+left` and `cmd+backspace` among them.

### Ghostty

Kept (*source*): `cmd+a` (select all), `cmd+c` and `cmd+v`, `cmd+d` (split), `cmd+e`, `cmd+f`, `cmd+g` (find), `cmd+j`,
`cmd+k`, `cmd+n`, `cmd+q`, `cmd+t`, `cmd+w`, `cmd+z`, `cmd+,`, `cmd+[` and `cmd+]` (splits), the digits, `cmd+=`,
`cmd++`, `cmd+-`, `cmd+0`, `cmd+enter`; `cmd+up`, `cmd+down` (prompts), `cmd+home`, `cmd+end`, `cmd+pageup`,
`cmd+pagedown`. With `shift`: `p` (its palette), `t`, `z`, `w`, `d`, `f`, `g`, `j`, `v`, `,`, `[`, `]`, `enter`, `up`,
`down`; with `alt` or `ctrl`, the splits' keys. Sent as `ctrl` keys: `cmd+left`, `cmd+right`, `cmd+backspace`. Passed
on: `cmd+s`, `cmd+o`, `cmd+p`, `cmd+x`, `cmd+y`, `cmd+l`, `cmd+u` and the rest.

### WezTerm

Kept (*docs*): `cmd+c`, `cmd+v`, `cmd+f`, `cmd+h`, `cmd+k`, `cmd+m`, `cmd+n`, `cmd+r`, `cmd+t`, `cmd+w`, the digits,
`cmd+-`, `cmd+=`, `cmd+0`; with `shift`, `t`, `[` and `]`. The rest is passed on as `super` only with
`enable_kitty_keyboard = true` in its config.

### iTerm2

Kept by its menus (*source*): `cmd` with every letter but `b`, with `/`, `;`, `\`, `[`, `]`, `,`, `+`, `-`, `0`;
`shift+cmd` with most letters. Its global keys (*source*): `cmd+left` / `cmd+right` the previous and next tab,
`shift+cmd+left` / `shift+cmd+right` move the tab, `cmd+up` / `cmd+down`, `cmd+home`, `cmd+end`, `cmd+pageup` and
`cmd+pagedown` scroll.

## slipbox's `ctrl` keys, with `cmd`

Whether the `cmd` version of each of slipbox's `ctrl` keys reaches it. "kept": the terminal acts; "kept†": only when
Ghostty can act; "passed\*": with WezTerm's `enable_kitty_keyboard = true`; "passed?": not kept, and whether iTerm2
reports Cmd through the protocol wasn't found.

| `cmd` with | kitty | Ghostty | WezTerm | iTerm2 |
| --- | --- | --- | --- | --- |
| `s` | passed | passed | passed\* | kept |
| `z` | passed | kept† | passed\* | kept |
| `y`, `o`, `x`, `u` | passed | passed | passed\* | kept |
| `a` | passed | kept | passed\* | kept |
| `p` | passed | passed | passed\* | kept |
| `shift+p` | passed | kept | passed\* | kept |
| `l` | kept | passed | passed\* | kept |
| `d` | passed | kept | passed\* | kept |
| `g` | passed | kept† | passed\* | kept |
| `r` | kept | passed | kept | kept |
| `k` | kept | kept† | kept | kept |
| `c`, `v`, `f`, `q`, `w`, `t` | kept | kept | kept | kept |
| `.` | passed | passed | passed\* | passed? |
| `/` | passed | passed | passed\* | kept |
| `]` | passed | kept | passed\* | kept |
| `backspace` | passed | sent as `^U` | passed\* | passed? |
| `left`, `right` | passed | sent as `^A`, `^E` | passed\* | kept |
| `up`, `down` | kept | kept | passed\* | kept |

Read across, `cmd` is a real second key in kitty and, with its option on, WezTerm; in Ghostty for the keys it doesn't
use; hardly at all in iTerm2. This informed KEY-D11's "`ctrl` stays the key that always works", and
[design.md](../workstreams/archive/typing-keys/design.md)'s three `cmd` keys sent as `ctrl` keys.
