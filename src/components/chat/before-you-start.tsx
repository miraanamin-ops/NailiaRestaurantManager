"use client";
import { primary } from "./styles";

// Shown once, before setup's first question (review of 11 Dec 2026): how long it
// takes, what to have ready, and that it can be left and picked up again. The app
// shows the same words (mobile/src/app/setup.tsx BeforeYouStart).
export const READY_LIST = ["Your menu: photos or a PDF", "A till export of the last year (CSV or Excel), if you have one", "Your staff list", "Your logo", "Your Google login"];

export function BeforeYouStart({ name, onStart }: { name: string | null; onStart: () => void }) {
  return (
    <section aria-labelledby="before-start" className="mx-auto max-w-lg space-y-5 rounded-3xl border border-ink-700 bg-ink-900 p-6">
      <div className="space-y-2">
        <h1 id="before-start" className="text-[24px] font-semibold text-mist [text-wrap:balance]">
          Before you start{name ? `, ${name}` : ""}
        </h1>
        <p className="text-[15px] leading-relaxed text-fog">Setup takes about 30 minutes, in 10 short chapters. Dina asks, you tap or type.</p>
      </div>
      <div className="space-y-2">
        <h2 className="text-[13px] font-semibold uppercase tracking-wide text-fog">Have these ready</h2>
        <ul className="space-y-2">
          {READY_LIST.map((x) => (
            <li key={x} className="flex gap-3 text-[15px] text-mist">
              <span aria-hidden className="text-signal">✓</span>
              {x}
            </li>
          ))}
        </ul>
      </div>
      <p className="text-[14px] leading-relaxed text-fog">Don’t have something to hand? Skip it. You can stop any time and pick up where you left off.</p>
      <button type="button" onClick={onStart} className={`${primary} w-full`}>
        Let’s start
      </button>
    </section>
  );
}
