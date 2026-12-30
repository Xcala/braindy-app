import { useEffect, useState } from 'react';

/** The Brains' colors. The wrap's backgrounds are Braindy's mesh gradient (the one on the stage): these colors blended. */
export const C = { researcher: '#F5B301', marketer: '#8B5CF6', creator: '#06B6D4', builder: '#2A7FFF', ink: '#0B1220', rose: '#FF5C8A', lime: '#B8F35A' };

/** A mesh in the brand's way: a base color with two or three Brain colors glowing from the corners. */
export const mesh = (base: string, a: string, b: string, c?: string) => [
  `radial-gradient(70% 55% at 0% 0%, ${a} 0%, transparent 70%)`,
  `radial-gradient(80% 60% at 100% 100%, ${b} 0%, transparent 72%)`,
  c ? `radial-gradient(55% 45% at 100% 8%, ${c} 0%, transparent 70%)` : '',
  base,
].filter(Boolean).join(',');

/** One mesh per mood; ink text on the light ones (gold, cyan), white on the rest. */
export const MESH = {
  blue: { bg: mesh(C.builder, C.creator, C.marketer), fg: '#fff' },
  violet: { bg: mesh(C.marketer, C.builder, '#C026D3', C.researcher), fg: '#fff' },
  cyan: { bg: mesh(C.creator, '#7DE3F0', C.builder), fg: '#00262C' },
  gold: { bg: mesh(C.researcher, '#FFD666', '#FF8A00'), fg: '#1B1300' },
  dusk: { bg: mesh(C.marketer, C.researcher, C.builder), fg: '#fff' },
  night: { bg: mesh('#05070D', 'rgba(245,179,1,.55)', 'rgba(42,127,255,.6)', 'rgba(6,182,212,.45)'), fg: '#fff' },
} as const;
export type Mood = keyof typeof MESH;

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** A number that counts up from 0 when its card opens (eases out in ~1.4 s). */
export function Count({ to, fmt = String, ms = 1400 }: { to: number; fmt?: (n: number) => string; ms?: number }) {
  const [v, setV] = useState(() => (reduced() ? to : 0));
  useEffect(() => {
    if (reduced()) { setV(to); return; }
    let raf = 0; const t0 = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / ms); const e = 1 - Math.pow(1 - k, 3);
      setV(k >= 1 ? to : Math.round(to * e)); if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, ms]);
  return <span aria-label={fmt(to)}>{fmt(v)}</span>;
}

/** Twelve bars that grow one after the other; the busiest month is solid and carries its number. */
export function MonthBars({ months, labels, top }: { months: number[]; labels: string[]; top: number }) {
  const max = Math.max(1, ...months);
  return (
    <div className="wr-chart" aria-hidden="true">
      <div className="wr-months">
        {months.map((n, i) => (
          <i key={i} className={i === top ? 'is-top' : ''} style={{ height: `${Math.max(4, (n / max) * 100)}%`, animationDelay: `${120 + i * 70}ms` }}>
            {i === top && <b>{n}</b>}
          </i>
        ))}
      </div>
      <div className="wr-mlab">{labels.map((m, i) => <span key={i} className={i === top ? 'is-top' : ''}>{m}</span>)}</div>
    </div>
  );
}

/** What they asked for most, as bars that fill to their share. */
export function CatBars({ rows }: { rows: Array<{ label: string; n: number }> }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <ol className="wr-bars2">
      {rows.map((r, i) => (
        <li key={r.label}>
          <span className="wr-bl"><span>{r.label}</span><em><Count to={r.n} ms={1100} /></em></span>
          <span className="wr-bt"><i className={i === 0 ? 'is-top' : ''} style={{ width: `${Math.max(6, (r.n / max) * 100)}%`, animationDelay: `${200 + i * 140}ms` }} /></span>
        </li>
      ))}
    </ol>
  );
}

/** «7 of 10»: ten dots that light up one by one. */
export function Meter({ n }: { n: number }) {
  return (
    <span className="wr-meter" aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < n ? 'is-on' : ''} style={{ animationDelay: `${500 + i * 90}ms` }} />)}
    </span>
  );
}

/** The year's volume by kind: four tiles whose numbers count up, each with a bar to its share of the total. */
export function VolumeGrid({ rows }: { rows: Array<{ label: string; n: number; color: string }> }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <div className="wr-vol">
      {rows.filter((r) => r.n > 0).map((r, i) => (
        <div key={r.label} className="wr-vt" style={{ animationDelay: `${250 + i * 120}ms` }}>
          <b><Count to={r.n} ms={1300 + i * 150} />+</b>
          <span>{r.label}</span>
          <i style={{ width: `${Math.max(8, (r.n / max) * 100)}%`, background: r.color, animationDelay: `${450 + i * 120}ms` }} />
        </div>
      ))}
    </div>
  );
}

/** Wins: big number on the left, what it means on the right. */
export function Wins({ rows }: { rows: Array<{ n: string; label: string }> }) {
  return <ul className="wr-wins">{rows.map((w, i) => <li key={i} style={{ animationDelay: `${200 + i * 140}ms` }}><b>{w.n}</b><span>{w.label}</span></li>)}</ul>;
}
