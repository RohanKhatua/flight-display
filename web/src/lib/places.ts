import type { LatLon } from '../../shared/geo';

export interface Place extends LatLon {
  id: string;
  name: string;
}

/** Busy airports to try when you're somewhere quiet. */
export const PLACES: Place[] = [
  { id: 'lhr', name: 'London Heathrow', lat: 51.47, lon: -0.454 },
  { id: 'jfk', name: 'New York JFK', lat: 40.641, lon: -73.778 },
  { id: 'dxb', name: 'Dubai', lat: 25.253, lon: 55.365 },
  { id: 'sin', name: 'Singapore Changi', lat: 1.364, lon: 103.991 },
  { id: 'hnd', name: 'Tokyo Haneda', lat: 35.549, lon: 139.78 },
  { id: 'blr', name: 'Bengaluru', lat: 13.199, lon: 77.706 },
  { id: 'ams', name: 'Amsterdam Schiphol', lat: 52.31, lon: 4.768 },
  { id: 'atl', name: 'Atlanta', lat: 33.641, lon: -84.427 },
];
