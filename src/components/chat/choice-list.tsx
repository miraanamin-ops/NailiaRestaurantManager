"use client";
import { useState } from "react";

// The one look for every choice in setup (the owner picked "A · List", 12 Dec 2026;
// the app draws the same in mobile/src/components/choice-list.tsx): one card, a row
// per choice, a circle (one) or a square (several) on the right that turns green.
// A row can carry a longer description and colour swatches. Choices with a group
// sit under a heading that opens and closes (the dates question).
//
// mode "pick": rows are radios or checkboxes (a question card).
// mode "button": rows are buttons that answer at once (Dina's quick replies).

export type ListOption = { id: string; label: string; body?: string; swatches?: string[]; group?: string };

export function ChoiceList({
  options,
  picked,
  onTap,
  multi = false,
  disabled = false,
  max,
  mode = "pick",
  label = "Choices",
}: {
  options: ListOption[];
  picked: string[];
  onTap: (o: ListOption) => void;
  multi?: boolean;
  disabled?: boolean;
  max?: number;
  mode?: "pick" | "button";
  label?: string;
}) {
  const groups = [...new Set(options.map((o) => o.group).filter((g): g is string => Boolean(g)))];
  // A group with something picked starts open.
  const [open, setOpen] = useState<string[]>(() => groups.filter((g) => options.some((o) => o.group === g && picked.includes(o.id))));
  const full = Boolean(multi && max && picked.length >= max);

  const row = (o: ListOption) => {
    const on = picked.includes(o.id);
    const blocked = full && !on;
    const role = mode === "button" ? undefined : multi ? "checkbox" : "radio";
    return (
      <button
        key={o.id}
        type="button"
        role={role}
        aria-checked={role ? on : undefined}
        aria-pressed={mode === "button" ? on : undefined}
        disabled={disabled}
        onClick={() => !blocked && onTap(o)}
        className={`flex min-h-[52px] w-full items-center gap-3 border-t border-ink-700 px-4 py-3 text-left transition first:border-t-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal ${
          disabled ? (on ? "" : "opacity-50") : blocked ? "opacity-40" : "hover:bg-ink-850"
        }`}
      >
        {o.swatches?.length ? (
          <span aria-hidden className="flex shrink-0 -space-x-1.5">
            {o.swatches.map((c) => (
              <span key={c} className="h-7 w-7 rounded-full ring-2 ring-ink-900" style={{ background: c }} />
            ))}
          </span>
        ) : null}
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] text-mist">{o.label}</span>
          {o.body ? <span className="mt-1 block whitespace-pre-line break-words text-[14px] leading-relaxed text-fog">{o.body}</span> : null}
          {o.swatches?.length ? <span className="mt-0.5 block font-mono text-[12px] text-fog">{o.swatches.join(" · ")}</span> : null}
        </span>
        <span
          aria-hidden
          className={`grid h-[22px] w-[22px] shrink-0 place-items-center border-2 text-[13px] font-bold text-ink-950 ${multi ? "rounded-md" : "rounded-full"} ${on ? "border-signal bg-signal" : "border-ink-700"}`}
        >
          {on ? "✓" : ""}
        </span>
      </button>
    );
  };

  const loose = options.filter((o) => !o.group);
  return (
    <div className="space-y-2">
      <div role={mode === "button" ? "group" : multi ? "group" : "radiogroup"} aria-label={label} className="overflow-hidden rounded-2xl border border-ink-700 bg-ink-900">
        {groups.map((g) => {
          const isOpen = open.includes(g);
          const count = options.filter((o) => o.group === g && picked.includes(o.id)).length;
          return (
            <div key={g} className="border-t border-ink-700 first:border-t-0">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen((x) => (isOpen ? x.filter((y) => y !== g) : [...x, g]))}
                className="flex min-h-[52px] w-full items-center gap-3 px-4 py-3 text-left font-semibold text-mist hover:bg-ink-850 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal"
              >
                <span className="flex-1">{g}</span>
                {count ? <span className="font-mono text-[12px] text-signal">{count} picked</span> : null}
                <span aria-hidden className="text-fog">
                  {isOpen ? "▴" : "▾"}
                </span>
              </button>
              {isOpen ? <div className="border-t border-ink-700 bg-ink-950/40">{options.filter((o) => o.group === g).map(row)}</div> : null}
            </div>
          );
        })}
        {loose.length ? <div className={groups.length ? "border-t border-ink-700" : ""}>{loose.map(row)}</div> : null}
      </div>
      {multi && max && !disabled ? (
        <p aria-live="polite" className={`text-[13px] ${full ? "text-signal" : "text-fog"}`}>
          {picked.length} of {max} chosen
        </p>
      ) : null}
    </div>
  );
}
