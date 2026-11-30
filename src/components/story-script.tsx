import type { Block, ChoiceOption, Unit } from "@/lib/story/flow";
import type { Dict, Lang } from "@/lib/i18n";
import { ChoiceBlock } from "./choice-block";
import { GameImage } from "./game-image";
import { RichText } from "./rich-text";

interface Ctx {
  lang: Lang;
  t: Dict;
  lines: Record<string, string> | null;
  speakers: Record<string, string>;
  /** Id of the first scene image, loaded eagerly (it is usually the largest thing on screen). */
  firstScene?: number;
}

const SYSTEM = /^(system|broadcast|radio|computer|terminal|announcement|ai)\b/i;

/** A text unit in the reader's language, with the English original alongside when translated. */
function Text({ unit, ctx }: { unit: Unit; ctx: Ctx }) {
  const translated = ctx.lang === "id" ? ctx.lines?.[unit.key] : undefined;
  const fallback = ctx.lang === "id" && translated === undefined;
  return (
    <>
      <span className="text" lang={fallback ? "en" : undefined}>
        <RichText text={translated ?? unit.en} playerName={translated !== undefined ? ctx.t.commandant : "Commandant"} />
      </span>
      {translated !== undefined && (
        <span className="orig text" lang="en">
          <RichText text={unit.en} playerName="Commandant" />
        </span>
      )}
    </>
  );
}

function speakerName(name: string, ctx: Ctx): string {
  if (name.includes("[player name]")) return name.replaceAll("[player name]", ctx.t.commandant);
  return ctx.lang === "id" ? (ctx.speakers[name] ?? name) : name;
}

function BlockView({ b, ctx }: { b: Block; ctx: Ctx }) {
  switch (b.kind) {
    case "scene":
      return (
        <figure className={b.insert ? "mx-auto w-full max-w-md" : "-mx-4 sm:mx-0"}>
          <GameImage path={b.image} alt={ctx.t.sceneAlt} className="sm:rounded-xl" preload={b.id === ctx.firstScene} />
        </figure>
      );

    case "location":
      return (
        <div className="flex items-center gap-3 font-sans text-xs uppercase tracking-[0.18em] text-muted">
          <span className="h-px flex-1 bg-border" />
          <span className="text-center">
            {b.title && <Text unit={b.title} ctx={ctx} />}
            {b.subtitles.map((s) => (
              <span key={s.key} className="block normal-case tracking-normal">
                <Text unit={s} ctx={ctx} />
              </span>
            ))}
          </span>
          <span className="h-px flex-1 bg-border" />
        </div>
      );

    case "title":
      return (
        <div className="py-6 text-center">
          {b.title && (
            <div className="text-[1.6em] font-semibold leading-tight">
              <Text unit={b.title} ctx={ctx} />
            </div>
          )}
          {b.content && (
            <div className="mt-1 text-muted">
              <Text unit={b.content} ctx={ctx} />
            </div>
          )}
          {b.content2 && (
            <div className="mt-1 text-muted">
              <Text unit={b.content2} ctx={ctx} />
            </div>
          )}
        </div>
      );

    case "caption":
      return (
        <div className={`px-2 text-center ${b.style === "review" ? "font-semibold" : "italic text-muted"}`}>
          {b.sub && (
            <div className="mb-1 font-sans text-xs not-italic uppercase tracking-wider text-muted">
              <Text unit={b.sub} ctx={ctx} />
            </div>
          )}
          <Text unit={b.text} ctx={ctx} />
        </div>
      );

    case "line": {
      if (!b.speaker) {
        return (
          <p className="text-muted">
            <Text unit={b.text} ctx={ctx} />
          </p>
        );
      }
      const system = SYSTEM.test(b.speaker);
      return (
        <div className={system ? "rounded-lg border border-border bg-surface px-3 py-2 font-mono text-[0.88em]" : ""}>
          <div
            className={`font-sans text-[0.72em] font-bold uppercase tracking-wider ${system ? "text-muted" : "text-accent"}`}
          >
            {speakerName(b.speaker, ctx)}
          </div>
          <p>
            <Text unit={b.text} ctx={ctx} />
          </p>
        </div>
      );
    }

    case "choice": {
      const label = ctx.t.choice;
      const optionLabel = (o: ChoiceOption) => (
        <>
          {[o.text, ...o.alt].map((u, i) => (
            <span key={u.key}>
              {i > 0 && <span className="text-muted"> / </span>}
              <Text unit={u} ctx={ctx} />
            </span>
          ))}
        </>
      );
      const only = b.options.length === 1 ? b.options[0] : null;
      if (only && only.alt.length === 0) {
        return (
          <div className="border-l-2 border-accent pl-3">
            <div className="font-sans text-[0.72em] font-bold uppercase tracking-wider text-muted">
              {ctx.t.commandant}
            </div>
            <p>
              <Text unit={only.text} ctx={ctx} />
            </p>
          </div>
        );
      }
      if (b.options.every((o) => o.blocks.length === 0)) {
        const all = b.options.flatMap((o) => [o.text, ...o.alt]);
        return (
          <div className="rounded-xl border border-border bg-surface p-3 sm:p-4">
            <div className="mb-2 font-sans text-xs font-semibold uppercase tracking-wider text-muted">{label}</div>
            <ul className="space-y-1.5">
              {all.map((u) => (
                <li key={u.key} className="flex gap-2">
                  <span className="text-accent" aria-hidden="true">
                    ›
                  </span>
                  <span>
                    <Text unit={u} ctx={ctx} />
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 font-sans text-xs text-muted">{ctx.t.choiceSame}</p>
          </div>
        );
      }
      return (
        <ChoiceBlock
          label={label}
          options={b.options.map((o) => ({
            label: optionLabel(o),
            content: o.blocks.length ? (
              <BlockList blocks={o.blocks} ctx={ctx} />
            ) : (
              <p className="font-sans text-sm text-muted">{ctx.t.noExtraDialogue}</p>
            ),
          }))}
        />
      );
    }
  }
}

function BlockList({ blocks, ctx }: { blocks: Block[]; ctx: Ctx }) {
  return (
    <>
      {blocks.map((b, i) => (
        <BlockView key={`${b.kind}-${b.id}-${i}`} b={b} ctx={ctx} />
      ))}
    </>
  );
}

export function StoryScript({ blocks, ...ctx }: { blocks: Block[] } & Omit<Ctx, "firstScene">) {
  const firstScene = blocks.find((b) => b.kind === "scene")?.id;
  return (
    <div className="script space-y-5">
      <BlockList blocks={blocks} ctx={{ ...ctx, firstScene }} />
    </div>
  );
}
