import { useEffect, useId, useState } from 'react';
import { Button } from '../components/Button';
import { useToast } from '../components/Toaster';
import { useI18n } from '../i18n/I18nProvider';
import type { StringKey } from '../i18n/strings';
import { phoneLabel, setNumber, voiceNumbers, type VoiceNumber } from './api';
import { errorKey } from './VoiceForm';

/** Which phone number the agent answers. Numbers are bought in Twilio and imported in ElevenLabs; the free ones show here. */
export function VoiceNumberPick({ brandId, agentId, current, onSaved }: { brandId: string; agentId: string; current: string | null; onSaved: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const id = useId();
  const [list, setList] = useState<VoiceNumber[] | null>(null);
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<StringKey | null>(null);
  useEffect(() => {
    let live = true;
    voiceNumbers(brandId, agentId).then((r) => { if (!live) return; setList(r.numbers); setPick(r.numbers.find((n) => n.number === current)?.id ?? ''); }, (e) => live && setError(errorKey(e)));
    return () => { live = false; };
  }, [brandId, agentId, current]);
  const options = list?.filter((n) => !n.taken) ?? [];
  const chosen = options.find((n) => n.id === pick);
  async function save() {
    setBusy(true); setError(null);
    try { await setNumber(brandId, agentId, pick); toast({ text: t('voice.saved') }); onSaved(); } catch (e) { setError(errorKey(e)); } finally { setBusy(false); }
  }
  return (
    <div className="field">
      <label htmlFor={id}>{t('voice.number')}</label>
      <div className="row g12 wrap">
        <select id={id} className="input" value={pick} onChange={(e) => setPick(e.target.value)} disabled={!list} style={{ maxWidth: '20rem' }}>
          <option value="">{t('voice.pickNumber')}</option>
          {options.map((n) => <option key={n.id} value={n.id}>{phoneLabel(n.number)}</option>)}
        </select>
        <Button onClick={save} disabled={busy || !chosen || chosen.number === current}>{t('voice.assign')}</Button>
      </div>
      <span className="t-xs t-mute">{t(list && options.length === 0 ? 'voice.noNumbers' : 'voice.numberHelp')}</span>
      {error && <p role="alert" className="t-sm" style={{ margin: 0, color: 'var(--danger)' }}>{t(error)}</p>}
    </div>
  );
}
