import { useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { Icon } from '../components/Icon';
import { intakeApi } from './api';

const TYPES = '.png,.svg,.jpg,.jpeg,.webp,.pdf,.ai,.eps,.psd,.zip,.otf,.ttf,.indd,.tif,.tiff,.docx,.pptx';
type Row = { id: number; name: string; p: number; state: 'up' | 'ok' | 'bad' };

/** «Tu marca»: logo and manual. They upload by themselves; Braindy makes the draft that NickMark reviews. */
export function BrandStep({ token, sender, onDone }: { token: string; sender: string; onDone: () => void }) {
  const { t } = useI18n();
  const [rows, setRows] = useState<Row[]>([]);
  const n = useRef(0);
  const set = (id: number, p: Partial<Row>) => setRows((c) => c.map((r) => (r.id === id ? { ...r, ...p } : r)));

  async function add(list: FileList | null, kind: 'logo' | 'manual') {
    let ok = 0;
    for (const f of [...(list ?? [])].slice(0, 20)) {
      const id = ++n.current;
      setRows((c) => [...c, { id, name: f.name, p: 0, state: 'up' }]);
      try { await intakeApi.upload(token, f, kind, sender, (p) => set(id, { p })); set(id, { state: 'ok' }); ok++; } catch { set(id, { state: 'bad' }); }
    }
    if (ok) { onDone(); intakeApi.draft(token); }
  }
  const pick = (kind: 'logo' | 'manual') => (
    <label className="in-drop">
      <Icon name="plus" size={18} /><span className="w7">{t(`in.up.${kind}`)}</span><span className="t-xs t-mute">{t(`in.up.${kind}Hint`)}</span>
      <input type="file" multiple accept={TYPES} className="in-file" onChange={(e) => { void add(e.target.files, kind); e.target.value = ''; }} />
    </label>
  );
  return (
    <section className="card col g12" aria-labelledby="in-brand">
      <h2 id="in-brand" className="h3" style={{ margin: 0 }}>{t('in.brand')}</h2>
      <p className="t-sm t-mute" style={{ margin: 0 }}>{t('in.brandLead')}</p>
      <div className="in-drops">{pick('logo')}{pick('manual')}</div>
      {rows.length > 0 && (
        <ul className="col g6" style={{ listStyle: 'none', margin: 0, padding: 0 }} aria-live="polite">
          {rows.map((r) => <li key={r.id} className="row between g8 t-sm"><span className="truncate">{r.name}</span>
            <span className="w7" style={{ flex: 'none', color: r.state === 'bad' ? 'var(--danger)' : r.state === 'ok' ? 'var(--success)' : undefined }}>{r.state === 'ok' ? t('in.received') : r.state === 'bad' ? t('in.failed') : `${Math.round(r.p * 100)} %`}</span></li>)}
        </ul>
      )}
    </section>
  );
}
