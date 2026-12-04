import { describe, expect, it } from 'vitest';
import type { Aircraft } from '../../shared/types';
import {
  airportShortName,
  buildRows,
  callsignsToLookUp,
  formatAltitude,
  formatVertical,
  sortRows,
  statusOf,
} from '../../src/lib/board';

const base: Aircraft = {
  hex: 'aaaaaa',
  callsign: 'BAW117',
  registration: 'G-XWBA',
  typeCode: 'A35K',
  model: null,
  lat: 51.5,
  lon: -0.45,
  altitudeFt: 30000,
  onGround: false,
  speedKt: 450,
  track: 270,
  verticalFpm: 0,
  squawk: '1234',
};
const viewer = { lat: 51.47, lon: -0.454 };

describe('status', () => {
  it('reads emergencies, ground, climb, descent and level flight', () => {
    expect(statusOf({ ...base, squawk: '7700' })).toBe('emergency');
    expect(statusOf({ ...base, onGround: true })).toBe('ground');
    expect(statusOf({ ...base, verticalFpm: 1500 })).toBe('climbing');
    expect(statusOf({ ...base, verticalFpm: -900 })).toBe('descending');
    expect(statusOf(base)).toBe('cruising');
    expect(statusOf({ ...base, altitudeFt: 4000 })).toBe('level');
  });
});

describe('rows', () => {
  it('keeps aircraft inside the radius and attaches routes', () => {
    const far = { ...base, hex: 'bbbbbb', lat: 52.5 };
    const rows = buildRows([base, far], viewer, 25, { BAW117: null });
    expect(rows.map((r) => r.hex)).toEqual(['aaaaaa']);
    expect(rows[0]!.route).toBeNull();
    expect(rows[0]!.distanceKm).toBeCloseTo(3.3, 1);
  });

  it('sorts emergencies first, then by the chosen key', () => {
    const rows = buildRows(
      [
        { ...base, hex: '1', lat: 51.55, altitudeFt: 10000 },
        { ...base, hex: '2', lat: 51.6, altitudeFt: 38000 },
        { ...base, hex: '3', lat: 51.65, squawk: '7700' },
      ],
      viewer,
      50,
      {},
    );
    expect(sortRows(rows, 'distance').map((r) => r.hex)).toEqual(['3', '1', '2']);
    expect(sortRows(rows, 'altitude').map((r) => r.hex)).toEqual(['3', '2', '1']);
  });

  it('asks only for valid callsigns it has not looked up', () => {
    const list = [base, { ...base, callsign: 'EZY12' }, { ...base, callsign: 'BAD-1' }, { ...base, callsign: null }];
    expect(callsignsToLookUp(list, { EZY12: null }, new Set())).toEqual(['BAW117']);
    expect(callsignsToLookUp(list, {}, new Set(['BAW117']))).toEqual(['EZY12']);
  });
});

describe('formatting', () => {
  it('shows flight levels above 18,000 ft', () => {
    expect(formatAltitude(base)).toBe('FL300');
    expect(formatAltitude({ altitudeFt: 4520, onGround: false })).toBe('4,500 ft');
    expect(formatAltitude({ altitudeFt: 0, onGround: true })).toBe('GND');
    expect(formatAltitude({ altitudeFt: -100, onGround: false })).toBe('0 ft');
  });

  it('rounds vertical rate to 100 ft/min', () => {
    expect(formatVertical(1664)).toBe('+1,700 ft/min');
    expect(formatVertical(-40)).toBe('level');
    expect(formatVertical(null)).toBe('—');
  });

  it('shortens airport names for the board', () => {
    expect(airportShortName({ name: 'London Heathrow Airport', city: 'London' })).toBe('London Heathrow');
    expect(airportShortName({ name: 'Dubai International Airport', city: 'Dubai' })).toBe('Dubai');
  });
});
