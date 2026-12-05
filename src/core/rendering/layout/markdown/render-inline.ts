import { adaptHtml } from "../../../documents/markdown/html-adapter.ts";
import { htmlStyle } from "./render-html.ts";
// Inlines (2.2): a paragraph's text, emphasis, code, maths, links, wikilinks, tags, footnote marks and pictures as
// spans, each link numbered in the layout; a soft break as the script written there reads one.

import type { Parents, PhrasingContent } from "mdast";
import { mathText } from "../../media/math.ts";
import { expandTabs, sanitize } from "../../../foundation/text/sanitize.ts";
import type { Role } from "../../theme/theme.ts";
import { graphemes, graphemeWidth } from "../../../foundation/text/width.ts";
import type { Hashtag } from "../../../documents/markdown/tags.ts";
import type { WikiLink } from "../../../documents/markdown/wikilink.ts";
import { A_BOLD, A_ITALIC, A_STRIKE, A_UNDERLINE, type Span } from "../ir.ts";
import { type Ctx, type Style, status, addLink, textOf } from "./render-context.ts";
import { mapOf, type Placed } from "../places.ts";
import { partsMap, place, wikiParts } from "./placing.ts";

type Position = { start: { line: number; column: number }; end: { line: number; column: number } };

/** A URL that names a note: an image-syntax link to it embeds it. */
export const NOTE_URL = /\.(md|markdown)$/i;

/** A picture's file, embedded by name (`![[dal.png]]`), and the size Obsidian lets it carry. */
export const IMAGE_FILE = /\.(png|jpe?g|gif|webp|avif|svg|bmp|ico|tiff?|heic)$/i;

export const SIZE = /^(\d+)(?:x(\d+))?$/;

/** A wide character of a script written without spaces between words (Han, kana; not Hangul or emoji). */
function joinsWithoutSpace(g: string): boolean {
  return !!g && graphemeWidth(g) === 2 && !/[\p{Script=Hangul}\p{Extended_Pictographic}]/u.test(g);
}

/** What closes a sentence or a bracket: no space before it, where a comment was. */
const CLOSING = /^[.,;:!?)\]}…]/;

/** A place as a scratch entry writes it: `path:12`, `path:12-20`, `path:12:3-20:8`. */
const PLACE = /^[^\s`].*:\d+(?::\d+)?(?:-\d+(?::\d+)?)?$/;

/** The code span at `i` is an entry's place: `**At:**`, a space, then the span (D229). */
function isAtRef(ns: PhrasingContent[], i: number): boolean {
  const label = ns[i - 2];
  const gap = ns[i - 1];
  const code = ns[i];
  return (
    label?.type === "strong" &&
    textOf(label) === "At:" &&
    gap?.type === "text" &&
    gap.value === " " &&
    code?.type === "inlineCode" &&
    PLACE.test(code.value)
  );
}

export function inline(nodes: PhrasingContent[], ctx: Ctx, style: Style, src: number): Span[] {
  if (nodes.some((n) => n.type === "html")) {
    const paragraph = adaptHtml(
      { type: "root", children: [{ type: "paragraph", children: nodes }] },
      ctx.opts.htmlTheme,
    ).children[0];
    nodes = paragraph?.type === "paragraph" ? paragraph.children : [];
  }
  const out: Span[] = [];
  let line = src;
  /** An Obsidian comment just left out (DF-D17): the white space after it goes where there's some before it. */
  let squeeze = false;
  const push = (text: string, st: Style, extra: Partial<Span> = {}, pl: Placed = {}) => {
    if (!text) return;
    squeeze = false;
    out.push({
      text,
      role: st.role,
      attrs: st.attrs,
      ...(st.clear ? { clear: st.clear } : {}),
      src: line,
      ...extra,
      ...pl,
    });
  };
  const L = (n: number) => ctx.opts.lines?.[n - 1];
  const text = (value: string, st: Style, extra: Partial<Span> = {}, pos?: Position) => {
    if (st.pre) {
      const shown = expandTabs(sanitize(value));
      const end = pos && pos.start.line === pos.end.line ? pos.end.column - 1 : undefined;
      push(shown, st, extra, pos && !shown.includes("\n") ? place(shown, L(line), pos.start.column - 1, end) : {});
      return;
    }
    let movedLine = false;
    let cut = 0;
    // Soft line breaks become spaces; each one advances the source line.
    // A tab in prose or a table cell is whitespace; the width function gives it no columns.
    let v = sanitize(value).replace(/\t/g, " ");
    const before = out[out.length - 1];
    if (squeeze && (!before || /\s$/.test(before.text))) {
      const lead = /^\s*/.exec(v)![0];
      line += lead.split("\n").length - 1;
      movedLine = lead.includes("\n");
      cut = movedLine ? 0 : lead.length;
      v = v.slice(lead.length);
      // `oil %%a note%%.`: the space before it goes too, where what follows closes the sentence.
      if (before && CLOSING.test(v)) {
        before.text = before.text.replace(/\s+$/, "");
        if (!before.text) out.pop();
      }
    }
    const parts = v.split("\n");
    parts.forEach((p, i) => {
      if (i > 0) {
        line++;
        // Between two Chinese or Japanese characters a soft break is no space at all, as those
        // scripts write; Korean spaces its words, and emoji are words of their own.
        const before = graphemes(parts[i - 1]!).at(-1) ?? "";
        const after = graphemes(p)[0] ?? "";
        if (!(joinsWithoutSpace(before) && joinsWithoutSpace(after))) push(" ", st, extra);
      }
      let pl: Placed = {};
      const source = pos ? L(line) : undefined;
      if (pos && source !== undefined) {
        // Bounded by the node: its end on its last line, the line's end before it.
        const to = line === pos.end.line ? pos.end.column - 1 : source.length;
        const from =
          i === 0 && !movedLine
            ? pos.start.column - 1 + cut
            : line === pos.end.line
              ? pos.end.column - 1 - p.length
              : source.replace(/[ \t]+$/, "").length - p.length;
        pl = place(p, source, Math.max(0, from), to);
        // A line after the first, not as written there (an escape): walked from where its text starts, past a
        // quote's markers.
        if ((i > 0 || movedLine) && pl.map) pl = place(p, source, /^[ \t>]*/.exec(source)![0].length, to);
      }
      push(p, st, extra, pl);
    });
  };
  const walk = (ns: PhrasingContent[], st: Style, extra: Partial<Span> = {}) => {
    for (const [i, n] of ns.entries()) {
      if (n.position) line = n.position.start.line;
      switch (n.type) {
        case "htmlInline": {
          const next = htmlStyle(st, n.data?.html);
          walk(n.children, next, n.data?.html?.mark ? { ...extra, bg: "highlight" } : extra);
          break;
        }
        case "text":
          text(n.value, st, extra, n.position as Position | undefined);
          break;
        case "strong":
          walk(
            n.children,
            {
              ...st,
              role: st.role === "text" || st.role === "quote" ? "strong" : st.role,
              attrs: st.attrs | A_BOLD,
              clear: (st.clear ?? 0) & ~A_BOLD,
            },
            extra,
          );
          break;
        case "emphasis":
          walk(
            n.children,
            {
              ...st,
              role: st.role === "text" ? "emphasis" : st.role,
              attrs: st.attrs | A_ITALIC,
              clear: (st.clear ?? 0) & ~A_ITALIC,
            },
            extra,
          );
          break;
        case "delete":
          walk(
            n.children,
            {
              ...st,
              role: st.role === "text" ? "strike" : st.role,
              attrs: st.attrs | A_STRIKE,
              clear: (st.clear ?? 0) & ~A_STRIKE,
            },
            extra,
          );
          break;
        case "highlight":
          // Obsidian's `==highlight==` (DF-D17): on its own background, what's inside it (a link, code) too.
          walk(n.children, { ...st, role: "highlight", attrs: st.attrs }, { ...extra, bg: "highlight" });
          break;
        case "comment":
          // Obsidian's `%%comment%%`: hidden while reading (source mode and the lens show the text as typed).
          squeeze = true;
          break;
        case "inlineCode": {
          const shown = expandTabs(sanitize(n.value).replace(/\n/g, " "), 2);
          let style: Style = { role: "code_inline", attrs: 0 };
          let more: Partial<Span> = extra;
          // A scratch entry's place (`**At:** `path:12-20``, D229): a link to its lines, underlined to say so.
          if (extra.link === undefined && isAtRef(ns, i)) {
            const id = addLink(ctx, {
              kind: "ref",
              target: n.value,
              heading: null,
              text: n.value,
              status: "unknown",
              src: line,
            });
            style = { role: "code_inline", attrs: A_UNDERLINE };
            more = { ...extra, link: id };
          }
          const parts = codeParts(n.value, n.position as Position | undefined, L);
          if (!parts) push(shown, style, more);
          else
            parts.forEach((part, k) => {
              // A line break in it is drawn as a space, which has no place; each line's code is placed on its line.
              if (k) push(" ", style, more);
              line = part.line;
              push(part.text, style, more, part.from < 0 ? {} : place(part.text, L(part.line), part.from, part.to));
            });
          break;
        }
        case "inlineMath": {
          // Maths as Unicode text (12.11); one that can't be, as written.
          const u = mathText(n.value);
          const shown = sanitize(u ?? `$${n.value}$`).replace(/\n/g, " ");
          const mp = n.position;
          const ms = L(line);
          const pl: Placed =
            u == null && mp && ms !== undefined && mp.start.line === mp.end.line
              ? place(shown, ms, mp.start.column - 1, mp.end.column - 1)
              : {};
          push(shown, { role: "math", attrs: st.attrs }, extra, pl);
          break;
        }
        case "break":
          push("\n", st);
          break;
        case "link":
          linkNode(n.url, n.children, st, n.position?.start.line ?? line, extra, n.position as Position | undefined);
          break;
        case "linkReference": {
          const url = ctx.definitions.get(n.identifier.toLowerCase());
          // Its address is its definition's, written elsewhere: drawn with no text, it has no place here.
          if (url !== undefined) linkNode(url, n.children, st, line, extra);
          else walk(n.children, st, extra);
          break;
        }
        case "image":
        case "imageReference": {
          const url = n.type === "image" ? n.url : (ctx.definitions.get(n.identifier.toLowerCase()) ?? "");
          const alt = sanitize(n.alt || url.split("/").pop() || "image").replace(/\s*\n\s*/g, " ");
          // Inside a link (a badge: [![alt](img)](url)) the image is that link's text: it follows
          // the link, not the image.
          const id =
            extra.link ??
            addLink(ctx, {
              kind: "image",
              target: url,
              heading: null,
              text: alt,
              status: status(ctx, "image", url),
              src: line,
            });
          // A note's (`![x](note.md)`, 20.1) where it isn't drawn in place — beside other text, or not
          // there — is a reference to an embed, as `![[note]]`'s was; a picture's is a picture's.
          const note = NOTE_URL.test(url.split("#")[0]!);
          const lead = `${note ? ctx.opts.glyphs.embed : ctx.opts.glyphs.image} `;
          const one = n.position && n.position.start.line === n.position.end.line;
          const altPl =
            n.position && n.type === "image"
              ? place(sanitize(alt), L(line), n.position.start.column + 1, one ? n.position.end.column - 1 : undefined)
              : {};
          push(
            `${lead}${sanitize(alt)}`,
            { role: note ? "embed" : "image", attrs: 0 },
            { link: id },
            altPl.at === undefined && !altPl.map
              ? {}
              : {
                  map: [...new Array(lead.length).fill(-1), ...mapOf(altPl, sanitize(alt).length)],
                  ...(altPl.ends ? { ends: [...new Array(lead.length).fill(-1), ...altPl.ends] } : {}),
                },
          );
          if (ctx.opts.showUrls && url) push(` <${sanitize(url)}>`, { role: "url", attrs: 0 });
          break;
        }
        case "footnoteReference": {
          const id = addLink(ctx, {
            kind: "footnote",
            target: n.identifier,
            heading: null,
            text: n.identifier,
            status: "resolved",
            src: line,
          });
          const label = sanitize(n.label ?? n.identifier);
          const c = n.position ? n.position.start.column - 1 : -1;
          const fsrc = L(line);
          const ok = c >= 0 && fsrc?.startsWith(`[^${label}]`, c);
          push(
            `[${label}]`,
            { role: "footnote", attrs: 0 },
            { link: id },
            // A column per unit, as maps go: a character of two units (an emoji) is two.
            ok ? { map: [c, ...Array.from({ length: label.length }, (_, k) => c + 2 + k), c + 2 + label.length] } : {},
          );
          break;
        }
        default:
          if ((n.type as string) === "wikiLink") wiki(n as unknown as WikiLink, st, extra);
          else if ((n.type as string) === "hashtag") {
            // A tag (1.6): followed, the notes that carry it.
            const name = (n as unknown as Hashtag).value;
            const id = addLink(ctx, {
              kind: "tag",
              target: name,
              heading: null,
              text: `#${name}`,
              status: "resolved",
              src: line,
            });
            const tagPos = (n as unknown as { position?: Position }).position;
            push(
              `#${sanitize(name)}`,
              { role: "tag", attrs: st.attrs },
              { link: id },
              tagPos ? place(`#${sanitize(name)}`, L(line), tagPos.start.column - 1, tagPos.end.column - 1) : {},
            );
          } else if ("children" in n) walk((n as unknown as Parents).children as PhrasingContent[], st, extra);
          else if ("value" in n)
            text(String((n as { value: unknown }).value), st, extra, (n as { position?: Position }).position);
      }
    }
  };
  const linkNode = (
    url: string,
    children: PhrasingContent[],
    st: Style,
    at: number,
    around: Partial<Span> = {},
    lpos?: Position,
  ) => {
    const visible = textOf({ type: "paragraph", children });
    const s = status(ctx, "markdown", url);
    const id = addLink(ctx, { kind: "markdown", target: url, heading: null, text: visible || url, status: s, src: at });
    const role: Role = s === "unresolved" ? "link_unresolved" : "link";
    // What the file says (21.9): its text, or, a link without text of its own, its target as written —
    // no form made up for the screen.
    // On a highlight's background, inside one.
    const bg = around.bg ? { bg: around.bg } : {};
    if (children.length) walk(children, { ...st, role, attrs: st.attrs }, { ...bg, link: id });
    else {
      // No text: the address drawn, placed after the link's `[](` (and a `<` around it), never searched for.
      const ls = L(at);
      const shown = sanitize(url);
      let u = lpos && ls !== undefined && lpos.start.line === lpos.end.line ? lpos.start.column - 1 : -1;
      if (u >= 0 && ls!.startsWith("[](", u)) {
        u += 3;
        while (ls![u] === " " || ls![u] === "\t") u++;
        if (ls![u] === "<") u++;
      } else u = -1;
      push(
        shown,
        { ...st, role, attrs: st.attrs },
        { ...bg, link: id },
        u >= 0 ? place(shown, ls, u, lpos!.end.column - 1) : {},
      );
    }
    const external = /^[a-z][a-z0-9+.-]*:/i.test(url);
    // The URL after the text, unless the text already is it (www. autolinks, empty link text).
    const same = url === visible || ["mailto:", "http://", "https://"].some((scheme) => url === `${scheme}${visible}`);
    if (ctx.opts.showUrls && external && children.length && !same) {
      push(` <${sanitize(url)}>`, { role: "url", attrs: 0 });
    }
  };
  const wiki = (w: WikiLink, st: Style, around: Partial<Span> = {}) => {
    const kind = w.embed ? "embed" : "wiki";
    const s = status(ctx, kind, w.target);
    // A picture embedded by name, as Obsidian writes one: `|300` and `|240x180` its size, not words.
    const picture = w.embed && IMAGE_FILE.test(w.target);
    const alias = picture && w.alias && SIZE.test(w.alias.trim()) ? null : w.alias;
    const shown =
      alias ??
      (picture ? w.target.split("/").pop()! : null) ??
      (!w.target
        ? w.heading
          ? `#${w.heading}`
          : w.block
            ? `^${w.block}`
            : w.value
        : w.heading
          ? `${w.target} › ${w.heading}`
          : w.block
            ? `${w.target} ^${w.block}`
            : w.target);
    // A block's `^id` rides as the heading does (`#^id`): followed, it lands on its block.
    const id = addLink(ctx, {
      kind,
      target: w.target,
      heading: w.heading ?? (w.block ? `^${w.block}` : null),
      text: shown,
      status: s,
      src: line,
    });
    const role: Role = picture
      ? "image"
      : w.embed
        ? "embed"
        : s === "unresolved"
          ? "link_unresolved"
          : s === "ambiguous"
            ? "link_ambiguous"
            : "wikilink";
    const prefix = picture ? `${ctx.opts.glyphs.image} ` : w.embed ? `${ctx.opts.glyphs.embed} ` : "";
    // What's drawn is parts of the text between the brackets (after `[[`, `![[`), each placed where it's written.
    const wpos = (w as unknown as { position?: Position }).position;
    const wsrc = L(line);
    let map: number[] | undefined;
    if (wpos && wsrc !== undefined) {
      const base = wpos.start.column - 1 + (w.embed ? 3 : 2);
      const wend = wpos.start.line === wpos.end.line ? wpos.end.column - 1 : undefined;
      map = [
        ...new Array<number>(prefix.length).fill(-1),
        ...partsMap(wikiParts(w.value, w, sanitize(shown)), wsrc, base, wend),
      ];
    }
    push(
      prefix + sanitize(shown),
      { ...st, role, attrs: st.attrs },
      { ...(around.bg ? { bg: around.bg } : {}), link: id },
      map ? { map } : {},
    );
  };
  walk(nodes, style);
  return out;
}

/**
 * An inline code span's code a part per line, each with its line, as a paragraph's text is cut, whether or not the
 * note's lines are given, so the layout is the same either way. With them, where each part is written: on its first
 * line after the backticks (and the one space a pair of them strips), on a later one after the container's markers,
 * its last before the closing backticks; else `from` is -1. Null where its text isn't drawn as written (a tab, a
 * character sanitizing removes): drawn whole, without a place, never searched for.
 */
function codeParts(
  value: string,
  pos: Position | undefined,
  lineAt: (n: number) => string | undefined,
): { text: string; line: number; from: number; to: number }[] | null {
  if (!pos || value.includes("\t") || sanitize(value) !== value) return null;
  const first = lineAt(pos.start.line);
  const open = first === undefined ? 0 : (/^`+/.exec(first.slice(pos.start.column - 1))?.[0].length ?? 0);
  let from = pos.start.column - 1 + open;
  // The parse strips one space from each end where the code both starts and ends with one (a line's end counts) and
  // isn't spaces alone: then the first drawn character is the one after it.
  const last = lineAt(pos.end.line);
  const close = pos.end.column - 1 - open;
  const endsBlank =
    last !== undefined &&
    (close <= 0 ||
      last[close - 1] === " " ||
      (pos.end.line > pos.start.line && /^[ \t>]*$/.test(last.slice(0, close))));
  if (open && first![from] === " " && endsBlank && /[^ \n]/.test(value)) from++;
  const texts = value.split("\n");
  return texts.map((text, k) => {
    const line = pos.start.line + k;
    const source = lineAt(line);
    if (!open || source === undefined) return { text, line, from: -1, to: -1 };
    return {
      text,
      line,
      from: k ? /^[ \t>]*/.exec(source)![0].length : from,
      to: k === texts.length - 1 ? pos.end.column - 1 - open : source.length,
    };
  });
}
