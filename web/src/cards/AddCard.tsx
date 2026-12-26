import { useMemo, useState } from 'react';
// «pure»: Stripe's script loads when the card field opens, not just because this file did.
import { loadStripe } from '@stripe/stripe-js/pure';
import type { Stripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { useI18n } from '../i18n/I18nProvider';

const loaded = new Map<string, Promise<Stripe | null>>();
const stripeFor = (pk: string) => { if (!loaded.has(pk)) loaded.set(pk, loadStripe(pk)); return loaded.get(pk)!; };

/** Stripe's own card field (an iframe from js.stripe.com): number, expiry and CVV never pass through Braindy. */
export function AddCard({ publishableKey, clientSecret, onDone, onCancel }: { publishableKey: string; clientSecret: string; onDone: () => void; onCancel: () => void }) {
  const { lang } = useI18n();
  const dark = document.documentElement.dataset.theme === 'dark';
  const options = useMemo(() => ({
    clientSecret, locale: lang,
    appearance: { theme: dark ? 'night' as const : 'stripe' as const, variables: { colorPrimary: '#2A7FFF', fontFamily: '"Red Hat Display", system-ui, sans-serif', borderRadius: '12px' } },
    fonts: [{ cssSrc: 'https://fonts.googleapis.com/css2?family=Red+Hat+Display:wght@400;500;700&display=swap' }],
  }), [clientSecret, lang, dark]);
  return <Elements stripe={stripeFor(publishableKey)} options={options}><Form onDone={onDone} onCancel={onCancel} /></Elements>;
}

function Form({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const { t } = useI18n();
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true); setErr(null);
    const r = await stripe.confirmSetup({ elements, redirect: 'if_required', confirmParams: { return_url: `${window.location.origin}/cards?added=1` } });
    setBusy(false);
    if (r.error) setErr(r.error.message ?? t('card.error')); else onDone();
  };
  return (
    <form className="col g16" onSubmit={submit}>
      <PaymentElement options={{ layout: 'tabs', wallets: { applePay: 'never', googlePay: 'never' } }} />
      {err && <p className="t-sm" role="alert" style={{ color: 'var(--danger)' }}>{err}</p>}
      <div className="row g8" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel} disabled={busy}>{t('card.cancel')}</button>
        <button type="submit" className="btn btn-primary btn-sm" disabled={!stripe || busy}>{busy ? t('card.saving') : t('card.save')}</button>
      </div>
    </form>
  );
}
