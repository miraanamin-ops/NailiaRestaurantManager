// Connecting Google from the phone app (review fixes, round 1, item 10). Pure.
//
// The app has no website login, so:
//   1. the app asks /api/app/google for Google's sign-in link (a signed state: this
//      owner's email and restaurant, marked app, 15 minutes)
//   2. Google sends the browser back to /api/google/callback, which hands the code
//      straight on to the app (dinerai://google?code=...&state=...)
//   3. the app sends the code and state to /api/app/google/finish with its own login;
//      only then is the code used, and only if the state names this same owner.
// So a sign-in link sent to someone else can never connect their Google to the
// sender's restaurant: their app (logged in as them) is refused.

export const APP_GOOGLE_RETURN = "dinerai://google";

// Where the callback sends the app: Google's answer, passed on untouched.
export function appReturnUrl(params: URLSearchParams) {
  const out = new URLSearchParams();
  for (const k of ["code", "state", "error"]) {
    const v = params.get(k);
    if (v) out.set(k, v);
  }
  return `${APP_GOOGLE_RETURN}?${out}`;
}

// May this owner finish this sign-in? The state must be an app one, theirs, for one of their restaurants.
export function appStateProblem(state: { r: string | null; as: string; email: string; app?: boolean } | null, owner: { email: string; restaurantIds: string[] }): string | null {
  if (!state) return "expired";
  if (!state.app || state.as !== "owner" || !state.r) return "not_app";
  if (state.email.toLowerCase() !== owner.email.toLowerCase()) return "other_login";
  if (!owner.restaurantIds.includes(state.r)) return "not_yours";
  return null;
}

// What the app shows for each problem.
export const APP_GOOGLE_PROBLEMS: Record<string, string> = {
  expired: "That Google sign-in took too long. Please tap Connect Google again.",
  not_app: "That sign-in wasn't started in the app. Please tap Connect Google again.",
  other_login: "That Google sign-in was started by a different DinerAI login.",
  not_yours: "That Google sign-in was for a different restaurant.",
  cancelled: "Google sign-in was cancelled. Nothing was connected.",
  no_permission: "Google didn't give permission to manage your Business Profile. Connect again and tick the box for it.",
  no_identity: "Google didn't say which account signed in. Please try again.",
  not_configured: "Google sign-in isn't set up yet.",
  no_locations: "That Google account doesn't manage any Business Profile. Sign in with the account that does, or add us as a Manager instead.",
};
