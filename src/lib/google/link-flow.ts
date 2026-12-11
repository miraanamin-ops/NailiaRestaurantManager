import "server-only";
import { logAction } from "@/lib/audit";
import { linkLocation, type GoogleConnection } from "@/lib/google/connections";
import { importFromGoogle } from "@/lib/google/import";
import { confirmFromGoogleImport } from "@/lib/onboarding/engine";

// Linking a Google location to a restaurant, then importing from it straight away:
// the same for the website's location picker (/settings/google) and the app.
// toChat: the owner is setting up with Dina, whose Google step is now done.
export async function linkAndImport(restaurantId: string, conn: GoogleConnection, accountId: string, location: { name: string; title?: string | null }, actor: "owner" | "builder") {
  await linkLocation(restaurantId, { connectionId: conn.id, accountId, locationId: location.name, title: location.title ?? null });
  await logAction({ restaurantId, actor, action: "google", detail: `Linked Google location "${location.title ?? location.name}"${conn.kind === "manager" ? " through DinerAI's manager account" : ""}` });
  let importError: string | null = null;
  try {
    await importFromGoogle(restaurantId, actor);
    // Still setting up: the import completes onboarding's Google step.
    await confirmFromGoogleImport(restaurantId);
  } catch (err) {
    console.error("Google import failed", err);
    importError = (err instanceof Error ? err.message : String(err)).slice(0, 300);
  }
  let toChat = false;
  try {
    const { afterGoogleConnected } = await import("@/lib/onboarding/dina/google-step");
    const { dinaSetupInProgress } = await import("@/lib/onboarding/dina/whatsapp-turn");
    if (await dinaSetupInProgress(restaurantId)) {
      await afterGoogleConnected(restaurantId);
      toChat = actor === "owner";
    }
  } catch (err) {
    console.error("Couldn't finish Dina's Google step after linking", err);
  }
  return { importError, toChat };
}
