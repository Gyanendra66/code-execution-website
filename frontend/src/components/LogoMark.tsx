/**
 * Brand mark — an abstract glyph reading as "code" + "node": angle brackets
 * woven through a small circuit-style intersection.
 *
 * Drawn by hand in SVG rather than imported from an icon set, so it doesn't
 * look like an off-the-shelf lucide glyph in the header.
 */

export function LogoMark({
  size = 22,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden
    >
      {/* Outer plate */}
      <rect
        x="0.75"
        y="0.75"
        width="30.5"
        height="30.5"
        rx="5.5"
        stroke="rgba(138,170,156,0.45)"
        strokeWidth="1"
        fill="rgba(138,170,156,0.04)"
      />
      {/* Bracket strokes */}
      <path
        d="M 11 10 L 6.5 16 L 11 22"
        stroke="rgba(201,206,214,0.95)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 21 10 L 25.5 16 L 21 22"
        stroke="rgba(201,206,214,0.95)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Slanted divider */}
      <path
        d="M 19 8 L 13 24"
        stroke="rgba(138,170,156,0.8)"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {/* Node dots */}
      <circle cx="6.5" cy="16" r="1.2" fill="rgba(138,170,156,1)" />
      <circle cx="25.5" cy="16" r="1.2" fill="rgba(138,170,156,1)" />
    </svg>
  );
}
