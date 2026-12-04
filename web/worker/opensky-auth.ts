const TOKEN_URL = 'https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token';
/** Renew this long before the token says it expires. */
const EARLY_MS = 60_000;

let cached: { token: string; expiresAt: number } | null = null;
let pending: Promise<string | null> | null = null;

/**
 * A bearer token for the OpenSky API from the OAuth2 client-credentials flow,
 * or null when no client is configured. Tokens last 30 minutes and are reused
 * across requests in this isolate.
 */
export async function openSkyToken(env: Env): Promise<string | null> {
  if (!env.OPENSKY_CLIENT_ID || !env.OPENSKY_CLIENT_SECRET) return null;
  if (cached && cached.expiresAt > Date.now()) return cached.token;
  pending ??= requestToken(env.OPENSKY_CLIENT_ID, env.OPENSKY_CLIENT_SECRET).finally(() => {
    pending = null;
  });
  return pending;
}

async function requestToken(clientId: string, clientSecret: string): Promise<string | null> {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret }),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) {
    console.warn(`OpenSky token request answered ${res.status}`);
    return null;
  }
  const body = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!body.access_token) return null;
  cached = { token: body.access_token, expiresAt: Date.now() + (body.expires_in ?? 1800) * 1000 - EARLY_MS };
  return cached.token;
}

/** Forgets the token, for when OpenSky rejects it. */
export function dropOpenSkyToken() {
  cached = null;
}
