import { useEffect, useRef, useState } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { sendProposalChat } from '../api';
import type { Proposal } from '../types';
import { useDictation } from './useDictation';
import './chat.css';

type Msg = { id: string; role: 'user' | 'assistant'; text: string; changed?: string[] };

/** The proposal is built by talking: Claude asks one thing at a time and fills the presentation on the right. */
export function ProposalChat({ p }: { p: Proposal }) {
  const es = (p.lang ?? 'es') === 'es';
  const L = (a: string, b: string) => (es ? a : b);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const dict = useDictation(es ? 'es-CO' : 'en-US', (t) => setText((v) => (v ? `${v} ${t}` : t)));

  useEffect(() => onSnapshot(query(collection(db, 'proposals', p.id, 'chat'), orderBy('at', 'asc')),
    (s) => setMsgs(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Msg, 'id'>) }))), () => setMsgs([])), [p.id]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [msgs.length, busy]);

  const empty = !p.prospect?.company && !p.fromA?.today;
  const hello = empty
    ? L('Hola, Nico. Armemos esta propuesta conversando. ¿Para quién es? Dime la empresa, quién es tu contacto y a qué se dedican.',
      'Hi Nico. Let’s build this proposal by talking. Who is it for? Tell me the company, your contact and what they do.')
    : L('Sigamos. Cuéntame qué quieres cambiar o te pregunto lo que falta.', 'Let’s go on. Tell me what to change, or I’ll ask what is missing.');

  async function send(t = text) {
    const said = t.trim();
    if (!said || busy) return;
    setBusy(true); setError(''); setText('');
    try { await sendProposalChat(p.id, said); }
    catch (e) { setError((e as Error).message === 'ai_not_configured' ? L('El asistente no está disponible.', 'The assistant is not available.') : L('No pude responder. Inténtalo otra vez.', 'I couldn’t answer. Try again.')); setText(said); }
    finally { setBusy(false); }
  }

  return (
    <section className="card pchat" aria-label={L('Arma la propuesta conversando', 'Build the proposal by chatting')}>
      <div className="pchat-body" aria-live="polite">
        <div className="pchat-msg is-bot">{hello}</div>
        {msgs.map((m) => (
          <div key={m.id} className={`pchat-msg ${m.role === 'user' ? 'is-me' : 'is-bot'}`}>
            {m.text}
            {!!m.changed?.length && <span className="pchat-chips">{m.changed.map((c) => <span key={c}>✓ {c}</span>)}</span>}
          </div>
        ))}
        {busy && <div className="pchat-msg is-bot t-mute">{L('Armando…', 'Working…')}</div>}
        {error && <p className="t-sm" role="alert" style={{ color: 'var(--danger)' }}>{error}</p>}
        <div ref={end} />
      </div>
      <form className="pchat-form" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <textarea className="input" rows={2} value={text} placeholder={L('Escribe o dicta tu respuesta…', 'Type or dictate your answer…')}
          aria-label={L('Tu respuesta', 'Your answer')} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }} />
        <div className="row g8">
          {dict.can && (
            <button type="button" className={`btn btn-secondary btn-sm${dict.on ? ' is-rec' : ''}`} aria-pressed={dict.on} onClick={dict.toggle}>
              {dict.on ? L('■ Parar', '■ Stop') : L('🎙 Dictar', '🎙 Dictate')}
            </button>
          )}
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !text.trim()}>{L('Enviar', 'Send')}</button>
        </div>
      </form>
    </section>
  );
}
