/**
 * A fixed, full-viewport SVG layer that draws an engineering-paper grid
 * plus a few register marks. Static — no animation. The point is texture,
 * not motion.
 */

export function GridBackdrop({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      className={className}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
      }}
    >
      <defs>
        <pattern id="cew-grid-fine" width="36" height="36" patternUnits="userSpaceOnUse">
          <path
            d="M 36 0 L 0 0 0 36"
            fill="none"
            stroke="rgba(255,255,255,0.022)"
            strokeWidth="1"
          />
        </pattern>
        <pattern id="cew-grid-bold" width="180" height="180" patternUnits="userSpaceOnUse">
          <path
            d="M 180 0 L 0 0 0 180"
            fill="none"
            stroke="rgba(255,255,255,0.045)"
            strokeWidth="1"
          />
        </pattern>
        <radialGradient id="cew-vignette" cx="50%" cy="40%" r="80%">
          <stop offset="0%" stopColor="rgba(10,13,18,0)" />
          <stop offset="100%" stopColor="rgba(10,13,18,0.85)" />
        </radialGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#cew-grid-fine)" />
      <rect width="100%" height="100%" fill="url(#cew-grid-bold)" />
      <rect width="100%" height="100%" fill="url(#cew-vignette)" />

      {/* Register marks in the four corners — small "instrument" touch. */}
      <g fill="none" stroke="rgba(138,170,156,0.18)" strokeWidth="1">
        <RegMark x={24} y={24} />
        <RegMark x="calc(100% - 24px)" y={24} flipX />
        <RegMark x={24} y="calc(100% - 24px)" flipY />
        <RegMark x="calc(100% - 24px)" y="calc(100% - 24px)" flipX flipY />
      </g>
    </svg>
  );
}

function RegMark({
  x,
  y,
  flipX,
  flipY,
}: {
  x: number | string;
  y: number | string;
  flipX?: boolean;
  flipY?: boolean;
}) {
  const sx = flipX ? -1 : 1;
  const sy = flipY ? -1 : 1;
  return (
    <g transform={`translate(${x as number} ${y as number}) scale(${sx} ${sy})`}>
      <path d="M 0 0 L 12 0" />
      <path d="M 0 0 L 0 12" />
      <circle cx="0" cy="0" r="1.5" fill="rgba(138,170,156,0.5)" stroke="none" />
    </g>
  );
}
