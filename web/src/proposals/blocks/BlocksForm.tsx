import { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useI18n } from '../../i18n/I18nProvider';
import { useL } from '../../plan/HostingParts';
import { Reorder } from './Reorder';
import type { Proposal } from '../types';
import { BLOCKS, blocksOf, type BlockItem, type ProposalView } from './blocks';

/** The proposal as blocks: turn each one on or off, drag them into order, and choose how the link opens. */
export function BlocksForm({ p }: { p: Proposal }) {
  const L = useL();
  const { lang } = useI18n();
  const mode = p.levels ? 'levels' : 'offer';
  const blocks = blocksOf(p.blocks, mode).filter((b) => (mode === 'levels' ? b.key !== 'how' && b.key !== 'offer' : b.key !== 'levels'));
  const save = (patch: Record<string, unknown>) => updateDoc(doc(db, 'proposals', p.id), patch);
  const setBlocks = (next: BlockItem[]) => save({ blocks: [next.find((b) => b.key === 'cover')!, ...next.filter((b) => b.key !== 'cover')] });
  const custom = blocks.find((b) => b.key === 'custom');

  return (
    <section className="card col g16" aria-labelledby="pblocks-h">
      <div className="col g4"><h2 className="h3" id="pblocks-h">{L(['Bloques y orden', 'Blocks and order'])}</h2>
        <p className="t-sm t-mute" style={{ margin: 0 }}>{L(['Cada bloque es una sección de la página y una lámina de la presentación.', 'Each block is a page section and a slide of the deck.'])}</p></div>

      <div className="field"><span className="label" style={{ margin: 0 }}>{L(['El enlace abre como', 'The link opens as'])}</span>
        <div className="lang" role="group" aria-label={L(['El enlace abre como', 'The link opens as'])} style={{ alignSelf: 'flex-start' }}>
          {([['auto', L(['Automático', 'Automatic'])], ['slides', L(['Láminas', 'Slides'])], ['page', L(['Página', 'Page'])], ['experience', L(['Experiencia 3D', '3D experience'])]] as Array<[ProposalView, string]>).map(([k, l]) => (
            <button key={k} type="button" aria-pressed={(p.view ?? 'auto') === k} className={(p.view ?? 'auto') === k ? 'is-on' : ''} style={{ padding: '0 .875rem' }} onClick={() => void save({ view: k })}>{l}</button>
          ))}
        </div>
        <span className="t-xs t-mute">{L(['Automático: láminas en computador, página en celular. Experiencia 3D: el enlace abre el recorrido de braindy.co, con botón a la versión clásica.', 'Automatic: slides on a computer, page on a phone. 3D experience: the link opens the braindy.co tour, with a button to the classic version.'])}</span>
      </div>

      <Reorder items={blocks} keyOf={(b) => b.key} label={L(['Bloques', 'Blocks'])} onChange={(next) => void setBlocks(next)}
        render={(b, i) => (
          <>
            <span className="t-sm t-mute" style={{ width: '1.5rem' }}>{String(i + 1).padStart(2, '0')}</span>
            <span className="col" style={{ gap: 2, minWidth: 0 }}><span className="w7" style={{ opacity: b.on ? 1 : 0.5 }}>{BLOCKS[b.key][lang]}</span>
              <span className="t-xs t-mute truncate">{BLOCKS[b.key].hint[lang === 'es' ? 0 : 1]}</span></span>
            <label className="row g8" style={{ marginLeft: 'auto' }}>
              <input type="checkbox" checked={b.on} disabled={b.key === 'cover'} onChange={(e) => void setBlocks(blocks.map((x) => (x.key === b.key ? { ...x, on: e.target.checked } : x)))} />
              <span className="t-sm">{b.on ? L(['Se ve', 'Shown']) : L(['Oculto', 'Hidden'])}</span>
            </label>
          </>
        )} />

      {custom?.on && (
        <div className="col g12">
          <p className="label" style={{ margin: 0 }}>{L(['Bloque libre', 'Free block'])}</p>
          <Field label={L(['Título', 'Title'])} value={p.custom?.title} onSave={(v) => save({ 'custom.title': v.trim() })} />
          <Field area label={L(['Texto (una línea por punto)', 'Text (one line per point)'])} value={p.custom?.body} onSave={(v) => save({ 'custom.body': v.trim() })} />
        </div>
      )}
    </section>
  );
}

export function Field({ label, value, onSave, area, type = 'text', width }: { label: string; value?: string | number | null; onSave: (v: string) => void; area?: boolean; type?: string; width?: string }) {
  const init = value == null ? '' : String(value);
  const [v, setV] = useState(init);
  const id = `bf-${label.replace(/\W+/g, '-')}`;
  const commit = () => { if (v !== init) onSave(v); };
  return (
    <div className="field" style={width ? { width } : undefined}>
      <label htmlFor={id}>{label}</label>
      {area ? <textarea id={id} className="input" style={{ height: '7rem', padding: '.75rem 1rem', resize: 'vertical' }} value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} />
        : <input id={id} className="input" type={type} inputMode={type === 'number' ? 'numeric' : undefined} value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} />}
    </div>
  );
}
