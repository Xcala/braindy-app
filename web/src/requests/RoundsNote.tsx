import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useI18n } from '../i18n/I18nProvider';
import { fmt } from '../credits/useCredits';

type Rounds = { used: number; included: number; next: number; metered: boolean; left: number | null; paid: Array<{ id: string; credits: number }> };

/** «Tu cuenta Braindy» above «Request changes» (Nicolas 2026-12-06): which round this is and, from the 4th, what it costs.
 *  The server charges it (server/src/rounds.ts); this only says it before the click. */
export function RoundsNote({ brandId, requestId, versionId, admin = false }: { brandId: string; requestId: string; versionId: string; admin?: boolean }) {
  const { t, lang } = useI18n();
  const [r, setR] = useState<Rounds | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let on = true;
    api<Rounds>(`/v1/brands/${brandId}/requests/${requestId}/rounds`).then((x) => on && setR(x)).catch(() => on && setR(null));
    return () => { on = false; };
  }, [brandId, requestId, versionId, tick]);
  if (!r) return null;
  // NickMark: «it was our mistake», the last paid round goes back.
  const last = r.paid[r.paid.length - 1];
  const waive = async () => { if (!last) return; await api(`/v1/brands/${brandId}/credit-charges/${last.id}/waive`, { method: 'POST' }).catch(() => null); setTick((n) => n + 1); };
  if (admin) return r.paid.length ? (
    <span className="row g8 wrap t-xs"><span className="t-mute">{t('rd.paid', { n: r.paid.length })}</span>
      <button type="button" className="btn btn-ghost btn-sm" onClick={waive}>{t('rd.waive', { n: fmt(last!.credits, lang) })}</button></span>
  ) : null;
  const next = r.used + 1;
  // Brands without a credit limit are not charged for rounds: past the included ones there is nothing to say.
  if (!r.metered && next > r.included) return null;
  const paid = next > r.included;
  return (
    <div className="col" style={{ gap: '0.25rem', padding: '0.75rem 0.875rem', borderRadius: '0.75rem', background: paid ? 'var(--hielo)' : 'transparent', border: paid ? 0 : '1px solid var(--line)' }}>
      <span className="t-xs w7">{t('rd.who')}{r.used > 0 && !paid ? ` · ${t('rd.used', { n: r.used, max: r.included })}` : ''}</span>
      <span className="t-xs">{paid
        ? t('rd.nextPaid', { max: r.included, n: fmt(r.next, lang) })
        : t('rd.nextFree', { n: next, max: r.included })}</span>
      {paid && r.left !== null && r.left < r.next && <span className="t-xs" style={{ color: 'var(--danger)' }}>{t('rd.short', { n: fmt(r.left, lang) })}</span>}
      {paid && <span className="t-xs t-mute">{t('rd.ours')}</span>}
      {r.paid.length > 0 && <span className="t-xs t-mute">{t('rd.paid', { n: r.paid.length })}</span>}
    </div>
  );
}
