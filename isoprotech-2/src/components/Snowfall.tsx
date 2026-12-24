// src/components/Snowfall.tsx
"use client";

import { useEffect, useRef } from "react";

/** Months the snow shows (0 = Jan). Dec, Jan, Feb by default. */
const WINTER_MONTHS = new Set([11, 0, 1]);
/** Elements the snow piles up on. Headings pile on the letters; other elements on the top edge. */
const CAP_SELECTOR = "[data-snow-cap]";
const CELL = 4; // px width of one accumulation column
const MAX_CAP = 11; // px base max snow height per column
const FLAKES = 160;
const MOUSE_R = 85; // px radius the cursor disturbs snow within

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  sway: number;
  swaySpeed: number;
  amp: number;
}
interface Store {
  w: number;
  cols: number;
  profile: Float32Array; // topmost glyph y per column (element-relative); -1 = no surface (gap)
  height: Float32Array; // accumulated snow per column
  capMax: Float32Array; // uneven ceiling per column
}
interface Surface extends Store {
  el: Element;
  left: number;
  top: number;
  width: number;
}

/**
 * Seasonal snow — a fixed, click-through canvas rendered site-wide.
 * Flakes fall across the page and *collect* on elements marked
 * `data-snow-cap`: on a heading they pile on the actual letters (built
 * from a glyph silhouette), on other elements along the top edge — the
 * way starlink.com piles snow on its headline. The snow also scatters
 * away from the cursor. Disabled for prefers-reduced-motion and outside
 * winter months.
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

    const cache = new WeakMap<Element, Store>();
    let surfaces: Surface[] = [];

    // Build a per-column surface profile. For a heading we render its glyphs
    // to an offscreen canvas (each character at its real measured position) and
    // read the topmost opaque pixel per column, so snow sits on the letters with
    // gaps between words. Other elements get a flat top-edge profile.
    function buildProfile(el: Element, R: DOMRect): { cols: number; profile: Float32Array } {
      const cols = Math.max(1, Math.ceil(R.width / CELL));
      const profile = new Float32Array(cols);
      const isHeading = /^H[1-6]$/.test(el.tagName);
      if (!isHeading) {
        profile.fill(0); // top edge
        return { cols, profile };
      }
      profile.fill(-1);
      const w = Math.min(2000, Math.max(1, Math.ceil(R.width)));
      const h = Math.min(600, Math.max(1, Math.ceil(R.height)));
      const oc = document.createElement("canvas");
      oc.width = w;
      oc.height = h;
      const o = oc.getContext("2d", { willReadFrequently: true } as CanvasRenderingContext2DSettings);
      if (!o) {
        profile.fill(0);
        return { cols, profile };
      }
      const cs = getComputedStyle(el);
      o.fillStyle = "#000";
      o.textBaseline = "top";
      o.font = `${cs.fontStyle} ${cs.fontWeight} ${parseFloat(cs.fontSize)}px ${cs.fontFamily}`;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      const glyphs: { ch: string; x: number; y: number }[] = [];
      let minTop = Infinity;
      let node: Node | null;
      while ((node = walker.nextNode())) {
        const text = node.nodeValue || "";
        for (let i = 0; i < text.length; i++) {
          if (!text[i].trim()) continue;
          range.setStart(node, i);
          range.setEnd(node, i + 1);
          const cr = range.getBoundingClientRect();
          if (cr.width === 0 && cr.height === 0) continue;
          const y = cr.top - R.top;
          glyphs.push({ ch: text[i], x: cr.left - R.left, y });
          if (y < minTop) minTop = y;
        }
      }
      // Snow only on the TOP visual line. When a heading has a second line (it
      // wraps, or carries a styled subline), a word-gap on the top line often
      // sits above a letter on the next line; filling one continuous cap across
      // that gap draws a stray vertical sliver bridging the two lines. Keeping to
      // the first line removes those threads.
      const lineLimit = minTop + parseFloat(cs.fontSize) * 0.6;
      for (const g of glyphs) {
        if (g.y <= lineLimit) o.fillText(g.ch, g.x, g.y);
      }
      const img = o.getImageData(0, 0, w, h).data;
      for (let c = 0; c < cols; c++) {
        const px = Math.min(w - 1, Math.floor(c * CELL + CELL / 2));
        let found = -1;
        for (let y = 0; y < h; y++) {
          if (img[(y * w + px) * 4 + 3] > 80) {
            found = y;
            break;
          }
        }
        profile[c] = found;
      }
      return { cols, profile };
    }

    function rebuild(force: boolean) {
      const els = Array.from(document.querySelectorAll(CAP_SELECTOR));
      surfaces = els.map((el) => {
        const R = el.getBoundingClientRect();
        const w = Math.round(R.width);
        let store = cache.get(el);
        if (!store || store.w !== w || force) {
          const { cols, profile } = buildProfile(el, R);
          let height: Float32Array;
          let capMax: Float32Array;
          if (store && store.cols === cols) {
            height = store.height; // keep accumulated snow through font-load / resize
            capMax = store.capMax;
          } else {
            height = new Float32Array(cols);
            capMax = new Float32Array(cols);
            for (let i = 0; i < cols; i++) {
              capMax[i] = MAX_CAP * (0.5 + Math.random() * 0.5);
              height[i] = profile[i] >= 0 ? Math.random() * 1.2 : 0;
            }
          }
          store = { w, cols, profile, height, capMax };
          cache.set(el, store);
        }
        return { el, left: R.left, top: R.top, width: R.width, ...store };
      });
    }
    rebuild(true);
    // Web fonts change glyph shapes — rebuild silhouettes once they're ready.
    if (typeof document !== "undefined" && (document as Document).fonts) {
      (document as Document).fonts.ready.then(() => rebuild(true)).catch(() => {});
    }

    function refreshRects() {
      for (const s of surfaces) {
        const r = s.el.getBoundingClientRect();
        s.left = r.left;
        s.top = r.top;
        s.width = r.width;
      }
    }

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

    function pile(s: Surface, col: number, amount: number) {
      col = Math.max(0, Math.min(s.cols - 1, col));
      if (s.profile[col] < 0) return;
      s.height[col] = Math.min(s.capMax[col], s.height[col] + amount);
      if (col > 0 && s.profile[col - 1] >= 0)
        s.height[col - 1] = Math.min(s.capMax[col - 1], s.height[col - 1] + amount * 0.5);
      if (col < s.cols - 1 && s.profile[col + 1] >= 0)
        s.height[col + 1] = Math.min(s.capMax[col + 1], s.height[col + 1] + amount * 0.5);
    }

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
      refreshRects();
      ctx!.clearRect(0, 0, W, H);

      // cursor knocks snow off the caps it passes through
      for (const s of surfaces) {
        if (mx < s.left - 10 || mx > s.left + s.width + 10) continue;
        const col = Math.floor((mx - s.left) / CELL);
        for (let nc = col - 4; nc <= col + 4; nc++) {
          if (nc < 0 || nc >= s.cols || s.profile[nc] < 0) continue;
          const surfaceY = s.top + s.profile[nc];
          if (my >= surfaceY - s.height[nc] - 22 && my <= surfaceY + 22) {
            s.height[nc] = Math.max(0, s.height[nc] - 1.6);
          }
        }
      }

      // accumulated caps — drawn in runs so gaps between letters stay open
      ctx!.fillStyle = "#fff";
      for (const s of surfaces) {
        if (s.top <= -40 || s.top >= H || s.width < 4) continue;
        let c = 0;
        while (c < s.cols) {
          if (s.profile[c] < 0) {
            c++;
            continue;
          }
          const start = c;
          while (c < s.cols && s.profile[c] >= 0) c++;
          const end = c; // exclusive
          ctx!.beginPath();
          for (let k = start; k < end; k++) {
            const x = s.left + k * CELL + CELL / 2;
            const y = s.top + s.profile[k] - s.height[k];
            if (k === start) ctx!.moveTo(x, y);
            else ctx!.lineTo(x, y);
          }
          for (let k = end - 1; k >= start; k--) {
            const x = s.left + k * CELL + CELL / 2;
            ctx!.lineTo(x, s.top + s.profile[k] + 2);
          }
          ctx!.closePath();
          ctx!.fill();
        }
      }

      // falling flakes — a soft dark halo gives contrast on light backgrounds
      ctx!.save();
      ctx!.shadowColor = "rgba(30,41,59,0.45)";
      ctx!.shadowBlur = 4;
      ctx!.fillStyle = "rgba(255,255,255,0.96)";
      for (const f of flakes) {
        const py = f.y;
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

        let landed = false;
        for (const s of surfaces) {
          if (s.top <= -40 || s.top >= H || s.width < 4) continue;
          if (x >= s.left && x < s.left + s.width) {
            const col = Math.max(0, Math.min(s.cols - 1, Math.floor((x - s.left) / CELL)));
            if (s.profile[col] < 0) continue;
            const capTop = s.top + s.profile[col] - s.height[col];
            if (py <= capTop && f.y >= capTop) {
              pile(s, col, f.r * 0.7);
              landed = true;
              break;
            }
          }
        }
        if (landed || f.y > H + 12) {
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
      rebuild(true);
    }
    window.addEventListener("resize", onResize);

    // re-find tagged elements after client-side navigation
    const rebuildTimer = window.setInterval(() => rebuild(false), 800);
    const hydrateTimer = window.setTimeout(() => rebuild(true), 500);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
      window.clearInterval(rebuildTimer);
      window.clearTimeout(hydrateTimer);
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
