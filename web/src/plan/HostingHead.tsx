import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useI18n } from '../i18n/I18nProvider';
import { money, type Plan } from '../billing/useBilling';
import { WEB_PLANS } from './hostingData';
import { useL } from './HostingParts';

/** True when the brand pays (or owes) website hosting: what Mi plan shows when there is no plan loaded. */
export const hasHosting = (b: Plan | null | undefined): b is Plan => !!b?.hosting && !!b.hostingStatus && b.hostingStatus !== 'canceled';

/** Mi plan's header for a brand whose plan is its website hosting, paid by card in the app (2026-12-04): the plan, its
 *  price, whether it is paid, since when and the next charge, what it includes, and the way to Payments. */
export function HostingHead({ billing, brandName, action }: { billing: Plan; brandName: string; action?: ReactNode }) {
  const L = useL();
  const { lang } = useI18n();
  const card = WEB_PLANS.find((p) => p.id === billing.hosting) ?? WEB_PLANS[1];
  const cur = billing.hostingCur ?? 'usd';
  const yearly = billing.hostingBill === 'y';
  const price = card.price[cur] * (yearly ? 10 : 1);
  const date = (d?: { toDate: () => Date }) => d?.toDate().toLocaleDateString(lang === 'es' ? 'es-CO' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' });
  const since = date(billing.hostingActivatedAt);
  const next = date(billing.hostingNextChargeAt);
  const st = billing.hostingPaused ? 'paused' : billing.hostingStatus === 'active' ? 'ok' : 'late';
  const chip = { ok: L(['Al día', 'Paid']), late: L(['Pago atrasado', 'Payment overdue']), paused: L(['Sitio en pausa', 'Site paused']) }[st];
  const soft = { color: '#C9D0DE', margin: 0 } as const;
  return (
    <header className="card col g16" style={{ background: 'linear-gradient(135deg,#0B1220 0%,#16224A 60%,#2F4DE0 140%)', color: '#fff', borderColor: '#0B1220' }}>
      <div className="row between g12" style={{ alignItems: 'center' }}>
        <p className="label" style={{ color: '#8FA0FF', margin: 0 }}>{brandName} · {chip}</p>
        {action}
      </div>
      <div className="col g4">
        <h1 className="h1" style={{ color: '#fff' }}><span className="w3">{L(['Hosting de tu sitio web · ', 'Your website hosting · '])}</span><span className="w9">{L(['Plan ', 'Plan '])}{L([card.name, card.nameEn ?? card.name])}</span></h1>
        <p style={soft}>
          <b style={{ color: '#fff' }}>{money(price, cur, lang)}{cur === 'cop' ? ' COP' : ''} {yearly ? L(['al año', 'a year']) : L(['al mes', 'a month'])}</b>
          {since ? ` · ${L(['desde el', 'since'])} ${since}` : ''}
          {st === 'ok' && next ? ` · ${L(['próximo cobro:', 'next charge:'])} ${next}` : ''}
          {st !== 'ok' ? ` · ${L(['actualiza tu tarjeta en Pagos para que el sitio siga en línea', 'update your card in Payments so the site stays online'])}` : ''}
        </p>
      </div>
      <div className="col g8">
        <span className="label" style={{ color: '#8FA0FF' }}>{L(['Lo que incluye', 'What it includes'])}</span>
        <ul className="col g4 t-sm" style={{ ...soft, paddingLeft: '1.1rem' }}>
          {card.lead && <li>{L(card.lead)}</li>}
          {card.features.map((f, i) => <li key={i}><b style={{ color: '#fff' }}>{L(f.b)}</b>{f.rest ? L(f.rest) : ''}</li>)}
          <li>{card.specs.map(([k, v]) => `${L(k)}: ${L(v)}`).join(' · ')}</li>
        </ul>
      </div>
      <div className="row between g12 wrap" style={{ alignItems: 'center' }}>
        <p className="t-sm" style={soft}>
          {/* The "ai" inside Brains goes in 900 in signatures. */}
          {L(['Lo hace NicoMarca. Sus Brains lo aceleran.', 'Made by NickMark. Powered by his Brains.']).split('Brains').flatMap((part, i) => (i ? [<span key={i}>Br<b className="w9">ai</b>ns</span>, part] : [part]))}
        </p>
        <div className="row g8 wrap">
          <Link to="/plan?tab=site" className="btn btn-secondary btn-sm">{L(['Cambiar de plan', 'Change plan'])}</Link>
          <Link to="/plan?tab=payments" className="btn btn-white btn-sm">{L(['Pagos', 'Payments'])} ›</Link>
        </div>
      </div>
    </header>
  );
}
