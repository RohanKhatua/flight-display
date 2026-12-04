import { useEffect, useMemo, useRef, useState } from 'react';
import type { LatLon } from '../../shared/geo';
import { MAX_ROUTE_LOOKUPS, type AircraftResponse, type RadiusKm, type RoutesResponse } from '../../shared/types';
import { fetchAircraft, fetchRoutes } from './api';
import { buildRows, callsignsToLookUp } from './board';

export const REFRESH_MS = 10_000;

export interface FlightsState {
  data: AircraftResponse | null;
  error: string | null;
  /** When the last successful update arrived, in ms since the epoch. */
  updatedAt: number | null;
  /** When the next poll is due; null while one is running or the tab is hidden. */
  nextAt: number | null;
}

/** Polls aircraft around a point while the page is visible, and looks up their routes. */
export function useFlights(at: LatLon | null, radius: RadiusKm) {
  const [state, setState] = useState<FlightsState>({ data: null, error: null, updatedAt: null, nextAt: null });
  const [routes, setRoutes] = useState<RoutesResponse>({});
  const asked = useRef(new Set<string>());
  /** One round of route lookups at a time, and at most one per poll. */
  const round = useRef({ busy: false, startedAt: 0 });

  const lat = at?.lat;
  const lon = at?.lon;

  useEffect(() => {
    if (lat === undefined || lon === undefined) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let ctrl: AbortController | undefined;
    let stopped = false;

    // A new place or radius: clear the board rather than show the old area's traffic.
    setState({ data: null, error: null, updatedAt: null, nextAt: null });

    const poll = async () => {
      clearTimeout(timer);
      if (document.hidden) {
        setState((s) => ({ ...s, nextAt: null }));
        return;
      }
      ctrl?.abort();
      ctrl = new AbortController();
      setState((s) => ({ ...s, nextAt: null }));
      try {
        const data = await fetchAircraft({ lat, lon }, radius, ctrl.signal);
        if (stopped) return;
        setState({ data, error: null, updatedAt: Date.now(), nextAt: Date.now() + REFRESH_MS });
      } catch (err) {
        if (stopped || ctrl.signal.aborted) return;
        const message = err instanceof Error ? err.message : 'Something went wrong';
        setState((s) => ({ ...s, error: message, nextAt: Date.now() + REFRESH_MS }));
      }
      if (!stopped) timer = setTimeout(poll, REFRESH_MS);
    };

    const onVisibility = () => {
      if (!document.hidden) void poll();
    };

    void poll();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stopped = true;
      clearTimeout(timer);
      ctrl?.abort();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [lat, lon, radius]);

  const rows = useMemo(
    () => (state.data && lat !== undefined && lon !== undefined ? buildRows(state.data.aircraft, { lat, lon }, radius, routes) : []),
    [state.data, lat, lon, radius, routes],
  );

  // Look up routes for callsigns on the board that we haven't asked about yet.
  useEffect(() => {
    // Nearest first, two batches per poll; a busy sky fills in over a few
    // polls instead of bursting past the API's rate limit. Without the gate,
    // each batch's result would update routes and start the next round at once.
    if (round.current.busy || Date.now() - round.current.startedAt < REFRESH_MS - 1000) return;
    const nearest = [...rows].sort((a, b) => a.distanceKm - b.distanceKm);
    const wanted = callsignsToLookUp(nearest, routes, asked.current).slice(0, 2 * MAX_ROUTE_LOOKUPS);
    if (wanted.length === 0) return;
    for (const c of wanted) asked.current.add(c);

    const batches: string[][] = [];
    for (let i = 0; i < wanted.length; i += MAX_ROUTE_LOOKUPS) batches.push(wanted.slice(i, i + MAX_ROUTE_LOOKUPS));

    round.current = { busy: true, startedAt: Date.now() };
    const lookups = batches.map((batch) =>
      fetchRoutes(batch)
        .then((found) => {
          setRoutes((r) => ({ ...r, ...found }));
          // Lookups the server couldn't finish are left out; allow a retry on a later poll.
          for (const c of batch) if (!(c in found)) asked.current.delete(c);
        })
        .catch(() => {
          for (const c of batch) asked.current.delete(c);
        }),
    );
    void Promise.allSettled(lookups).then(() => {
      round.current.busy = false;
    });
    // Not aborted on cleanup: a route found for one area is still right for the next.
  }, [rows, routes]);

  return { ...state, rows };
}
