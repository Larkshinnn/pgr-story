/**
 * Parses the Unity-style rich text used in the game script into a small node tree.
 *
 * Only formatting tags are interpreted. Anything else in angle brackets — e.g.
 * `<//MPA-01>`, `<figure>`, `<name=...>` — is story text (glitched AI speech and the
 * like) and is kept literally. Byte escapes such as `{226|153|170}` are UTF-8 bytes
 * and are decoded (that one is "♪").
 */

export type RichNode =
  | string
  | { tag: "br" }
  | { tag: "i" | "b" | "u" | "s" | "span"; children: RichNode[] }
  | { tag: "color"; value: string; children: RichNode[] }
  | { tag: "ruby"; value: string; children: RichNode[] };

type ParentNode = Exclude<RichNode, string | { tag: "br" }>;

const OPEN = /^<(i|b|u|s|ud|o|link|color|size|phonetic)(?:=([^<>]*))?>$/i;
const CLOSE = /^<\/(i|b|u|s|ud|o|link|color|size|phonetic)>$/i;
const TOKEN = /(<\/?[a-z]+(?:=[^<>]*)?>|<para\\>|\{\d{1,3}(?:\|\s*\d{1,3}\s*)+\})/gi;

function decodeBytes(token: string): string {
  const bytes = token
    .slice(1, -1)
    .split("|")
    .map((n) => Number.parseInt(n.trim(), 10));
  if (bytes.some((b) => !Number.isFinite(b) || b > 255)) return token;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(bytes));
  } catch {
    return token;
  }
}

function makeNode(name: string, value: string | undefined): ParentNode {
  switch (name) {
    case "i":
    case "b":
    case "u":
      return { tag: name, children: [] };
    case "s":
      return { tag: "s", children: [] };
    case "ud":
      return { tag: "u", children: [] };
    case "color":
      return value ? { tag: "color", value: value.trim(), children: [] } : { tag: "span", children: [] };
    case "phonetic":
      return value ? { tag: "ruby", value: value.trim(), children: [] } : { tag: "span", children: [] };
    default: // size, o, link: keep the text, drop the styling
      return { tag: "span", children: [] };
  }
}

export function parseRichText(input: string): RichNode[] {
  const text = input.replace(/\\n/g, "\n");
  const root: RichNode[] = [];
  const stack: { name: string; node: ParentNode }[] = [];
  const append = (n: RichNode) => {
    const target = stack.length ? stack[stack.length - 1].node.children : root;
    const last = target[target.length - 1];
    if (typeof n === "string" && typeof last === "string") target[target.length - 1] = last + n;
    else target.push(n);
  };

  for (const part of text.split(TOKEN)) {
    if (!part) continue;
    if (part === "<para\\>") {
      append({ tag: "br" });
      continue;
    }
    if (part.startsWith("{")) {
      append(decodeBytes(part));
      continue;
    }
    const open = OPEN.exec(part);
    if (open) {
      const name = open[1].toLowerCase();
      // `<size>` without a value is used as a (broken) closing tag in the source.
      if (name === "size" && open[2] === undefined) {
        const at = stack.map((x) => x.name).lastIndexOf("size");
        if (at >= 0) stack.length = at;
        continue;
      }
      const node = makeNode(name, open[2]);
      append(node);
      stack.push({ name, node });
      continue;
    }
    const close = CLOSE.exec(part);
    if (close) {
      const at = stack.map((x) => x.name).lastIndexOf(close[1].toLowerCase());
      if (at >= 0) stack.length = at;
      continue;
    }
    append(part);
  }
  return root;
}

/** Plain text (tags removed, escapes decoded) — for metadata and alt text. */
export function richToPlain(input: string): string {
  const walk = (nodes: RichNode[]): string =>
    nodes.map((n) => (typeof n === "string" ? n : n.tag === "br" ? "\n" : walk(n.children))).join("");
  return walk(parseRichText(input));
}

/** Tag/escape tokens that a translation must preserve (multiset, sorted). */
export function markupTokens(input: string): string[] {
  return (input.match(/<[^<>]{1,80}>|\{\d{1,3}(?:\|\s*\d{1,3}\s*)+\}/g) ?? []).sort();
}
