import { useI18n } from '../i18n/I18nProvider';
import type { StringKey } from '../i18n/strings';
import { Fold } from '../components/Fold';

/** Monthly hosting for agents and apps, approved by Nicolas 2026-12-16 (USD; COP at his rounded rate). Voice: US$35 since 2026-12-31, same as server voice/plan.ts. */
const ROWS = [
  { k: 'micro', m: 'mMicro', d: 'dMicro', usd: 15, cop: 59900 },
  { k: 'app', m: 'mApp', d: 'dApp', usd: 49, cop: 199000 },
  { k: 'chat', m: 'mChat', d: 'dChat', usd: 149, cop: 599000 },
  { k: 'voice', m: 'mVoice', d: 'dVoice', usd: 35, cop: 139900 },
] as const;
const COLS = 'minmax(10rem,1fr) 9rem minmax(12rem,1.3fr) minmax(12rem,1.3fr)';

/** «Hosting de tus agentes y apps»: Braindy's monthly prices next to what the market charges (Dapta, Wati, Respond.io). */
export function AgentPricing() {
  const { t, lang } = useI18n();
  const k = (s: string) => t(`ap.${s}` as StringKey);
  const price = (usd: number, cop: number) => (lang === 'es' ? `$${cop.toLocaleString('es-CO')}` : `US$${usd}`);
  return (
    <Fold id="precios" title={k('title')} sub={k('sub')}>
      <div className="table overflow-x-auto" role="table" aria-label={k('title')}>
        <div className="trow head label min-w-[46rem]" role="row" style={{ gridTemplateColumns: COLS }}>
          <span role="columnheader">{k('colWhat')}</span><span role="columnheader">{k('colUs')}</span>
          <span role="columnheader">{k('colMarket')}</span><span role="columnheader">{k('colDiff')}</span>
        </div>
        {ROWS.map((r) => (
          <div key={r.k} className="trow min-w-[46rem]" role="row" style={{ gridTemplateColumns: COLS, alignItems: 'start', paddingBlock: '0.75rem' }}>
            <span className="col" role="cell"><b className="w7">{k(r.k)}</b><span className="t-xs t-mute">{k(`${r.k}Ex`)}</span></span>
            <span className="col" role="cell"><b className="w9">{price(r.usd, r.cop)}</b><span className="t-xs t-mute">{lang === 'es' ? `US$${r.usd} · ` : ''}{k('month')}</span></span>
            <span className="t-sm t-mute" role="cell">{k(r.m)}</span>
            <span className="t-sm" role="cell">{k(r.d)}</span>
          </div>
        ))}
      </div>
      <p className="t-xs t-mute" style={{ margin: 0 }}>{k('extra')}</p>
    </Fold>
  );
}
