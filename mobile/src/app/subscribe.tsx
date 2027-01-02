// "Start your free month" (phase 4): the App Store / Google Play subscription. First
// month free, then the store's monthly price (shown, as Apple and Google require; the
// website's prices and payment are never shown or linked here). No offer codes on either
// phone: FOUNDER is for website sign-ups only (the owner's call, 10 Dec). Once the store
// tells our server (a few seconds), the restaurant moves on to setup with Dina by itself.
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';

import { Button, Card, IconTile, ListRow, Logo, Pill, Screen, T } from '@/components/ui';
import { Space } from '@/constants/theme';
import { API_URL } from '@/lib/api';
import { buy, monthlyPlan, purchasesReady, restore, type Plan } from '@/lib/purchases';
import { useSession } from '@/lib/session';

const WAIT_MS = 45_000;

export default function Subscribe() {
  const { restaurantId, me, reloadMe, signOut } = useSession();
  const name = me?.restaurants.find((r) => r.id === restaurantId)?.name ?? 'your restaurant';
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(() => purchasesReady() && Boolean(restaurantId));
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const stopWaiting = useRef(false);

  useEffect(() => {
    if (!restaurantId || !purchasesReady()) return;
    monthlyPlan(restaurantId)
      .then(setPlan)
      .catch(() => setNote('The App Store couldn’t be reached. Check your signal and try again.'))
      .finally(() => setLoading(false));
  }, [restaurantId]);
  useEffect(
    () => () => {
      stopWaiting.current = true;
    },
    [],
  );

  // Paid: wait for the store's message to reach our server (the screen changes by itself).
  const waitForServer = useCallback(async () => {
    setWaiting(true);
    const until = Date.now() + WAIT_MS;
    while (!stopWaiting.current && Date.now() < until) {
      await reloadMe();
      await new Promise((r) => setTimeout(r, 2500));
    }
    if (!stopWaiting.current) {
      setWaiting(false);
      setNote('Your free month has started, and we’re still waiting to hear from the store. Tap “Check again” in a moment.');
    }
  }, [reloadMe]);

  async function start(useFounder = false) {
    if (!restaurantId || !plan) return;
    setBusy(true);
    setNote(null);
    try {
      if (await buy(restaurantId, plan, useFounder)) await waitForServer();
    } catch {
      setNote('That didn’t go through, and you haven’t been charged. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function restoreIt() {
    if (!restaurantId) return;
    setBusy(true);
    try {
      if (await restore(restaurantId)) await waitForServer();
      else setNote('No DinerAI subscription found on this Apple or Google account.');
    } catch {
      setNote('Couldn’t restore just now. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const page = (path: string) => () => WebBrowser.openBrowserAsync(`${API_URL}${path}`);
  return (
    <Screen>
      <View style={styles.top}>
        <Logo size={24} />
        <Pill label="First month free" tone="signal" dot />
      </View>
      <T kind="title">Start your free month</T>
      <T quiet>Your manager for {name}: reviews answered, Google kept fresh, offers that bring people back, and a forecast every morning. You approve everything.</T>

      <Card>
        {(
          [
            ['gift-outline', 'Your first month is free', 'Nothing to pay today'],
            ['chatbubbles-outline', 'Set up with Dina', 'About 15 minutes, mostly taps'],
            ['shield-checkmark-outline', 'Nothing goes out without you', 'Every reply, post and offer waits for your approval'],
            ['close-circle-outline', 'Cancel any time', 'In your phone’s settings, in a few taps'],
          ] as const
        ).map(([icon, title, sub], i, all) => (
          <ListRow key={title} title={title} sub={sub} lead={<IconTile name={icon} tone="signal" />} last={i === all.length - 1} />
        ))}
      </Card>

      {loading ? (
        <ActivityIndicator />
      ) : !purchasesReady() ? (
        <Card accent>
          <T>Paying in the app isn’t switched on in this version yet. If you have an invite code, log out and sign up again with it.</T>
        </Card>
      ) : waiting ? (
        <Card>
          <ActivityIndicator />
          <T style={styles.center}>Starting your free month…</T>
        </Card>
      ) : plan ? (
        <>
          <Button label="Start my free month" onPress={() => start()} busy={busy} />
          <T kind="small" quiet style={styles.center}>
            Free for one month, then {plan.price} a month, renewing automatically until you cancel. Cancel at least 24 hours before the month ends in your {Platform.OS === 'ios' ? 'Apple ID' : 'Google Play'} subscriptions.
          </T>
        </>
      ) : (
        <Card>
          <T>The subscription isn’t available just now. Please try again in a moment.</T>
        </Card>
      )}

      {note && (
        <Card accent>
          <T>{note}</T>
          {note.includes('Check again') && <Button label="Check again" kind="plain" onPress={() => reloadMe()} />}
        </Card>
      )}

      {purchasesReady() && !waiting && (
        <>
          {/* FOUNDER is Android only: on iPhone it's the free month, then the monthly price (the owner's call, 12 Nov). */}
          <Button label="Restore a purchase" kind="plain" onPress={restoreIt} disabled={busy} />
        </>
      )}

      <View style={styles.links}>
        <Button label="Terms of use" kind="plain" onPress={page('/terms')} />
        <Button label="Privacy" kind="plain" onPress={page('/privacy')} />
      </View>
      <Button label="Log out" kind="plain" onPress={signOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: Space.s },
  center: { textAlign: 'center' },
  links: { flexDirection: 'row', justifyContent: 'center', gap: Space.s },
});
