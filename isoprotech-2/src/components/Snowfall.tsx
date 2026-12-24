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
const BRIDGE_COLS = 3; // letter gaps up to this wide are bridged into one ridge
const SNOW_DEPTH = 4; // px the snow tucks over the letters so no seam shows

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
  base: Float32Array; // smoothed glyph top the snow surface rides on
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

    // Fill tiny gaps between adjacent letters so the snow reads as one
    // continuous ridge across a word, not a row of separate per-letter mounds.
    // Word-sized gaps (wider than BRIDGE_COLS) stay open.
    function bridgeGaps(profile: Float32Array, cols: number) {
      let c = 0;
      while (c < cols) {
        if (profile[c] >= 0) {
          c++;
          continue;
        }
        const gs = c;
        while (c < cols && profile[c] < 0) c++;
        const ge = c; // exclusive
        if (gs > 0 && ge < cols && ge - gs <= BRIDGE_COLS) {
          const a = profile[gs - 1];
          const b = profile[ge];
          for (let k = gs; k < ge; k++) {
            const t = (k - gs + 1) / (ge - gs + 1);
            profile[k] = a + (b - a) * t;
          }
        }
      }
    }

    // A few box-blur passes over each run turn the jagged glyph-top line into a
    // soft curve for the snow to sit on, so no single column can jut up as a
    // sliver. Gap columns (-1) are left untouched.
    function smoothProfile(profile: Float32Array, cols: number): Float32Array {
      const base = Float32Array.from(profile);
      for (let pass = 0; pass < 3; pass++) {
        const prev = Float32Array.from(base);
        let c = 0;
        while (c < cols) {
          if (prev[c] < 0) {
            c++;
            continue;
          }
          const s = c;
          while (c < cols && prev[c] >= 0) c++;
          const e = c; // exclusive
          for (let k = s; k < e; k++) {
            const a = k > s ? prev[k - 1] : prev[k];
            const d = k < e - 1 ? prev[k + 1] : prev[k];
            base[k] = a * 0.25 + prev[k] * 0.5 + d * 0.25;
          }
        }
      }
      return base;
    }

    // Build a per-column surface profile. For a heading we render its glyphs
    // to an offscreen canvas (each character at its real measured position) and
    // read the topmost opaque pixel per column, so snow sits on the letters with
    // gaps between words. Other elements get a flat top-edge profile.
    function buildProfile(
      el: Element,
      R: DOMRect
    ): { cols: number; profile: Float32Array; base: Float32Array } {
      const cols = Math.max(1, Math.ceil(R.width / CELL));
      const profile = new Float32Array(cols);
      const isHeading = /^H[1-6]$/.test(el.tagName);
      if (!isHeading) {
        profile.fill(0); // top edge
        return { cols, profile, base: Float32Array.from(profile) };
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
        return { cols, profile, base: Float32Array.from(profile) };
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
        // Require two stacked opaque pixels: a lone antialiased speck above a
        // letter must not count as the glyph top and spike the snow.
        for (let y = 0; y < h - 1; y++) {
          if (img[(y * w + px) * 4 + 3] > 110 && img[((y + 1) * w + px) * 4 + 3] > 70) {
            found = y;
            break;
          }
        }
        profile[c] = found;
      }
      bridgeGaps(profile, cols);
      return { cols, profile, base: smoothProfile(profile, cols) };
    }

    function rebuild(force: boolean) {
      const els = Array.from(document.querySelectorAll(CAP_SELECTOR));
      surfaces = els.map((el) => {
        const R = el.getBoundingClientRect();
        const w = Math.round(R.width);
        let store = cache.get(el);
        if (!store || store.w !== w || force) {
          const { cols, profile, base } = buildProfile(el, R);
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
          store = { w, cols, profile, base, height, capMax };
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

    // Snow settles: each frame every column relaxes a little toward the average
    // of its neighbours, the way a real pile slumps. A spike therefore can never
    // persist as a vertical thread.
    let scratch = new Float32Array(0);
    function settle(s: Surface) {
      const { height, profile, cols } = s;
      if (scratch.length < cols) scratch = new Float32Array(cols);
      scratch.set(height);
      let c = 0;
      while (c < cols) {
        if (profile[c] < 0) {
          c++;
          continue;
        }
        const st = c;
        while (c < cols && profile[c] >= 0) c++;
        const e = c; // exclusive
        for (let k = st; k < e; k++) {
          const a = k > st ? scratch[k - 1] : scratch[k];
          const d = k < e - 1 ? scratch[k + 1] : scratch[k];
          height[k] += (a * 0.25 + scratch[k] * 0.5 + d * 0.25 - scratch[k]) * 0.16;
        }
      }
    }

    // One run of columns drawn as a soft, rounded ridge of snow: a smooth crown
    // over a letter-hugging underside, tapered to the surface at both ends, with
    // a little volume shading and a bright highlight. No per-column steps — so no
    // slivers.
    function drawCap(s: Surface, start: number, end: number) {
      const n = end - start;
      const xAt = (k: number) => s.left + k * CELL + CELL / 2;
      const topAt = (k: number) => s.top + s.base[k] - s.height[k];
      const botAt = (k: number) => s.top + s.profile[k] + SNOW_DEPTH;

      if (n === 1) {
        const cx = xAt(start);
        const t = topAt(start);
        const b = botAt(start);
        ctx!.fillStyle = "#f6f9fc";
        ctx!.beginPath();
        ctx!.arc(cx, (t + b) / 2, Math.max(1.5, (b - t) / 2), 0, Math.PI * 2);
        ctx!.fill();
        return;
      }

      let minY = Infinity;
      let maxY = -Infinity;
      for (let k = start; k < end; k++) {
        const t = topAt(k);
        const b = botAt(k);
        if (t < minY) minY = t;
        if (b > maxY) maxY = b;
      }
      const grad = ctx!.createLinearGradient(0, minY, 0, maxY);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.55, "#f2f6fb");
      grad.addColorStop(1, "#dde7f0");

      const crown = () => {
        ctx!.moveTo(xAt(start), botAt(start));
        for (let k = start; k < end - 1; k++) {
          const xm = (xAt(k) + xAt(k + 1)) / 2;
          const ym = (topAt(k) + topAt(k + 1)) / 2;
          ctx!.quadraticCurveTo(xAt(k), topAt(k), xm, ym);
        }
        ctx!.quadraticCurveTo(xAt(end - 1), topAt(end - 1), xAt(end - 1), botAt(end - 1));
      };

      ctx!.save();
      ctx!.shadowColor = "rgba(22,35,54,0.22)";
      ctx!.shadowBlur = 5;
      ctx!.shadowOffsetY = 2;
      ctx!.fillStyle = grad;
      ctx!.beginPath();
      crown();
      for (let k = end - 1; k > start; k--) {
        const xm = (xAt(k) + xAt(k - 1)) / 2;
        const ym = (botAt(k) + botAt(k - 1)) / 2;
        ctx!.quadraticCurveTo(xAt(k), botAt(k), xm, ym);
      }
      ctx!.closePath();
      ctx!.fill();
      ctx!.restore();

      // bright snow highlight tracing the crown
      ctx!.beginPath();
      crown();
      ctx!.strokeStyle = "rgba(255,255,255,0.85)";
      ctx!.lineWidth = 1;
      ctx!.lineJoin = "round";
      ctx!.lineCap = "round";
      ctx!.stroke();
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

      // accumulated caps — a soft rounded ridge of snow on each run of columns
      for (const s of surfaces) {
        if (s.top <= -40 || s.top >= H || s.width < 4) continue;
        settle(s);
        let c = 0;
        while (c < s.cols) {
          if (s.profile[c] < 0) {
            c++;
            continue;
          }
          const start = c;
          while (c < s.cols && s.profile[c] >= 0) c++;
          drawCap(s, start, c);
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
