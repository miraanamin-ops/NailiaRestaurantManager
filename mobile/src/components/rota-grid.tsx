// The full rota as a week grid (review fixes, round 4): people down the side, days
// across, shift times in the cells, open shifts marked. The names stay put while the
// days scroll sideways, so it reads on the smallest iPhone.
import { ScrollView, StyleSheet, View } from 'react-native';

import { T, usePalette } from '@/components/ui';
import { Space } from '@/constants/theme';
import type { AppRotaWeek } from '@/lib/api';

// "5pm–11:30pm" -> "5p–11:30p"
const compact = (time: string) => time.replace(/am/g, 'a').replace(/pm/g, 'p');
const NAME_W = 92;
const DAY_W = 66;

export function rotaRows(week: AppRotaWeek) {
  const people = new Map<string, { name: string; role: string; cells: string[][] }>();
  const open: string[][] = week.days.map(() => []);
  week.days.forEach((d, i) => {
    for (const s of d.shifts) {
      if (!s.name) {
        open[i].push(`${compact(s.time)}\n${s.role}`);
        continue;
      }
      const p = people.get(s.name) ?? { name: s.name, role: s.role, cells: week.days.map(() => []) };
      p.cells[i].push(compact(s.time));
      people.set(s.name, p);
    }
  });
  return { people: [...people.values()].sort((a, b) => a.role.localeCompare(b.role) || a.name.localeCompare(b.name)), open };
}

export function RotaGrid({ week }: { week: AppRotaWeek }) {
  const c = usePalette();
  const { people, open } = rotaRows(week);
  const anyOpen = open.some((x) => x.length);
  const line = { borderColor: c.border };
  const head = (d: AppRotaWeek['days'][number]) => d.label.split(' ')[0].slice(0, 3);
  return (
    <View style={[styles.wrap, line, { backgroundColor: c.card }]}>
      <View style={{ width: NAME_W }}>
        <View style={[styles.cell, styles.headCell, line, { width: NAME_W }]} />
        {people.map((p) => (
          <View key={p.name} style={[styles.cell, styles.nameCell, line, { width: NAME_W }]}>
            <T kind="small" style={{ fontWeight: '600' }} numberOfLines={1}>
              {p.name}
            </T>
            <T kind="small" quiet numberOfLines={1}>
              {p.role}
            </T>
          </View>
        ))}
        {anyOpen && (
          <View style={[styles.cell, styles.nameCell, line, { width: NAME_W }]}>
            <T kind="small" style={{ fontWeight: '600', color: c.ember }}>
              Open
            </T>
            <T kind="small" quiet>
              Nobody yet
            </T>
          </View>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator>
        <View>
          <View style={styles.rowFlex}>
            {week.days.map((d) => (
              <View key={d.date} style={[styles.cell, styles.headCell, line, { width: DAY_W, backgroundColor: d.closed ? c.background : undefined }]}>
                <T kind="small" style={{ fontWeight: '700' }}>
                  {head(d)}
                </T>
                <T kind="small" quiet>
                  {d.closed ? 'Closed' : d.date.slice(8).replace(/^0/, '')}
                </T>
              </View>
            ))}
          </View>
          {people.map((p) => (
            <View key={p.name} style={styles.rowFlex}>
              {p.cells.map((cell, i) => (
                <View key={i} style={[styles.cell, line, { width: DAY_W, backgroundColor: week.days[i].closed ? c.background : undefined }]}>
                  <T kind="small" quiet={!cell.length} style={{ fontVariant: ['tabular-nums'] }}>
                    {cell.length ? cell.join('\n') : '·'}
                  </T>
                </View>
              ))}
            </View>
          ))}
          {anyOpen && (
            <View style={styles.rowFlex}>
              {open.map((cell, i) => (
                <View key={i} style={[styles.cell, line, { width: DAY_W, backgroundColor: cell.length ? c.emberSoft : undefined }]}>
                  <T kind="small" style={{ color: cell.length ? c.ember : c.textSecondary }}>
                    {cell.length ? cell.join('\n') : '·'}
                  </T>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  rowFlex: { flexDirection: 'row' },
  cell: { minHeight: 52, padding: Space.xs + 2, borderRightWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, justifyContent: 'center' },
  headCell: { minHeight: 44 },
  nameCell: { gap: 1 },
});
