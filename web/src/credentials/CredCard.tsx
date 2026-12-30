import { useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { AppLogo } from '../accesses/AppLogo';
import type { CredItem } from './api';
import { domainOf } from './catalog';

const WAYS: CredItem['signIn'][] = ['password', 'google', 'facebook', 'microsoft'];

/** One platform the client picked: how they sign in, then user and password (or just the account). */
export function CredCard({ item, onChange, onRemove, custom }: {
  item: CredItem; onChange: (p: Partial<CredItem>) => void; onRemove: () => void; custom?: boolean;
}) {
  const { t } = useI18n();
  const [show, setShow] = useState(false);
  const id = (k: string) => `kf-${item.platform}-${k}`.replace(/\W+/g, '-');
  const pwd = item.signIn === 'password';
  return (
    <div className="card col g12 kf-card">
      <div className="row between g8">
        {custom ? (
          <input className="input w7" aria-label={t('kf.otherPh')} placeholder={t('kf.otherPh')} value={item.platform} autoFocus
            onChange={(e) => onChange({ platform: e.target.value })} style={{ maxWidth: '16rem' }} />
        ) : (
          <span className="row g8 w7"><AppLogo name={item.platform} domain={domainOf(item.link)} size={28} />{item.platform}</span>
        )}
        <button type="button" className="btn btn-ghost btn-sm" onClick={onRemove}>{t('kf.remove')}</button>
      </div>

      <fieldset className="col g6" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="t-sm t-mute" style={{ marginBottom: '0.375rem' }}>{t('kf.how')}</legend>
        <div className="row g6 wrap" role="radiogroup">
          {WAYS.map((w) => (
            <button key={w} type="button" role="radio" aria-checked={item.signIn === w}
              className={`kf-chip${item.signIn === w ? ' is-on' : ''}`} onClick={() => onChange({ signIn: w })}>{t(`kf.how.${w}`)}</button>
          ))}
        </div>
        {!pwd && <span className="t-xs t-mute">{t('kf.howHint')}</span>}
      </fieldset>

      <div className="kf-fields">
        <label className="col g4" htmlFor={id('u')}>
          <span className="t-sm w7">{t('kf.user')}</span>
          <input id={id('u')} className="input" value={item.username} autoComplete="off" autoCapitalize="none" spellCheck={false}
            onChange={(e) => onChange({ username: e.target.value })} />
        </label>
        {pwd && (
          <label className="col g4" htmlFor={id('p')}>
            <span className="t-sm w7">{t('kf.pass')}</span>
            <span className="row g6">
              <input id={id('p')} className="input" type={show ? 'text' : 'password'} value={item.password} autoComplete="new-password"
                onChange={(e) => onChange({ password: e.target.value })} style={{ flex: 1, minWidth: 0 }} />
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShow((s) => !s)}>{show ? t('kf.hide') : t('kf.show')}</button>
            </span>
          </label>
        )}
      </div>

      <details className="kf-more">
        <summary className="t-sm t-mute">{t('kf.link')} · {t('kf.notes')}</summary>
        <div className="kf-fields" style={{ marginTop: '0.5rem' }}>
          <label className="col g4"><span className="t-sm">{t('kf.link')}</span>
            <input className="input" value={item.link} inputMode="url" onChange={(e) => onChange({ link: e.target.value })} /></label>
          <label className="col g4"><span className="t-sm">{t('kf.notes')}</span>
            <input className="input" value={item.notes} placeholder={t('kf.notesPh')} onChange={(e) => onChange({ notes: e.target.value })} /></label>
        </div>
      </details>
    </div>
  );
}
