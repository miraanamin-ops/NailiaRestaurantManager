// App review fixes, round 1 (11 Dec 2026): the builder's login, and Connect Google from the app.
import { describe, expect, test } from "vitest";
import { builderOrder, builderStage } from "@/lib/app/stage";
import { appReturnUrl, appStateProblem } from "@/lib/google/app-connect-rules";

describe("the builder's login in the app", () => {
  test("opens on Ember & Spice, whatever was made since", () => {
    const rows = [{ slug: "miran-masala" }, { slug: "cardamom-corner" }, { slug: "ember-spice" }, { slug: null }];
    expect(builderOrder(rows).map((r) => r.slug)).toEqual(["ember-spice", "miran-masala", "cardamom-corner", null]);
  });
  test("is never asked to pay; owners still are", () => {
    expect(builderStage(true, "pay")).toBe("ready");
    expect(builderStage(true, "setup")).toBe("setup");
    expect(builderStage(false, "pay")).toBe("pay");
  });
});

describe("Connect Google from the app", () => {
  const owner = { email: "amina@example.com", restaurantIds: ["r1"] };
  const state = { r: "r1", as: "owner", email: "Amina@example.com", app: true };
  test("the callback passes Google's answer to the app and nothing else", () => {
    expect(appReturnUrl(new URLSearchParams({ code: "abc", state: "s.t", scope: "x", other: "y" }))).toBe("dinerai://google?code=abc&state=s.t");
    expect(appReturnUrl(new URLSearchParams({ error: "access_denied", state: "s" }))).toBe("dinerai://google?state=s&error=access_denied");
  });
  test("only the owner who started it can finish it, for their own restaurant", () => {
    expect(appStateProblem(state, owner)).toBeNull();
    expect(appStateProblem(null, owner)).toBe("expired");
    expect(appStateProblem({ ...state, app: undefined }, owner)).toBe("not_app");
    expect(appStateProblem(state, { ...owner, email: "someone@example.com" })).toBe("other_login");
    expect(appStateProblem({ ...state, r: "r2" }, owner)).toBe("not_yours");
  });
});
