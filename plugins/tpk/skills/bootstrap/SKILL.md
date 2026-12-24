---
name: bootstrap
description: >
  Bootstrap a brand-new TesterPayKit project end-to-end from inside a
  Claude Code session — log in the coordinator account (device-auth via
  browser), create the project (capturing its UUID), and hand the id to
  the app. Trigger when the user says "set up TPK for this
  project", "create a TPK project", "bootstrap TesterPayKit", "onboard
  this app to TesterPayKit", or asks how to wire a fresh app into TPK.
  This is the canonical "first-touch" skill — runs once per host app.
  For an already-bootstrapped project the user wants the `status` or
  `integrate` skill instead.
---

# Bootstrap a TesterPayKit project

Goal: from zero to a project the app can send reports to, in a handful of
CLI calls.

## Prerequisites

- `tpk` CLI installed (`which tpk` returns a path). If missing, run
  the `cli-install` skill first.
- API reachable: `curl -s https://api.testerpaykit.com/health` returns
  `{"status":"healthy",...}`. If not, surface that to the user and
  stop — there is nothing to bootstrap against. (If the user works with
  another TesterPayKit server, check that one's `/health` instead.)
- A coordinator account. The user creates it once in the browser with an
  email address, from any country: https://app.testerpaykit.com/signup.
  It is ready once they open the link in the confirmation mail. The user
  fills in the form and accepts the terms themselves; the CLI cannot
  create the account.
- Tell the user before they start: whoever sends reports, the user
  included, currently needs the TPK app (TestFlight for iPhone, iPad and
  Mac), a mobile number from Germany, Austria or Switzerland and an
  approval by TesterPayKit (https://testerpaykit.com/beta). Without such
  testers the setup works, but no reports arrive.

## Steps

1. **Check current login state.**
   ```bash
   tpk --json whoami 2>&1
   ```
   - On `not logged in` → step 2.
   - On a valid email payload → step 3.

2. **Log in (device-auth is the primary path).**
   ```bash
   tpk login
   ```
   This opens the browser to a verification page on the web console;
   the user approves the CLI session there. If the browser is not signed
   in yet, the page leads to the sign-in: developers enter their email
   address and then the code from the mail; users who already have an
   account in the TPK app scan the QR code instead. Afterwards they are
   back on the approval page. The CLI polls until approved and stores the
   JWT. No account yet → see Prerequisites.

   There is no password login. Runs without a person pass a token with the
   global `--token` flag; never log it.

3. **Pick a project bundle-id.**
   For a Flutter app:
   - iOS:   `awk -F'= ' '/PRODUCT_BUNDLE_IDENTIFIER/ {print $2}' ios/Runner.xcodeproj/project.pbxproj | head -1`
   - Android: `grep applicationId android/app/build.gradle*`
   For a non-Flutter host, ask the user for a reverse-DNS bundle id.

4. **Check if a project already exists for that bundle-id.**
   ```bash
   tpk --json project get --bundle-id <bundle-id> 2>&1
   ```
   - On `{"id":"...", ...}` → reuse, skip step 5.
   - On an error → step 5.

5. **Create the project.**
   ```bash
   tpk --json project create \
     --name "<HumanName>" \
     --bundle-id <bundle-id> \
     --description "<one-liner>"
   ```
   Capture the `id` field — that's the project UUID.

6. **(Optional) Enable recruiting.**
   If the user wants testers to find and apply to the project via the
   TPK job board, recruiting is switched on in the web console
   (project → Recruiting tab on app.testerpaykit.com). Point the user
   there; check the pipeline later with `tpk job list` and
   `tpk job applications <project-uuid>`.

7. **Emit the wiring snippet.**
   Print to the user:
   ```
   TPK project created: <name> (<bundle-id>)
   UUID: <uuid>

   Pass this UUID to your app's TPK SDK — the `integrate` skill wires
   it per platform:
     Flutter:  flutter run --dart-define=TPK_PROJECT_ID=<uuid>
     Expo:     EXPO_PUBLIC_TPK_PROJECT_ID=<uuid>
     Web:      NEXT_PUBLIC_TPK_PROJECT_ID=<uuid>  (or VITE_TPK_PROJECT_ID)
               plus NEXT_PUBLIC_TPK_CHANNEL=beta (or VITE_TPK_CHANNEL) in
               test builds only; without it the SDK stays off
     Swift:    TesterPayKitConfig(projectId: "<uuid>")
   ```
   Mention that paying testers is a separate decision of the owner in the
   console; a new project pays nothing by itself.

8. **Hand off** to the `integrate` skill if the host app doesn't
   use the SDK yet.

## What this skill does NOT do

- Doesn't push to git. Wiring changes are surfaced to the user; they
  decide when to commit.
- Doesn't install the `tpk` CLI — see `cli-install`.
- Doesn't create the coordinator account — the user does that in the
  browser (see Prerequisites).
