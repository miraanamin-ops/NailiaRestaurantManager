// "Connect Google" in the app (review fixes, round 1): no website login needed. The
// server gives us Google's sign-in link; Google's answer comes back to the app
// (dinerai://google), and the app finishes the link with its own login. The whole
// flow is described in the web app's src/lib/google/app-connect-rules.ts.
import * as WebBrowser from 'expo-web-browser';
import { Alert } from 'react-native';

import { api } from '@/lib/api';

type Finish = { status: 'linked'; title: string; importError?: string | null } | { status: 'pick'; connectionId: string; locations: { account: string; location: string; title: string; address: string | null }[] } | { status: 'error'; message: string };

const RETURN = 'dinerai://google';

// Is this one of setup's "Connect Google" links? (The website's page needs a website login.)
export const isGoogleConnect = (href: string) => href.includes('/settings/google');

// Runs the whole thing. Returns what to tell the owner, or null if they cancelled.
export async function connectGoogle(restaurantId: string): Promise<string | null> {
  let url: string;
  try {
    url = (await api<{ url: string }>('/api/app/google', { method: 'POST', body: { r: restaurantId } })).url;
  } catch {
    return "Google sign-in isn't available right now. You can add us as a Manager instead.";
  }
  const result = await WebBrowser.openAuthSessionAsync(url, RETURN);
  if (result.type !== 'success') return null;
  const p = queryOf(result.url);
  let out = await api<Finish>('/api/app/google/finish', { method: 'POST', body: p });
  if (out.status === 'pick') {
    const picked = await chooseLocation(out.locations);
    if (!picked) return 'Nothing was linked. Tap Connect Google to try again.';
    out = await api<Finish>('/api/app/google/link', { method: 'POST', body: { r: restaurantId, connectionId: out.connectionId, account: picked.account, location: picked.location } });
  }
  if (out.status === 'error') return out.message;
  if (out.status === 'linked') return out.importError ? `Linked ${out.title}, but copying your details didn't finish. We'll try again.` : `Linked ${out.title}.`;
  return null;
}

// code, state and error from dinerai://google?... (read by hand: React Native's URL
// has no searchParams on every version).
function queryOf(url: string) {
  const out: Record<string, string> = {};
  for (const pair of (url.split('?')[1] ?? '').split('#')[0].split('&')) {
    const [k, v = ''] = pair.split('=');
    if (k === 'code' || k === 'state' || k === 'error') out[k] = decodeURIComponent(v.replace(/\+/g, ' '));
  }
  return out;
}

// More than one Business Profile: the owner picks theirs.
function chooseLocation(locations: { account: string; location: string; title: string; address: string | null }[]) {
  return new Promise<(typeof locations)[number] | null>((resolve) => {
    Alert.alert(
      'Which one is yours?',
      'This Google account manages more than one Business Profile.',
      [...locations.slice(0, 8).map((l) => ({ text: l.address ? `${l.title}, ${l.address.split(',')[0]}` : l.title, onPress: () => resolve(l) })), { text: 'Cancel', style: 'cancel' as const, onPress: () => resolve(null) }],
      { cancelable: true, onDismiss: () => resolve(null) },
    );
  });
}
