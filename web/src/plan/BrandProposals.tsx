import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useI18n } from '../i18n/I18nProvider';

export type ClientProposal = { id: string; title: string; status: 'sent' | 'won'; url: string; at: number; validUntil: string | null };

/** The proposals NickMark sent this brand from the app (the API checks who may see them). Undefined while loading. */
export function useClientProposals(brandId: string | undefined, on = true) {
  const [state, setState] = useState<{ brandId: string; list: ClientProposal[] } | null>(null);
  useEffect(() => {
    if (!brandId || !on) return;
    let live = true;
    const done = (list: ClientProposal[]) => { if (live) setState({ brandId, list }); };
    api<{ proposals: ClientProposal[] }>(`/v1/brands/${brandId}/proposals`).then((r) => done(r.proposals)).catch(() => done([]));
    return () => { live = false; };
  }, [brandId, on]);
  return state && state.brandId === brandId ? state.list : undefined;
}

/** Account › My plan: the proposals waiting for an answer go on top; the accepted ones stay below, after what was contracted. */
export function BrandProposals({ list, status }: { list: ClientProposal[]; status: ClientProposal['status'] }) {
  const { t, lang } = useI18n();
  const rows = list.filter((p) => p.status === status);
  if (!rows.length) return null;
  const day = (d: Date) => d.toLocaleDateString(lang === 'es' ? 'es-CO' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <section className="col g12" aria-label={t(status === 'sent' ? 'pp.newLabel' : 'pp.wonLabel')}>
      {rows.map((p) => (
        <article key={p.id} className="card row between g16 wrap" style={{ alignItems: 'center', ...(status === 'sent' ? { borderColor: 'var(--azul)' } : {}) }}>
          <div className="col g4" style={{ minWidth: 0, flex: '1 1 16rem' }}>
            <p className="label" style={{ margin: 0 }}>{t(status === 'sent' ? 'pp.newLabel' : 'pp.wonLabel')}</p>
            <h2 className="h2" style={{ margin: 0, overflowWrap: 'anywhere' }}>{p.title}</h2>
            <p className="t-sm t-mute" style={{ margin: 0 }}>
              {status === 'sent' && p.validUntil ? t('pp.valid', { date: day(new Date(`${p.validUntil}T12:00:00`)) }) : p.at ? day(new Date(p.at)) : ''}
            </p>
          </div>
          <a className={`btn ${status === 'sent' ? 'btn-primary' : 'btn-secondary'}`} href={p.url} target="_blank" rel="noopener noreferrer">{t('pp.open')} ↗</a>
        </article>
      ))}
    </section>
  );
}
