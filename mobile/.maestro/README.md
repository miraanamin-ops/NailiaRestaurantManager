# Robot tests (Maestro)

Each `.yaml` here is one thing an owner does, played by a robot on a simulator: log in
and out, approve then Undo, delete with a reason then Undo last, edit, chat, and where a
notification tap lands. `_log-in.yaml` is shared (every flow starts logged out).

They run against the live site with the **reviewer login** (sees only Ember & Spice, the
demo restaurant), so they never touch a real restaurant. Approve and Delete are always
undone; Edit makes one AI rewrite (about a penny); Chat sends STATUS (no AI).

## Running them

On Expo's servers (no Mac or Android phone needed), from `mobile/`:

    npx eas-cli workflow:run .eas/workflows/robot-tests.yml

The results, with a video of the iPhone run, are on expo.dev > dinerai > Workflows.
Set `MAESTRO_DINERAI_EMAIL` and `MAESTRO_DINERAI_PASSWORD` first (expo.dev > dinerai >
Environment variables, environment "preview", visibility "Secret").

On this computer, with Maestro and an Android emulator installed:

    maestro test -e MAESTRO_DINERAI_EMAIL=... -e MAESTRO_DINERAI_PASSWORD=... .maestro/log-in.yaml

## Not covered

A real push notification (a simulator can't receive one): checked by hand on a phone.
Face ID: simulators have none set up, so the app doesn't lock.
