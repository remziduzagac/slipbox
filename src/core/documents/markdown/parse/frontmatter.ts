// A note's front matter read (plan 16.11), and where each property's key and value are written in it (KEY-D14): from
// the YAML parse's node ranges, never by searching the text.

import { parse as parseToml } from "smol-toml";
import { isMap, isScalar, LineCounter, parseDocument, Scalar } from "yaml";
import type { Frontmatter, PropertyPlace, WrittenAt } from "./contracts.ts";

/** Frontmatter bigger than this isn't parsed as YAML: it shows as raw text (a size bomb otherwise). */
const MAX_YAML = 64 * 1024;

/** The front matter's text `raw` (between its fences) read as YAML or TOML. */
export function readFrontmatter(raw: string, format: "yaml" | "toml"): Frontmatter {
  if (raw.length > MAX_YAML)
    return { raw, format, data: null, error: `frontmatter over ${MAX_YAML / 1024} KB: shown as text, not parsed` };
  if (format === "toml") {
    // +++ frontmatter (Hugo, Zola): the same properties block as YAML's. Its parser keeps no places.
    try {
      return { raw, format, data: parseToml(raw) as Record<string, unknown>, error: null };
    } catch (err) {
      return { raw, format, data: null, error: (err as Error).message.split("\n")[0] ?? "invalid TOML" };
    }
  }
  // As `yaml`'s `parse` does, keeping the document for its places. Warnings stay off stderr (an error still fails); no
  // duplicate-key check, which is quadratic in the number of keys.
  const lc = new LineCounter();
  const options = { logLevel: "error", uniqueKeys: false, lineCounter: lc } as const;
  try {
    const doc = parseDocument(raw, options);
    if (doc.errors.length) throw doc.errors[0];
    const v = doc.toJS(options) as unknown;
    const data = v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
    return { raw, format, data, error: null, places: placesOf(doc.contents, raw, lc) };
  } catch (err) {
    return { raw, format, data: null, error: (err as Error).message.split("\n")[0] ?? "invalid YAML" };
  }
}

/** Each top-level property's key and value as written, by the key `toJS` gives it. */
function placesOf(contents: unknown, raw: string, lc: LineCounter): Map<string, PropertyPlace> | undefined {
  if (!isMap(contents)) return undefined;
  const places = new Map<string, PropertyPlace>();
  for (const pair of contents.items) {
    const key = pair.key;
    if (!isScalar(key) || !key.range) continue;
    // `toJS`'s own name for it (`stringifyKey`); a key given twice keeps its first place among the keys and its last
    // value, so the last pair is the one drawn.
    const name = key.value === null ? "" : String(key.value);
    const value = isScalar(pair.value) ? writtenAt(pair.value, raw, lc) : null;
    const line = places.get(name)?.line ?? lc.linePos(key.range[0]).line - 1;
    places.set(name, { line, key: writtenAt(key, raw, lc), value });
  }
  return places;
}

/** A scalar's text as written on one line, without its quotes; null over several lines, or a block scalar's. */
function writtenAt(node: Scalar, raw: string, lc: LineCounter): WrittenAt | null {
  const [from, to] = node.range!;
  const quoted = node.type === Scalar.QUOTE_DOUBLE || node.type === Scalar.QUOTE_SINGLE;
  if (!quoted && node.type !== Scalar.PLAIN) return null;
  const start = quoted ? from + 1 : from;
  const text = raw.slice(start, quoted ? to - 1 : to);
  if (text.includes("\n")) return null;
  const p = lc.linePos(start);
  return { line: p.line - 1, column: p.col - 1, text };
}
