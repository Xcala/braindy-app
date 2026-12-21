import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { previewLink } from './api';

const SIZE = { desk: { w: 1440, h: 810 }, phone: { w: 390, h: 780 } } as const;

/** The presentation being built, live: the 3D experience on braindy.co exactly as the client gets it (Nicolas,
 *  2026-12-13: no more slides), in a scaled frame, with a computer / phone switch and «Abrir en grande». It reloads by
 *  itself when the chat or the settings save a change (stamp). The preview link never counts as an open. */
export function ProposalStage({ id, lang, stamp }: { id: string; lang: 'en' | 'es'; stamp?: unknown }) {
  const L = (es: string, en: string) => (lang === 'es' ? es : en);
  const [as, setAs] = useState<'desk' | 'phone'>(() => (innerWidth < 768 ? 'phone' : 'desk'));
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [w, setW] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    let on = true;
    previewLink(id).then((r) => on && setUrl(r.url), () => on && setFailed(true));
    return () => { on = false; };
  }, [id, lang]);

  // A saved change reloads the frame, a moment later so the page reads the new version.
  const [rev, setRev] = useState(0);
  const key = JSON.stringify(stamp ?? null);
  useEffect(() => { const t = setTimeout(() => setRev((n) => n + 1), 1200); return () => clearTimeout(t); }, [key]);

  const size = SIZE[as];
  const scale = as === 'desk' ? Math.min(w / size.w, Math.max(0.3, (innerHeight - 300) / size.h)) : Math.min(1, (innerWidth < 768 ? w : w * 0.6) / size.w);
  const src = url ? `${url}?r=${rev}` : null;
  return (
    <section className="card col g12" aria-label={L('Presentación', 'Presentation')} style={{ padding: '1rem' }}>
      <div className="row between g8 wrap">
        <h2 className="h3" style={{ margin: 0 }}>{L('Tu experiencia 3D', 'Your 3D experience')}</h2>
        <div className="row g8 wrap">
          <div className="lang stage-view" role="group" aria-label={L('Ver en', 'View on')}>
            <button type="button" aria-pressed={as === 'desk'} className={as === 'desk' ? 'is-on' : ''} onClick={() => setAs('desk')}>{L('Computador', 'Computer')}</button>
            <button type="button" aria-pressed={as === 'phone'} className={as === 'phone' ? 'is-on' : ''} onClick={() => setAs('phone')}>{L('Celular', 'Phone')}</button>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRev((n) => n + 1)}><Icon name="repeat" size={14} />{L('Recargar', 'Reload')}</button>
          {url && <a className="btn btn-ghost btn-sm" href={url} target="_blank" rel="noreferrer"><Icon name="external" size={14} />{L('Abrir en grande', 'Open large')}</a>}
        </div>
      </div>
      <div ref={box} style={{ position: 'relative', height: size.h * scale || 200, borderRadius: '0.75rem', overflow: 'hidden', background: '#0B1020', border: '1px solid var(--line)' }}>
        {failed && <p className="t-sm t-mute" style={{ padding: '1rem' }}>{L('No pude abrir la vista previa. Recarga la página.', 'Could not open the preview. Reload the page.')}</p>}
        {w > 0 && src && (
          <iframe key={`${as}-${src}`} src={src} title={L('Vista previa de la experiencia 3D', '3D experience preview')} allow="fullscreen"
            style={{ width: size.w, height: size.h, border: 0, transform: `scale(${scale})`, transformOrigin: 'top left', position: 'absolute', top: 0, left: (w - size.w * scale) / 2 }} />
        )}
      </div>
      <p className="t-xs t-mute" style={{ margin: 0 }}>{L('Así la ve tu cliente al abrir el enlace, con su botón para descargar el PDF. Esta vista previa no cuenta como apertura.', 'This is what your client sees when opening the link, with the PDF download. This preview never counts as an open.')}</p>
    </section>
  );
}
