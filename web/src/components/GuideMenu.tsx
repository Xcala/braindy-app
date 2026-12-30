import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../auth/AuthProvider';
import { useBrands } from '../brands/BrandProvider';
import { useI18n } from '../i18n/I18nProvider';
import { useToast } from './Toaster';
import { Icon } from './Icon';
import { tourVisto } from '../tour/engine.js';
import { CHAT_TOUR, GUIDE_CLOSED, markNewsSeen, newsUnseen } from '../tour/guide';
import { useWrap, wrapSeason } from '../wrap/useWrap';

/**
 * «?» Guía in the top bar (2026-12-01): every tour, what is new and the videos, always within reach. A guide closed
 * halfway says so in a toast, so closing never means losing it. The dot means there is news not opened yet.
 */
export function GuideMenu() {
  const { user } = useAuth();
  const { current } = useBrands();
  const { t } = useI18n();
  const toast = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [dot, setDot] = useState(newsUnseen);
  const [review, setReview] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const wrap = useWrap(wrapSeason() ? current?.id : null);

  useEffect(() => {
    const on = () => toast({ text: t('gd.closed'), ms: 4000 });
    window.addEventListener(GUIDE_CLOSED, on);
    return () => window.removeEventListener(GUIDE_CLOSED, on);
  }, [toast, t]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  // «Review a piece» opens on a real piece waiting for approval, when there is one.
  useEffect(() => {
    if (!open || !current) return;
    getDocs(query(collection(db, 'brands', current.id, 'requests'), where('status', '==', 'to_approve'), limit(1)))
      .then((s) => setReview(s.docs[0]?.id ?? null)).catch(() => setReview(null));
  }, [open, current]);

  const uid = user?.uid ?? 'anon';
  const seen = (name: string) => tourVisto(`${name}-${uid}`);
  const go = (to: string) => { setOpen(false); navigate(to); };
  const tours: Array<{ key: string; label: string; seen: boolean; run?: () => void; hint?: string }> = [
    { key: 'home', label: t('gd.tHome'), seen: seen('home'), run: () => go('/home?tour=1') },
    { key: 'ask', label: t('gd.tAsk'), seen: seen('ask'), run: () => go('/requests?new=1&tour=1') },
    { key: 'review', label: t('gd.tReview'), seen: seen('review'), run: review ? () => go(`/requests/${review}?tour=1`) : undefined, hint: review ? undefined : t('gd.reviewNone') },
    { key: 'chat', label: t('gd.tChat'), seen: tourVisto(`help-chat-${uid}`), run: () => { setOpen(false); window.dispatchEvent(new Event(CHAT_TOUR)); } },
  ];

  function toggle() {
    if (!open && dot) { markNewsSeen(); window.setTimeout(() => setDot(false), 1500); }
    setOpen((o) => !o);
  }

  return (
    <div ref={box} className="relative">
      <button type="button" className="btn btn-ghost btn-icon notif-bell" onClick={toggle} aria-haspopup="dialog" aria-expanded={open}
        aria-label={dot ? `${t('gd.label')} · ${t('gd.newDot')}` : t('gd.label')} title={t('gd.label')}>
        <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7" /><path d="M12 17h.01" /></svg>
        {dot && <span className="gd-dot" aria-hidden="true" />}
      </button>
      {open && (
        <div className="menu notif-panel" role="dialog" aria-label={t('gd.label')}>
          <p className="label" style={{ padding: '0.5rem 0.75rem 2px' }}>{t('gd.tours')}</p>
          {tours.map((x) => (
            <button key={x.key} type="button" className="notif-item w-full text-left" disabled={!x.run} onClick={x.run} style={{ background: 'none', border: 0, opacity: x.run ? 1 : 0.6 }}>
              <span className="col grow" style={{ minWidth: 0 }}>
                <span className="t-sm w7">{x.label}</span>
                {x.hint && <span className="t-xs t-mute">{x.hint}</span>}
              </span>
              {x.seen && <span className="t-xs t-mute row g4" style={{ alignItems: 'center' }}><Icon name="check" size={14} />{t('gd.seen')}</span>}
            </button>
          ))}
          <p className="label" style={{ padding: '0.75rem 0.75rem 2px' }}>{t('gd.news')}</p>
          {wrap.state === 'ok' && (
            <Link to="/wrap" onClick={() => setOpen(false)} className="notif-item" style={{ textDecoration: 'none', color: 'inherit' }}>
              <span className="notif-dot" aria-hidden="true" style={{ background: 'linear-gradient(135deg,#2A7FFF,#8B5CF6,#FF5C8A)' }} />
              <span className="col grow" style={{ minWidth: 0 }}><span className="t-sm w7">{t('wr.news')}</span><span className="t-xs t-mute">{t('wr.newsSub')}</span></span>
            </Link>
          )}
          <button type="button" className="notif-item w-full text-left" style={{ background: 'none', border: 0 }} onClick={() => { setOpen(false); window.dispatchEvent(new Event('bd-help-open')); }}>
            <span className="notif-dot is-production" aria-hidden="true" />
            <span className="col grow" style={{ minWidth: 0 }}><span className="t-sm w7">{t('gd.n1')}</span><span className="t-xs t-mute">{t('gd.n1Sub')}</span></span>
          </button>
          <div className="notif-item">
            <span className="notif-dot is-comment" aria-hidden="true" />
            <span className="col grow" style={{ minWidth: 0 }}><span className="t-sm w7">{t('gd.n2')}</span><span className="t-xs t-mute">{t('gd.n2Sub')}</span></span>
          </div>
          <Link to="/learn" onClick={() => setOpen(false)} className="menu-row is-sm notif-all">{t('gd.videos')}<Icon name="chevronRight" size={16} /></Link>
        </div>
      )}
    </div>
  );
}
