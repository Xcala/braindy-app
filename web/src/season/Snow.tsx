import { useEffect, useRef } from 'react';
import { isHolidays } from './season';
import './season.css';

type Flake = { x: number; y: number; r: number; v: number; sway: number; phase: number; a: number; spin: number; kind: number };

/** Draws a six-armed snowflake of radius 1 (the caller scales it). Three kinds, by where its arms branch. */
const BRANCHES = [[[0.45, 0.32], [0.72, 0.22]], [[0.6, 0.36]], [[0.35, 0.2], [0.55, 0.3], [0.78, 0.18]]];
function crystal(ctx: CanvasRenderingContext2D, kind: number) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a);
    ctx.moveTo(0, 0); ctx.lineTo(c, s);
    for (const [at, len] of BRANCHES[kind]!) for (const side of [-1, 1]) {
      const b = a + (side * Math.PI) / 3;
      ctx.moveTo(c * at!, s * at!); ctx.lineTo(c * at! + Math.cos(b) * len!, s * at! + Math.sin(b) * len!);
    }
  }
  ctx.stroke();
}

/**
 * Snowflakes with six arms falling slowly behind the content, drawn on one canvas (no video, no GIF). `app`: behind the cards of the
 * app; `night`: white, over a dark panel (sign-in). It never takes clicks, stops when the tab is hidden and does not show
 * for people who asked for less motion.
 */
export function Snow({ tone = 'app' }: { tone?: 'app' | 'night' }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const on = isHolidays();

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let w = 0, h = 0, raf = 0, last = 0;
    let flakes: Flake[] = [];
    // Six of ten are snowflakes with arms; the rest, small dots far behind that give depth.
    const flake = (): Flake => {
      const far = Math.random() < 0.4;
      const r = far ? 0.8 + Math.random() * 0.8 : 5.5 + Math.random() ** 1.6 * 8;
      return {
        x: Math.random() * w, y: Math.random() * h, r, v: far ? 10 + Math.random() * 8 : 10 + r * 2, sway: 6 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2, a: far ? 0.3 + Math.random() * 0.4 : 0.3 + Math.random() * 0.4,
        spin: (Math.random() - 0.5) * 0.6, kind: far ? -1 : r < 8 ? 1 : Math.floor(Math.random() * BRANCHES.length),
      };
    };
    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const box = canvas.getBoundingClientRect();
      if (Math.abs(box.width - w) < 1 && Math.abs(box.height - h) < 1) return;
      w = box.width; h = box.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      flakes = Array.from({ length: Math.min(50, Math.round((w * h) / 26000)) }, flake);
    };
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 32) return; // about 30 frames a second is plenty for snow
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = ctx.strokeStyle = getComputedStyle(canvas).color;
      ctx.lineCap = 'round';
      for (const f of flakes) {
        f.y += f.v * dt;
        if (f.y > h + 12) { f.y = -12; f.x = Math.random() * w; }
        ctx.globalAlpha = f.a;
        const x = f.x + Math.sin(now / 1800 + f.phase) * f.sway;
        if (f.kind < 0) { ctx.beginPath(); ctx.arc(x, f.y, f.r, 0, Math.PI * 2); ctx.fill(); continue; }
        ctx.save();
        ctx.translate(x, f.y);
        ctx.rotate(f.phase + (now / 1000) * f.spin);
        ctx.scale(f.r, f.r);
        ctx.lineWidth = 1 / f.r;
        crystal(ctx, f.kind);
        ctx.restore();
      }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(canvas);
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  if (!on) return null;
  return <div className={`snow snow-${tone}`} aria-hidden="true"><canvas ref={ref} /></div>;
}
