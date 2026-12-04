/**
 * auth-discord — Discord OAuth for the Alvey website.
 *
 * Flow:
 *  1. Client calls the `discordAuthUrl` callable to get a Discord authorize URL.
 *  2. Discord redirects back to `discordCallback` with ?code=...
 *  3. The callback exchanges the code, fetches the Discord user, mints a
 *     Firebase custom token, and 302s to `${SITE_URL}/auth?dct=<token>`.
 *  4. The client signs in with the custom token (signInWithCustomToken).
 *
 * Secrets (env-only, never commit values):
 *   DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET
 * Optional:
 *   SITE_URL (defaults to https://alvey.study)
 */

import * as admin from "firebase-admin";
admin.initializeApp();
import { onCall, onRequest, HttpsError } from "firebase-functions/v2/https";

const DISCORD_AUTHORIZE_URL = "https://discord.com/api/oauth2/authorize";
const DISCORD_TOKEN_URL = "https://discord.com/api/oauth2/token";
const DISCORD_ME_URL = "https://discord.com/api/users/@me";

/** Public site URL the callback redirects back to. */
function getSiteUrl(): string {
  return process.env.SITE_URL || "https://alvey.study";
}

/** Registered OAuth2 redirect URI (must match the Discord application). */
function getRedirectUri(): string {
  return "https://us-central1-alvey-website.cloudfunctions.net/discordCallback";
}

interface DiscordUser {
  id: string;
  username: string;
  email?: string;
  avatar?: string | null;
}

/**
 * Callable: returns the Discord OAuth2 authorize URL.
 * The client then redirects the browser to it.
 */
export const discordAuthUrl = onCall(() => {
  const clientId = process.env.DISCORD_CLIENT_ID;
  if (!clientId) {
    throw new HttpsError("failed-precondition", "DISCORD_CLIENT_ID not set");
  }

  const url = new URL(DISCORD_AUTHORIZE_URL);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", getRedirectUri());
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "identify email");

  return { url: url.toString() };
});

/**
 * HTTP request handler: completes the Discord OAuth2 flow and redirects
 * the browser back to the site with either ?dct=<custom token> or ?error=.
 */
export const discordCallback = onRequest(async (req, res) => {
  const siteUrl = getSiteUrl();
  try {
    const code = typeof req.query.code === "string" ? req.query.code : undefined;
    if (!code) {
      res.redirect(`${siteUrl}/auth?error=discord_no_code`);
      return;
    }

    const clientId = process.env.DISCORD_CLIENT_ID;
    const clientSecret = process.env.DISCORD_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      res.redirect(`${siteUrl}/auth?error=discord_not_configured`);
      return;
    }

    // 1) Exchange the authorization code for an access token.
    const tokenRes = await fetch(DISCORD_TOKEN_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "authorization_code",
        code,
        redirect_uri: getRedirectUri(),
      }),
    });

    if (!tokenRes.ok) {
      res.redirect(`${siteUrl}/auth?error=discord_token_exchange_failed`);
      return;
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    const accessToken = tokenData.access_token;
    if (!accessToken) {
      res.redirect(`${siteUrl}/auth?error=discord_no_access_token`);
      return;
    }

    // 2) Fetch the Discord user profile.
    const meRes = await fetch(DISCORD_ME_URL, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!meRes.ok) {
      res.redirect(`${siteUrl}/auth?error=discord_profile_failed`);
      return;
    }

    const user = (await meRes.json()) as DiscordUser;

    // 3) Mint a Firebase custom token. The uid is namespaced so repeated
    //    sign-ins resolve to the same Firebase account.
    const picture = user.avatar
      ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`
      : undefined;

    const customToken = await admin
      .auth()
      .createCustomToken(`discord:${user.id}`, {
        discordId: user.id,
        discordUsername: user.username,
        email: user.email,
        ...(picture ? { picture } : {}),
      });

    // 4) Hand the token to the client.
    res.redirect(`${siteUrl}/auth?dct=${customToken}`);
  } catch (err) {
    console.error("discordCallback failed:", err);
    res.redirect(`${siteUrl}/auth?error=discord_auth_failed`);
  }
});
