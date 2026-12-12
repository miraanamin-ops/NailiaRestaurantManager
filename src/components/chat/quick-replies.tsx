"use client";
import { ChoiceList } from "./choice-list";
import type { ChatOption } from "./types";

// Tap-to-answer choices under one of Dina's messages, in setup's one list look
// (choice-list.tsx). Once answered they stay as a record of the choice (the picked
// one ticked) and can't be pressed again.
export function QuickReplies({ options, onPick, disabled = false, chosenId }: { options: ChatOption[]; onPick: (o: ChatOption) => void; disabled?: boolean; chosenId?: string }) {
  return <ChoiceList mode="button" label="Quick replies" options={options} picked={chosenId ? [chosenId] : []} disabled={disabled} onTap={(o) => onPick(options.find((x) => x.id === o.id)!)} />;
}
