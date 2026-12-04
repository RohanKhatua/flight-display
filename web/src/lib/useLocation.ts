import { useCallback, useEffect, useState } from 'react';
import { isRadius, RADII_KM, type RadiusKm } from '../../shared/types';
import { fetchApproximateLocation } from './api';
import { PLACES, type Place } from './places';

export interface Where {
  lat: number;
  lon: number;
  label: string;
  /** device: browser geolocation; network: from the IP address; place: a preset; link: from the URL. */
  kind: 'device' | 'network' | 'place' | 'link';
  placeId?: string;
}

const FALLBACK = PLACES[0]!;
const fromPlace = (p: Place): Where => ({ lat: p.lat, lon: p.lon, label: p.name, kind: 'place', placeId: p.id });

function readUrl(): { where: Where | null; radius: RadiusKm | null } {
  const q = new URLSearchParams(window.location.search);
  const r = Number(q.get('r'));
  const radius = isRadius(r) ? r : null;
  const place = PLACES.find((p) => p.id === q.get('place'));
  if (place) return { where: fromPlace(place), radius };
  const lat = Number(q.get('lat'));
  const lon = Number(q.get('lon'));
  if (q.has('lat') && q.has('lon') && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
    return { where: { lat, lon, label: 'Shared location', kind: 'link' }, radius };
  }
  return { where: null, radius };
}

/** Keeps the URL shareable. Positions are rounded to ~1 km so a link never pins down a home. */
function writeUrl(where: Where, radius: RadiusKm) {
  const q = new URLSearchParams();
  if (where.kind === 'place' && where.placeId) q.set('place', where.placeId);
  else if (where.kind !== 'network') {
    q.set('lat', where.lat.toFixed(2));
    q.set('lon', where.lon.toFixed(2));
  }
  q.set('r', String(radius));
  window.history.replaceState(null, '', `${window.location.pathname}?${q}`);
}

export type LocateState = 'idle' | 'locating' | 'denied' | 'unsupported';

export function useLocation() {
  const [initial] = useState(readUrl);
  const [where, setWhere] = useState<Where | null>(initial.where);
  const [radius, setRadius] = useState<RadiusKm>(initial.radius ?? RADII_KM[1]);
  const [locate, setLocate] = useState<LocateState>('idle');

  // No position in the link: start from the network's rough location.
  useEffect(() => {
    if (initial.where) return;
    const ctrl = new AbortController();
    fetchApproximateLocation(ctrl.signal)
      .then((loc) =>
        setWhere((w) => w ?? {
          lat: loc.lat,
          lon: loc.lon,
          label: loc.city ? `Near ${loc.city}` : 'Your area',
          kind: 'network',
        }),
      )
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted) {
          console.warn('Approximate location unavailable', err);
          setWhere((w) => w ?? fromPlace(FALLBACK));
        }
      });
    return () => ctrl.abort();
  }, [initial.where]);

  useEffect(() => {
    if (where) writeUrl(where, radius);
  }, [where, radius]);

  const usePreciseLocation = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setLocate('unsupported');
      return;
    }
    setLocate('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocate('idle');
        setWhere({ lat: pos.coords.latitude, lon: pos.coords.longitude, label: 'Your location', kind: 'device' });
      },
      () => setLocate('denied'),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 },
    );
  }, []);

  const choosePlace = useCallback((p: Place) => {
    setLocate('idle');
    setWhere(fromPlace(p));
  }, []);

  return { where, radius, setRadius, locate, usePreciseLocation, choosePlace };
}
