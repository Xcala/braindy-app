import { useI18n } from '../i18n/I18nProvider';
import type { StringKey } from '../i18n/strings';

type Key = 'ai' | 'brain' | 'voice' | 'social' | 'wa' | 'host';
const ICON: Record<Key, string> = { ai: '🎬', brain: '✍️', voice: '🎙️', social: '📅', wa: '💬', host: '🌐' };

/**
 * «Herramientas incluidas» (Nicolas 2026-12-16): the third-party tools the plan covers, shown as value and never priced
 * one by one. Production tools (AI) live inside the credits; fixed per-brand tools (Metricool, WhatsApp, hosting) inside
 * the monthly fee; the client's own accounts (ads, store, email) are theirs and paid directly.
 */
export function IncludedTools({ social, hosted }: { social: boolean; hosted: boolean }) {
  const { t } = useI18n();
  const items: Array<{ k: Key; on: boolean }> = [
    { k: 'ai', on: true }, { k: 'brain', on: true }, { k: 'voice', on: true },
    { k: 'social', on: social }, { k: 'wa', on: true }, { k: 'host', on: hosted },
  ];
  return (
    <section className="card card-tight col g12" aria-labelledby="tl-h">
      <div className="col g4">
        <p className="label" style={{ margin: 0 }}>{t('tl.label')}</p>
        <h2 id="tl-h" className="h2">{t('tl.title')}</h2>
        <p className="t-sm t-mute" style={{ margin: 0 }}>{t('tl.sub')}</p>
      </div>
      <ul className="col g8" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {items.map(({ k, on }) => (
          <li key={k} className="row g12" style={{ alignItems: 'flex-start' }}>
            <span aria-hidden="true" style={{ fontSize: '1.25rem', lineHeight: 1.2 }}>{ICON[k]}</span>
            <span className="col" style={{ flex: 1, minWidth: 0 }}>
              <b className="w7">{t(`tl.${k}` as StringKey)}</b>
              <span className="t-sm t-mute">{t(`tl.${k}Body` as StringKey)}</span>
            </span>
            <span className="chip" style={on ? undefined : { opacity: 0.6 }}>{on ? t('tl.on') : t('tl.ready')}</span>
          </li>
        ))}
      </ul>
      <p className="t-sm t-mute" style={{ margin: 0 }}>{t('tl.yours')}</p>
    </section>
  );
}
