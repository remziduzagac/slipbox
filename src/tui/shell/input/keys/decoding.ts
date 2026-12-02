// Terminal key decoding and display spelling, independent of UI composition.
import { canonKey } from "../../../../core/application/commands/registry.ts";
export interface KeyLike {
  name: string;
  ctrl: boolean;
  meta: boolean;
  shift: boolean;
  option?: boolean;
  super?: boolean;
  /** Which form the parser read: "kitty" for the keyboard protocol's own (`CSI … u`). */
  source?: string;
  sequence: string;
}

const RENAME: Record<string, string> = {
  return: "enter",
  esc: "escape",
  " ": "space",
  del: "delete",
  // The keypad under the kitty protocol, which reports its keys apart from the main ones.
  kpenter: "enter",
  kpleft: "left",
  kpright: "right",
  kpup: "up",
  kpdown: "down",
  kphome: "home",
  kpend: "end",
  kppageup: "pageup",
  kppagedown: "pagedown",
  kpdelete: "delete",
};

/**
 * Name a key event canonically, so it compares equal to config notation (see canonKey). `kittyKeys`: whether the
 * terminal speaks the kitty keyboard protocol (it answered slipbox's question for it). The protocol's super is Cmd, in
 * its own form (`CSI 115;9u`, cmd+s) and in the arrows' older one it keeps (`CSI 1;9D`, cmd+left). Without it, xterm's
 * modifier codes 9 to 16 are Meta, which iTerm2 sends for Option with the arrows, home, end and the page keys
 * (`CSI 1;10H`, option+shift+home): `alt`, never `cmd`.
 */
export function keyName(k: KeyLike, kittyKeys = true): string {
  const seq = k.sequence ?? "";
  const meta = !!k.super && !kittyKeys && k.source !== "kitty";
  const alt = k.meta || !!k.option || meta;
  const cmd = !!k.super && !meta;
  // Printable text with no modifier names itself: `$`, `{`, `?`, `G` (→ shift+g), `é`.
  if (!k.ctrl && !alt && !cmd && seq && [...seq].length === 1 && !/[\x00-\x1f\x7f]/.test(seq)) {
    if (seq === " ") return k.shift ? "shift+space" : "space";
    return canonKey(seq);
  }
  let name = RENAME[k.name] ?? k.name ?? "";
  // Legacy terminals send ctrl+j as a line feed.
  if (name === "linefeed" && !k.ctrl) return "ctrl+j";
  // ^H (0x08) stays backspace, as it parses: without the kitty protocol it's what ctrl+h sends, what many terminals send
  // for ctrl+backspace and a few for backspace, and only backspace is harmless for all three.
  if (!name && seq.length === 1) name = seq;
  const mods: string[] = [];
  if (k.ctrl) mods.push("ctrl");
  if (alt) mods.push("alt");
  if (k.shift) mods.push("shift");
  if (cmd) mods.push("cmd");
  return canonKey([...mods, name.length === 1 ? name.toLowerCase() : name].join("+"));
}

/** `cmd` keys a Mac terminal sends as a `ctrl` key (Ghostty's defaults: Cmd+Left `^A`, Cmd+Right `^E`, Cmd+Backspace
 *  `^U`): sent as themselves, through the keyboard protocol, they do what that key does (KEY-D11). */
const SENT_AS: Record<string, string> = { "cmd+left": "ctrl+a", "cmd+right": "ctrl+e", "cmd+backspace": "ctrl+u" };

/** `ctrl` keys with no `cmd` version: the ones standing for a Mac's Cmd arrows (D128), and a terminal's other names for
 *  escape, backspace, tab, enter and a line feed. `cmd+[` isn't escape, nor `cmd+e` the line's end. */
const NO_TWIN = new Set([
  "ctrl+a",
  "ctrl+e",
  "ctrl+shift+a",
  "ctrl+shift+e",
  "ctrl+[",
  "ctrl+h",
  "ctrl+i",
  "ctrl+m",
  "ctrl+j",
]);

/**
 * The `ctrl` key a `cmd` key stands for (KEY-D11): `ctrl` in `cmd`'s place (`cmd+s` → `ctrl+s`, `shift+cmd+p` →
 * `ctrl+shift+p`), or the one a Mac terminal sends for it (`cmd+backspace` → `ctrl+u`). Null for a key without `cmd`,
 * one with `ctrl` too, and a twin in `NO_TWIN`. The dispatcher runs it only where the `cmd` key does nothing of its
 * own (input.ts).
 */
export function ctrlTwin(key: string): string | null {
  if (SENT_AS[key]) return SENT_AS[key]!;
  if (!/(^|\+)cmd\+/.test(key) || /(^|\+)ctrl\+/.test(key)) return null;
  const twin = canonKey(`ctrl+${key.replace(/(^|\+)cmd\+/, "$1")}`);
  return NO_TWIN.has(twin) ? null : twin;
}

/**
 * The character a key types (`shift+w` is W, `shift+9` is `(`, `shift+space` — as the kitty
 * protocol reports a shifted space — a space), or null for a named key.
 */
export function keyChar(key: string): string | null {
  if (key === "space" || key === "shift+space") return " ";
  if ([...key].length === 1) return key;
  const m = /^shift\+(.)$/.exec(key);
  if (!m) return null;
  const SHIFTED: Record<string, string> = {
    "9": "(",
    "0": ")",
    "[": "{",
    "]": "}",
    ",": "<",
    ".": ">",
    "'": '"',
    "`": "~",
  };
  return SHIFTED[m[1]!] ?? m[1]!.toUpperCase();
}

/** A key sequence spelled out for reading (help, the palette): `ctrl+d`, `space l y`, `esc`. */
export function spellKey(seq: string): string {
  return seq
    .split(" ")
    .map((k) => k.replace(/(^|\+)escape$/, "$1esc"))
    .join(" ");
}

/** Short human form for which-key and the status line: `ctrl+w shift+h` → `C-w S-h`. */
export function prettyKey(seq: string, leader = "space"): string {
  const leaderKey = canonKey(leader);
  return seq
    .split(" ")
    .map((k) => {
      if (k === leaderKey) return leaderKey === "space" ? "␣" : prettyKey(leaderKey); // the leader as it is
      return k
        .replace(/^ctrl\+/, "C-")
        .replace(/alt\+/, "M-")
        .replace(/shift\+/, "S-")
        .replace(/cmd\+/, "D-")
        .replace(/(^|-)space$/, "$1␣");
    })
    .join(" ");
}
