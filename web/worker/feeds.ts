import { boundingBox, KM_PER_NM, type LatLon } from '../shared/geo';
import type { Aircraft, Airport, FeedSource, FlightRoute } from '../shared/types';
import { openSkyToken } from './opensky-auth';

/** A feed knows how to build its request, authenticate it and parse the response. */
export interface Feed {
  source: FeedSource;
  url(center: LatLon, radiusKm: number): string;
  /** Extra request headers, such as an API key, when the Worker has one configured. */
  auth?(env: Env): Promise<Record<string, string>>;
  parse(body: unknown): { time: number; aircraft: Aircraft[] };
}

// ---------------------------------------------------------------------------
// readsb JSON, served by adsb.lol (and adsb.fi, which the CLI uses; adsb.fi
// refuses requests from Cloudflare's network, so the Worker doesn't call it)

interface ReadsbAircraft {
  hex?: string;
  flight?: string;
  r?: string;
  t?: string;
  desc?: string;
  category?: string;
  lat?: number;
  lon?: number;
  alt_baro?: number | 'ground';
  gs?: number;
  track?: number;
  true_heading?: number;
  baro_rate?: number;
  geom_rate?: number;
  squawk?: string;
}

/** Type codes that ground stations and vehicles use in place of an aircraft type. */
const NOT_AIRCRAFT = new Set(['GND', 'TWR', 'SERV', 'BALL']);

function text(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function parseReadsbAircraft(raw: ReadsbAircraft): Aircraft | null {
  const lat = num(raw.lat);
  const lon = num(raw.lon);
  const hex = text(raw.hex)?.toLowerCase().replace(/^~/, '');
  if (lat === null || lon === null || !hex) return null;

  const typeCode = text(raw.t)?.toUpperCase() ?? null;
  // Category C* is surface vehicles and obstacles: fire trucks, tugs, towers.
  if ((typeCode && NOT_AIRCRAFT.has(typeCode)) || raw.category?.startsWith('C')) return null;

  const onGround = raw.alt_baro === 'ground';
  return {
    hex,
    callsign: text(raw.flight)?.toUpperCase() ?? null,
    registration: text(raw.r)?.toUpperCase() ?? null,
    typeCode,
    model: text(raw.desc),
    lat,
    lon,
    altitudeFt: onGround ? 0 : num(raw.alt_baro),
    onGround,
    speedKt: num(raw.gs),
    track: num(raw.track) ?? num(raw.true_heading),
    verticalFpm: num(raw.baro_rate) ?? num(raw.geom_rate),
    squawk: text(raw.squawk),
  };
}

function parseReadsb(list: unknown, nowSeconds: unknown) {
  const items = Array.isArray(list) ? (list as ReadsbAircraft[]) : [];
  const time = num(nowSeconds);
  return {
    // readsb servers report seconds or milliseconds depending on the endpoint.
    time: time === null ? Date.now() : time > 1e12 ? time : time * 1000,
    aircraft: items.map(parseReadsbAircraft).filter((a): a is Aircraft => a !== null),
  };
}

/** readsb feeds take the radius in nautical miles, capped at 250. */
function radiusNm(radiusKm: number): number {
  return Math.min(250, Math.ceil(radiusKm / KM_PER_NM));
}

const fixed = (n: number) => n.toFixed(4);

export const adsbLol: Feed = {
  source: 'adsb.lol',
  url: (c, r) => `https://api.adsb.lol/v2/point/${fixed(c.lat)}/${fixed(c.lon)}/${radiusNm(r)}`,
  // Without a key the limit is 500 requests a day per IP, shared with every
  // other Worker leaving through the same Cloudflare address.
  auth: async (env): Promise<Record<string, string>> =>
    env.ADSB_LOL_API_KEY ? { 'x-api-key': env.ADSB_LOL_API_KEY } : {},
  parse: (body) => {
    const b = body as { ac?: unknown; now?: unknown };
    return parseReadsb(b.ac, b.now);
  },
};

// ---------------------------------------------------------------------------
// OpenSky Network state vectors: positional arrays in SI units

const M_TO_FT = 3.28084;
const MS_TO_KT = 1.943844;

export function parseOpenSkyState(s: unknown[]): Aircraft | null {
  const hex = text(s[0])?.toLowerCase();
  const lon = num(s[5]);
  const lat = num(s[6]);
  if (!hex || lat === null || lon === null) return null;
  const onGround = s[8] === true;
  const altM = num(s[7]) ?? num(s[13]);
  const speed = num(s[9]);
  const vRate = num(s[11]);
  return {
    hex,
    callsign: text(s[1])?.toUpperCase() ?? null,
    registration: null,
    typeCode: null,
    model: null,
    lat,
    lon,
    altitudeFt: onGround ? 0 : altM === null ? null : Math.round(altM * M_TO_FT),
    onGround,
    speedKt: speed === null ? null : speed * MS_TO_KT,
    track: num(s[10]),
    verticalFpm: vRate === null ? null : Math.round(vRate * M_TO_FT * 60),
    squawk: text(s[14]),
  };
}

export const openSky: Feed = {
  source: 'opensky',
  url: (c, r) => {
    const box = boundingBox(c, r);
    const q = new URLSearchParams({
      lamin: fixed(box.minLat),
      lomin: fixed(box.minLon),
      lamax: fixed(box.maxLat),
      lomax: fixed(box.maxLon),
    });
    return `https://opensky-network.org/api/states/all?${q}`;
  },
  auth: async (env): Promise<Record<string, string>> => {
    const token = await openSkyToken(env);
    return token ? { authorization: `Bearer ${token}` } : {};
  },
  parse: (body) => {
    const b = body as { time?: unknown; states?: unknown };
    const states = Array.isArray(b.states) ? (b.states as unknown[][]) : [];
    const time = num(b.time);
    return {
      time: time === null ? Date.now() : time * 1000,
      aircraft: states.map(parseOpenSkyState).filter((a): a is Aircraft => a !== null),
    };
  },
};

/** Tried in order until one answers. */
export const FEEDS: readonly Feed[] = [adsbLol, openSky];

// ---------------------------------------------------------------------------
// adsbdb flight routes

interface AdsbdbAirport {
  iata_code?: string;
  icao_code?: string;
  name?: string;
  municipality?: string;
  country_name?: string;
}

function parseAirport(raw: AdsbdbAirport | undefined): Airport | null {
  const icao = text(raw?.icao_code);
  const name = text(raw?.name);
  if (!icao || !name) return null;
  return {
    icao,
    iata: text(raw?.iata_code),
    name,
    city: text(raw?.municipality),
    country: text(raw?.country_name),
  };
}

/** Returns the route, or null when adsbdb doesn't know the callsign. */
export function parseAdsbdbRoute(body: unknown): FlightRoute | null {
  const route = (body as { response?: { flightroute?: Record<string, unknown> } })?.response?.flightroute;
  if (!route) return null;
  const origin = parseAirport(route.origin as AdsbdbAirport);
  const destination = parseAirport(route.destination as AdsbdbAirport);
  if (!origin || !destination) return null;
  const airline = route.airline as { name?: string } | undefined;
  return { airline: text(airline?.name), origin, destination };
}

export const routeUrl = (callsign: string) =>
  `https://api.adsbdb.com/v0/callsign/${encodeURIComponent(callsign)}`;
