interface FlapProps {
  text: string;
  /** Pads (or cuts) to this many characters, like a fixed row of flaps. */
  width?: number;
  className?: string;
}

/**
 * Text drawn as split-flap characters. Each character is keyed by its value,
 * so when it changes React mounts a new element and the CSS flip plays once.
 */
export function Flap({ text, width, className }: FlapProps) {
  const value = width === undefined ? text : text.slice(0, width).padEnd(width, ' ');
  return (
    <span className={`flap ${className ?? ''}`} aria-label={text.trim() || undefined}>
      {[...value].map((ch, i) => (
        <span key={`${i}:${ch}`} className={i >= text.length ? 'flap-char is-blank' : 'flap-char'} aria-hidden="true">
          {ch === ' ' ? ' ' : ch}
        </span>
      ))}
    </span>
  );
}
