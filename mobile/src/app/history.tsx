// More > History (review fixes, round 4): everything decided, sent or expired, by type,
// newest first. A tap opens the thing itself (the rota, the email, the Google post),
// as the Inbox shows it. Expired items say "Not sent: expired".
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CardViewFull } from '@/components/card-view';
import { Button, Card, Pill, Screen, T, usePalette } from '@/components/ui';
import { MaxWidth, Space } from '@/constants/theme';
import { getHistory, getHistoryItem, LoginNeeded, type HistoryItem, type InboxCard } from '@/lib/api';
import { useSession } from '@/lib/session';

const GROUPS: { key: HistoryItem['group'] | 'all'; title: string }[] = [
  { key: 'all', title: 'All' },
  { key: 'rotas', title: 'Rotas' },
  { key: 'emails', title: 'Emails and offers' },
  { key: 'posts', title: 'Google posts' },
  { key: 'replies', title: 'Review replies' },
  { key: 'expired', title: 'Expired' },
  { key: 'other', title: 'Other' },
];
const when = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

export default function HistoryScreen() {
  const c = usePalette();
  const { restaurantId, signOut } = useSession();
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [error, setError] = useState(false);
  const [group, setGroup] = useState<(typeof GROUPS)[number]['key']>('all');
  const [open, setOpen] = useState<{ card: InboxCard; status: string } | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItems((await getHistory(restaurantId)).items);
    } catch (err) {
      if (err instanceof LoginNeeded) return signOut();
      setError(true);
    }
  }, [restaurantId, signOut]);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function show(id: string) {
    setOpening(id);
    try {
      setOpen(await getHistoryItem(restaurantId, id));
    } catch (err) {
      if (err instanceof LoginNeeded) return signOut();
    } finally {
      setOpening(null);
    }
  }

  const shown = (items ?? []).filter((i) => group === 'all' || i.group === group);
  const groups = GROUPS.filter((g) => g.key === 'all' || (items ?? []).some((i) => i.group === g.key));
  return (
    <Screen kind="pushed">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {groups.map((g) => (
          <Pressable key={g.key} onPress={() => setGroup(g.key)} accessibilityRole="button" accessibilityState={{ selected: group === g.key }} style={[styles.chip, { borderColor: group === g.key ? c.tint : c.border, backgroundColor: group === g.key ? c.signalSoft : 'transparent' }]}>
            <T kind="small" style={{ fontWeight: '600' }}>
              {g.title}
            </T>
          </Pressable>
        ))}
      </ScrollView>
      {error && (
        <Card tone="amber">
          <T>Can’t reach DinerAI. Check your signal and try again.</T>
        </Card>
      )}
      {items === null && !error ? <ActivityIndicator style={{ marginTop: Space.l }} /> : null}
      {items && !shown.length ? (
        <Card>
          <T quiet>Nothing here yet. What you approve, delete or let expire shows here.</T>
        </Card>
      ) : null}
      {shown.length ? (
        <Card>
          {shown.map((i, n) => (
            <Pressable key={i.id} onPress={() => show(i.id)} accessibilityRole="button" style={({ pressed }) => [styles.row, n > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }, { opacity: pressed ? 0.7 : 1 }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <T style={{ fontWeight: '600' }} numberOfLines={1}>
                  {i.title}
                </T>
                <T kind="small" quiet numberOfLines={2}>
                  {i.preview}
                </T>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <T kind="mono" quiet>
                  {when(i.at)}
                </T>
                {opening === i.id ? <ActivityIndicator size="small" /> : <Pill label={i.status} tone={i.group === 'expired' ? 'amber' : i.status === 'Deleted' ? undefined : 'signal'} />}
              </View>
            </Pressable>
          ))}
        </Card>
      ) : null}

      <Modal visible={Boolean(open)} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: c.background }} edges={['bottom', 'left', 'right']}>
          <View style={[styles.sheetHead, { borderColor: c.border }]}>
            <View style={{ flex: 1 }}>
              <T kind="heading" numberOfLines={1}>
                {open?.card.title}
              </T>
              <T kind="small" quiet>
                {open?.status}
              </T>
            </View>
            <Button label="Close" kind="plain" small onPress={() => setOpen(null)} />
          </View>
          <ScrollView contentContainerStyle={styles.sheet}>
            {open ? (
              open.card.view ? (
                <CardViewFull card={open.card} />
              ) : (
                <T selectable>{open.card.body}</T>
              )
            ) : null}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { gap: Space.s, paddingBottom: Space.s },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: Space.m, paddingVertical: Space.s, minHeight: 40, justifyContent: 'center' },
  row: { flexDirection: 'row', gap: Space.s, paddingVertical: Space.s + 4, minHeight: 56, alignItems: 'center' },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: Space.s, padding: Space.m, borderBottomWidth: StyleSheet.hairlineWidth },
  sheet: { padding: Space.m, gap: Space.m, width: '100%', maxWidth: MaxWidth, alignSelf: 'center' },
});
