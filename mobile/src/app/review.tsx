// The business review (review fixes, round 4): the same as the website's review page,
// as the app's own screen. Chat's message about it opens this (lib/open-page.ts).
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button, Card, Screen, T, usePalette } from '@/components/ui';
import { Space } from '@/constants/theme';
import { getBusinessReview, LoginNeeded, type BusinessReview } from '@/lib/api';
import { useSession } from '@/lib/session';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function ReviewScreen() {
  const c = usePalette();
  const { restaurantId, signOut } = useSession();
  const [data, setData] = useState<BusinessReview | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await getBusinessReview(restaurantId));
    } catch (err) {
      if (err instanceof LoginNeeded) return signOut();
      setError(true);
    }
  }, [restaurantId, signOut]);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  if (error)
    return (
      <Screen kind="pushed">
        <Card tone="amber">
          <T>Can’t reach DinerAI. Check your signal and try again.</T>
        </Card>
      </Screen>
    );
  if (!data)
    return (
      <Screen kind="pushed">
        <ActivityIndicator style={{ marginTop: Space.l }} />
      </Screen>
    );
  if (data.status !== 'ready')
    return (
      <Screen kind="pushed">
        <Card>
          <T kind="heading">{data.status === 'running' ? 'Working on it' : 'Not yet'}</T>
          <T quiet>{data.status === 'running' ? 'Dina is reviewing your business now. This fills in within about 10 minutes.' : 'Dina hasn’t reviewed your business yet. It starts when setup is finished.'}</T>
        </Card>
      </Screen>
    );

  const { backlog, profile, themes, rivals, planned, posters } = data;
  return (
    <Screen kind="pushed">
      <Card accent>
        <T kind="heading">At a glance</T>
        {data.lines.map((l) => (
          <T key={l}>{l}</T>
        ))}
        <Button label="Go through it in Chat" icon="chatbubble-ellipses-outline" onPress={() => router.push({ pathname: '/conversation', params: { prefill: 'GO' } })} />
      </Card>

      {backlog && (
        <Card>
          <T kind="heading">Review replies</T>
          <T>
            {backlog.unanswered === 0
              ? 'You’ve replied to every review. Nice work.'
              : `${plural(backlog.unanswered, 'review has', 'reviews have')} no reply. Dina has drafted ${plural(backlog.drafted, 'reply', 'replies')}: ${backlog.positiveReady} to 4 and 5 star reviews are ready to approve together, and ${plural(backlog.negative, 'lower rating needs', 'lower ratings need')} a look one at a time. Nothing is posted until you approve it.`}
          </T>
          {backlog.unanswered > 0 && <Button label="Open the Inbox" kind="plain" onPress={() => router.navigate('/inbox')} />}
        </Card>
      )}

      {profile && (
        <Card>
          <T kind="heading">Google profile: {profile.score}/100</T>
          {profile.items.map((i) => (
            <View key={i.key} style={[styles.row, { borderColor: c.border }]}>
              <T style={{ flex: 1 }}>{i.label}</T>
              <T kind="mono" style={{ color: i.points < i.max ? c.amber : c.tint }}>
                {i.points}/{i.max}
              </T>
            </View>
          ))}
          {profile.steps.length ? (
            <>
              <T kind="label" quiet style={{ marginTop: Space.s }}>
                Things only you can change in Google
              </T>
              {profile.steps.map((s) => (
                <T key={s.label}>
                  <T style={{ fontWeight: '600' }}>{s.label}: </T>
                  {s.text}
                </T>
              ))}
            </>
          ) : null}
          {profile.asks.length ? <T quiet>To finish the rest, Dina needs: {profile.asks.join('; ')}.</T> : null}
        </Card>
      )}

      {themes && (themes.praises.length || themes.complaints.length) ? (
        <Card>
          <T kind="heading">What customers say</T>
          {themes.summary ? <T>{themes.summary}</T> : null}
          {themes.praises.length ? <T>👍 They love: {themes.praises.join(', ')}.</T> : null}
          {themes.complaints.map((x) => (
            <T key={x.label}>
              👎 {x.label} ({plural(x.count, 'review', 'reviews')}){x.example ? `: “${x.example}”` : ''}
            </T>
          ))}
          {themes.action ? <T style={{ fontWeight: '600' }}>💡 {themes.action}</T> : null}
        </Card>
      ) : null}

      {rivals && (
        <Card>
          <T kind="heading">You vs nearby rivals</T>
          {rivals.ours && (
            <View style={[styles.row, { borderColor: c.border }]}>
              <T style={{ flex: 1, fontWeight: '700', color: c.tint }}>{data.name} (you)</T>
              <T kind="mono">
                {rivals.ours.rating.toFixed(1)} · {rivals.ours.count}
              </T>
            </View>
          )}
          {rivals.list.map((x) => (
            <View key={x.id} style={[styles.row, { borderColor: c.border }]}>
              <T style={{ flex: 1 }}>{x.name}</T>
              <T kind="mono" quiet>
                {x.rating?.toFixed(1) ?? '-'} · {x.count ?? '-'}
              </T>
            </View>
          ))}
          {!rivals.list.length && <T quiet>No restaurants of the same kind within a mile.</T>}
          <T kind="small" quiet>
            Rating · number of reviews, from Google Maps, just now. The 5 closest with the same main category, within a mile.
          </T>
        </Card>
      )}

      {planned.length > 0 && (
        <Card>
          <T kind="heading">Planned for the next 30 days</T>
          {planned.map((d) => (
            <View key={d.id} style={{ gap: 2 }}>
              <T style={{ fontWeight: '600' }}>
                {d.kind === 'email_campaign' ? '📧 Email campaign' : '📍 Google post'}
                {d.audience ? ` for ${d.audience}` : ''}
              </T>
              <T kind="small" quiet numberOfLines={3}>
                {d.status === 'pending' ? 'Waiting for your approval. ' : ''}
                {d.content}
              </T>
            </View>
          ))}
        </Card>
      )}

      {posters.length > 0 && (
        <Card>
          <T kind="heading">Your QR poster</T>
          <T>Print it and put it by the till or on the tables: customers scan it to join your list.</T>
          {posters.map((p) => (
            <Button key={p.size} label={`Download ${p.size}`} kind="plain" onPress={() => WebBrowser.openBrowserAsync(p.url)} />
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Space.s, paddingVertical: Space.s, borderTopWidth: StyleSheet.hairlineWidth },
});
