import { useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { Icon } from '../components/Icon';
import { useCopy } from '../brands/identity/useCopy';
import { createSend } from './api';
import type { Proposal } from './types';
import { ReadyCard } from './editor/ReadyCard';
import type { Need } from './editor/readiness';
import { phoneHint } from '../lib/phoneHint';

type Channel = 'link' | 'whatsapp';

/** Send: what's missing first, then WhatsApp or just the link; every send gets its own tracked link. Email stays hidden
 *  until Gmail is connected (Plan UX PE4, 2026-12-13). */
export function SendPanel({ p, onFix }: { p: Proposal; onFix: (n: Need) => void }) {
  const { t } = useI18n();
  const { copied, copy } = useCopy();
  const [channel, setChannel] = useState<Channel>('whatsapp');
  const [to, setTo] = useState(p.prospect?.phone ?? '');
  const greeting = p.prospect?.name ? p.prospect.name.split(' ')[0] : '';
  // No name: «Hola,» and not «Hola ,».
  const [message, setMessage] = useState(t('proposals.defaultMessage', { name: greeting, company: p.prospect?.company ?? '' }).replace(/^(\S+) ,/, '$1,'));
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ url: string; whatsapp: string | null } | null>(null);
  const [error, setError] = useState(false);

  const es = (p.lang ?? 'es') === 'es';
  const why = channel === 'whatsapp' && to.replace(/\D/g, '').length < 8 ? (es ? 'Falta el teléfono del contacto: escríbelo arriba.' : 'The contact\'s phone is missing: type it above.') : '';
  const pick = (c: Channel) => {
    setChannel(c); setResult(null);
    setTo(c === 'whatsapp' ? p.prospect?.phone ?? '' : '');
  };

  async function send() {
    setBusy(true); setError(false);
    try {
      const r = await createSend(p.id, channel, to, message);
      setResult(r);
      if (r.whatsapp) window.open(r.whatsapp, '_blank', 'noopener');
    } catch { setError(true); } finally { setBusy(false); }
  }

  return (
    <aside className="card col g20" aria-labelledby="psend">
      <div className="col g4"><h2 className="h3" id="psend">{t('proposals.send')}</h2><p className="t-sm t-mute" style={{ margin: 0 }}>{t('proposals.sendHint')}</p></div>
      <ReadyCard p={p} onFix={onFix} />
      <div className="seg" role="tablist" aria-label={t('proposals.channelLabel')} style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
        {(['whatsapp', 'link'] as Channel[]).map((c) => (
          <button key={c} role="tab" aria-selected={channel === c} className={channel === c ? 'is-on' : ''} onClick={() => pick(c)}>
            {c === 'link' ? <><Icon name="link" />{es ? 'Solo el enlace' : 'Just the link'}</> : 'WhatsApp'}
          </button>
        ))}
      </div>
      <>
          {channel === 'whatsapp' && (
            <div className="field"><label htmlFor="to">{t('proposals.toPhone')}</label>
              <input className="input" id="to" type="tel" value={to} onChange={(e) => setTo(e.target.value)} placeholder={phoneHint().example} /></div>
          )}
          {channel === 'link' && (
            <div className="field"><label htmlFor="to">{t('proposals.linkFor')}</label>
              <input className="input" id="to" value={to} onChange={(e) => setTo(e.target.value)} placeholder={t('proposals.linkForPh')} /></div>
          )}
          {channel === 'whatsapp' && (
            <div className="field"><label htmlFor="msg">{t('proposals.message')}</label>
              <textarea id="msg" className="input" style={{ height: '10rem', padding: '0.875rem 1rem', lineHeight: '22px' }} value={message} onChange={(e) => setMessage(e.target.value)} /></div>
          )}
          <button className="btn btn-primary btn-block" style={{ height: '3.25rem' }} onClick={send} disabled={busy || !!why} aria-describedby={why ? 'psend-why' : undefined}>
            {busy ? (es ? 'Creando el enlace…' : 'Creating the link…') : channel === 'whatsapp' ? t('proposals.openWhatsapp') : t('proposals.createLink')}
          </button>
          {why && <p id="psend-why" className="t-sm t-mute" style={{ margin: 0 }}>{why}</p>}
          {error && <p className="t-sm" role="alert" style={{ color: 'var(--danger)' }}>{t('proposals.sendError')}</p>}
          {result && (
            <div className="row g12" style={{ border: '1px solid var(--line)', borderRadius: '0.875rem', padding: '0.75rem 0.875rem' }}>
              <Icon name="link" size={20} />
              <span className="mono grow truncate">{result.url.replace(/^https?:\/\//, '')}</span>
              <button className="copybtn" onClick={() => copy(result.url)}>{copied === result.url ? t('common.copied') : t('common.copy')}</button>
            </div>
          )}
      </>
    </aside>
  );
}
