import { useEffect, useRef } from 'react';

/**
 * A subtle particle field rendered behind the UI.
 *
 * Physics:
 *   • Verlet integration (position-only, no velocity vector — implicit from
 *     the delta against the previous position).
 *   • A gentle radial "containment" force toward screen center keeps
 *     particles from drifting away when the canvas is large.
 *   • Local spring forces with linear falloff: each particle attracts its
 *     neighbours within RADIUS_LINK, but a separate short-range repulsion
 *     stops them from collapsing into a single point.
 *   • The pointer applies a soft repulsion that decays with distance.
 *
 * Design intent: barely-there. The field should make the page feel "alive"
 * without competing with the editor for attention. Low alpha, low chroma.
 */

interface ParticleFieldProps {
  /** Approximate particles per 100,000 px². 0.7 is sparse, 1.2 is busy. */
  density?: number;
  /** Hex/rgba color for nodes & links. */
  color?: string;
  /** Connection radius in CSS pixels. */
  linkRadius?: number;
  /** Pointer repulsion radius in CSS pixels. */
  pointerRadius?: number;
  className?: string;
}

interface P {
  x: number;
  y: number;
  // Previous step — verlet uses this to derive velocity implicitly.
  ox: number;
  oy: number;
}

export function ParticleField({
  density = 0.9,
  color = 'rgba(138, 170, 156, 0.55)',
  linkRadius = 110,
  pointerRadius = 140,
  className,
}: ParticleFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (reduced) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    // ── Sizing (DPR-aware) ─────────────────────────────────────────────
    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    const particles: P[] = [];

    const reseed = () => {
      const area = width * height;
      const target = Math.max(28, Math.min(140, Math.round((area / 100_000) * density * 12)));
      particles.length = 0;
      for (let i = 0; i < target; i++) {
        const x = Math.random() * width;
        const y = Math.random() * height;
        // Inject a tiny implicit velocity so the field settles into motion.
        const ang = Math.random() * Math.PI * 2;
        const speed = 0.15 + Math.random() * 0.25;
        particles.push({
          x,
          y,
          ox: x - Math.cos(ang) * speed,
          oy: y - Math.sin(ang) * speed,
        });
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (particles.length === 0) reseed();
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    // ── Pointer tracking ──────────────────────────────────────────────
    const pointer = { x: -10_000, y: -10_000, active: false };
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    };
    const onLeave = () => {
      pointer.x = -10_000;
      pointer.y = -10_000;
      pointer.active = false;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);

    // ── Tunables ──────────────────────────────────────────────────────
    const DAMPING = 0.992; // bleed off energy slowly
    const CENTER_PULL = 0.000018; // gentle gravity toward center
    const NEIGHBOR_ATTRACT = 0.000045; // when within linkRadius
    const NEIGHBOR_REPEL = 0.07; // when very close (< 22 px)
    const POINTER_PUSH = 0.5;

    let raf = 0;
    let last = performance.now();
    let frameSkip = 0;

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(40, now - last); // ms, clamped
      last = now;
      // Skip a frame if the browser starves us — keeps physics stable.
      if (dt < 8 && (frameSkip++ & 1) === 1) {
        raf = requestAnimationFrame(tick);
        return;
      }

      // ── Apply forces ─────────────────────────────────────────────────
      const cx = width / 2;
      const cy = height / 2;
      const r2 = linkRadius * linkRadius;
      const pr2 = pointerRadius * pointerRadius;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]!;
        // Containment toward centre.
        p.ox -= (cx - p.x) * CENTER_PULL * dt;
        p.oy -= (cy - p.y) * CENTER_PULL * dt;
        // Pointer repulsion (soft, distance-falloff).
        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < pr2 && d2 > 0.01) {
            const d = Math.sqrt(d2);
            const force = (1 - d / pointerRadius) * POINTER_PUSH;
            p.ox -= (dx / d) * force;
            p.oy -= (dy / d) * force;
          }
        }
      }

      // Pair forces — O(n²) is fine for ≤140 particles, gives nicer behavior
      // than a spatial hash for this size.
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i]!;
        for (let j = i + 1; j < particles.length; j++) {
          const b = particles[j]!;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < r2 && d2 > 0.01) {
            const d = Math.sqrt(d2);
            // Long-range attraction (very weak).
            const attract = NEIGHBOR_ATTRACT * (linkRadius - d);
            a.ox -= dx * attract;
            a.oy -= dy * attract;
            b.ox += dx * attract;
            b.oy += dy * attract;
            // Short-range repulsion (prevents clumping).
            if (d < 22) {
              const repel = NEIGHBOR_REPEL * (1 - d / 22);
              a.ox += (dx / d) * repel;
              a.oy += (dy / d) * repel;
              b.ox -= (dx / d) * repel;
              b.oy -= (dy / d) * repel;
            }
          }
        }
      }

      // ── Verlet integration step ──────────────────────────────────────
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]!;
        const vx = (p.x - p.ox) * DAMPING;
        const vy = (p.y - p.oy) * DAMPING;
        p.ox = p.x;
        p.oy = p.y;
        p.x += vx;
        p.y += vy;
        // Soft bounds (bounce off the edges with energy loss).
        if (p.x < 0) {
          p.x = 0;
          p.ox = p.x + vx * 0.6;
        } else if (p.x > width) {
          p.x = width;
          p.ox = p.x + vx * 0.6;
        }
        if (p.y < 0) {
          p.y = 0;
          p.oy = p.y + vy * 0.6;
        } else if (p.y > height) {
          p.y = height;
          p.oy = p.y + vy * 0.6;
        }
      }

      // ── Render ───────────────────────────────────────────────────────
      ctx.clearRect(0, 0, width, height);

      // Pair links — alpha falls off with distance.
      ctx.lineWidth = 0.6;
      ctx.strokeStyle = color;
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i]!;
        for (let j = i + 1; j < particles.length; j++) {
          const b = particles[j]!;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < r2) {
            const d = Math.sqrt(d2);
            const alpha = (1 - d / linkRadius) * 0.5;
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
      // Particles.
      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]!;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    // ── Pause on hidden tab (saves CPU) ────────────────────────────────
    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
      } else {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
    };
  }, [density, color, linkRadius, pointerRadius, reduced]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={className}
      style={{ display: 'block', width: '100%', height: '100%' }}
    />
  );
}

function usePrefersReducedMotion(): boolean {
  const ref = useRef(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    ref.current = mq.matches;
    const handler = (e: MediaQueryListEvent) => {
      ref.current = e.matches;
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return ref.current;
}
