import { useEffect, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { Icon } from '../components/Icon';
import { INTENTS } from './ask/intents';

const PH = 5;

/**
 * Requests with nothing asked yet (Plan UX #pedidos-vacio, A + C): a joke that provokes, a sentence to finish
 * («This week {brand} needs…») that opens the request with that text, and the five ways to start from the panel.
 */
export function RequestsEmpty({ brand, onAsk }: { brand: string; onAsk: (p: { text?: string; intent?: string }) => void }) {
  const { t, lang } = useI18n();
  const [text, setText] = useState('');
  const [ph, setPh] = useState(0);
  // A different joke each day; the example in the box changes every few seconds while it is empty.
  const joke = t(`re.joke${new Date().getDate() % 3}` as 're.joke0', { brand });
  useEffect(() => {
    if (text || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => setPh((n) => (n + 1) % PH), 2600);
    return () => window.clearInterval(id);
  }, [text]);

  return (
    <div className="card col g24 rq-empty">
      <div className="col g8" style={{ alignItems: 'center', textAlign: 'center' }}>
        <span className="rq-empty-emoji" aria-hidden>🦗</span>
        <p className="h2" style={{ margin: 0 }}>{joke}</p>
        <p className="t-mute" style={{ margin: 0, maxWidth: '34rem' }}>{t('re.sub', { brand })}</p>
      </div>

      <form className="col g12 rq-empty-form" onSubmit={(e) => { e.preventDefault(); onAsk({ text: text.trim() || undefined }); }}>
        <label htmlFor="rq-empty-text" className="h3" style={{ margin: 0 }}>{t('re.finish', { brand })}</label>
        <div className="rq-empty-row">
          <input id="rq-empty-text" className="input grow" value={text} maxLength={300} autoComplete="off"
            placeholder={t(`re.ph${ph}` as 're.ph0')} onChange={(e) => setText(e.target.value)} />
          <button type="submit" className="btn btn-primary">{t('re.go')}<Icon name="chevronRight" size={18} /></button>
        </div>
      </form>

      <div className="col g12 rq-empty-form">
        <p className="label" style={{ margin: 0 }}>{t('re.orPick')}</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {INTENTS.map((i) => (
            <button key={i.id} type="button" className="ask-intent" onClick={() => onAsk({ intent: i.id })}>
              <span className="ask-intent-ico"><Icon name={i.icon} /></span>
              <span className="col min-w-0 grow"><span className="w7">{i.label[lang]}</span><span className="t-xs t-mute">{i.sub[lang]}</span></span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
