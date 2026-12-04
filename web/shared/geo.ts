const EARTH_RADIUS_KM = 6371.0088;
const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

export interface LatLon {
  lat: number;
  lon: number;
}

/** Great-circle distance in kilometres. */
export function distanceKm(a: LatLon, b: LatLon): number {
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial bearing from a to b in degrees, 0 = north, clockwise. */
export function bearingDeg(a: LatLon, b: LatLon): number {
  const φ1 = toRad(a.lat);
  const φ2 = toRad(b.lat);
  const Δλ = toRad(b.lon - a.lon);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

export function compassPoint(bearing: number): string {
  return COMPASS[Math.round((((bearing % 360) + 360) % 360) / 45) % 8]!;
}

/** A latitude/longitude box that contains the circle of the given radius. */
export function boundingBox(center: LatLon, radiusKm: number) {
  const dLat = toDeg(radiusKm / EARTH_RADIUS_KM);
  // Near the poles a degree of longitude shrinks to nothing; clamp the cosine.
  const dLon = toDeg(radiusKm / (EARTH_RADIUS_KM * Math.max(Math.cos(toRad(center.lat)), 0.01)));
  return {
    minLat: Math.max(-90, center.lat - dLat),
    maxLat: Math.min(90, center.lat + dLat),
    minLon: Math.max(-180, center.lon - dLon),
    maxLon: Math.min(180, center.lon + dLon),
  };
}

export const KM_PER_NM = 1.852;

/**
 * Snaps a coordinate to a grid so that nearby viewers share one cache entry
 * and one upstream request. The grid step is 0.1°, at most ~7.9 km from the
 * true point to the snapped one, which {@link SNAP_PADDING_KM} covers.
 */
export function snap(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Extra search radius so a snapped centre still covers the viewer's circle. */
export const SNAP_PADDING_KM = 8;
