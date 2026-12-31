import { useEffect, useState } from 'react';
import { Button } from '../components/Button';
import { useI18n } from '../i18n/I18nProvider';
import { apiResponse } from '../lib/api';
import { dateTimeLabel } from '../lib/dates';
import { getCall, lengthLabel, listCalls, phoneLabel, type Call } from './api';

const PAGE = 20;

/** Every call the agent answered, newest first. Opening one shows what was said and plays it. */
export function CallHistory({ brandId, agentId }: { brandId: string; agentId: string }) {
  const { t } = useI18n();
  const [calls, setCalls] = useState<Call[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setCalls(null); setFailed(false); setOpen(null); setShown(PAGE);
    listCalls(brandId, agentId).then((r) => live && setCalls(r.calls), () => live && setFailed(true));
    return () => { live = false; };
  }, [brandId, agentId]);
  return (
    <section className="col g12" aria-label={t('voice.history')}>
      <h2 className="h3" style={{ margin: 0 }}>{t('voice.history')}</h2>
      {failed && <p role="alert" className="t-sm" style={{ margin: 0, color: 'var(--danger)' }}>{t('voice.err.calls')}</p>}
      {!calls && !failed && <p className="t-sm t-mute" style={{ margin: 0 }}>{t('voice.loading')}</p>}
      {calls?.length === 0 && <p className="t-sm t-mute" style={{ margin: 0 }}>{t('voice.noCalls')}</p>}
      {!!calls?.length && (
        <ul className="table" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {calls.slice(0, shown).map((c) => <Row key={c.id} brandId={brandId} call={c} open={open === c.id} onToggle={() => setOpen(open === c.id ? null : c.id)} />)}
        </ul>
      )}
      {calls && calls.length > shown && <div><Button size="sm" onClick={() => setShown(shown + PAGE)}>{t('voice.more')}</Button></div>}
    </section>
  );
}

function Row({ brandId, call, open, onToggle }: { brandId: string; call: Call; open: boolean; onToggle: () => void }) {
  const { t, lang } = useI18n();
  const when = call.startedAt ? dateTimeLabel(new Date(call.startedAt), lang) : '';
  const who = phoneLabel(call.from) || t(call.channel === 'web' ? 'voice.fromWeb' : 'voice.hidden');
  return (
    <li style={{ borderBottom: '1px solid var(--line)' }}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="row between g12"
        style={{ width: '100%', padding: '0.875rem 1.25rem', background: 'none', border: 0, font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
        <span className="col g4" style={{ minWidth: 0 }}>
          <b>{call.title || t('voice.untitled')}</b>
          <span className="t-xs t-mute">{[who, when, lengthLabel(call.durationSec)].filter(Boolean).join(' · ')}</span>
        </span>
        <span aria-hidden style={{ transform: open ? 'rotate(180deg)' : undefined }}>⌄</span>
      </button>
      {open && <Detail brandId={brandId} call={call} />}
    </li>
  );
}

function Detail({ brandId, call }: { brandId: string; call: Call }) {
  const { t } = useI18n();
  const [full, setFull] = useState<Call | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    getCall(brandId, call.id).then((r) => live && setFull(r), () => live && setFailed(true));
    return () => { live = false; };
  }, [brandId, call.id]);
  const turns = (full?.transcript ?? []).filter((x) => x.text);
  return (
    <div className="col g16" style={{ padding: '0 1.25rem 1.25rem' }}>
      {call.summary && <p className="t-sm" style={{ margin: 0 }}>{call.summary}</p>}
      {call.source === 'elevenlabs' && <Recording brandId={brandId} id={call.id} />}
      {failed && <p role="alert" className="t-sm" style={{ margin: 0, color: 'var(--danger)' }}>{t('voice.err.calls')}</p>}
      {!full && !failed && <p className="t-sm t-mute" style={{ margin: 0 }}>{t('voice.loading')}</p>}
      {full && turns.length === 0 && <p className="t-sm t-mute" style={{ margin: 0 }}>{t('voice.noTranscript')}</p>}
      {turns.length > 0 && (
        <div className="col g8" style={{ maxHeight: '24rem', overflowY: 'auto' }} tabIndex={0} role="group" aria-label={t('voice.transcript')}>
          {turns.map((x, i) => {
            const guest = x.role === 'user';
            return (
              <p key={i} className="t-sm" style={{ margin: 0, padding: '0.5rem 0.75rem', borderRadius: '0.75rem', maxWidth: '85%', alignSelf: guest ? 'flex-end' : 'flex-start', background: guest ? 'var(--hielo)' : 'var(--niebla)' }}>
                <span className="t-xs t-mute" style={{ display: 'block' }}>{t(guest ? 'voice.guest' : 'voice.agent')}{x.at != null ? ` · ${lengthLabel(x.at)}` : ''}</span>{x.text}
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** The audio needs the person's session, so it is fetched on request and played from memory. */
function Recording({ brandId, id }: { brandId: string; id: string }) {
  const { t } = useI18n();
  const [src, setSrc] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);
  async function load() {
    setState('busy');
    try {
      const res = await apiResponse(`/v1/brands/${brandId}/calls/${encodeURIComponent(id)}/audio`);
      if (!res.ok) throw new Error(String(res.status));
      setSrc(URL.createObjectURL(await res.blob()));
      setState('idle');
    } catch { setState('failed'); }
  }
  if (src) return <audio controls autoPlay src={src} style={{ width: '100%' }} aria-label={t('voice.recording')} />;
  return (
    <div className="row g12 wrap">
      <Button size="sm" onClick={load} disabled={state === 'busy'}>{t(state === 'busy' ? 'voice.loading' : 'voice.listen')}</Button>
      {state === 'failed' && <span role="alert" className="t-sm" style={{ color: 'var(--danger)' }}>{t('voice.err.audio')}</span>}
    </div>
  );
}
