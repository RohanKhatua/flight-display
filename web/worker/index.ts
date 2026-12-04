import { SNAP_PADDING_KM, snap, type LatLon } from '../shared/geo';
import {
  CALLSIGN_PATTERN,
  isRadius,
  MAX_ROUTE_LOOKUPS,
  type AircraftResponse,
  type FlightRoute,
  type LocateResponse,
  type RoutesResponse,
} from '../shared/types';
import { FEEDS, parseAdsbdbRoute, routeUrl } from './feeds';
import { dropOpenSkyToken } from './opensky-auth';

const USER_AGENT = 'flight-display-web (+https://github.com/RohanKhatua/flight-display)';
const UPSTREAM_TIMEOUT_MS = 5000;
/** How long to leave a feed alone after it says 429 without a Retry-After. */
const DEFAULT_COOLDOWN_S = 60;

/** How long one area's aircraft stay fresh at the edge. Feeds update about once a second. */
const AIRCRAFT_FRESH_S = 8;
/** How long a copy is kept to serve, marked stale, when every feed fails. */
const AIRCRAFT_STALE_S = 600;
const ROUTE_FOUND_S = 12 * 3600;
const ROUTE_MISSING_S = 6 * 3600;

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const url = new URL(request.url);
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return json({ error: 'Method not allowed' }, 405, { allow: 'GET, HEAD' });
    }

    const ip = request.headers.get('cf-connecting-ip') ?? 'local';
    const { success } = await env.API_RATE_LIMITER.limit({ key: ip });
    if (!success) return json({ error: 'Too many requests. Try again in a minute.' }, 429, { 'retry-after': '60' });

    switch (url.pathname) {
      case '/api/aircraft':
        return aircraft(url, env, ctx);
      case '/api/routes':
        return routes(url, ctx);
      case '/api/locate':
        return locate(request);
      default:
        return json({ error: 'Not found' }, 404);
    }
  },
} satisfies ExportedHandler<Env>;

// ---------------------------------------------------------------------------
// /api/aircraft?lat=51.47&lon=-0.45&radius=25

/** When each feed may be asked again after a 429, per isolate. */
const coolingUntil = new Map<string, number>();

/** Upstream fetches in progress in this isolate, so simultaneous misses share one. */
const inFlight = new Map<string, Promise<AircraftResponse | null>>();

async function aircraft(url: URL, env: Env, ctx: ExecutionContext): Promise<Response> {
  const lat = Number(url.searchParams.get('lat'));
  const lon = Number(url.searchParams.get('lon'));
  const radius = Number(url.searchParams.get('radius'));
  if (!(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180) || !isRadius(radius)) {
    return json({ error: 'Expected lat (-90..90), lon (-180..180) and radius (10, 25, 50, 100 or 200 km).' }, 400);
  }

  // The browser sends its exact position; the cache key and upstream request
  // use the snapped one, padded so the browser's circle is still covered.
  // The browser drops whatever falls outside its own radius.
  const center: LatLon = { lat: snap(lat), lon: snap(lon) };
  const key = `${center.lat},${center.lon},${radius}`;
  const freshKey = cacheKey(url, `aircraft/${key}`);
  const staleKey = cacheKey(url, `aircraft-stale/${key}`);
  const cache = caches.default;

  const hit = await cache.match(freshKey);
  if (hit) return withClientCaching(hit, 'HIT');

  let pending = inFlight.get(key);
  if (!pending) {
    pending = fetchFeeds(env, center, radius + SNAP_PADDING_KM).finally(() => inFlight.delete(key));
    inFlight.set(key, pending);
  }
  const data = await pending;

  if (data) {
    const body = JSON.stringify(data);
    ctx.waitUntil(
      Promise.all([
        cache.put(freshKey, cacheable(body, AIRCRAFT_FRESH_S)),
        cache.put(staleKey, cacheable(body, AIRCRAFT_STALE_S)),
      ]),
    );
    return withClientCaching(new Response(body, { headers: JSON_HEADERS }), 'MISS');
  }

  const old = await cache.match(staleKey);
  if (old) {
    const stale: AircraftResponse = { ...(await old.json<AircraftResponse>()), stale: true };
    return json(stale, 200, { 'x-cache': 'STALE' });
  }
  return json({ error: 'No flight data source is answering right now.' }, 502);
}

async function fetchFeeds(env: Env, center: LatLon, radiusKm: number): Promise<AircraftResponse | null> {
  for (const feed of FEEDS) {
    if ((coolingUntil.get(feed.source) ?? 0) > Date.now()) continue;
    try {
      const res = await upstream(feed.url(center, radiusKm), (await feed.auth?.(env)) ?? {});
      if (!res.ok) {
        console.warn(`${feed.source} answered ${res.status}`);
        if (res.status === 429) {
          const wait = Number(res.headers.get('retry-after'));
          const seconds = Number.isFinite(wait) && wait > 0 ? Math.min(wait, 3600) : DEFAULT_COOLDOWN_S;
          coolingUntil.set(feed.source, Date.now() + seconds * 1000);
        }
        if (feed.source === 'opensky' && res.status === 401) dropOpenSkyToken();
        continue;
      }
      const { time, aircraft } = feed.parse(await res.json());
      return { time, source: feed.source, stale: false, aircraft };
    } catch (err) {
      console.warn(`${feed.source} failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// /api/routes?callsigns=BAW117,RYR11HW

async function routes(url: URL, ctx: ExecutionContext): Promise<Response> {
  const requested = (url.searchParams.get('callsigns') ?? '')
    .split(',')
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean);
  const callsigns = [...new Set(requested)];
  if (callsigns.length === 0 || callsigns.length > MAX_ROUTE_LOOKUPS || !callsigns.every((c) => CALLSIGN_PATTERN.test(c))) {
    return json({ error: `Expected 1 to ${MAX_ROUTE_LOOKUPS} comma-separated callsigns.` }, 400);
  }

  const entries = await Promise.all(callsigns.map(async (c) => [c, await route(url, c, ctx)] as const));
  const result: RoutesResponse = {};
  for (const [callsign, found] of entries) {
    // undefined means the lookup failed; leave it out so the browser asks again later.
    if (found !== undefined) result[callsign] = found;
  }
  return json(result, 200, { 'cache-control': 'private, max-age=300' });
}

/** The route, null when adsbdb doesn't know the callsign, undefined when the lookup failed. */
async function route(url: URL, callsign: string, ctx: ExecutionContext): Promise<FlightRoute | null | undefined> {
  const key = cacheKey(url, `route/${callsign}`);
  const hit = await caches.default.match(key);
  if (hit) return hit.json<FlightRoute | null>();

  try {
    const res = await upstream(routeUrl(callsign));
    // adsbdb answers 404 for callsigns it has no route for.
    if (!res.ok && res.status !== 404) return undefined;
    const found = res.ok ? parseAdsbdbRoute(await res.json()) : null;
    ctx.waitUntil(caches.default.put(key, cacheable(JSON.stringify(found), found ? ROUTE_FOUND_S : ROUTE_MISSING_S)));
    return found;
  } catch {
    return undefined;
  }
}

// ---------------------------------------------------------------------------
// /api/locate: a rough position from the visitor's IP, which Cloudflare
// already knows, so no third-party lookup is needed. Not logged or stored.

function locate(request: Request): Response {
  const cf = request.cf;
  const lat = Number(cf?.latitude);
  const lon = Number(cf?.longitude);
  if (!cf?.latitude || !cf?.longitude || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return json({ error: 'Location unavailable' }, 404);
  }
  const body: LocateResponse = {
    lat,
    lon,
    city: typeof cf.city === 'string' ? cf.city : null,
    country: typeof cf.country === 'string' ? cf.country : null,
  };
  return json(body, 200, { 'cache-control': 'private, no-store' });
}

// ---------------------------------------------------------------------------

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8' };

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...JSON_HEADERS, 'cache-control': 'no-store', ...headers },
  });
}

/** Cache entries live under a path no client request can reach. */
function cacheKey(url: URL, path: string): Request {
  return new Request(`${url.origin}/__cache/${path}`);
}

function cacheable(body: string, seconds: number): Response {
  return new Response(body, { headers: { ...JSON_HEADERS, 'cache-control': `public, s-maxage=${seconds}` } });
}

/** Lets the browser reuse a response briefly, but never a shared cache in between. */
function withClientCaching(res: Response, state: 'HIT' | 'MISS'): Response {
  const out = new Response(res.body, res);
  out.headers.set('cache-control', 'private, max-age=5');
  out.headers.set('x-cache', state);
  return out;
}

function upstream(target: string, headers: Record<string, string> = {}): Promise<Response> {
  return fetch(target, {
    headers: { accept: 'application/json', 'user-agent': USER_AGENT, ...headers },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
}
