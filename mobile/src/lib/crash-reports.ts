// Crash reports (Sentry, free plan; checklist item 11). Off unless the build has
// EXPO_PUBLIC_SENTRY_DSN, and never in a development build (__DEV__), so testing on the
// laptop's server sends nothing. Every report and breadcrumb goes through crash-scrub.ts
// first: no customer details, no owner email, no tokens.
import * as Sentry from '@sentry/react-native';

import { scrubBreadcrumb, scrubEvent } from './crash-scrub';

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;
export const crashReportsOn = Boolean(DSN) && !__DEV__;

export function startCrashReports() {
  if (!crashReportsOn) return;
  Sentry.init({
    dsn: DSN,
    environment: process.env.EXPO_PUBLIC_API_URL?.includes('app.dinerai.co.uk') ? 'production' : 'testing',
    sendDefaultPii: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    // Crashes only: no performance tracing, no session replay (both would use up the
    // free plan and replay would film the owner's screen).
    tracesSampleRate: 0,
    enableAutoSessionTracking: true, // the crash-free rate per release
    maxBreadcrumbs: 50,
    beforeSend: (event) => scrubEvent(event),
    beforeBreadcrumb: (crumb) => scrubBreadcrumb(crumb),
  });
}

// Which restaurant a crash came from helps find it in our logs; the id is a random
// UUID, not a name. Cleared on log out.
export function crashReportRestaurant(restaurantId: string | null) {
  if (!crashReportsOn) return;
  Sentry.setTag('restaurant', restaurantId ?? 'none');
}

export const wrapRoot = <P extends Record<string, unknown>>(C: React.ComponentType<P>) => (crashReportsOn ? Sentry.wrap(C) : C);
