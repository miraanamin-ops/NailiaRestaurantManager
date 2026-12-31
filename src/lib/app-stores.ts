// Where to download the DinerAI app. Set APP_STORE_URL and PLAY_STORE_URL in Vercel
// once the app is in the stores; until then pages say it's on its way.
export function appStoreLinks(env: Record<string, string | undefined> = process.env) {
  const links: { label: string; href: string }[] = [];
  if (env.APP_STORE_URL?.startsWith("https://")) links.push({ label: "App Store (iPhone)", href: env.APP_STORE_URL });
  if (env.PLAY_STORE_URL?.startsWith("https://")) links.push({ label: "Google Play (Android)", href: env.PLAY_STORE_URL });
  return links;
}

export type StoreLink = ReturnType<typeof appStoreLinks>[number];

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// The welcome email after a website sign-up (launch checklist item 25): get the app,
// with a button per store. Null until at least one store address is set, so nobody
// gets an email pointing at an app they can't download yet.
export function welcomeEmail(w: { ownerName: string; restaurantName: string; links: StoreLink[]; setupUrl: string }) {
  if (!w.links.length) return null;
  const first = w.ownerName.trim().split(/\s+/)[0];
  const lines = [
    `Welcome to DinerAI${first ? `, ${first}` : ""}.`,
    `Get the DinerAI app for ${w.restaurantName}: your morning brief and anything urgent arrive as notifications, and you approve everything with one tap. Log in with the email and password you just chose.`,
    `Not finished setting up? Carry on in the app or on the website, wherever you left off.`,
  ];
  const buttons = w.links.map((l) => `<a href="${esc(l.href)}" style="display:inline-block;margin:0 8px 8px 0;background:#0b0c0a;color:#ffffff;padding:12px 18px;border-radius:999px;text-decoration:none;font-weight:600">${esc(l.label)}</a>`).join("");
  const html = `<div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;line-height:1.5;color:#1c1917">${lines.map((l) => `<p style="margin:0 0 12px">${esc(l)}</p>`).join("")}<p style="margin:20px 0">${buttons}</p><p style="margin:0;font-size:14px"><a href="${esc(w.setupUrl)}" style="color:#1c1917">Carry on setting up on the website</a></p></div>`;
  const stores = w.links.map((l) => `${l.label}: ${l.href}`).join("\n");
  const text = [...lines, stores, `Carry on setting up on the website: ${w.setupUrl}`].join("\n\n");
  return { subject: "Welcome to DinerAI: get the app", text, html };
}
