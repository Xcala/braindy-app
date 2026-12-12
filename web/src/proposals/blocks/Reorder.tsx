import { useState, type ReactNode } from 'react';
import { useL } from '../../plan/HostingParts';

/** A list you can reorder by dragging the grip (computer) or with the ↑ ↓ buttons (phone, keyboard). */
export function Reorder<T>({ items, keyOf, onChange, render, label }: {
  items: T[]; keyOf: (t: T) => string; onChange: (next: T[]) => void; render: (t: T, i: number) => ReactNode; label: string;
}) {
  const L = useL();
  const [drag, setDrag] = useState<number | null>(null);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    const next = [...items];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    onChange(next);
  };
  return (
    <ol className="col g8" aria-label={label} style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {items.map((t, i) => (
        <li key={keyOf(t)} className={`pick-row${drag === i ? ' drag' : ''}`} draggable
          onDragStart={(e) => { setDrag(i); e.dataTransfer.effectAllowed = 'move'; }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); if (drag != null) move(drag, i); setDrag(null); }}
          onDragEnd={() => setDrag(null)}>
          <span className="grip" aria-hidden="true">⠿</span>
          <div className="row g12" style={{ flex: 1, minWidth: 0, alignItems: 'center' }}>{render(t, i)}</div>
          <span className="row" style={{ gap: 2 }}>
            <button type="button" className="btn btn-icon btn-ghost btn-sm" aria-label={L(['Subir', 'Move up'])} disabled={i === 0} onClick={() => move(i, i - 1)}>↑</button>
            <button type="button" className="btn btn-icon btn-ghost btn-sm" aria-label={L(['Bajar', 'Move down'])} disabled={i === items.length - 1} onClick={() => move(i, i + 1)}>↓</button>
          </span>
        </li>
      ))}
    </ol>
  );
}
