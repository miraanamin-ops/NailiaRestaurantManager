// The tab badges (review fixes, round 4): Inbox shows how many things are waiting
// (and the app icon's badge matches it); Chat, Reports and Today show a dot when
// something new arrived since the owner last opened that tab. The server says when
// each last had something new (/api/app/badges); this phone remembers when each tab
// was last opened (so the dots are per phone, which is enough for one owner).
import * as SecureStore from 'expo-secure-store';
import { createContext, use, useCallback, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';

import { api } from '@/lib/api';
import { setBadge } from '@/lib/notifications';
import { useSession } from '@/lib/session';

export type DotTab = 'chat' | 'reports' | 'today';
type Times = { inbox: number; chat: string | null; reports: string | null; today: string | null };
type Badges = { inbox: number; dot: Record<DotTab, boolean>; seen: (tab: DotTab) => void; refresh: () => void };

const KEY = (tab: DotTab) => `dinerai.seen.${tab}`;
const showDot = (latest: string | null, seen: string | null) => Boolean(latest && (!seen || Date.parse(latest) > Date.parse(seen)));
const BadgesContext = createContext<Badges>({ inbox: 0, dot: { chat: false, reports: false, today: false }, seen: () => {}, refresh: () => {} });
export const useBadges = () => use(BadgesContext);

export function BadgesProvider({ children }: PropsWithChildren) {
  const { signedIn, restaurantId } = useSession();
  const [times, setTimes] = useState<Times | null>(null);
  const [seenAt, setSeenAt] = useState<Record<DotTab, string | null>>({ chat: null, reports: null, today: null });
  const busy = useRef(false);

  useEffect(() => {
    Promise.all((['chat', 'reports', 'today'] as DotTab[]).map(async (t) => [t, await SecureStore.getItemAsync(KEY(t)).catch(() => null)] as const)).then((pairs) =>
      setSeenAt(Object.fromEntries(pairs) as Record<DotTab, string | null>),
    );
  }, []);

  const refresh = useCallback(async () => {
    if (!signedIn || !restaurantId || busy.current) return;
    busy.current = true;
    try {
      const t = await api<Times>(`/api/app/badges?r=${encodeURIComponent(restaurantId)}`);
      setTimes(t);
      setBadge(t.inbox);
    } catch {
      // Badges are a nicety: try again next time.
    } finally {
      busy.current = false;
    }
  }, [signedIn, restaurantId]);

  useEffect(() => {
    // Next tick, not inside the effect itself (React's rule against cascading renders).
    const first = setTimeout(refresh, 0);
    const every = setInterval(refresh, 60_000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => {
      clearTimeout(first);
      clearInterval(every);
      sub.remove();
    };
  }, [refresh]);

  const seen = useCallback((tab: DotTab) => {
    const now = new Date().toISOString();
    setSeenAt((x) => ({ ...x, [tab]: now }));
    SecureStore.setItemAsync(KEY(tab), now).catch(() => {});
  }, []);

  const dot = { chat: showDot(times?.chat ?? null, seenAt.chat), reports: showDot(times?.reports ?? null, seenAt.reports), today: showDot(times?.today ?? null, seenAt.today) };
  return <BadgesContext value={{ inbox: times?.inbox ?? 0, dot, seen, refresh }}>{children}</BadgesContext>;
}
