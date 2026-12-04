import { useEffect, useMemo, useState } from 'react';
import { RADII_KM, type FeedSource } from '../shared/types';
import { Board } from './components/Board';
import { Details, Summary } from './components/Details';
import { Radar } from './components/Radar';
import { SORT_LABEL, sortRows, type SortKey } from './lib/board';
import { PLACES } from './lib/places';
import { useFlights } from './lib/useFlights';
import { useLocation, type LocateState } from './lib/useLocation';

const SOURCE_NAME: Record<FeedSource, string> = {
  'adsb.fi': 'adsb.fi',
  'adsb.lol': 'adsb.lol',
  opensky: 'OpenSky Network',
};

const LOCATE_NOTE: Record<LocateState, string | null> = {
  idle: null,
  locating: 'Finding you…',
  denied: 'Location permission was declined, so this uses a rough position from your network.',
  unsupported: 'This browser can’t share its location.',
};

export function App() {
  const { where, radius, setRadius, locate, usePreciseLocation, choosePlace } = useLocation();
  const flights = useFlights(where, radius);
  const [sort, setSort] = useState<SortKey>('distance');
  const [selected, setSelected] = useState<string | null>(null);

  const rows = useMemo(() => sortRows(flights.rows, sort), [flights.rows, sort]);
  const selectedRow = rows.find((r) => r.hex === selected) ?? null;

  // A new area clears the selection.
  useEffect(() => setSelected(null), [where, radius]);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  let message: string | null = null;
  if (!where) message = 'Finding your sky';
  else if (flights.error && !flights.data) message = 'No signal · retrying';
  else if (!flights.data) message = 'Scanning';
  else if (rows.length === 0) message = `No aircraft within ${radius} km`;

  return (
    <div className="page">
      <header className="masthead">
        <a className="sign" href="/" aria-label="Flight Display home">
          <span aria-hidden="true">✈</span>
        </a>
        <div className="masthead-title">
          <h1>Departures overhead</h1>
          <p className="muted">
            {where ? where.label : 'Locating…'} · {radius} km
          </p>
        </div>
        <Clock />
      </header>

      <section className="controls" aria-label="Where to look">
        <div className="control-group">
          <button type="button" className="button" onClick={usePreciseLocation} disabled={locate === 'locating'}>
            ◎ {where?.kind === 'device' ? 'Update my location' : 'Use my location'}
          </button>
          <label className="select">
            <span className="sr-only">Try a busy airport</span>
            <select
              value={where?.kind === 'place' ? where.placeId : ''}
              onChange={(e) => {
                const p = PLACES.find((x) => x.id === e.target.value);
                if (p) choosePlace(p);
              }}
            >
              <option value="" disabled>
                Try a busy airport…
              </option>
              {PLACES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <fieldset className="segmented">
          <legend className="sr-only">Radius</legend>
          {RADII_KM.map((r) => (
            <label key={r}>
              <input type="radio" name="radius" value={r} checked={radius === r} onChange={() => setRadius(r)} />
              <span>{r} km</span>
            </label>
          ))}
        </fieldset>

        <fieldset className="segmented">
          <legend className="sr-only">Sort</legend>
          {(Object.keys(SORT_LABEL) as SortKey[]).map((k) => (
            <label key={k}>
              <input type="radio" name="sort" value={k} checked={sort === k} onChange={() => setSort(k)} />
              <span>{SORT_LABEL[k]}</span>
            </label>
          ))}
        </fieldset>
      </section>

      {LOCATE_NOTE[locate] && (
        <p className="note" role="status">
          {LOCATE_NOTE[locate]}
        </p>
      )}

      <StatusBar
        count={rows.length}
        updatedAt={flights.updatedAt}
        nextAt={flights.nextAt}
        source={flights.data?.source ?? null}
        stale={flights.data?.stale ?? false}
        error={flights.error}
      />

      <main className="layout">
        <Board rows={rows} selected={selected} onSelect={setSelected} message={message} />
        <aside className="side">
          <Radar rows={rows} radiusKm={radius} selected={selected} onSelect={setSelected} />
          {selectedRow ? <Details row={selectedRow} onClose={() => setSelected(null)} /> : <Summary rows={rows} />}
        </aside>
      </main>

      <footer className="footer">
        <p>
          Live ADS-B positions from{' '}
          <a href="https://adsb.fi" target="_blank" rel="noreferrer">adsb.fi</a>, with{' '}
          <a href="https://adsb.lol" target="_blank" rel="noreferrer">adsb.lol</a> and the{' '}
          <a href="https://opensky-network.org" target="_blank" rel="noreferrer">OpenSky Network</a> as fallbacks. Routes from{' '}
          <a href="https://www.adsbdb.com" target="_blank" rel="noreferrer">adsbdb</a> are the published schedule and can be out of date.
        </p>
        <p>
          Prefer a terminal? <code>pipx install flight-display</code> ·{' '}
          <a href="https://github.com/RohanKhatua/flight-display" target="_blank" rel="noreferrer">Source on GitHub</a> · Made by{' '}
          <a href="https://rohankhatua.dev">Rohan Khatua</a>
        </p>
      </footer>
    </div>
  );
}

function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });

function Clock() {
  const now = useNow(1000);
  return (
    <time className="clock" dateTime={new Date(now).toISOString()} aria-label="Local time">
      {timeFormat.format(now)}
    </time>
  );
}

interface StatusBarProps {
  count: number;
  updatedAt: number | null;
  nextAt: number | null;
  source: FeedSource | null;
  stale: boolean;
  error: string | null;
}

function StatusBar({ count, updatedAt, nextAt, source, stale, error }: StatusBarProps) {
  const now = useNow(1000);
  const live = updatedAt !== null && !stale && !error;
  const next = nextAt === null ? null : Math.max(0, Math.ceil((nextAt - now) / 1000));
  return (
    <div className="statusbar" role="status" aria-live="off">
      <span className={`dot ${live ? 'is-live' : 'is-down'}`} aria-hidden="true" />
      <span>{stale ? 'Showing older data' : error && updatedAt ? 'Reconnecting' : live ? 'Live' : 'Connecting'}</span>
      <span>{count} aircraft</span>
      {updatedAt && <span>Updated {timeFormat.format(updatedAt)}</span>}
      {next !== null && <span className="hide-sm">Next in {next}s</span>}
      {source && <span className="hide-sm">via {SOURCE_NAME[source]}</span>}
      {error && <span className="error">{error}</span>}
    </div>
  );
}
