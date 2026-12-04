import type { KeyboardEvent } from 'react';
import {
  airportCode,
  formatAltitude,
  formatDirection,
  formatSpeed,
  STATUS_LABEL,
  type Row,
} from '../lib/board';
import { Flap } from './Flap';

interface BoardProps {
  rows: Row[];
  selected: string | null;
  onSelect: (hex: string | null) => void;
  /** Shown in place of rows: loading, empty or error text. */
  message: string | null;
}

export function Board({ rows, selected, onSelect, message }: BoardProps) {
  const toggle = (hex: string) => onSelect(selected === hex ? null : hex);
  const onKey = (e: KeyboardEvent, hex: string) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggle(hex);
    }
  };

  return (
    <div className="board" role="table" aria-label="Aircraft nearby" aria-rowcount={rows.length + 1}>
      <div className="board-row board-head" role="row">
        <span role="columnheader" className="c-flight">Flight</span>
        <span role="columnheader" className="c-from">From</span>
        <span role="columnheader" className="c-to">To</span>
        <span role="columnheader" className="c-airline">Airline · Type</span>
        <span role="columnheader" className="c-alt">Altitude</span>
        <span role="columnheader" className="c-speed">Speed</span>
        <span role="columnheader" className="c-dist">Distance</span>
        <span role="columnheader" className="c-status">Status</span>
      </div>

      {message ? (
        <div className="board-message" role="row">
          <span role="cell">
            <Flap text={message.toUpperCase()} />
          </span>
        </div>
      ) : (
        rows.map((r) => (
          <div
            key={r.hex}
            role="row"
            tabIndex={0}
            aria-selected={selected === r.hex}
            className={`board-row status-${r.status}${selected === r.hex ? ' is-selected' : ''}`}
            onClick={() => toggle(r.hex)}
            onKeyDown={(e) => onKey(e, r.hex)}
          >
            <span role="cell" className="c-flight">
              <Flap text={r.callsign ?? r.registration ?? r.hex.toUpperCase()} width={8} />
            </span>
            <span role="cell" className="c-from">
              <Flap text={r.route ? airportCode(r.route.origin) : '···'} width={4} />
            </span>
            <span role="cell" className="c-to">
              <span className="arrow" aria-hidden="true">→</span>
              <Flap text={r.route ? airportCode(r.route.destination) : '···'} width={4} />
            </span>
            <span role="cell" className="c-airline">
              <span className="airline">{r.route?.airline ?? (r.callsign ? '—' : 'No callsign')}</span>
              <span className="type">{r.typeCode ?? ''}</span>
            </span>
            <span role="cell" className="c-alt num">{formatAltitude(r)}</span>
            <span role="cell" className="c-speed num">{formatSpeed(r.speedKt)}</span>
            <span role="cell" className="c-dist num">{formatDirection(r)}</span>
            <span role="cell" className="c-status">
              <Flap text={r.status === 'emergency' ? `SQK ${r.squawk}` : STATUS_LABEL[r.status]} width={10} />
            </span>
          </div>
        ))
      )}
    </div>
  );
}
