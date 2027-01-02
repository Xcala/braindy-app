import { useState, type FormEvent } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { Icon } from '../components/Icon';
import { NICO_EMAIL } from '../lib/nicoWhatsApp';
import { intakeApi, type Site } from './api';
import { DOMAIN_GUIDES, SAME_PLACE, SITE_GUIDES, type Guide } from './guides';

const bold = (s: string) => s.split('**').map((x, i) => (i % 2 ? <b key={i}>{x}</b> : x));

/** «Tu página web»: they type the address; Braindy works out what it is made with and shows how to invite NickMark. */
export function SiteStep({ token, sender, onDone, onKey }: { token: string; sender: string; onDone: () => void; onKey: (platform: string) => void }) {
  const { t } = useI18n();
  const [url, setUrl] = useState('');
  const [site, setSite] = useState<Site | null>(null);
  const [none, setNone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function look(e: FormEvent) {
    e.preventDefault(); setError(''); setSite(null);
    if (!url.trim()) return setError(t('in.badUrl'));
    setBusy(true);
    try { setSite((await intakeApi.site(token, url.trim())).site); intakeApi.draft(token); }
    catch (x) { setError((x as { status?: number }).status === 400 ? t('in.badUrl') : t('kf.error')); }
    finally { setBusy(false); }
  }
  const noSite = () => intakeApi.noSite(token).then(() => { setNone(true); onDone(); }, () => setError(t('kf.error')));

  const g = site ? SITE_GUIDES[site.platform] : undefined;
  const same = !!site && SAME_PLACE(site.platform, site.registrar);
  const d = site && !same ? DOMAIN_GUIDES[site.registrar] : undefined;
  return (
    <section className="card col g12" aria-labelledby="in-site">
      <h2 id="in-site" className="h3" style={{ margin: 0 }}>{t('in.site')}</h2>
      {none ? <p className="t-mute" style={{ margin: 0 }}>{t('in.noSiteOk')}</p> : (
        <>
          <form className="row g8 wrap" onSubmit={look}>
            <input className="input in-url" inputMode="url" autoCapitalize="none" autoCorrect="off" value={url} placeholder="midominio.com" aria-label={t('in.siteQ')} onChange={(e) => setUrl(e.target.value)} />
            <button className="btn btn-primary" disabled={busy}>{busy ? t('in.looking') : t('in.look')}</button>
          </form>
          {error && <p className="t-sm" role="alert" style={{ margin: 0, color: 'var(--danger)' }}>{error}</p>}
          {!site && <button type="button" className="btn btn-ghost btn-sm self-start" onClick={noSite}>{t('in.noSite')}</button>}
        </>
      )}
      {site && (
        <div className="col g12" role="status">
          <p style={{ margin: 0 }}>{g ? bold(t('in.found', { platform: g.name })) : t(site.reachable ? 'in.unknown' : 'in.unreachable')}</p>
          <p className="t-sm t-mute" style={{ margin: 0 }}>{t('in.noPass')}</p>
          {g && <Steps key={`s-${site.url}`} g={g} title={same ? t('in.both', { platform: g.name }) : t('in.inviteSite')} onKey={onKey}
            onInvited={async () => { await intakeApi.invited(token, 'site', sender); if (same) await intakeApi.invited(token, 'domain', sender); onDone(); }} />}
          {d && <Steps key={`d-${site.url}`} g={d} title={t('in.inviteDomain', { domain: site.domain, company: d.name })} onKey={onKey} onInvited={async () => { await intakeApi.invited(token, 'domain', sender); onDone(); }} />}
          {!g && <button type="button" className="btn btn-secondary self-start" onClick={() => onKey('Hosting')}>{t('in.giveSiteKey')}</button>}
          {!d && !same && <button type="button" className="btn btn-secondary self-start" onClick={() => onKey('')}>{t('in.giveDomainKey', { domain: site.domain })}</button>}
        </div>
      )}
    </section>
  );
}

function Steps({ g, title, onInvited, onKey }: { g: Guide; title: string; onInvited: () => Promise<void>; onKey: (p: string) => void }) {
  const { t, lang } = useI18n();
  const [state, setState] = useState<'' | 'busy' | 'done' | 'error'>('');
  const [copied, setCopied] = useState(false);
  const note = lang === 'es' ? g.es2 : g.en2;
  const copy = () => navigator.clipboard.writeText(NICO_EMAIL).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }, () => undefined);
  if (state === 'done') return <p className="in-box w7 row g8" style={{ margin: 0 }}><Icon name="check" size={18} />{t('in.invitedOk', { name: g.name })}</p>;
  return (
    <div className="in-box col g12">
      <h3 className="w7" style={{ margin: 0 }}>{title}</h3>
      <ol className="in-steps">{(lang === 'es' ? g.es : g.en).map((s) => <li key={s}>{bold(s)}</li>)}</ol>
      {note && <p className="t-sm t-mute" style={{ margin: 0 }}>{note}</p>}
      <div className="row g8 wrap">
        {g.url && <a className="btn btn-secondary btn-sm" href={g.url} target="_blank" rel="noreferrer">{t('in.open', { name: g.name })}</a>}
        <button type="button" className="btn btn-secondary btn-sm" onClick={copy}>{copied ? t('kf.copied') : t('in.copyMail')}</button>
      </div>
      <div className="row g8 wrap">
        <button type="button" className="btn btn-primary btn-sm" disabled={state === 'busy'} onClick={() => { setState('busy'); onInvited().then(() => setState('done'), () => setState('error')); }}>{t('in.invited')}</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onKey(g.key)}>{t('in.ratherKey')}</button>
      </div>
      {state === 'error' && <p className="t-sm" role="alert" style={{ margin: 0, color: 'var(--danger)' }}>{t('kf.error')}</p>}
    </div>
  );
}
