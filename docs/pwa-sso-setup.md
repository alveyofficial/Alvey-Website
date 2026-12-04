# Alvey PWA + SSO — Setup Guide

Everything you need to finish wiring up the installable PWA and the Google /
Discord sign-in. The code is already in the repo; this guide covers the console
steps and secrets only you can do.

---

## How it all fits together

```
PWA
  ├─ /manifest.webmanifest + generated icons (public/)
  ├─ /sw.js  (pass-through service worker, FCM-ready)
  └─ InstallPrompt (Android native dialog / iOS Share banner)

Google sign-in
  └─ Firebase Auth Google provider (redirect flow, client-side)

Discord sign-in
  └─ discordAuthUrl (callable)  → Discord authorize page
        └─► Discord redirects to discordCallback (HTTPS function)
              └─► mints a Firebase custom token
                    └─► 302 → https://alvey.study/auth?dct=<token>
                          └─► client calls signInWithCustomToken
```

---

## Step 1 — Google sign-in (already done, verify only)

Both prerequisites are already in place; check them once:

1. [Firebase Console](https://console.firebase.google.com) → project
   `alvey-website` → **Authentication** → **Sign-in method** → **Google** is
   **Enabled**.
2. **Authentication** → **Settings** → **Authorized domains** includes
   `alvey.study` (and `localhost` for local testing).

That's it. The web app uses the redirect flow (`signInWithRedirect` +
`getRedirectResult`), so no additional Google Cloud Console OAuth client setup
is needed — Firebase provisions the web client automatically.

If you see "This domain isn't authorized in Firebase Auth yet", add the domain
in **Authorized domains** and wait a minute for it to propagate.

---

## Step 2 — Discord application

1. Go to [discord.com/developers/applications](https://discord.com/developers/applications)
   and click **New Application**. Name it `Alvey`.
2. Open the application → **OAuth2** tab.
3. Under **Redirects**, add exactly:

   ```
   https://us-central1-alvey-website.cloudfunctions.net/discordCallback
   ```

4. Copy the **Client ID** and **Client Secret** (under **OAuth2** → **Client
   credentials**). You need both in Step 3.
5. No bot, gateway intents, or privileged scopes are needed — this is a pure
   OAuth2 login, scopes `identify email`.

---

## Step 3 — Deploy the auth-discord function and set secrets

The codebase lives in `functions/auth-discord` (codebase id `auth-discord` in
`firebase.json`) and exposes two functions in `us-central1`:

- `discordAuthUrl` — callable, returns the Discord authorize URL
- `discordCallback` — HTTPS request handler at the redirect URI above

From the repo root, run **with secrets set** (secrets are env-only, never
commit them):

```powershell
firebase functions:secrets:set DISCORD_CLIENT_ID --codebase auth-discord
firebase functions:secrets:set DISCORD_CLIENT_SECRET --codebase auth-discord
```

(If your CLI version doesn't support `--codebase` on secrets, set them as
environment variables for the codebase in the Functions config, or use
`firebase functions:config:set` per your setup — the function reads
`process.env.DISCORD_CLIENT_ID` / `process.env.DISCORD_CLIENT_SECRET`.)

Optional env var: `SITE_URL` (defaults to `https://alvey.study`). Only set it
for local/staging deployments.

Then deploy:

```powershell
firebase deploy --only functions:auth-discord
```

> First deploy? Run `npm install` inside `functions/auth-discord/` first.

After deploy, verify the callback URL answers (it will redirect to the site
with an error param when hit without a code — that's expected):

```
https://us-central1-alvey-website.cloudfunctions.net/discordCallback
```

### The `dct` (Discord custom token) flow

Discord is not a built-in Firebase Auth provider, so sign-in works via a
custom token:

1. User taps **Continue with Discord** → the client calls the `discordAuthUrl`
   callable and redirects the browser to the Discord authorize page.
2. User approves → Discord redirects to `discordCallback?code=...`.
3. The function exchanges the code for an access token, fetches the Discord
   profile, and mints a Firebase custom token with uid `discord:<discord id>`
   and claims (`discordId`, `discordUsername`, `email`, `picture`).
4. The function 302s to `https://alvey.study/auth?dct=<custom token>`.
5. The client calls `signInWithCustomToken(dct)` — the user is now a normal
   Firebase user; the app then runs the same ensure-user-record / role
   redirect path as every other sign-in.

Failures at any step redirect to `/auth?error=discord_*` and surface as a
toast on the sign-in page.

---

## Step 4 — PWA

The manifest (`public/manifest.webmanifest`), service worker
(`public/sw.js`), install prompt, safe-area handling, and mobile CSS are all
in the code and deploy with the normal App Hosting rollout — no extra
console steps.

Icons are generated from `public/logo.png`. To regenerate after a logo
change:

```powershell
npx.cmd tsx scripts/generate-pwa-icons.ts
```

This writes `public/icon-192.png`, `public/icon-512.png`, and
`public/icon-512-maskable.png` (a #245a72 canvas with the logo composited
inside the maskable safe zone). The script also runs automatically in
`prebuild`.

Notes:

- The service worker's `fetch` handler is a pure pass-through — it never
  caches and never intercepts SSR routes, `/__/auth/`, Firestore, or Daily.co
  WebRTC traffic.
- `push` / `notificationclick` listeners and the Firebase compat messaging
  background handler are already in `sw.js`, so FCM web push works as soon as
  you send messages through it.
- Test installability in Chrome DevTools → **Application** → **Manifest**
  (should report "Installability: no issues detected") on the deployed URL.

---

## Quick checklist

- [ ] Google provider + authorized domains (done)
- [ ] Discord app created, redirect URI added
- [ ] `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` set as secrets
- [ ] `firebase deploy --only functions:auth-discord` run
- [ ] PWA icons present (`public/icon-*.png`)
- [ ] Normal App Hosting deploy after merging
