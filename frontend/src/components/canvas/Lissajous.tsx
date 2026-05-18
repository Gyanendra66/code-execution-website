import { useEffect, useRef } from 'react';

/**
 * A tiny oscilloscope-style figure rendered with two coupled harmonic
 * oscillators. The phase between the X and Y oscillators is integrated
 * over time (physics: dφ/dt), which slowly morphs the Lissajous shape.
 *
 * Used as a small "alive" decoration in the header.
 */

interface LissajousProps {
  size?: number;
  className?: string;
  color?: string;
  trail?: number; // number of trail samples
}

export function Lissajous({
  size = 36,
  className,
  color = 'rgba(138, 170, 156, 0.85)',
  trail = 64,
}: LissajousProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Two oscillators with slightly different frequencies — the phase drift
    // makes the figure rotate and morph naturally over a long period.
    let t = 0;
    let phase = 0;
    const fx = 3;
    const fy = 2;
    const samples: { x: number; y: number }[] = [];

    let raf = 0;
    const center = size / 2;
    const amp = size / 2 - 3;

    const tick = (now: number) => {
      t = now / 1000;
      phase += 0.0015; // slow drift in radians per frame

      const x = center + Math.sin(t * fx + phase) * amp;
      const y = center + Math.sin(t * fy) * amp;
      samples.push({ x, y });
      if (samples.length > trail) samples.shift();

      ctx.clearRect(0, 0, size, size);

      // Frame ticks (crosshair) — quiet detail
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(center, 0);
      ctx.lineTo(center, size);
      ctx.moveTo(0, center);
      ctx.lineTo(size, center);
      ctx.stroke();

      // Trail
      ctx.lineWidth = 1.1;
      ctx.lineCap = 'round';
      ctx.strokeStyle = color;
      ctx.beginPath();
      for (let i = 1; i < samples.length; i++) {
        const a = samples[i - 1]!;
        const b = samples[i]!;
        const alpha = i / samples.length;
        ctx.globalAlpha = alpha * 0.9;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Head dot
      const head = samples[samples.length - 1];
      if (head) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(head.x, head.y, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(raf);
  }, [size, color, trail]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      width={size}
      height={size}
      className={className}
      style={{ width: size, height: size }}
    />
  );
}
