// The one look for every choice in setup (the owner picked "A · List", 12 Dec 2026;
// the website draws the same in src/components/chat/choice-list.tsx): one card, a row
// per choice, a circle (one) or a square (several) on the right that turns green.
// A row can carry a longer description and colour swatches. Choices with a group sit
// under a heading that opens and closes (the dates question).
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { T, usePalette } from '@/components/ui';
import { Brand, Space } from '@/constants/theme';

export type ListOption = { id: string; label: string; body?: string; swatches?: string[]; group?: string };

export function ChoiceList({
  options,
  picked,
  onTap,
  multi = false,
  disabled = false,
  max,
  buttons = false,
}: {
  options: ListOption[];
  picked: string[];
  onTap: (o: ListOption) => void;
  multi?: boolean;
  disabled?: boolean;
  max?: number;
  buttons?: boolean; // rows answer at once (Dina's quick replies)
}) {
  const c = usePalette();
  const groups = [...new Set(options.map((o) => o.group).filter((g): g is string => Boolean(g)))];
  const [open, setOpen] = useState<string[]>(() => groups.filter((g) => options.some((o) => o.group === g && picked.includes(o.id))));
  const full = Boolean(multi && max && picked.length >= max);

  const row = (o: ListOption, i: number) => {
    const on = picked.includes(o.id);
    const blocked = full && !on;
    return (
      <Pressable
        key={o.id}
        onPress={() => !blocked && onTap(o)}
        disabled={disabled}
        accessibilityRole={buttons ? 'button' : multi ? 'checkbox' : 'radio'}
        accessibilityState={buttons ? { selected: on, disabled } : { checked: on, disabled }}
        style={({ pressed }) => [styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }, { opacity: disabled ? (on ? 1 : 0.5) : blocked ? 0.4 : pressed ? 0.7 : 1 }]}>
        {o.swatches?.length ? (
          <View style={styles.swatches}>
            {o.swatches.map((s) => (
              <View key={s} style={[styles.swatch, { backgroundColor: s, borderColor: c.card }]} />
            ))}
          </View>
        ) : null}
        <View style={{ flex: 1, gap: 2 }}>
          <T maxFontSizeMultiplier={1.6}>{o.label}</T>
          {o.body ? (
            <T kind="small" quiet>
              {o.body}
            </T>
          ) : null}
        </View>
        <View style={[styles.mark, { borderRadius: multi ? 6 : 11, borderColor: on ? Brand.signal : c.border, backgroundColor: on ? Brand.signal : 'transparent' }]}>
          {on ? <T style={{ color: Brand.onSignal, fontWeight: '700', fontSize: 13, lineHeight: 16 }}>✓</T> : null}
        </View>
      </Pressable>
    );
  };

  const loose = options.filter((o) => !o.group);
  return (
    <View style={{ gap: Space.xs + 2 }}>
      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]} accessibilityRole={multi || buttons ? undefined : 'radiogroup'}>
        {groups.map((g, gi) => {
          const isOpen = open.includes(g);
          const count = options.filter((o) => o.group === g && picked.includes(o.id)).length;
          return (
            <View key={g} style={gi > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }}>
              <Pressable onPress={() => setOpen((x) => (isOpen ? x.filter((y) => y !== g) : [...x, g]))} accessibilityRole="button" accessibilityState={{ expanded: isOpen }} style={styles.row}>
                <T style={{ flex: 1, fontWeight: '600' }}>{g}</T>
                {count ? (
                  <T kind="mono" style={{ color: c.tint }}>
                    {count} picked
                  </T>
                ) : null}
                <T quiet>{isOpen ? '▴' : '▾'}</T>
              </Pressable>
              {isOpen ? <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border, backgroundColor: c.background }}>{options.filter((o) => o.group === g).map(row)}</View> : null}
            </View>
          );
        })}
        {loose.length ? <View style={groups.length ? { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border } : undefined}>{loose.map(row)}</View> : null}
      </View>
      {multi && max && !disabled ? (
        <T kind="small" quiet={!full} style={full ? { color: c.tint } : undefined} accessibilityLiveRegion="polite">
          {picked.length} of {max} chosen
        </T>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Space.s + 4, paddingHorizontal: Space.m, paddingVertical: Space.s + 4, minHeight: 52 },
  mark: { width: 22, height: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  swatches: { flexDirection: 'row' },
  swatch: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, marginRight: -6 },
});
