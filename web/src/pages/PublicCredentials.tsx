import { useEffect, useState, type ReactNode } from 'react';
import { useParams } from 'react-router';
import { useI18n } from '../i18n/I18nProvider';
import { LangToggle } from '../i18n/LangToggle';
import { Icon } from '../components/Icon';
import type { PublicBrand } from '../share/api';
import { publicCredApi, type CredItem } from '../credentials/api';
import { CATALOG, GROUPS, GROUP_LABEL, type CredGroup, type CredPlatform } from '../credentials/catalog';
import { CredCard } from '../credentials/CredCard';
import { looksLikeSecret } from '../accesses/secretNotes';
import { SiteStep } from '../intake/SiteStep';
import { BrandStep } from '../intake/BrandStep';
import { intakeApi, type Progress } from '../intake/api';
import '../intake/intake.css';
import '../share/share.css';
import '../credentials/cred.css';

type Row = CredItem & { key: string; custom?: boolean };
const blank = (p: Partial<Row> & { key: string }): Row => ({ platform: '', link: '', username: '', password: '', signIn: 'password', notes: '', group: '', ...p });

/** «Pedir claves al cliente»: the client picks their platforms and types the accesses. No login; nothing comes back. */
export function PublicCredentials() {
  const { token = '' } = useParams();
  const { t } = useI18n();
  const [brand, setBrand] = useState<PublicBrand | null>(null);
  const [gone, setGone] = useState(false);
  const nameKey = `kf-name-${token.slice(0, 8)}`;
  const [sender, setSenderState] = useState(() => { try { return localStorage.getItem(nameKey) ?? ''; } catch { return ''; } });
  const setSender = (v: string) => { setSenderState(v); try { localStorage.setItem(nameKey, v); } catch { /* storage blocked */ } };
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  /** Sent in this visit, and in the last send. The form never waits for all of them: what is ready goes, the rest stays. */
  const [done, setDone] = useState(0);
  const [last, setLast] = useState(0);

  useEffect(() => { setGone(false); setBrand(null); publicCredApi.get(token).then((r) => setBrand(r.brand), () => setGone(true)); }, [token]);

  const [prog, setProg] = useState<Progress>({ site: false, brand: false, keys: false });
  useEffect(() => { intakeApi.progress(token).then(setProg, () => undefined); }, [token]);
  const picked = (name: string) => rows.some((r) => !r.custom && r.platform === name);
  const toggle = (p: CredPlatform) => setRows((cur) => picked(p.name) ? cur.filter((r) => r.custom || r.platform !== p.name)
    : [...cur, blank({ key: p.name, platform: p.name, link: p.url, group: GROUP_LABEL[p.group],
      signIn: /analytics|ads|business/i.test(p.name) ? 'google' : 'password' })]);
  const addOther = (g: CredGroup) => setRows((cur) => [...cur, blank({ key: `o-${Date.now()}`, custom: true, group: GROUP_LABEL[g] })]);
  /** «Prefiero dar la clave» in the website part: opens that platform below and takes them there. */
  const giveKey = (name: string) => {
    const p = CATALOG.find((x) => x.name === name);
    if (!p) addOther('web'); else if (!picked(name)) toggle(p);
    setTimeout(() => document.getElementById('kf-s2')?.scrollIntoView({ behavior: 'smooth' }), 50);
  };
  const patch = (key: string, p: Partial<Row>) => setRows((cur) => cur.map((r) => (r.key === key ? { ...r, ...p } : r)));
  const remove = (key: string) => setRows((cur) => cur.filter((r) => r.key !== key));

  const isReady = (r: Row) => !!r.platform.trim() && (r.signIn === 'password' ? !!(r.username.trim() || r.password) : !!r.username.trim());
  const ready = rows.filter(isReady);
  const pending = rows.length - ready.length;
  async function send() {
    setError('');
    if (!sender.trim()) return setError(t('kf.needName'));
    const secret = ready.find((r) => looksLikeSecret(r.notes));
    if (secret) return setError(t('kf.secretNote', { platform: secret.platform }));
    setBusy(true);
    try {
      const r = await publicCredApi.send(token, sender.trim(), ready.map(({ key: _k, custom: _c, ...i }) => i));
      const sent = new Set(ready.map((x) => x.key));
      setProg((p) => ({ ...p, keys: true })); setDone((n) => n + r.saved); setLast(r.saved); setRows((cur) => cur.filter((x) => !sent.has(x.key)));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      const b = (e as { body?: { error?: string; platform?: string } }).body;
      setError(b?.error === 'secret_in_notes' ? t('kf.secretNote', { platform: b.platform ?? '' }) : (e as { status?: number }).status === 404 ? t('kf.gone') : t('kf.error'));
    } finally { setBusy(false); }
  }

  const shell = (body: ReactNode) => (
    <div className="pub-page">
      <header className="row between g12 pub-head">
        <img src="/brand/braindy-logo.svg" alt="Braindy" style={{ height: '1.5rem' }} />
        <LangToggle />
      </header>
      <main className="pub-main">{body}</main>
    </div>
  );
  if (gone) return shell(<div className="card col g8"><p className="h3">{t('kf.gone')}</p></div>);
  if (!brand) return shell(<div className="skel" style={{ height: '20rem' }} />);

  const parts = (['site', 'brand', 'keys'] as const).filter((k) => prog[k]).map((k) => t(k === 'site' ? 'in.site' : k === 'brand' ? 'in.brand' : 'in.keys').replace(/^\d\. /, ''));
  const head = (
    <div className="card col g12">
      <div className="row g12">
        {brand.logoUrl && <img src={brand.logoUrl} alt="" className="pub-logo" />}
        <h1 className="h2" style={{ margin: 0, textWrap: 'balance' }}>{t('in.title', { brand: brand.name })}</h1>
      </div>
      {!done && <p className="t-mute" style={{ margin: 0 }}>{t('in.lead')}</p>}
      {parts.length > 0 && <p className="row g8 t-sm w7 wrap" role="status" style={{ margin: 0, color: 'var(--success)' }}><Icon name="check" size={16} />{t('in.done')}: {parts.join(', ')}</p>}
      <p className="row g8 t-sm kf-safe" style={{ margin: 0 }}><Icon name="lock" size={16} />{t('kf.safe')}</p>
    </div>
  );

  if (done && !rows.length) return shell(
    <div className="col g16">
      {head}
      <div className="card col g12" role="status">
        <p className="h3 row g8" style={{ margin: 0 }}><Icon name="check" />{t('kf.doneTitle')}</p>
        <p className="t-mute" style={{ margin: 0 }}>{t('kf.doneLead', { n: String(done) })}</p>
        <p className="t-sm" style={{ margin: 0 }}>{t('kf.comeBack')}</p>
        <button className="btn btn-secondary self-start" onClick={() => { setDone(0); setLast(0); }}>{t('kf.more')}</button>
      </div>
    </div>,
  );

  return shell(
    <div className="col g16 kf-page">
      {head}
      {last > 0 && (
        <div className="card col g6 kf-partial" role="status">
          <p className="w7 row g8" style={{ margin: 0 }}><Icon name="check" />{t('kf.partialTitle', { n: String(last) })}</p>
          <p className="t-sm t-mute" style={{ margin: 0 }}>{t('kf.partialLead')}</p>
        </div>
      )}
      <label className="card col g6">
        <span className="w7">{t('kf.you')}</span>
        <input className="input" value={sender} placeholder={t('kf.youPh')} autoComplete="name" onChange={(e) => setSender(e.target.value)} />
      </label>

      <SiteStep token={token} sender={sender.trim()} onDone={() => setProg((p) => ({ ...p, site: true }))} onKey={giveKey} />
      <BrandStep token={token} sender={sender.trim()} onDone={() => setProg((p) => ({ ...p, brand: true }))} />
      <section className="card col g16" aria-labelledby="kf-s1">
        <h2 id="kf-s1" className="h3" style={{ margin: 0 }}>{t('kf.step1')}</h2>
        {GROUPS.map((g) => (
          <div key={g} className="col g8">
            <span className="label">{t(`kf.g.${g}`)}</span>
            <div className="row g6 wrap">
              {CATALOG.filter((p) => p.group === g).map((p) => (
                <button key={p.name} type="button" aria-pressed={picked(p.name)} className={`kf-chip${picked(p.name) ? ' is-on' : ''}`} onClick={() => toggle(p)}>
                  {picked(p.name) && <Icon name="check" size={14} />}{p.name}
                </button>
              ))}
              <button type="button" className="kf-chip is-add" onClick={() => addOther(g)}>+ {t(`kf.other.${g}`)}</button>
            </div>
          </div>
        ))}
      </section>

      <section className="col g12" aria-labelledby="kf-s2">
        <h2 id="kf-s2" className="h3" style={{ margin: '0.5rem 0 0' }}>{t('kf.step2')}</h2>
        {rows.length === 0 ? <div className="card t-mute">{t('kf.empty')}</div>
          : rows.map((r) => <CredCard key={r.key} item={r} custom={r.custom} onChange={(p) => patch(r.key, p)} onRemove={() => remove(r.key)} />)}
      </section>

      {(rows.length > 0 || error) && <div className="kf-bar">
        {error && <p className="kf-err t-sm" role="alert">{error}</p>}
        {!error && pending > 0 && <p className="kf-hint t-xs t-mute">{t('kf.pendingHint', { n: String(pending) })}</p>}
        <button className="btn btn-primary kf-send" disabled={busy || !ready.length} onClick={send}>
          <Icon name="lock" size={16} />{busy ? t('kf.sending') : (ready.length === 1 ? t('kf.send1') : t('kf.send', { n: String(ready.length) }))}
        </button>
      </div>}
    </div>,
  );
}
