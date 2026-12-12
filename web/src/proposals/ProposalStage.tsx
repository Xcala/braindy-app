import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';

const SIZE = { desk: { w: 1440, h: 810 }, phone: { w: 390, h: 780 } } as const;

/** The presentation being built, live: the real client page in a scaled frame, a strip of every slide to jump to,
 *  arrows, a computer / phone switch and «Abrir en grande». It refreshes by itself while the chat or the settings change it. */
export function ProposalStage({ id, lang }: { id: string; lang: 'en' | 'es' }) {
  const L = (es: string, en: string) => (lang === 'es' ? es : en);
  const [as, setAs] = useState<'desk' | 'phone'>(() => (innerWidth < 768 ? 'phone' : 'desk'));
  const [at, setAt] = useState(0);
  const [labels, setLabels] = useState<string[]>([]);
  const [w, setW] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return;
      if (typeof e.data?.at === 'number') setAt(e.data.at);
      if (Array.isArray(e.data?.labels)) setLabels((old) => (old.join('|') === e.data.labels.join('|') ? old : e.data.labels));
    };
    addEventListener('message', on);
    return () => removeEventListener('message', on);
  }, []);
  const go = (n: number) => frame.current?.contentWindow?.postMessage({ go: Math.max(0, Math.min(labels.length - 1, n)) }, location.origin);

  const size = SIZE[as];
  const scale = as === 'desk' ? Math.min(w / size.w, Math.max(0.3, (innerHeight - 300) / size.h)) : Math.min(1, (innerWidth < 768 ? w : w * 0.6) / size.w);
  const src = `/admin/proposals/${id}/preview${as === 'phone' ? '?as=phone' : ''}`;
  return (
    <section className="card col g12" aria-label={L('Presentación', 'Presentation')} style={{ padding: '1rem' }}>
      <div className="row between g8 wrap">
        <h2 className="h3" style={{ margin: 0 }}>{L('Tu presentación', 'Your presentation')}</h2>
        <div className="row g8 wrap">
          <div className="lang stage-view" role="group" aria-label={L('Ver en', 'View on')}>
            <button type="button" aria-pressed={as === 'desk'} className={as === 'desk' ? 'is-on' : ''} onClick={() => setAs('desk')}>{L('Computador', 'Computer')}</button>
            <button type="button" aria-pressed={as === 'phone'} className={as === 'phone' ? 'is-on' : ''} onClick={() => setAs('phone')}>{L('Celular', 'Phone')}</button>
          </div>
          <a className="btn btn-ghost btn-sm" href={`/admin/proposals/${id}/preview`} target="_blank" rel="noreferrer"><Icon name="external" size={14} />{L('Abrir en grande', 'Open large')}</a>
        </div>
      </div>
      <div ref={box} style={{ position: 'relative', height: size.h * scale || 200, borderRadius: '0.75rem', overflow: 'hidden', background: '#F4F6FB', border: '1px solid var(--line)' }}>
        {w > 0 && (
          <iframe ref={frame} key={src} src={src} title={L('Vista previa de la propuesta', 'Proposal preview')}
            style={{ width: size.w, height: size.h, border: 0, transform: `scale(${scale})`, transformOrigin: 'top left', position: 'absolute', top: 0, left: (w - size.w * scale) / 2 }} />
        )}
      </div>
      {as === 'desk' && labels.length > 0 && (
        <div className="row g8" style={{ alignItems: 'stretch' }}>
          <button type="button" className="btn btn-ghost btn-sm" aria-label={L('Anterior', 'Previous')} onClick={() => go(at - 1)} disabled={at === 0}>←</button>
          <ol className="stage-strip" aria-label={L('Láminas', 'Slides')}>
            {labels.map((l, i) => (
              <li key={`${i}-${l}`}><button type="button" aria-current={i === at ? 'true' : undefined} onClick={() => go(i)}>
                <span className="n">{String(i + 1).padStart(2, '0')}</span><span className="l">{l}</span></button></li>
            ))}
          </ol>
          <button type="button" className="btn btn-ghost btn-sm" aria-label={L('Siguiente', 'Next')} onClick={() => go(at + 1)} disabled={at >= labels.length - 1}>→</button>
        </div>
      )}
    </section>
  );
}
