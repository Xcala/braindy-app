import { useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import type { WrapVolume, WrapWin } from './useWrap';

const EMPTY: WrapVolume = { total: 0, videos: 0, social: 0, designs: 0, photos: 0, since: '', who: '', times: 0 };
const NUMS = ['total', 'photos', 'social', 'designs', 'videos'] as const;

/** NickMark's own numbers for a brand's wrap: the volume of the year and up to four wins («×5 | visits to your website»). */
export function WrapExtraForm({ volume, wins, onSave }: { volume: WrapVolume | null; wins: WrapWin[]; onSave: (b: { volume: WrapVolume | null; wins: WrapWin[] }) => Promise<void> }) {
  const { t } = useI18n();
  const [v, setV] = useState<WrapVolume>(volume ?? EMPTY);
  const [w, setW] = useState(wins.map((x) => `${x.n} | ${x.label}`).join('\n'));
  const [busy, setBusy] = useState(false);
  const set = (k: keyof WrapVolume, val: string) => setV((o) => ({ ...o, [k]: typeof EMPTY[k] === 'number' ? Number(val.replace(/\D/g, '')) || 0 : val }));
  const save = async () => {
    setBusy(true);
    const rows = w.split('\n').map((l) => l.split('|')).filter((p) => p.length >= 2).map(([n, ...rest]) => ({ n: n!.trim(), label: rest.join('|').trim() })).filter((x) => x.n && x.label).slice(0, 4);
    try { await onSave({ volume: v.total ? v : null, wins: rows }); } finally { setBusy(false); }
  };
  return (
    <details className="col g8">
      <summary className="t-sm w7" style={{ cursor: 'pointer' }}>{t('wra.extra')}</summary>
      <div className="row g8 wrap">
        {NUMS.map((k) => (
          <label key={k} className="col g4" style={{ width: '7.5rem' }}>
            <span className="label">{t(`wra.${k}`)}</span>
            <input className="input" inputMode="numeric" value={v[k] || ''} onChange={(e) => set(k, e.target.value)} />
          </label>
        ))}
        <label className="col g4" style={{ width: '9rem' }}><span className="label">{t('wra.since')}</span><input className="input" placeholder="2025-06" value={v.since} onChange={(e) => set('since', e.target.value)} /></label>
        <label className="col g4" style={{ width: '8rem' }}><span className="label">{t('wra.times')}</span><input className="input" inputMode="decimal" value={v.times || ''} onChange={(e) => setV((o) => ({ ...o, times: Number(e.target.value.replace(',', '.')) || 0 }))} /></label>
        <label className="col g4 grow" style={{ minWidth: '14rem' }}><span className="label">{t('wra.who')}</span><input className="input" value={v.who} onChange={(e) => set('who', e.target.value)} /></label>
      </div>
      <label className="col g4"><span className="label">{t('wra.wins')}</span><textarea className="input" rows={4} value={w} onChange={(e) => setW(e.target.value)} /></label>
      <span><button type="button" className="btn btn-secondary btn-sm" onClick={save} disabled={busy}>{busy ? '…' : t('wra.save')}</button></span>
    </details>
  );
}
