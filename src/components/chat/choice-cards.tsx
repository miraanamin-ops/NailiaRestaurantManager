"use client";
import { ChoiceList } from "./choice-list";
import type { ChoiceCard, Quote } from "./types";

// Choices with a longer example each (e.g. four ways to reply to the same review), in
// setup's one list look (choice-list.tsx). One tap picks.
// quote: the review they answer, shown first (a real one, or the typical one we use).
export function ChoiceCards({
  cards,
  quote,
  onPick,
  disabled = false,
  chosenId,
}: {
  cards: ChoiceCard[];
  quote?: Quote;
  onPick: (c: ChoiceCard) => void;
  disabled?: boolean;
  chosenId?: string;
}) {
  return (
    <div className="space-y-3">
      {quote && (
        <figure className="rounded-2xl border border-ink-700 bg-ink-950 p-4">
          <figcaption className="flex items-center justify-between gap-2 text-[13px] text-fog">
            <span className="font-semibold text-mist">{quote.author}</span>
            <span aria-label={`${quote.rating} out of 5 stars`}>
              {"★".repeat(quote.rating)}
              <span className="text-ink-700">{"★".repeat(5 - quote.rating)}</span>
            </span>
          </figcaption>
          <blockquote className="mt-2 text-[15px] leading-relaxed text-mist">“{quote.text}”</blockquote>
          {!quote.real && <p className="mt-2 text-[12px] text-fog">A typical review, to set your tone.</p>}
        </figure>
      )}
      <ChoiceList options={cards.map((c) => ({ id: c.id, label: c.title, body: c.body }))} picked={chosenId ? [chosenId] : []} disabled={disabled} onTap={(o) => onPick(cards.find((c) => c.id === o.id)!)} />
    </div>
  );
}
