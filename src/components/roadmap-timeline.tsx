"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { assetUrl } from "@/lib/assets";

export interface TimelineItem {
  key: string;
  /** Link to the chapter; null when it is not translated yet. */
  href: string | null;
  category: string;
  code?: string;
  title?: string;
  background: string;
}

interface Labels {
  title: string;
  expand: string;
  collapse: string;
  notTranslated: string;
}

/** One chapter card. `wide` = vertical timeline layout (thumbnail on the left). */
function Card({ item, labels, wide }: { item: TimelineItem; labels: Labels; wide: boolean }) {
  const heading = item.code ? `${item.category} ${item.code}` : item.category;
  const body = (
    <>
      <div
        className={`relative shrink-0 overflow-hidden bg-surface-2 ${wide ? "w-28 sm:w-36" : "w-full"} ${item.href ? "" : "opacity-50"}`}
        style={{ aspectRatio: "16 / 9" }}
      >
        <Image src={assetUrl(item.background)} alt="" fill sizes="176px" loading="lazy" className="object-cover" />
      </div>
      <div className="min-w-0 p-2">
        <div className="truncate text-xs font-semibold">{heading}</div>
        {item.title && <div className="line-clamp-2 text-xs leading-snug text-muted">{item.title}</div>}
        {!item.href && <div className="mt-0.5 text-[0.7rem] text-muted">{labels.notTranslated}</div>}
      </div>
    </>
  );
  const box = `flex overflow-hidden rounded-lg border bg-surface ${wide ? "flex-row items-center" : "flex-col"}`;
  return item.href ? (
    <Link href={item.href} className={`${box} border-border transition-colors hover:border-accent`}>
      {body}
    </Link>
  ) : (
    <div className={`${box} border-dashed border-border`}>{body}</div>
  );
}

const dot = (done: boolean) =>
  `h-3 w-3 rounded-full border-2 ${done ? "border-accent bg-accent" : "border-border bg-bg"}`;

/**
 * Reading order as a timeline: horizontal by default (dots on a line, cards alternating above
 * and below, left to right); "Show all" turns it into a vertical timeline.
 */
export function RoadmapTimeline({ items, labels }: { items: TimelineItem[]; labels: Labels }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <section className="mb-12">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">{labels.title}</h2>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-controls="reading-order"
          className="rounded-lg border border-border px-3 py-1 text-sm text-muted transition-colors hover:border-accent hover:text-accent"
        >
          {expanded ? labels.collapse : labels.expand}
        </button>
      </div>

      {expanded ? (
        <ol id="reading-order" aria-label={labels.title} className="relative ml-1.5 space-y-3 border-l-2 border-border pl-6">
          {items.map((item) => (
            <li key={item.key} className="relative">
              <span aria-hidden="true" className={`absolute -left-[1.95rem] top-1/2 -translate-y-1/2 ${dot(!!item.href)}`} />
              <Card item={item} labels={labels} wide />
            </li>
          ))}
        </ol>
      ) : (
        <div className="-mx-4 overflow-x-auto px-4 pb-2">
          <ol id="reading-order" aria-label={labels.title} className="relative flex h-[25rem] w-max px-14">
            <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-border" />
            {items.map((item, i) => {
              const below = i % 2 === 1;
              return (
                <li key={item.key} className="relative w-24 shrink-0">
                  <span aria-hidden="true" className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 ${dot(!!item.href)}`} />
                  <span
                    aria-hidden="true"
                    className={`absolute left-1/2 h-5 w-px -translate-x-1/2 bg-border ${below ? "top-[calc(50%+0.375rem)]" : "bottom-[calc(50%+0.375rem)]"}`}
                  />
                  <div
                    className={`absolute left-1/2 w-44 -translate-x-1/2 ${below ? "top-[calc(50%+1.6rem)]" : "bottom-[calc(50%+1.6rem)]"}`}
                  >
                    <Card item={item} labels={labels} wide={false} />
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}
