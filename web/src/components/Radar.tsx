import type { KeyboardEvent } from 'react';
import type { Row } from '../lib/board';

interface RadarProps {
  rows: Row[];
  radiusKm: number;
  selected: string | null;
  onSelect: (hex: string | null) => void;
}

const SIZE = 200;
const C = SIZE / 2;
/** Radius of the outer ring in SVG units, leaving room for the compass letters. */
const R = 86;

/** A plane seen from above, nose pointing up (north), centred on 0,0. */
const PLANE =
  'M0,-6 L1,-3.4 L1,-1 L6,2 L6,3.2 L1,1.6 L0.8,4.2 L2.4,5.4 L2.4,6.2 L0,5.6 L-2.4,6.2 L-2.4,5.4 L-0.8,4.2 L-1,1.6 L-6,3.2 L-6,2 L-1,-1 L-1,-3.4 Z';

function position(row: Row, radiusKm: number) {
  const r = (Math.min(row.distanceKm, radiusKm) / radiusKm) * R;
  const θ = (row.bearing * Math.PI) / 180;
  return { x: C + r * Math.sin(θ), y: C - r * Math.cos(θ) };
}

export function Radar({ rows, radiusKm, selected, onSelect }: RadarProps) {
  const rings = [0.25, 0.5, 0.75, 1];
  // Draw the selected aircraft last so it sits on top.
  const ordered = [...rows].sort((a, b) => Number(a.hex === selected) - Number(b.hex === selected));
  const toggle = (hex: string) => onSelect(selected === hex ? null : hex);
  const onKey = (e: KeyboardEvent, hex: string) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggle(hex);
    }
  };

  return (
    <figure className="radar">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="group" aria-label={`Radar, ${radiusKm} km around you, north up`}>
        <defs>
          <linearGradient id="sweep" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--accent)" stopOpacity="0" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity="0.22" />
          </linearGradient>
        </defs>

        <circle cx={C} cy={C} r={R} className="radar-face" />
        <g className="radar-sweep" style={{ transformOrigin: `${C}px ${C}px` }} aria-hidden="true">
          <path d={`M${C},${C} L${C},${C - R} A${R},${R} 0 0,1 ${C + R * Math.sin(Math.PI / 5)},${C - R * Math.cos(Math.PI / 5)} Z`} fill="url(#sweep)" />
        </g>
        {rings.map((f) => (
          <g key={f} aria-hidden="true">
            <circle cx={C} cy={C} r={R * f} className="radar-ring" />
            <text x={C + 2} y={C - R * f + 5} className="radar-ring-label">
              {Math.round(radiusKm * f)} km
            </text>
          </g>
        ))}
        <line x1={C - R} y1={C} x2={C + R} y2={C} className="radar-axis" aria-hidden="true" />
        <line x1={C} y1={C - R} x2={C} y2={C + R} className="radar-axis" aria-hidden="true" />
        {(['N', 'E', 'S', 'W'] as const).map((d, i) => {
          const θ = (i * Math.PI) / 2;
          return (
            <text key={d} x={C + (R + 8) * Math.sin(θ)} y={C - (R + 8) * Math.cos(θ) + 3} className="radar-compass" aria-hidden="true">
              {d}
            </text>
          );
        })}
        <circle cx={C} cy={C} r={2.2} className="radar-you" />

        {ordered.map((row) => {
          const { x, y } = position(row, radiusKm);
          const isSel = row.hex === selected;
          const name = row.callsign ?? row.registration ?? row.hex.toUpperCase();
          return (
            <g
              key={row.hex}
              transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}
              className={`blip status-${row.status}${isSel ? ' is-selected' : ''}`}
              role="button"
              tabIndex={-1}
              aria-label={`${name}, ${Math.round(row.distanceKm)} km`}
              aria-pressed={isSel}
              onClick={() => toggle(row.hex)}
              onKeyDown={(e) => onKey(e, row.hex)}
            >
              <circle r={7} className="blip-hit" />
              {isSel && <circle r={8.5} className="blip-ring" />}
              {row.onGround ? (
                <rect x={-1.8} y={-1.8} width={3.6} height={3.6} className="blip-shape" />
              ) : (
                <path d={PLANE} transform={`rotate(${row.track ?? 0}) scale(0.62)`} className="blip-shape" />
              )}
              {(isSel || rows.length <= 14) && (
                <text x={6} y={-4} className="blip-label">
                  {name}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption className="sr-only">Your position is the centre; rings mark distance.</figcaption>
    </figure>
  );
}
