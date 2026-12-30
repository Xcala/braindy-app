import { useEffect, useRef, useState } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { uploadProposalFile } from '../api';
import type { Proposal } from '../types';
import { ChatText } from './ChatText';
import { streamProposalChat } from './streamProposalChat';
import { useDictation } from './useDictation';
import { ReadyCard } from '../editor/ReadyCard';
import type { Need } from '../editor/readiness';
import './chat.css';

type Msg = { id: string; role: 'user' | 'assistant'; text: string; changed?: string[]; files?: string[]; failed?: boolean };
type Pending = { name: string; id?: string; pct: number };

/** The proposal is built by talking with an assistant that researches the client (web, files, past proposals,
 *  cases) and fills the presentation on the right as it goes. */
export function ProposalChat({ p, onFix }: { p: Proposal; onFix: (n: Need) => void }) {
  const es = (p.lang ?? 'es') === 'es';
  const L = (a: string, b: string) => (es ? a : b);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState('');
  const [step, setStep] = useState('');
  const [sent, setSent] = useState('');
  const [files, setFiles] = useState<Pending[]>([]);
  const [error, setError] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const pick = useRef<HTMLInputElement>(null);
  const dict = useDictation(es ? 'es-CO' : 'en-US', (t) => setText((v) => (v ? `${v} ${t}` : t)));

  useEffect(() => onSnapshot(query(collection(db, 'proposals', p.id, 'chat'), orderBy('at', 'asc')),
    (s) => setMsgs(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Msg, 'id'>) }))), () => setMsgs([])), [p.id]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [msgs.length, live, step, busy]);

  const empty = !p.prospect?.company && !p.fromA?.today;
  const hello = empty
    ? L('Hola, Nico. ¿Para quién es esta propuesta? Dame el nombre y, si tienes, su web o Instagram: yo investigo y armo el resto contigo. También puedes adjuntarme un brief o una captura.',
      'Hi Nico. Who is this proposal for? Give me the name and, if you have it, their site or Instagram: I’ll research and build the rest with you. You can also attach a brief or a screenshot.')
    : L('Sigamos. Dime qué cambiar, o pídeme que revise la propuesta y te diga qué le falta.', 'Let’s go on. Tell me what to change, or ask me to review the proposal and say what’s missing.');

  async function attach(list: FileList | null) {
    for (const f of Array.from(list ?? []).slice(0, 5)) {
      const name = f.name;
      setFiles((v) => [...v, { name, pct: 0 }]);
      try {
        const id = await uploadProposalFile(p.id, f, (pct) => setFiles((v) => v.map((x) => (x.name === name ? { ...x, pct } : x))), true);
        setFiles((v) => v.map((x) => (x.name === name ? { ...x, id, pct: 1 } : x)));
      } catch { setFiles((v) => v.filter((x) => x.name !== name)); setError(L(`No pude subir ${name}.`, `Couldn’t upload ${name}.`)); }
    }
  }

  async function send(again?: string) {
    const said = (again ?? text).trim();
    const ids = files.filter((f) => f.id).map((f) => f.id!);
    if ((!said && !ids.length) || busy || files.some((f) => !f.id)) return;
    setBusy(true); setError(''); setText(''); setFiles([]); setLive(''); setStep(''); setSent(said || L('Te pasé estos archivos.', 'Here are some files.'));
    try { await streamProposalChat(p.id, said, ids, { text: setLive, step: setStep }); }
    catch (e) {
      setError((e as Error).message === 'ai_not_configured' ? L('El asistente no está disponible.', 'The assistant is not available.') : L('No pude responder. Inténtalo otra vez.', 'I couldn’t answer. Try again.'));
      setText(said);
    } finally { setBusy(false); setLive(''); setStep(''); setSent(''); }
  }

  const lastMine = [...msgs].reverse().find((m) => m.role === 'user')?.text;
  return (
    <section className="card pchat" aria-label={L('Arma la propuesta conversando', 'Build the proposal by chatting')}
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void attach(e.dataTransfer.files); }}>
      <div className="pchat-body" aria-live="polite">
        <div className="pchat-msg is-bot"><ChatText text={hello} /></div>
        {msgs.map((m) => (
          <div key={m.id} className={`pchat-msg ${m.role === 'user' ? 'is-me' : 'is-bot'}`}>
            <ChatText text={m.text} />
            {!!m.files?.length && <span className="pchat-files">{m.files.map((f) => <span key={f}>📎 {f}</span>)}</span>}
            {!!m.changed?.length && (
              <details className="pchat-changes"><summary>✓ {L(`${m.changed.length} ${m.changed.length === 1 ? 'cambio' : 'cambios'}`, `${m.changed.length} ${m.changed.length === 1 ? 'change' : 'changes'}`)} · {L('ver cuáles', 'see which')}</summary>
                <span className="pchat-chips">{m.changed.map((c) => <span key={c}>{c}</span>)}</span></details>
            )}
            {m.failed && m.id === msgs[msgs.length - 1]?.id && !busy && lastMine && (
              <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: '.5rem' }} onClick={() => void send(lastMine)}>{L('Reintentar', 'Try again')}</button>
            )}
          </div>
        ))}
        {busy && sent && lastMine !== sent && <div className="pchat-msg is-me">{sent}</div>}
        {busy && (
          <div className="pchat-msg is-bot">
            {live ? <ChatText text={live} /> : null}
            <span className="pchat-step t-mute">{step ? `${step}…` : live ? '' : L('Pensando…', 'Thinking…')}</span>
          </div>
        )}
        {error && <p className="t-sm" role="alert" style={{ color: 'var(--danger)' }}>{error} {lastMine && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setText(''); void send(lastMine); }}>{L('Reintentar', 'Try again')}</button>}</p>}
        <div ref={end} />
      </div>
      {!busy && msgs.length > 0 && <ReadyCard p={p} onFix={onFix} compact />}
      <form className="pchat-form" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        {!!files.length && (
          <div className="pchat-files">
            {files.map((f) => <span key={f.name}>📎 {f.name}{f.id ? '' : ` · ${Math.round(f.pct * 100)} %`}
              <button type="button" aria-label={L('Quitar', 'Remove')} onClick={() => setFiles((v) => v.filter((x) => x.name !== f.name))}>×</button></span>)}
          </div>
        )}
        <textarea className="input" rows={3} value={text} placeholder={L('Escribe, dicta o suelta archivos aquí…', 'Type, dictate or drop files here…')}
          aria-label={L('Tu mensaje', 'Your message')} onChange={(e) => setText(e.target.value)}
          onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); void attach(e.clipboardData.files); } }}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }} />
        <div className="row g8">
          <input ref={pick} type="file" multiple hidden accept="application/pdf,image/*,text/plain,.md,.csv" onChange={(e) => { void attach(e.target.files); e.target.value = ''; }} />
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => pick.current?.click()}>📎 {L('Adjuntar', 'Attach')}</button>
          {dict.can && (
            <button type="button" className={`btn btn-secondary btn-sm${dict.on ? ' is-rec' : ''}`} aria-pressed={dict.on} onClick={dict.toggle}>
              {dict.on ? L('■ Parar', '■ Stop') : L('🎙 Dictar', '🎙 Dictate')}
            </button>
          )}
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy || files.some((f) => !f.id) || (!text.trim() && !files.length)}>{L('Enviar', 'Send')}</button>
        </div>
        <p className="t-xs t-mute" style={{ margin: 0 }}>{L('Los archivos que adjuntas aquí son material para el asistente; el cliente no los ve.', 'Files attached here are material for the assistant; the client never sees them.')}</p>
      </form>
    </section>
  );
}
