import type { LatLon } from '../../shared/geo';
import type { AircraftResponse, LocateResponse, RadiusKm, RoutesResponse } from '../../shared/types';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, { signal, headers: { accept: 'application/json' } });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(body?.error ?? `Request failed (${res.status})`, res.status);
  }
  return res.json() as Promise<T>;
}

export function fetchAircraft(at: LatLon, radius: RadiusKm, signal?: AbortSignal) {
  const q = new URLSearchParams({ lat: at.lat.toFixed(4), lon: at.lon.toFixed(4), radius: String(radius) });
  return get<AircraftResponse>(`/api/aircraft?${q}`, signal);
}

export function fetchRoutes(callsigns: string[], signal?: AbortSignal) {
  return get<RoutesResponse>(`/api/routes?callsigns=${callsigns.map(encodeURIComponent).join(',')}`, signal);
}

export function fetchApproximateLocation(signal?: AbortSignal) {
  return get<LocateResponse>('/api/locate', signal);
}
