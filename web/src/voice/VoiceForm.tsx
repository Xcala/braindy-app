import { useId, useState } from 'react';
import { Button } from '../components/Button';
import { useToast } from '../components/Toaster';
import { useI18n } from '../i18n/I18nProvider';
import type { StringKey } from '../i18n/strings';
import { reason, saveVoice, type VoiceInfo, type VoiceSettings } from './api';

const EMPTY: VoiceSettings = { name: '', business: '', greetingEn: '', greetingEs: '', context: '', website: '', publicPhone: '' };
const MAX = { name: 40, business: 80, greetingEn: 300, greetingEs: 300, context: 8000, website: 120, publicPhone: 40 };
const KNOWN = ['not_connected', 'key_rejected', 'not_applied', 'bad_url', 'no_destination', 'unreachable'];
export const errorKey = (e: unknown) => `voice.err.${KNOWN.includes(reason(e)) ? reason(e) : 'other'}` as StringKey;

/** Name, greetings and context of the agent. NickMark only; what it does on a call (reservations, failures) is fixed. */
export function VoiceForm({ brandId, info, onSaved, onCancel }: { brandId: string; info: VoiceInfo; onSaved: () => void; onCancel?: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const id = useId();
  const [v, setV] = useState<VoiceSettings>({ ...EMPTY, ...info.agent?.settings });
  const [forwardUrl, setForward] = useState(info.agent?.forwardUrl ?? '');
  const [knowledgeUrl, setKnowledge] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<StringKey | null>(null);
  const ready = info.connected && (['name', 'business', 'greetingEn', 'greetingEs', 'context'] as const).every((k) => v[k].trim());

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true); setError(null);
    try {
      await saveVoice(brandId, { ...v, forwardUrl, knowledgeUrl });
      setKnowledge('');
      toast({ text: t('voice.saved') });
      onSaved();
    } catch (err) { setError(errorKey(err)); } finally { setBusy(false); }
  }
  const field = (k: keyof VoiceSettings, rows?: number) => {
    const p = { id: `${id}-${k}`, className: 'input', value: v[k], maxLength: MAX[k], 'aria-describedby': `${id}-${k}-h`,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value }) };
    return (
      <div className="field" key={k}>
        <label htmlFor={p.id}>{t(`voice.f.${k}` as StringKey)}</label>
        {rows ? <textarea {...p} rows={rows} /> : <input {...p} />}
        <span id={`${id}-${k}-h`} className="t-xs t-mute">{t(`voice.h.${k}` as StringKey)}</span>
      </div>
    );
  };
  const url = (k: 'forward' | 'knowledge', value: string, set: (s: string) => void) => (
    <div className="field">
      <label htmlFor={`${id}-${k}`}>{t(`voice.f.${k}`)}</label>
      <input id={`${id}-${k}`} className="input" type="url" placeholder="https://" value={value} onChange={(e) => set(e.target.value)} aria-describedby={`${id}-${k}-h`} />
      <span id={`${id}-${k}-h`} className="t-xs t-mute">{t(`voice.h.${k}`)}</span>
    </div>
  );
  return (
    <form className="col g16" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">{field('name')}{field('business')}{field('greetingEn', 3)}{field('greetingEs', 3)}</div>
      {field('context', 12)}
      <div className="grid gap-4 sm:grid-cols-2">{field('website')}{field('publicPhone')}{url('forward', forwardUrl, setForward)}{url('knowledge', knowledgeUrl, setKnowledge)}</div>
      {error && <p role="alert" className="t-sm" style={{ margin: 0, color: 'var(--danger)' }}>{t(error)}</p>}
      <div className="row g12 wrap">
        <Button variant="primary" type="submit" disabled={!ready || busy}>{t(busy ? 'voice.saving' : info.agent ? 'voice.save' : 'voice.create')}</Button>
        {onCancel && <Button onClick={onCancel}>{t('common.cancel')}</Button>}
      </div>
    </form>
  );
}
