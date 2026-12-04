import { bearingDeg, compassPoint, distanceKm, type LatLon } from '../../shared/geo';
import { CALLSIGN_PATTERN, type Aircraft, type FlightRoute, type RoutesResponse } from '../../shared/types';

export type Status = 'emergency' | 'ground' | 'climbing' | 'descending' | 'cruising' | 'level';

export interface Row extends Aircraft {
  distanceKm: number;
  bearing: number;
  status: Status;
  /** undefined while the route is still being looked up. */
  route: FlightRoute | null | undefined;
}

/** Squawk codes pilots set in an emergency: hijack, radio failure, general. */
export const EMERGENCY_SQUAWKS: Record<string, string> = {
  '7500': 'Hijack',
  '7600': 'Radio failure',
  '7700': 'Emergency',
};

/** Below this vertical rate, in ft/min, an aircraft counts as level. */
const LEVEL_FPM = 300;
/** Above this altitude, in feet, level flight is called cruising. */
const CRUISE_FT = 18000;

export function statusOf(a: Aircraft): Status {
  if (a.squawk && a.squawk in EMERGENCY_SQUAWKS) return 'emergency';
  if (a.onGround) return 'ground';
  const vs = a.verticalFpm ?? 0;
  if (vs >= LEVEL_FPM) return 'climbing';
  if (vs <= -LEVEL_FPM) return 'descending';
  return (a.altitudeFt ?? 0) >= CRUISE_FT ? 'cruising' : 'level';
}

export const STATUS_LABEL: Record<Status, string> = {
  emergency: 'EMERGENCY',
  ground: 'ON GROUND',
  climbing: 'CLIMBING',
  descending: 'DESCENDING',
  cruising: 'CRUISING',
  level: 'LEVEL',
};

/** Aircraft inside the radius around the viewer, with distance, bearing and status. */
export function buildRows(
  aircraft: Aircraft[],
  viewer: LatLon,
  radiusKm: number,
  routes: RoutesResponse,
): Row[] {
  const rows: Row[] = [];
  for (const a of aircraft) {
    const d = distanceKm(viewer, a);
    if (d > radiusKm) continue;
    rows.push({
      ...a,
      distanceKm: d,
      bearing: bearingDeg(viewer, a),
      status: statusOf(a),
      route: a.callsign ? routes[a.callsign] : null,
    });
  }
  return rows;
}

export type SortKey = 'distance' | 'altitude' | 'speed' | 'flight';

export const SORT_LABEL: Record<SortKey, string> = {
  distance: 'Nearest',
  altitude: 'Highest',
  speed: 'Fastest',
  flight: 'Flight',
};

/** Emergencies always first, then the chosen order. Returns a new array. */
export function sortRows(rows: Row[], key: SortKey): Row[] {
  const by: Record<SortKey, (a: Row, b: Row) => number> = {
    distance: (a, b) => a.distanceKm - b.distanceKm,
    altitude: (a, b) => (b.altitudeFt ?? -1) - (a.altitudeFt ?? -1),
    speed: (a, b) => (b.speedKt ?? -1) - (a.speedKt ?? -1),
    flight: (a, b) => (a.callsign ?? '~').localeCompare(b.callsign ?? '~'),
  };
  const urgent = (r: Row) => (r.status === 'emergency' ? 0 : 1);
  return [...rows].sort((a, b) => urgent(a) - urgent(b) || by[key](a, b) || a.hex.localeCompare(b.hex));
}

/** Valid callsigns that have no route yet and haven't been asked about, in input order. */
export function callsignsToLookUp(aircraft: Aircraft[], routes: RoutesResponse, asked: ReadonlySet<string>): string[] {
  const out = new Set<string>();
  for (const a of aircraft) {
    const c = a.callsign;
    if (c && CALLSIGN_PATTERN.test(c) && !(c in routes) && !asked.has(c)) out.add(c);
  }
  return [...out];
}

// ---------------------------------------------------------------------------
// Formatting, in the units pilots and controllers use

export function formatAltitude(a: Pick<Aircraft, 'altitudeFt' | 'onGround'>): string {
  if (a.onGround) return 'GND';
  if (a.altitudeFt === null) return '—';
  // Barometric altitude reads slightly below zero on approach when the local
  // pressure is high; the aircraft isn't underground.
  const ft = Math.max(0, a.altitudeFt);
  // Above the transition altitude, altitudes are flight levels: hundreds of feet.
  if (ft >= CRUISE_FT) return `FL${Math.round(ft / 100).toString().padStart(3, '0')}`;
  return `${(Math.round(ft / 100) * 100).toLocaleString('en-US')} ft`;
}

export function formatSpeed(kt: number | null): string {
  return kt === null ? '—' : `${Math.round(kt)} kt`;
}

export function formatDistance(km: number): string {
  return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
}

export function formatDirection(row: Pick<Row, 'distanceKm' | 'bearing'>): string {
  return `${formatDistance(row.distanceKm)} ${compassPoint(row.bearing)}`;
}

export function formatVertical(fpm: number | null): string {
  if (fpm === null) return '—';
  const rounded = Math.round(Math.abs(fpm) / 100) * 100;
  if (rounded === 0) return 'level';
  return `${fpm > 0 ? '+' : '−'}${rounded.toLocaleString('en-US')} ft/min`;
}

/** The airport code shown on the board: IATA if it has one, else ICAO. */
export function airportCode(a: { iata: string | null; icao: string }): string {
  return a.iata ?? a.icao;
}

/** "Heathrow" from "London Heathrow Airport", short enough for a board cell. */
export function airportShortName(a: { name: string; city: string | null }): string {
  const name = a.name.replace(/\s+(International\s+)?Airport$/i, '').replace(/\s+International$/i, '');
  return a.city && name.toLowerCase() === a.city.toLowerCase() ? a.city : name;
}
