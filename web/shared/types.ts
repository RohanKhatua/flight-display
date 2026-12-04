/** One aircraft as the API returns it, whatever feed it came from. */
export interface Aircraft {
  /** ICAO 24-bit address, lowercase hex. Stable for the airframe. */
  hex: string;
  /** Flight callsign, trimmed and uppercase, or null when not broadcast. */
  callsign: string | null;
  registration: string | null;
  /** ICAO type designator, such as B738 or A20N. */
  typeCode: string | null;
  /** Manufacturer and model, such as "BOEING 737-800". */
  model: string | null;
  lat: number;
  lon: number;
  /** Barometric altitude in feet; null when unknown. */
  altitudeFt: number | null;
  onGround: boolean;
  /** Ground speed in knots. */
  speedKt: number | null;
  /** Track over the ground in degrees from true north. */
  track: number | null;
  /** Vertical rate in feet per minute; positive is climbing. */
  verticalFpm: number | null;
  squawk: string | null;
}

export type FeedSource = 'adsb.fi' | 'adsb.lol' | 'opensky';

export interface AircraftResponse {
  /** When the feed produced the data, in milliseconds since the epoch. */
  time: number;
  source: FeedSource;
  /** True when every feed failed and this is an older cached copy. */
  stale: boolean;
  aircraft: Aircraft[];
}

export interface Airport {
  iata: string | null;
  icao: string;
  name: string;
  city: string | null;
  country: string | null;
}

export interface FlightRoute {
  airline: string | null;
  origin: Airport;
  destination: Airport;
}

/** Callsign to route, or null when the route database doesn't know it. */
export type RoutesResponse = Record<string, FlightRoute | null>;

export interface LocateResponse {
  lat: number;
  lon: number;
  city: string | null;
  country: string | null;
}

/** The search radii the API accepts, in kilometres. */
export const RADII_KM = [10, 25, 50, 100, 200] as const;
export type RadiusKm = (typeof RADII_KM)[number];

export function isRadius(n: number): n is RadiusKm {
  return (RADII_KM as readonly number[]).includes(n);
}

// Each lookup can cost a cache read, a fetch and a cache write; this keeps one
// request under the Workers free-plan limit of 50 subrequests.
export const MAX_ROUTE_LOOKUPS = 12;
export const CALLSIGN_PATTERN = /^[A-Z0-9]{2,8}$/;
