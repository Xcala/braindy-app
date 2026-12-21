import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type { StringKey } from '../i18n/strings';
import { accessesApi, signInOf, type Access, type SignIn } from './useAccesses';
import { looksLikeSecret, splitSecretLines } from './secretNotes';
import { AccessCost, type Cost } from './AccessCost';
import { PLATFORMS, platformUrl } from './platforms';

const SIGN_IN: [SignIn, StringKey][] = [['password', 'acc.signInPassword'], ['google', 'acc.signInGoogle'], ['microsoft', 'acc.signInMicrosoft'], ['facebook', 'acc.signInFacebook'], ['none', 'acc.signInNone']];

/** Add or edit an access (design 17). The password is sent once to the backend, encrypted before saving. */
export function AccessForm({ brandId, editing, groups = [], onClose }: { brandId: string; editing: Access | null; groups?: string[]; onClose: () => void }) {
  const { t } = useI18n();
  const [platform, setPlatform] = useState(editing?.platform ?? '');
  const [username, setUsername] = useState(editing?.username ?? '');
  const [password, setPassword] = useState('');
  const [link, setLink] = useState(editing?.link ?? '');
  const [group, setGroup] = useState(editing?.group ?? '');
  const [notes, setNotes] = useState(editing?.notes ?? '');
  const [shared, setShared] = useState(!!editing?.sharedWithBraindy);
  const [purpose, setPurpose] = useState(editing?.purpose ?? '');
  const [cost, setCost] = useState<Cost>({ isSub: !!editing?.subscription, sub: editing?.subscription ?? { plan: '', price: null, currency: 'USD', period: 'month' },
    payer: editing?.payer ?? null, renews: editing?.renews ?? '', status: editing?.status ?? 'active' });
  const [signIn, setSignIn] = useState<SignIn>(editing ? signInOf(editing) : 'password');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<false | 'save' | 'vault'>(false);
  const [deleting, setDeleting] = useState(false);
  const first = useRef<HTMLInputElement>(null);
  // A known platform fills its usual link, unless a different link was typed by hand.
  const pickPlatform = (v: string) => {
    const before = platformUrl(platform), next = platformUrl(v);
    setPlatform(v);
    if (next && (!link.trim() || link === before)) setLink(next);
    else if (!next && before && link === before) setLink('');
  };
  const secretInNotes = looksLikeSecret(notes);
  // Notes are not encrypted: a key pasted there moves to the password field (added to what is already typed).
  const moveToPassword = () => {
    const { secret, rest } = splitSecretLines(notes);
    const oneLine = secret.replace(/\n+/g, ' ');
    setPassword((p) => (p ? `${p} ${oneLine}` : oneLine));
    setNotes(rest);
  };
  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !deleting && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, deleting]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(false);
    const body = { platform: platform.trim(), username: username.trim(), link: link.trim(), notes: notes.trim(), sharedWithBraindy: shared, group: group.trim(), subscription: cost.isSub ? cost.sub : null, signIn,
      purpose: purpose.trim(), payer: cost.payer, renews: cost.isSub && cost.renews ? cost.renews : null, status: cost.isSub ? cost.status : 'active', ...(password && signIn === 'password' ? { password } : {}) };
    try {
      if (editing) await accessesApi.update(brandId, editing.id, body);
      else await accessesApi.add(brandId, body);
      setPassword(''); onClose();
    } catch (err) { setError(String(err).includes('503') ? 'vault' : 'save'); } finally { setBusy(false); }
  }

  return (
    <div className="scrim fixed inset-0 z-50 flex items-center justify-center p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal w-full max-w-[32.5rem] max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain" role="dialog" aria-modal="true" aria-labelledby="acc-form-title" onSubmit={save} autoComplete="off">
        <div className="row between g12">
          <h2 className="h2" id="acc-form-title">{editing ? t('acc.editTitle') : t('acc.addTitle')}</h2>
          <span className="chip c-active">{t('acc.encryptedBefore')}</span>
        </div>
        <div className="field">
          <label htmlFor="acc-platform">{t('acc.platform')}</label>
          <input ref={first} id="acc-platform" className="input" list="acc-platforms" value={platform} onChange={(e) => pickPlatform(e.target.value)} required maxLength={80} />
          <datalist id="acc-platforms">{PLATFORMS.map((p) => <option key={p} value={p} />)}</datalist>
        </div>
        <div className="field">
          <label htmlFor="acc-purpose">{t('acc.purpose')}</label>
          <input id="acc-purpose" className="input" value={purpose} onChange={(e) => setPurpose(e.target.value)} maxLength={160} placeholder={t('acc.purposeHint')} />
        </div>
        <div className="field">
          <label htmlFor="acc-group">{t('apps.group')}</label>
          <input id="acc-group" className="input" list="acc-groups" value={group} onChange={(e) => setGroup(e.target.value)} maxLength={40} />
          <datalist id="acc-groups">{groups.map((g) => <option key={g} value={g} />)}</datalist>
          <span className="help">{t('apps.groupHelp')}</span>
        </div>
        <div className="field">
          <label htmlFor="acc-user">{t('acc.userOrEmail')}</label>
          <input id="acc-user" className="input" value={username} onChange={(e) => setUsername(e.target.value)} maxLength={200} autoComplete="off" />
        </div>
        <div className="field">
          <span id="acc-signin" className="label">{t('acc.signIn')}</span>
          <div className="row g8 wrap" role="radiogroup" aria-labelledby="acc-signin">
            {SIGN_IN.map(([v, k]) => (
              <button key={v} type="button" role="radio" aria-checked={signIn === v} className={`btn btn-sm btn-secondary${signIn === v ? ' is-picked' : ''}`}
                onClick={() => setSignIn(v)}>{t(k)}</button>
            ))}
          </div>
          {signIn !== 'password' && signIn !== 'none' && <span className="help">{t('acc.signInHelp')}</span>}
        </div>
        {signIn === 'password' && (
          <div className="field">
            <label htmlFor="acc-pass">{t('acc.password')}</label>
            <input id="acc-pass" className="input mono" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder={editing?.hasSecret ? t('acc.keepPassword') : ''} autoComplete="new-password" />
            <span className="help">{t('acc.passwordHelp')}</span>
          </div>
        )}
        <div className="field">
          <label htmlFor="acc-link">{t('acc.link')}</label>
          <input id="acc-link" className="input" value={link} onChange={(e) => setLink(e.target.value)} maxLength={500} placeholder="https://" />
        </div>
        <div className="field">
          <label htmlFor="acc-notes">{t('acc.notes')}</label>
          <textarea id="acc-notes" className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} style={{ height: 'auto', paddingTop: '0.625rem' }} />
          {secretInNotes ? (
            <div className="row between g8 wrap" role="alert">
              <span className="help err">{t('acc.secretInNotes')}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={moveToPassword}>{t('acc.moveToPassword')}</button>
            </div>
          ) : <span className="help">{t('acc.notesHelp')}</span>}
        </div>
        <AccessCost c={cost} set={(p) => setCost((c) => ({ ...c, ...p }))} />
        <label className="row g8 t-sm" style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} /> {t('acc.sharedLabel')}
        </label>
        {error && <p className="help err" role="alert">{t(error === 'vault' ? 'acc.vaultOff' : 'acc.saveError')}</p>}
        <div className="row g12 wrap" style={{ justifyContent: 'space-between' }}>
          {editing ? <button type="button" className="btn btn-ghost" onClick={() => setDeleting(true)}>{t('acc.delete')}</button> : <span />}
          <span className="row g12">
            <button type="button" className="btn btn-secondary" onClick={onClose}>{t('common.cancel')}</button>
            <button type="submit" className="btn btn-primary" disabled={busy || !platform.trim() || secretInNotes}>{t('acc.save')}</button>
          </span>
        </div>
      </form>
      {deleting && editing && (
        <ConfirmDialog title={t('acc.deleteTitle', { platform: editing.platform })} confirmLabel={t('acc.delete')} danger
          onConfirm={async () => { await accessesApi.remove(brandId, editing.id); setDeleting(false); onClose(); }} onCancel={() => setDeleting(false)}>
          {t('acc.deleteBody')}
        </ConfirmDialog>
      )}
    </div>
  );
}
