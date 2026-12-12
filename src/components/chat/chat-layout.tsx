"use client";
import { useEffect, useRef } from "react";
import { ChoiceCards } from "./choice-cards";
import { Composer } from "./composer";
import { ConfirmationCard } from "./confirmation-card";
import { DishCheckCard, ForwardCard, LinkCard, StepsCard } from "./how-to-cards";
import { DinaAvatar, MessageBubble } from "./message-bubble";
import { ProgressBar } from "./progress-bar";
import { QuestionCard } from "./question-card";
import { QuickReplies } from "./quick-replies";
import { RecapCard } from "./recap-card";
import { SkipButton } from "./skip-button";
import { SummaryCard } from "./summary-card";
import { TypingIndicator } from "./typing-indicator";
import type { ChatMessage, ChatOption, ChoiceCard, ProgressData } from "./types";
import { UploadCard } from "./upload-card";

// The web chat with Dina, drawn from props only (the page that talks to the
// server owns the state). Phone first: one column, the header and progress at the
// top, the typing box and "Skip for now" pinned at the bottom. From laptop width,
// the steps sit open in a sidebar.

export type ChatHandlers = {
  onSend: (text: string) => void;
  onPick: (messageId: string, option: ChatOption) => void;
  onChoose: (messageId: string, card: ChoiceCard) => void;
  onFiles: (messageId: string, files: File[]) => void;
  onConfirm: (messageId: string, changes: Record<string, string>) => void;
  onSkip: () => void;
  onJump: (stepKey: string) => void;
  // One of code's question cards or a recap, answered (guide): what was picked, any words typed.
  onAnswer?: (messageId: string, answer: { choiceIds: string[]; text?: string; label: string; grid?: Record<string, string[] | "unsure">; staffing?: Record<string, { min: number; per: number | null }> }) => void;
};

export function ChatLayout({
  restaurantName,
  progress,
  messages,
  typing,
  skippable,
  chosen = {},
  uploadStatus = {},
  stepsOpen = false,
  status = null,
  error = null,
  whatsappHref = null,
  exitHref = null,
  handlers,
}: {
  restaurantName: string;
  progress: ProgressData;
  messages: ChatMessage[];
  typing: boolean;
  skippable: boolean;
  // What the owner picked under each message (by message id), to keep it highlighted.
  chosen?: Record<string, string>;
  uploadStatus?: Record<string, string>;
  // The phone step list starts open (previews).
  stepsOpen?: boolean;
  // While Dina works: what she is doing (shown next to the typing dots).
  status?: string | null;
  // A problem to show above the typing box (e.g. she could not be reached).
  error?: string | null;
  // Where "Continue on WhatsApp" goes (the same setup, carried on there).
  whatsappHref?: string | null;
  // The way out to the owner's dashboard (Pilot Zero, 2 Nov: "I'm stuck on the chat").
  exitHref?: string | null;
  handlers: ChatHandlers;
}) {
  // The newest message in view: straight there when the chat opens, smoothly as new ones arrive.
  const end = useRef<HTMLDivElement>(null);
  const opened = useRef(false);
  useEffect(() => {
    end.current?.scrollIntoView?.({ behavior: opened.current ? "smooth" : "auto", block: "end" });
    opened.current = true;
  }, [messages.length, typing]);

  return (
    <div className="dai-app flex min-h-dvh flex-col bg-ink-950 text-mist">
      <header className="sticky top-0 z-20 border-b border-ink-800 bg-ink-950/95 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-5xl items-center gap-3 px-4 pt-3 lg:pb-3">
          <DinaAvatar size={40} />
          <div className="min-w-0 flex-1">
            <p className="text-[16px] font-semibold leading-tight text-mist">Dina</p>
            <p className="truncate text-[13px] text-fog">Your DinerAI manager · setting up {restaurantName}</p>
          </div>
          {exitHref && (
            <a
              href={exitHref}
              className="inline-flex min-h-11 shrink-0 items-center rounded-full px-3 text-[14px] font-medium text-fog transition hover:text-mist focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
            >
              Dashboard
            </a>
          )}
          {whatsappHref && (
            <a
              href={whatsappHref}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-ink-700 px-3 text-[14px] font-medium text-mist transition hover:border-fog focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
            >
              <span aria-hidden className="size-2 rounded-full bg-signal" />
              <span className="sm:hidden">Get the app</span>
              <span className="hidden sm:inline">Get the DinerAI app</span>
            </a>
          )}
        </div>
        <div className="mx-auto w-full max-w-5xl px-4 pb-2 lg:hidden">
          <ProgressBar progress={progress} onJump={handlers.onJump} defaultOpen={stepsOpen} />
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-5xl flex-1 gap-8 px-4">
        <aside className="hidden w-64 shrink-0 pt-6 lg:block">
          <div className="sticky top-24">
            <ProgressBar progress={progress} onJump={handlers.onJump} variant="sidebar" />
          </div>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col">
          <ol aria-label="Conversation with Dina" className="flex-1 space-y-4 py-6">
            {messages.map((m, i) => {
              const prev = messages[i - 1];
              return (
                <li key={m.id}>
                  <MessageBubble role={m.role} text={m.text} heading={m.component?.type === "question" ? m.component.card.title : undefined} showAvatar={!(prev && prev.role === "dina" && m.role === "dina")}>
                    {m.role === "dina" && m.component ? <Component message={m} chosen={chosen[m.id]} uploadStatus={uploadStatus[m.id]} handlers={handlers} /> : null}
                  </MessageBubble>
                </li>
              );
            })}
            {typing && (
              <li>
                <TypingIndicator status={status} />
              </li>
            )}
          </ol>
          <div ref={end} />
          <div className="sticky bottom-0 -mx-4 border-t border-ink-800 bg-ink-950/95 px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-2 backdrop-blur-md">
            {error && (
              <p role="alert" className="mb-2 rounded-xl border border-ember/50 bg-ember/10 px-3 py-2 text-[14px] text-mist">
                {error}
              </p>
            )}
            {skippable && (
              <div className="flex justify-center">
                <SkipButton onSkip={handlers.onSkip} disabled={typing} label={progress.chapter ? "Do this chapter later" : undefined} />
              </div>
            )}
            <Composer onSend={handlers.onSend} disabled={typing} />
          </div>
        </main>
      </div>
    </div>
  );
}

function Component({ message, chosen, uploadStatus, handlers }: { message: ChatMessage; chosen?: string; uploadStatus?: string; handlers: ChatHandlers }) {
  const c = message.component!;
  const done = Boolean(message.answered);
  switch (c.type) {
    case "quick_replies":
      return <QuickReplies options={c.options} disabled={done} chosenId={chosen} onPick={(o) => handlers.onPick(message.id, o)} />;
    case "choice_cards":
      return <ChoiceCards cards={c.cards} quote={c.quote} disabled={done} chosenId={chosen} onPick={(card) => handlers.onChoose(message.id, card)} />;
    case "upload":
      return <UploadCard accept={c.accept} multiple={c.multiple} label={c.label} disabled={done} status={uploadStatus} onFiles={(f) => handlers.onFiles(message.id, f)} />;
    case "confirmation":
      return <ConfirmationCard card={c.card} disabled={done} onConfirm={(ch) => handlers.onConfirm(message.id, ch)} />;
    case "summary":
      return <SummaryCard summary={c.summary} />;
    case "steps":
      return (
        <StepsCard
          title={c.title}
          steps={c.steps}
          note={c.note}
          video={c.video}
          actions={c.actions}
          disabled={done}
          chosenId={chosen}
          onAction={(o) => handlers.onPick(message.id, o)}
        />
      );
    case "forward":
      return <ForwardCard intro={c.intro} text={c.text} />;
    case "link":
      return <LinkCard label={c.label} href={c.href} hint={c.hint} onOpen={c.continueLabel && !done ? () => handlers.onPick(message.id, { id: "opened", label: c.continueLabel! }) : undefined} />;
    case "question":
      return (
        <QuestionCard
          data={c.card}
          disabled={done}
          uploadStatus={uploadStatus}
          onAnswer={(a) => handlers.onAnswer?.(message.id, a)}
          onFiles={(f) => handlers.onFiles(message.id, f)}
        />
      );
    case "recap":
      return <RecapCard recap={c.recap} disabled={done} onAnswer={(id, label) => handlers.onAnswer?.(message.id, { choiceIds: [id], label })} />;
    case "dish_check":
      return (
        <DishCheckCard
          dish={c.dish}
          section={c.section}
          suggested={c.suggested}
          position={c.position}
          total={c.total}
          actions={c.actions}
          disabled={done}
          chosenId={chosen}
          onAction={(o) => handlers.onPick(message.id, o)}
        />
      );
  }
}
