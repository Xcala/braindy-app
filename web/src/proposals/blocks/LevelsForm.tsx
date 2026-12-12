import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useL } from '../../plan/HostingParts';
import type { Proposal } from '../types';
import { Field } from './BlocksForm';
import { defaultLevels, levelMoney, type Levels } from './levels';

/** The three Nico levels for this client. They start with the default prices; change anything for this client only. */
export function LevelsForm({ p }: { p: Proposal }) {
  const L = useL();
  const lv = p.levels as Levels;
  const lang = p.lang ?? 'es';
  const set = (next: Levels) => updateDoc(doc(db, 'proposals', p.id), { levels: next });
  const setItem = (i: number, patch: Partial<Levels['items'][number]>) =>
    set({ ...lv, items: lv.items.map((x, j) => (j === i ? { ...x, ...patch } : x)) as Levels['items'] });
  const num = (v: string) => (v.trim() ? Number(v.replace(/[^\d]/g, '')) : null);

  return (
    <section className="card col g16" aria-labelledby="plevels-h">
      <div className="row between g8 wrap"><div className="col g4"><h2 className="h3" id="plevels-h">{L(['Niveles y precios', 'Levels and prices'])}</h2>
        <p className="t-sm t-mute" style={{ margin: 0 }}>{L(['Empiezan con los precios por defecto. Lo que cambies aquí es solo para este cliente.', 'They start at the default prices. What you change here is for this client only.'])}</p></div>
        <div className="row g8 wrap">
          <div className="lang" role="group" aria-label={L(['Moneda', 'Currency'])}>
            {(['usd', 'cop'] as const).map((k) => <button key={k} type="button" aria-pressed={lv.currency === k} className={lv.currency === k ? 'is-on' : ''} onClick={() => void set({ ...lv, currency: k })}>{k.toUpperCase()}</button>)}
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void set(defaultLevels(lang))}>{L(['Volver a los de por defecto', 'Reset to defaults'])}</button>
        </div></div>

      <div className="col g12">
        {lv.items.map((it, i) => (
          <div key={`${i}-${it.name}-${it.price}`} className="col g12" style={{ border: `1px solid ${lv.recommended === i + 1 ? 'var(--azul)' : 'var(--line)'}`, borderRadius: '1rem', padding: '1rem' }}>
            <div className="row between g8"><span className="label" style={{ margin: 0 }}>{L(['Nivel', 'Level'])} {i + 1}</span>
              <label className="row g4 t-sm"><input type="radio" name="rec" checked={lv.recommended === i + 1} onChange={() => void set({ ...lv, recommended: (i + 1) as 1 | 2 | 3 })} />{L(['Recomendado', 'Recommended'])}</label></div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label={L(['Nombre', 'Name'])} value={it.name} onSave={(v) => void setItem(i, { name: v.trim() })} />
              <Field label={`${L(['Precio al mes', 'Price a month'])} (${lv.currency.toUpperCase()})`} type="number" value={it.price} onSave={(v) => void setItem(i, { price: num(v) })} />
              <Field label={L(['Créditos al mes', 'Credits a month'])} type="number" value={it.credits} onSave={(v) => void setItem(i, { credits: num(v) })} />
            </div>
            <Field area label={L(['Incluye (una línea por punto)', 'Includes (one line per point)'])} value={it.bullets.join('\n')}
              onSave={(v) => void setItem(i, { bullets: v.split('\n').map((x) => x.trim()).filter(Boolean) })} />
            <span className="t-xs t-mute">{levelMoney(it.price, lv.currency, lang)}</span>
          </div>
        ))}
      </div>
      <Field label={L(['Nota bajo los niveles', 'Note under the levels'])} value={lv.note} onSave={(v) => void set({ ...lv, note: v.trim() })} />
    </section>
  );
}
