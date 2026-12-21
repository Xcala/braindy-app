import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useBrands } from '../brands/BrandProvider';
import { useI18n } from '../i18n/I18nProvider';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { BackToAccount } from './Account';
import { cardsApi, useCards, type SavedCard } from '../cards/api';
import { brandLabel, CardTile } from '../cards/CardTile';
import { AddCard } from '../cards/AddCard';

const lock = <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></svg>;

/** Mi cuenta › Tarjetas: the brand's saved cards, wallet style. Adding happens in Stripe's own secure field. */
export function Cards() {
  const { current } = useBrands();
  const { t, lang } = useI18n();
  const brandId = current?.id;
  const { data, failed, reload } = useCards(brandId);
  const [params, setParams] = useSearchParams();
  const [secret, setSecret] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [removing, setRemoving] = useState<SavedCard | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  // Back from Stripe's hosted page (no publishable key) or a 3-D Secure redirect.
  useEffect(() => { if (brandId && params.get('added')) { void cardsApi.added(brandId).finally(reload); setMsg(t('card.added')); setParams({}, { replace: true }); } }, [brandId]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (key: string, fn: () => Promise<unknown>) => { setBusy(key); setMsg(null); try { await fn(); reload(); } catch { setMsg(t('card.error')); } setBusy(null); };
  const start = () => act('add', async () => {
    const r = await cardsApi.setup(brandId!);
    if (r.url) { setMsg(t('card.opening')); window.location.href = r.url; } else if (r.clientSecret) setSecret(r.clientSecret);
  });
  const expired = (c: SavedCard) => new Date(c.expYear, c.expMonth) <= new Date();
  const fmtExp = (c: SavedCard) => new Date(c.expYear, c.expMonth - 1).toLocaleDateString(lang === 'es' ? 'es-CO' : 'en-US', { month: 'short', year: 'numeric' });

  if (!brandId) return null;
  return (
    <div className="mx-auto col g24 w-full max-w-[35rem]">
      <div className="col g4"><BackToAccount /><h1 className="h1">{t('card.title')}</h1><p className="t-mute">{t('card.sub')}</p></div>
      {data === undefined ? <p className="t-mute">{t('card.loading')}</p> : (
        <>
          {data.cards.length === 0 && !secret && <div className="card t-mute">{failed ? t('card.error') : t('card.empty')}</div>}
          {data.cards.map((c) => (
            <div key={c.id} className="col g8">
              <CardTile card={c} tag={c.isDefault ? t('card.default') : undefined} />
              <div className="row between items-center g8 wrap">
                <span className="t-sm" style={{ color: expired(c) ? 'var(--danger)' : undefined }}>{expired(c) ? t('card.expired') : t('card.expires', { date: fmtExp(c) })}</span>
                <span className="row g8">
                  {!c.isDefault && <button className="btn btn-secondary btn-sm" disabled={!!busy} onClick={() => act(c.id, () => cardsApi.makeDefault(brandId, c.id))}>{t('card.makeDefault')}</button>}
                  <button className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => setRemoving(c)}>{t('card.remove')}</button>
                </span>
              </div>
            </div>
          ))}
          {secret && data.publishableKey ? (
            <div className="card col g12">
              <span className="w7">{t('card.addTitle')}</span>
              <AddCard publishableKey={data.publishableKey} clientSecret={secret}
                onDone={() => { setSecret(null); setMsg(t('card.added')); void cardsApi.added(brandId).finally(reload); }} onCancel={() => setSecret(null)} />
            </div>
          ) : <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={!!busy} onClick={start}>{busy === 'add' ? t('card.opening') : `+ ${t('card.add')}`}</button>}
        </>
      )}
      {msg && <p className="t-sm" role="status">{msg}</p>}
      <p className="row g8 t-xs t-mute" style={{ alignItems: 'flex-start' }}>{lock}<span>{t('card.safe')}</span></p>
      {removing && (
        <ConfirmDialog title={t('card.removeTitle')} confirmLabel={t('card.remove')}
          onConfirm={() => { const c = removing; setRemoving(null); void act(c.id, () => cardsApi.remove(brandId, c.id)); }} onCancel={() => setRemoving(null)}>
          {t('card.removeBody', { brand: brandLabel(removing.brand), last4: removing.last4 })}
        </ConfirmDialog>
      )}
    </div>
  );
}
