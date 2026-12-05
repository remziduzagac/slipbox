// Where text a markdown render draws is written in its source line (KEY-D14): walked strictly from where the parse
// says the node starts, skipping only what the render takes out (what `sanitize` removes, an escape's backslash, an
// entity's other characters, white space HTML folds), and never past the node's end. A character the walk can't
// explain ends it: the rest is left without a place, never searched for, so it can't land on another occurrence of the
// same text.

import { decodeNamedCharacterReference } from "decode-named-character-reference";
import { UNSAFE, sanitize, sanitizeMap } from "../../../foundation/text/sanitize.ts";
import { mapOf, type Placed } from "../places.ts";

const ENTITY = /&(?:#[0-9]{1,7}|#[xX][0-9a-fA-F]{1,6}|[A-Za-z][A-Za-z0-9]{1,31});/y;
const PUNCT = /[!-/:-@[-`{-~]/;

/** The last line walked, and where `sanitize` leaves each of its units (-1: taken out), null when it takes nothing:
 *  a line's pieces are placed one after another, and a CRLF note's every line ends with a `\r` it takes out. */
let walked: { line: string; gone: number[] | null } | null = null;

function goneOf(line: string): number[] | null {
  if (walked?.line !== line) walked = { line, gone: UNSAFE.test(line) ? sanitizeMap(line).at : null };
  return walked.gone;
}

function decode(raw: string): string | null {
  const name = raw.slice(1, -1);
  if (name[0] !== "#") return decodeNamedCharacterReference(name) || null;
  const n =
    name[1] === "x" || name[1] === "X" ? Number.parseInt(name.slice(2), 16) : Number.parseInt(name.slice(1), 10);
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "�";
}

/**
 * `v` drawn from source line `line`, starting at column `from`, its source ending before column `to` (the node's end
 * on this line): its start when the line has it there as it is, else a column per code unit of `v` (-1 for none),
 * walked strictly. A unit the walk can't match ends it: the rest is left without a place, never searched for.
 */
export function place(v: string, line: string | undefined, from: number, to = line?.length ?? 0): Placed {
  if (line === undefined || from < 0 || !v) return {};
  to = Math.min(to, line.length);
  if (from + v.length <= to && line.startsWith(v, from)) return { at: from };
  const gone = goneOf(line);
  const map: number[] = new Array(v.length).fill(-1);
  let ends: number[] | undefined;
  let p = from;
  for (let k = 0; k < v.length && p < to; k++) {
    const c = v[k]!;
    // What the render took out: skipped.
    while (p < to && gone && gone[p] === -1) p++;
    if (p >= to) break;
    const s = line[p]!;
    // An escape first: `\\` is a backslash drawn, `\*` a star; the backslash before it is hidden.
    if (s === "\\" && line[p + 1] === c && PUNCT.test(c)) {
      map[k] = p + 1;
      p += 2;
      continue;
    }
    // An entity next, decoded to what is drawn; one that decodes to nothing else is drawn as written.
    if (s === "&") {
      ENTITY.lastIndex = p;
      const m = ENTITY.exec(line);
      const d = m && p + m[0].length <= to ? decode(m[0]) : null;
      // `&nbsp;` is drawn as a space.
      if (m && d && (v.startsWith(d, k) || (d === " " && v[k] === " "))) {
        ends ??= new Array(v.length).fill(-1);
        for (let j = 0; j < d.length; j++) {
          map[k + j] = p;
          ends[k + j] = p + m[0].length;
        }
        k += d.length - 1;
        p += m[0].length;
        continue;
      }
    }
    if (s === c || (c === " " && (s === "\t" || s === " " || s === " "))) {
      map[k] = p++;
      // HTML folds a run of white space to one space: the rest of the run is skipped.
      if (/\s/.test(c)) while (p < to && /[ \t]/.test(line[p]!) && !/\s/.test(v[k + 1] ?? "")) p++;
      continue;
    }
    break;
  }
  return ends ? { map, ends } : { map };
}

/** Where each part a wikilink can draw starts in the text between its brackets, by `parseWikiTarget`'s own cuts, a
 *  part's blanks before it skipped; -1 for a part it hasn't. `hash` and `caret` are its `#` and `^`. */
function wikiStarts(raw: string) {
  const lead = (from: number, to: number) => {
    let i = from;
    while (i < to && /\s/.test(raw[i]!)) i++;
    return i;
  };
  let end = raw.length;
  let alias = -1;
  let block = -1;
  let caret = -1;
  let heading = -1;
  let hash = -1;
  const pipe = raw.search(/\\?\|/);
  if (pipe >= 0) {
    alias = lead(pipe + (raw[pipe] === "\\" ? 2 : 1), raw.length);
    end = pipe;
  }
  const rest = raw.slice(0, end);
  const both = rest.indexOf("#^");
  if (both >= 0) {
    caret = both + 1;
    block = lead(both + 2, end);
    end = both;
  } else {
    const hat = rest.lastIndexOf("^");
    if (hat >= 0 && !rest.slice(0, hat).includes("#") && /^[A-Za-z0-9-]+$/.test(rest.slice(hat + 1).trim())) {
      caret = hat;
      block = lead(hat + 1, end);
      end = hat;
    }
  }
  const h = raw.slice(0, end).indexOf("#");
  if (h >= 0) {
    hash = h;
    heading = lead(h + 1, end);
    end = h;
  }
  return { target: lead(0, end), heading, hash, block, caret, alias };
}

/**
 * What a wikilink draws (`drawn`), cut into the parts it's drawn from, each with where it starts in the text between
 * the brackets (`raw`), -1 for what slipbox draws (` › `, the space before `^id`). Their texts make up `drawn`.
 */
export function wikiParts(
  raw: string,
  w: { target: string; heading: string | null; block: string | null; alias: string | null },
  drawn: string,
): [string, number][] {
  const s = wikiStarts(raw);
  if (w.alias && drawn === w.alias) return [[drawn, s.alias]];
  if (!w.target && w.heading && drawn === `#${w.heading}`)
    return [
      ["#", s.hash],
      [w.heading, s.heading],
    ];
  if (!w.target && w.block && drawn === `^${w.block}`)
    return [
      ["^", s.caret],
      [w.block, s.block],
    ];
  if (w.target && w.heading && drawn === `${w.target} › ${w.heading}`)
    return [
      [w.target, s.target],
      [" › ", -1],
      [w.heading, s.heading],
    ];
  if (w.target && w.block && drawn === `${w.target} ^${w.block}`)
    return [
      [w.target, s.target],
      [" ", -1],
      ["^", s.caret],
      [w.block, s.block],
    ];
  // The target as written, or its file's name alone (a picture embedded by its path draws its name): from where that
  // starts. The link's own text, where it has no target; anything else, nothing.
  const t = w.target;
  if (t && (drawn === t || drawn === sanitize(t))) return [[drawn, s.target]];
  const name = t.slice(t.lastIndexOf("/") + 1);
  if (name && raw.startsWith(t, s.target) && (drawn === name || drawn === sanitize(name)))
    return [[drawn, s.target + t.length - name.length]];
  if (!t && (drawn === raw || drawn === sanitize(raw))) return [[drawn, 0]];
  return [[drawn, -1]];
}

/** Each part of `parts` placed in `line` from `base` on (bounded by `to`): a column per unit, -1 for none. */
export function partsMap(parts: [string, number][], line: string | undefined, base: number, to?: number): number[] {
  const map: number[] = [];
  for (const [t, from] of parts)
    map.push(...(from < 0 ? new Array(t.length).fill(-1) : mapOf(place(t, line, base + from, to), t.length)));
  return map;
}
