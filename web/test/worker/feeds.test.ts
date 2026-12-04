import { describe, expect, it } from 'vitest';
import { adsbLol, openSky, parseAdsbdbRoute, parseReadsbAircraft } from '../../worker/feeds';

const center = { lat: 51.47, lon: -0.45 };

describe('readsb feeds', () => {
  it('builds adsb.lol URLs with the radius in nautical miles, capped at 250', () => {
    expect(adsbLol.url(center, 33)).toBe('https://api.adsb.lol/v2/point/51.4700/-0.4500/18');
    expect(adsbLol.url(center, 1000)).toBe('https://api.adsb.lol/v2/point/51.4700/-0.4500/250');
  });

  it('sends the adsb.lol key only when one is configured', async () => {
    expect(await adsbLol.auth!({ ADSB_LOL_API_KEY: 'k' } as Env)).toEqual({ 'x-api-key': 'k' });
    expect(await adsbLol.auth!({} as Env)).toEqual({});
  });

  it('normalises an airborne aircraft', () => {
    const a = parseReadsbAircraft({
      hex: '4CA244',
      flight: 'RYR11HW ',
      r: 'EI-DCN',
      t: 'B738',
      desc: 'BOEING 737-800',
      alt_baro: 22650,
      gs: 432.9,
      track: 205.74,
      baro_rate: 1664,
      squawk: '5251',
      lat: 51.45,
      lon: -1.01,
    });
    expect(a).toEqual({
      hex: '4ca244',
      callsign: 'RYR11HW',
      registration: 'EI-DCN',
      typeCode: 'B738',
      model: 'BOEING 737-800',
      lat: 51.45,
      lon: -1.01,
      altitudeFt: 22650,
      onGround: false,
      speedKt: 432.9,
      track: 205.74,
      verticalFpm: 1664,
      squawk: '5251',
    });
  });

  it('marks "ground" altitude as on the ground and falls back to heading and geometric rate', () => {
    const a = parseReadsbAircraft({ hex: 'abc123', alt_baro: 'ground', true_heading: 90, geom_rate: -64, lat: 1, lon: 2 });
    expect(a).toMatchObject({ onGround: true, altitudeFt: 0, track: 90, verticalFpm: -64, callsign: null });
  });

  it('drops ground vehicles, entries without a position, and strips the non-ICAO ~ prefix', () => {
    expect(parseReadsbAircraft({ hex: '42592e', t: 'GND', lat: 1, lon: 2 })).toBeNull();
    expect(parseReadsbAircraft({ hex: '42592f', category: 'C2', lat: 1, lon: 2 })).toBeNull();
    expect(parseReadsbAircraft({ hex: '42592f' })).toBeNull();
    expect(parseReadsbAircraft({ hex: '~1a2b3c', lat: 1, lon: 2 })?.hex).toBe('1a2b3c');
  });

  it('reads the feed time in seconds or milliseconds', () => {
    expect(adsbLol.parse({ now: 1796385088.5, ac: [] }).time).toBe(1796385088500);
    expect(adsbLol.parse({ now: 1796385088500, ac: [] }).time).toBe(1796385088500);
    expect(adsbLol.parse({ ac: 'nonsense' }).aircraft).toEqual([]);
  });
});

describe('OpenSky', () => {
  it('calls anonymously when no client is configured', async () => {
    expect(await openSky.auth!({} as Env)).toEqual({});
  });

  it('queries a bounding box around the circle', () => {
    const url = new URL(openSky.url(center, 50));
    expect(Number(url.searchParams.get('lamin'))).toBeCloseTo(51.02, 2);
    expect(Number(url.searchParams.get('lamax'))).toBeCloseTo(51.92, 2);
    expect(Number(url.searchParams.get('lomin'))).toBeLessThan(-1.1);
  });

  it('converts SI state vectors to feet and knots', () => {
    const { aircraft } = openSky.parse({
      time: 1796385079,
      states: [['a9b62c', 'AAL56   ', 'United States', 0, 0, -0.247, 51.4782, 541.02, false, 82.83, 270, -4.23, null, 777.24, '5150', false, 0]],
    });
    expect(aircraft[0]).toMatchObject({
      hex: 'a9b62c',
      callsign: 'AAL56',
      altitudeFt: 1775,
      onGround: false,
      track: 270,
      verticalFpm: -833,
      squawk: '5150',
    });
    expect(aircraft[0]!.speedKt).toBeCloseTo(161, 0);
  });
});

describe('adsbdb routes', () => {
  it('parses a known route', () => {
    const route = parseAdsbdbRoute({
      response: {
        flightroute: {
          airline: { name: 'British Airways' },
          origin: { iata_code: 'LHR', icao_code: 'EGLL', name: 'London Heathrow Airport', municipality: 'London', country_name: 'United Kingdom' },
          destination: { iata_code: 'JFK', icao_code: 'KJFK', name: 'John F Kennedy International Airport', municipality: 'New York', country_name: 'United States' },
        },
      },
    });
    expect(route).toEqual({
      airline: 'British Airways',
      origin: { icao: 'EGLL', iata: 'LHR', name: 'London Heathrow Airport', city: 'London', country: 'United Kingdom' },
      destination: { icao: 'KJFK', iata: 'JFK', name: 'John F Kennedy International Airport', city: 'New York', country: 'United States' },
    });
  });

  it('returns null for an unknown callsign or a partial route', () => {
    expect(parseAdsbdbRoute({ response: 'unknown callsign' })).toBeNull();
    expect(parseAdsbdbRoute({ response: { flightroute: { origin: { icao_code: 'EGLL', name: 'Heathrow' } } } })).toBeNull();
  });
});
