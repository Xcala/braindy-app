import { useEffect, useRef } from 'react';
import { isHolidays } from './season';
import './season.css';

type Flake = { x: number; y: number; r: number; v: number; sway: number; phase: number; a: number };

/**
 * Small snowflakes falling slowly behind the content, drawn on one canvas (no video, no GIF). `app`: behind the cards of the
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
    const flake = (): Flake => ({
      x: Math.random() * w, y: Math.random() * h, r: 0.8 + Math.random() ** 2 * 1.9, v: 12 + Math.random() * 22,
      sway: 6 + Math.random() * 14, phase: Math.random() * Math.PI * 2, a: 0.35 + Math.random() * 0.6,
    });
    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const box = canvas.getBoundingClientRect();
      if (Math.abs(box.width - w) < 1 && Math.abs(box.height - h) < 1) return;
      w = box.width; h = box.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      flakes = Array.from({ length: Math.min(150, Math.round((w * h) / 9000)) }, flake);
    };
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 32) return; // about 30 frames a second is plenty for snow
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = getComputedStyle(canvas).color;
      for (const f of flakes) {
        f.y += f.v * dt;
        if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
        ctx.globalAlpha = f.a;
        ctx.beginPath();
        ctx.arc(f.x + Math.sin(now / 1800 + f.phase) * f.sway, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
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
