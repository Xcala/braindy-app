import { useId, useState } from 'react';
import { Button } from '../components/Button';
import { useToast } from '../components/Toaster';
import { useI18n } from '../i18n/I18nProvider';
import type { StringKey } from '../i18n/strings';
import { createVoice, reason, saveVoice, type VoiceAgent, type VoiceKind, type VoiceSettings } from './api';

const EMPTY: VoiceSettings = { name: '', business: '', purpose: '', greetingEn: '', greetingEs: '', context: '', website: '', publicPhone: '' };
const MAX = { name: 40, business: 80, purpose: 600, greetingEn: 300, greetingEs: 300, context: 8000, website: 120, publicPhone: 40 };
const KNOWN = ['not_connected', 'key_rejected', 'not_applied', 'bad_url', 'no_destination', 'taken', 'suspended', 'unreachable'];
export const errorKey = (e: unknown) => `voice.err.${KNOWN.includes(reason(e)) ? reason(e) : 'other'}` as StringKey;

/** Name, greetings and context of the agent. NickMark only; what it does on a call (reservations, failures) is fixed. */
export function VoiceForm({ brandId, connected, agent, onSaved, onCancel }: { brandId: string; connected: boolean; /** Missing: a new one. */ agent?: VoiceAgent; onSaved: (id: string) => void; onCancel?: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const id = useId();
  const [v, setV] = useState<VoiceSettings>({ ...EMPTY, ...agent?.settings });
  const [forwardUrl, setForward] = useState(agent?.forwardUrl ?? '');
  const [kind, setKind] = useState<VoiceKind>(agent?.kind ?? 'reservas');
  const general = kind === 'general';
  const [knowledgeUrl, setKnowledge] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<StringKey | null>(null);
  const ready = connected && (['name', 'business', ...(general ? ['purpose'] as const : []), 'greetingEn', 'greetingEs', 'context'] as const).every((k) => v[k].trim());

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true); setError(null);
    try {
      const body = { ...v, kind, forwardUrl: general ? '' : forwardUrl, knowledgeUrl };
      const { id: saved } = await (agent ? saveVoice(brandId, agent.id, body) : createVoice(brandId, body));
      setKnowledge('');
      toast({ text: t('voice.saved') });
      onSaved(saved);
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
      {!agent && (
        <div className="col g4"><span className="label" id={`${id}-kind`}>{t('voice.f.kind')}</span>
          <div className="seg self-start" role="radiogroup" aria-labelledby={`${id}-kind`}>
            {(['reservas', 'general'] as const).map((k) => <button key={k} type="button" role="radio" aria-checked={kind === k} className={kind === k ? 'is-on' : ''} onClick={() => setKind(k)}>{t(`voice.kind.${k}`)}</button>)}
          </div>
          <span className="t-xs t-mute">{t(`voice.kindHelp.${kind}`)}</span>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">{field('name')}{field('business')}{field('greetingEn', 3)}{field('greetingEs', 3)}</div>
      {general && field('purpose', 3)}
      {field('context', 12)}
      <div className="grid gap-4 sm:grid-cols-2">{field('website')}{!general && field('publicPhone')}{!general && url('forward', forwardUrl, setForward)}{url('knowledge', knowledgeUrl, setKnowledge)}</div>
      {error && <p role="alert" className="t-sm" style={{ margin: 0, color: 'var(--danger)' }}>{t(error)}</p>}
      <div className="row g12 wrap">
        <Button variant="primary" type="submit" disabled={!ready || busy}>{t(busy ? 'voice.saving' : agent ? 'voice.save' : 'voice.create')}</Button>
        {onCancel && <Button onClick={onCancel}>{t('common.cancel')}</Button>}
      </div>
    </form>
  );
}
