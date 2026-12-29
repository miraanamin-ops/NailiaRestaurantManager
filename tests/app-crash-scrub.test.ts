// The app's crash reports (checklist item 11) never carry customer or owner details.
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import { describe, expect, test } from "vitest";

// The app's file is read as text and converted here: importing it directly makes Vite
// load mobile/tsconfig.json, which needs the app's own packages (not installed on GitHub).
// Vercel's build doesn't get mobile/ (.vercelignore), so there the test is skipped; GitHub
// runs it on every push.
const appFile = join(__dirname, "../mobile/src/lib/crash-scrub.ts");
const hasApp = existsSync(appFile);
type Scrub = typeof import("../mobile/src/lib/crash-scrub");
async function loadScrub(): Promise<Scrub> {
  const js = ts.transpileModule(readFileSync(appFile, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  const file = join(mkdtempSync(join(tmpdir(), "crash-scrub-")), "crash-scrub.mjs");
  writeFileSync(file, js);
  return (await import(pathToFileURL(file).href)) as Scrub;
}
const { scrubBreadcrumb, scrubEvent, scrubText, scrubUrl } = hasApp ? await loadScrub() : ({} as Scrub);

describe.skipIf(!hasApp)("crash report scrubbing", () => {
  test("emails, phone numbers, query strings and link tokens are replaced", () => {
    expect(scrubText("Couldn't sign up sara.k+test@gmail.com")).toBe("Couldn't sign up [email]");
    expect(scrubText("Call +44 7700 900123 or 07700900123")).toBe("Call [phone] or [phone]");
    expect(scrubText("GET /report/abc123secret failed")).toBe("GET /report/[id] failed");
    expect(scrubUrl("https://app.dinerai.co.uk/rota/tok_9?preview=x&t=1#top")).toBe("https://app.dinerai.co.uk/rota/[id]");
    expect(scrubText("open /templates/menu-costs?r=1&t=2")).toBe("open /templates/[id]?[q]&[q]");
  });

  test("ordinary error text is kept", () => {
    expect(scrubText("TypeError: undefined is not an object (evaluating 'card.title')")).toBe("TypeError: undefined is not an object (evaluating 'card.title')");
    expect(scrubText("Request failed with status 500 on 2026-12-29")).toBe("Request failed with status 500 on 2026-12-29");
  });

  test("the user, request, extra and React's component stack are removed; the error is scrubbed", () => {
    const out = scrubEvent({
      message: "Approve failed for ali@ember.test",
      exception: { values: [{ type: "Error", value: "No customer 07700 900456" }] },
      user: { email: "owner@restaurant.test", ip_address: "1.2.3.4" },
      request: { cookies: "x" },
      extra: { draft: "Thanks Sara for your review" },
      contexts: { device: { model: "iPhone 15" }, react: { componentStack: "<Card name='Sara'>" } },
    });
    expect(out).toEqual({
      message: "Approve failed for [email]",
      exception: { values: [{ type: "Error", value: "No customer [phone]" }] },
      contexts: { device: { model: "iPhone 15" } },
    });
  });

  test("console logs are dropped, API calls keep only method, path and status, taps lose their label", () => {
    const out = scrubEvent({
      breadcrumbs: [
        { category: "console", message: "draft: Thanks Sara" },
        { category: "fetch", data: { method: "POST", url: "https://app.dinerai.co.uk/api/app/drafts/9?x=1", status_code: 200, body: "secret" } },
        { category: "navigation", data: { from: "/report/tok1", to: "/inbox?note=Approved%20Sara" } },
        { category: "touch", message: "Sara Khan", data: { path: [{ label: "Sara Khan" }] } },
        { category: "redux.action", message: "anything" },
      ],
    });
    expect(out.breadcrumbs).toEqual([
      { category: "fetch", data: { method: "POST", status_code: 200, url: "https://app.dinerai.co.uk/api/app/drafts/9" } },
      { category: "navigation", data: { from: "/report/[id]", to: "/inbox" } },
      { category: "touch", message: undefined, data: undefined },
    ]);
    expect(scrubBreadcrumb({ category: "console", message: "hi" })).toBeNull();
  });
});
