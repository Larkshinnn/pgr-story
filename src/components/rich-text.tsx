import { Fragment } from "react";
import { parseRichText, type RichNode } from "@/lib/story/rich-text";

function render(nodes: RichNode[]): React.ReactNode {
  return nodes.map((n, i) => {
    if (typeof n === "string") return <Fragment key={i}>{n}</Fragment>;
    switch (n.tag) {
      case "br":
        return <br key={i} />;
      case "i":
        return <em key={i}>{render(n.children)}</em>;
      case "b":
        return <strong key={i}>{render(n.children)}</strong>;
      case "u":
        return <u key={i}>{render(n.children)}</u>;
      case "s":
        return <s key={i}>{render(n.children)}</s>;
      case "color":
        return (
          <span key={i} className="rt-color" style={{ "--c": normalizeColor(n.value) } as React.CSSProperties}>
            {render(n.children)}
          </span>
        );
      case "ruby":
        return (
          <ruby key={i}>
            {render(n.children)}
            <rt>{n.value}</rt>
          </ruby>
        );
      default:
        return <Fragment key={i}>{render(n.children)}</Fragment>;
    }
  });
}

/** Accepts "#rrggbb", "#rrggbbaa", "rrggbb" or a CSS colour name; anything else falls back to inherit. */
function normalizeColor(v: string): string {
  const s = v.trim();
  if (/^#?[0-9a-f]{3,8}$/i.test(s)) return s.startsWith("#") ? s : `#${s}`;
  if (/^[a-z]+$/i.test(s)) return s;
  return "currentColor";
}

/** Game rich text rendered as React elements (never as raw HTML). */
export function RichText({ text, playerName }: { text: string; playerName: string }) {
  return <>{render(parseRichText(text.replaceAll("[player name]", playerName)))}</>;
}
