// src/components/Snowfall.tsx
"use client";

import { useEffect, useRef } from "react";

/** Months the snow shows (0 = Jan). Dec, Jan, Feb by default. */
const WINTER_MONTHS = new Set([11, 0, 1]);
const FLAKES = 160;
const MOUSE_R = 85; // px radius the cursor pushes flakes within

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  sway: number;
  swaySpeed: number;
  amp: number;
}

/**
 * Seasonal snow — a fixed, click-through canvas of flakes drifting down the
 * page. The snow scatters away from the cursor. It does not pile up on
 * anything. Disabled for prefers-reduced-motion and outside winter months.
 */
export function Snowfall() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!WINTER_MONTHS.has(new Date().getMonth())) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let W = 0;
    let H = 0;

    function resize() {
      W = window.innerWidth;
      H = window.innerHeight;
      canvas!.width = Math.floor(W * dpr);
      canvas!.height = Math.floor(H * dpr);
      canvas!.style.width = W + "px";
      canvas!.style.height = H + "px";
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();

    function makeFlake(seeded: boolean): Flake {
      const r = 1.3 + Math.random() * 2.6;
      return {
        x: Math.random() * W,
        y: seeded ? Math.random() * H : -12,
        r,
        vy: 26 + Math.random() * 44 + r * 6,
        sway: Math.random() * Math.PI * 2,
        swaySpeed: 0.5 + Math.random() * 1.1,
        amp: 6 + Math.random() * 14,
      };
    }
    const flakes: Flake[] = Array.from({ length: FLAKES }, () => makeFlake(true));

    let mx = -9999;
    let my = -9999;
    function onMove(e: PointerEvent | MouseEvent) {
      mx = e.clientX;
      my = e.clientY;
    }
    window.addEventListener("pointermove", onMove, { passive: true });

    let last = performance.now();
    let raf = 0;

    function frame(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx!.clearRect(0, 0, W, H);

      // falling flakes — a soft dark halo gives contrast on light backgrounds
      ctx!.save();
      ctx!.shadowColor = "rgba(30,41,59,0.45)";
      ctx!.shadowBlur = 4;
      ctx!.fillStyle = "rgba(255,255,255,0.96)";
      for (const f of flakes) {
        f.y += f.vy * dt;
        f.sway += f.swaySpeed * dt;
        let x = f.x + Math.sin(f.sway) * f.amp;

        // cursor pushes flakes aside
        const dxm = x - mx;
        const dym = f.y - my;
        const dm2 = dxm * dxm + dym * dym;
        if (dm2 < MOUSE_R * MOUSE_R) {
          const dm = Math.sqrt(dm2) || 1;
          const force = (MOUSE_R - dm) / MOUSE_R;
          f.x += (dxm / dm) * force * 7;
          f.y += (dym / dm) * force * 3 - force * 2;
          f.sway += force * 0.6;
          x = f.x + Math.sin(f.sway) * f.amp;
        }

        if (f.y > H + 12) {
          const nf = makeFlake(false);
          f.x = nf.x;
          f.y = nf.y;
          f.r = nf.r;
          f.vy = nf.vy;
          f.sway = nf.sway;
          f.swaySpeed = nf.swaySpeed;
          f.amp = nf.amp;
          continue;
        }
        ctx!.beginPath();
        ctx!.arc(x, f.y, f.r, 0, Math.PI * 2);
        ctx!.fill();
      }
      ctx!.restore();

      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    function onResize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      resize();
    }
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-30 pointer-events-none"
    />
  );
}
