import {
  airportCode,
  airportShortName,
  EMERGENCY_SQUAWKS,
  formatAltitude,
  formatDirection,
  formatSpeed,
  formatVertical,
  STATUS_LABEL,
  type Row,
} from '../lib/board';

export function Details({ row, onClose }: { row: Row; onClose: () => void }) {
  const name = row.callsign ?? row.registration ?? row.hex.toUpperCase();
  const emergency = row.squawk ? EMERGENCY_SQUAWKS[row.squawk] : undefined;
  const facts: [string, string][] = [
    ['Aircraft', [row.typeCode, row.model].filter(Boolean).join(' · ') || 'Unknown'],
    ['Registration', row.registration ?? '—'],
    ['Altitude', formatAltitude(row)],
    ['Vertical', formatVertical(row.verticalFpm)],
    ['Ground speed', formatSpeed(row.speedKt)],
    ['Track', row.track === null ? '—' : `${Math.round(row.track).toString().padStart(3, '0')}°`],
    ['From you', formatDirection(row)],
    ['Squawk', row.squawk ? `${row.squawk}${emergency ? ` · ${emergency}` : ''}` : '—'],
    ['ICAO address', row.hex.toUpperCase()],
  ];

  return (
    <section className="details" aria-labelledby="details-title">
      <header className="details-head">
        <div>
          <p className="eyebrow">{STATUS_LABEL[row.status]}</p>
          <h2 id="details-title">{name}</h2>
          {row.route?.airline && <p className="details-airline">{row.route.airline}</p>}
        </div>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Close details">
          ×
        </button>
      </header>

      {row.route ? (
        <div className="details-route">
          <div>
            <span className="code">{airportCode(row.route.origin)}</span>
            <span className="place">{airportShortName(row.route.origin)}</span>
          </div>
          <span className="route-line" aria-hidden="true" />
          <div>
            <span className="code">{airportCode(row.route.destination)}</span>
            <span className="place">{airportShortName(row.route.destination)}</span>
          </div>
        </div>
      ) : (
        <p className="muted small">
          {row.route === undefined && row.callsign ? 'Looking up the route…' : 'No published route for this flight.'}
        </p>
      )}

      <dl className="facts">
        {facts.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      <a className="small" href={`https://globe.adsb.fi/?icao=${row.hex}`} target="_blank" rel="noreferrer">
        Track history on adsb.fi ↗
      </a>
    </section>
  );
}

export function Summary({ rows }: { rows: Row[] }) {
  const airborne = rows.filter((r) => !r.onGround);
  const highest = airborne.reduce<Row | null>((best, r) => ((r.altitudeFt ?? 0) > (best?.altitudeFt ?? -1) ? r : best), null);
  const fastest = airborne.reduce<Row | null>((best, r) => ((r.speedKt ?? 0) > (best?.speedKt ?? -1) ? r : best), null);
  const label = (r: Row | null) => r?.callsign ?? r?.registration ?? '—';

  return (
    <section className="details summary" aria-label="Summary">
      <dl className="facts">
        <div>
          <dt>In the air</dt>
          <dd>{airborne.length}</dd>
        </div>
        <div>
          <dt>On the ground</dt>
          <dd>{rows.length - airborne.length}</dd>
        </div>
        <div>
          <dt>Highest</dt>
          <dd>{highest ? `${label(highest)} · ${formatAltitude(highest)}` : '—'}</dd>
        </div>
        <div>
          <dt>Fastest</dt>
          <dd>{fastest ? `${label(fastest)} · ${formatSpeed(fastest.speedKt)}` : '—'}</dd>
        </div>
      </dl>
      <p className="muted small">Select a flight on the board or the radar for its route and details.</p>
    </section>
  );
}
