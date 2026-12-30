import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';
import { cuentasApi, money, openUrl, shortDate, type AdReceipt } from './api';
import './cuentas.css';

/** Mi plan › Pagos › Recibos de pauta: what Meta (or another ad platform) charged for the brand's campaigns, each with
 *  its PDF for accounting. NickMark and the brand's billing people see it; hidden when there are none. */
export function AdReceipts({ brandId }: { brandId: string }) {
  const { t, lang } = useI18n();
  const { profile } = useAuth();
  const admin = profile?.role === 'admin';
  const [rows, setRows] = useState<AdReceipt[] | null>(null);
  useEffect(() => {
    let live = true;
    cuentasApi.adReceipts(brandId, admin).then((r) => live && setRows(r.receipts)).catch(() => live && setRows([]));
    return () => { live = false; };
  }, [brandId, admin]);
  if (!rows?.length) return null;

  const platforms = [...new Set(rows.map((r) => r.platform))];
  const byCurrency = rows.reduce<Record<string, number>>((m, r) => ({ ...m, [r.currency]: (m[r.currency] ?? 0) + r.amount }), {});
  const total = Object.entries(byCurrency).map(([c, n]) => money(n, c as AdReceipt['currency'])).join(' + ');
  const d = (ymd: string) => shortDate(ymd, lang);

  return (
    <section className="col g12" aria-labelledby="cc-ad-h">
      <div className="col g4">
        <h2 className="h2" id="cc-ad-h">{t('cc.ad.title')}</h2>
        <p className="t-sm t-mute" style={{ margin: 0 }}>{t('cc.ad.lead', { platforms: platforms.join(', ') })}</p>
      </div>
      <div className="cc-nums">
        <div><span className="t-xs t-mute">{t('cc.ad.total')}</span><span className="h3">{total}</span><span className="t-xs t-mute">{t('cc.ad.n', { n: String(rows.length) })}</span></div>
      </div>
      <div className="cc-list" role="table" aria-label={t('cc.ad.title')}>
        {rows.map((r) => (
          <div key={r.id} className="cc-r" role="row">
            <span className="cc-r-what" role="cell">
              <span className="t-sm"><b>{r.platform}</b> · {d(r.date)}</span>
              <span className="t-xs t-mute">{t('cc.ad.period', { from: d(r.from), to: d(r.to) })}{r.ref ? ` · ${t('cc.ad.ref', { ref: r.ref })}` : ''}</span>
            </span>
            <span className="t-xs t-mute" role="cell" style={{ overflowWrap: 'anywhere' }}>{r.campaigns.join(' · ')}</span>
            <span className="t-sm w7" role="cell">{money(r.amount, r.currency)}</span>
            <span className="cc-r-act" role="cell">
              <button className="btn btn-ghost btn-sm" aria-label={t('cc.ad.pdfOf', { platform: r.platform, date: d(r.date) })}
                onClick={() => openUrl(cuentasApi.adReceipt(brandId, r.id, admin))}>{t('cc.ad.pdf')}</button>
            </span>
          </div>
        ))}
      </div>
      {platforms.includes('Meta') && <p className="t-xs t-mute" style={{ margin: 0 }}>{t('cc.ad.note')}</p>}
    </section>
  );
}
