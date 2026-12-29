// What a crash report may carry (checklist item 11: "no customer details in reports").
// Pure, no imports, so the web app's tests can check it (tests/app-crash-scrub.test.ts).
//
// Kept: the error, its stack, the screen it happened on, the app version, the phone
// model and OS, and the trail of screens and API calls (method, path, status) before it.
// Removed: anything a person typed or the server said that could name someone: email
// addresses, phone numbers, web addresses' query strings, tokens in report and link
// paths, console logs (they can print drafts and customer names), the user, request
// bodies, cookies, headers, and extra data.

type Crumb = { category?: string; message?: string; data?: Record<string, unknown>; [k: string]: unknown };
type Frameless = { value?: string; [k: string]: unknown };
export type ScrubbableEvent = {
  message?: string | { message?: string; [k: string]: unknown };
  exception?: { values?: Frameless[] };
  breadcrumbs?: Crumb[];
  user?: unknown;
  request?: unknown;
  extra?: unknown;
  contexts?: Record<string, unknown>;
  tags?: Record<string, unknown>;
  [k: string]: unknown;
};

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// UK and international numbers: +44 7700 900123, 07700900123, (020) 7946 0000.
const PHONE = /(?:\+|\b0)\d[\d\s().-]{7,}\d/g;
// Secret parts of our own links: /report/<token>, /rota/<token>, ?t=..., ?s=...
const TOKEN_PATH = /\/(report|rota|r|review|reward|offer|confirm|delete|unsubscribe|feedback|export|templates)\/[^/?#\s]+/gi;

export function scrubText(text: string): string {
  return text
    .replace(EMAIL, '[email]')
    .replace(TOKEN_PATH, (_m, part: string) => `/${part}/[id]`)
    .replace(/([?&])[^=&#\s]+=[^&#\s]*/g, '$1[q]')
    .replace(PHONE, '[phone]');
}

// A web address as path only: no query, no fragment, tokens replaced.
export function scrubUrl(url: string): string {
  const noQuery = url.split(/[?#]/)[0];
  return scrubText(noQuery);
}

const KEEP_CRUMBS = new Set(['navigation', 'http', 'fetch', 'xhr', 'app.lifecycle', 'device.event', 'touch', 'sentry.event', 'sentry.transaction']);

function scrubCrumb(c: Crumb): Crumb | null {
  if (!c.category || !KEEP_CRUMBS.has(c.category)) return null; // console logs and anything unknown
  const out: Crumb = { ...c };
  if (typeof out.message === 'string') out.message = scrubText(out.message);
  if (c.category === 'http' || c.category === 'fetch' || c.category === 'xhr') {
    const d = c.data ?? {};
    out.data = {
      method: d.method,
      status_code: d.status_code,
      ...(typeof d.url === 'string' ? { url: scrubUrl(d.url) } : {}),
    };
  } else if (c.category === 'navigation') {
    const d = c.data ?? {};
    out.data = {
      ...(typeof d.from === 'string' ? { from: scrubUrl(d.from) } : {}),
      ...(typeof d.to === 'string' ? { to: scrubUrl(d.to) } : {}),
    };
  } else if (c.category === 'touch') {
    // Which button, never what was on it: the label can be a customer's name or a draft.
    out.message = undefined;
    out.data = undefined;
  } else {
    out.data = undefined;
  }
  return out;
}

// Typed loosely on purpose: Sentry's own event and breadcrumb types are passed straight in.
export function scrubEvent<E extends object>(event: E): E {
  const out = { ...event } as ScrubbableEvent;
  delete out.user;
  delete out.request;
  delete out.extra;
  if (typeof out.message === 'string') out.message = scrubText(out.message);
  else if (out.message && typeof out.message.message === 'string') out.message = { ...out.message, message: scrubText(out.message.message) };
  if (out.exception?.values) {
    out.exception = { ...out.exception, values: out.exception.values.map((v) => (typeof v.value === 'string' ? { ...v, value: scrubText(v.value) } : v)) };
  }
  if (out.breadcrumbs) out.breadcrumbs = out.breadcrumbs.map(scrubCrumb).filter((c): c is Crumb => c !== null);
  if (out.contexts) {
    // Device and OS are fine; React's component stack can carry props, so it goes.
    const { react: _react, ...rest } = out.contexts as Record<string, unknown>;
    out.contexts = rest;
  }
  return out as E;
}

export function scrubBreadcrumb<C extends object>(crumb: C): C | null {
  return scrubCrumb(crumb as Crumb) as C | null;
}
