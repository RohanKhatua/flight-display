import { describe, expect, it } from 'vitest';
import { bearingDeg, compassPoint, distanceKm, SNAP_PADDING_KM, snap } from '../../shared/geo';

const LHR = { lat: 51.47, lon: -0.454 };
const JFK = { lat: 40.641, lon: -73.778 };

describe('geo', () => {
  it('measures great-circle distance', () => {
    // Spherical model: within 0.5% of the 5,555 km ellipsoid figure.
    expect(Math.abs(distanceKm(LHR, JFK) - 5555)).toBeLessThan(28);
    expect(distanceKm(LHR, LHR)).toBe(0);
  });

  it('gives the initial bearing and compass point', () => {
    expect(bearingDeg(LHR, JFK)).toBeCloseTo(288.3, 0);
    expect(bearingDeg({ lat: 0, lon: 0 }, { lat: 1, lon: 0 })).toBeCloseTo(0);
    expect(compassPoint(288)).toBe('W');
    expect(compassPoint(359)).toBe('N');
    expect(compassPoint(-45)).toBe('NW');
  });

  it('snaps to a 0.1° grid that the padding always covers', () => {
    expect(snap(51.4749)).toBe(51.5);
    expect(snap(-0.454)).toBe(-0.5);
    // The worst case is a corner of a grid cell at the equator.
    const worst = distanceKm({ lat: 0.05, lon: 0.05 }, { lat: snap(0.05), lon: snap(0.05) });
    expect(worst).toBeLessThanOrEqual(SNAP_PADDING_KM);
  });
});
