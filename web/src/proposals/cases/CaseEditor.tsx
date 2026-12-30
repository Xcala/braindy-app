import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { arrayRemove, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useI18n } from '../../i18n/I18nProvider';
import { useL } from '../../plan/HostingParts';
import { Icon } from '../../components/Icon';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useBrands } from '../../brands/BrandProvider';
import { useCase } from './useCases';
import { uploadCaseImage } from './api';
import { CaseState } from './CasesPage';
import { SECTOR_KEYS, sectorName, type CaseImage, type CaseMetric, type SectorKey, type SuccessCase } from './types';
import './cases.css';

/** One success case: what was done, the result, pictures, and whether the client allows showing it. Saves on blur. */
export function CaseEditor() {
  const { caseId = '' } = useParams();
  const c = useCase(caseId);
  const L = useL();
  if (c === undefined) return <p className="t-mute">{L(['Cargando…', 'Loading…'])}</p>;
  if (c === null) return <p className="t-mute">{L(['Este caso no existe.', 'This case does not exist.'])} <Link to="/admin/proposals/cases">{L(['Volver a casos', 'Back to cases'])}</Link></p>;
  return <Editor key={c.id} c={c} />;
}

function Editor({ c }: { c: SuccessCase }) {
  const L = useL();
  const { lang } = useI18n();
  const { brands } = useBrands();
  const navigate = useNavigate();
  const [flash, setFlash] = useState(false);
  const [up, setUp] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [del, setDel] = useState(false);
  const ref = doc(db, 'cases', c.id);
  const save = async (patch: Record<string, unknown>) => {
    await updateDoc(ref, { ...patch, updatedAt: serverTimestamp() });
    setFlash(true); setTimeout(() => setFlash(false), 1200);
  };

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setErr('');
    try {
      for (const [i, f] of Array.from(files).entries()) await uploadCaseImage(c.id, f, (p) => setUp((i + p) / files.length));
    } catch { setErr(L(['No se pudo subir una imagen. Intenta de nuevo.', 'An image could not be uploaded. Try again.'])); }
    setUp(null);
  }
  const metrics = c.metrics ?? [];
  const setMetrics = (m: CaseMetric[]) => save({ metrics: m });
  const linkBrand = (id: string) => {
    const b = brands.find((x) => x.id === id);
    return save({ brandId: id || null, ...(b?.logoUrl && !c.logoUrl ? { logoUrl: b.logoUrl } : {}) });
  };

  return (
    <div className="col" style={{ gap: '1.5rem', maxWidth: '60rem' }}>
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link to="/admin/proposals">{L(['Propuestas', 'Proposals'])}</Link><Icon name="chevronRight" size={14} />
        <Link to="/admin/proposals/cases">{L(['Casos', 'Cases'])}</Link><Icon name="chevronRight" size={14} /><span className="cur">{c.name}</span>
      </nav>
      <div className="row between g12 wrap" style={{ alignItems: 'flex-end' }}>
        <div className="col g8"><h1 className="h1"><span className="w9">{c.name}</span></h1><CaseState c={c} /></div>
        <span className="t-sm" role="status" style={{ color: 'var(--success)', opacity: flash ? 1 : 0 }}>{L(['Guardado', 'Saved'])}</span>
      </div>

      <section className="card col g16" aria-label={L(['Publicación', 'Publishing'])}>
        <div className="row g24 wrap">
          <label className="row g8"><input type="checkbox" checked={c.status === 'ready'} onChange={(e) => save({ status: e.target.checked ? 'ready' : 'draft' })} />
            <span><b>{L(['Listo', 'Ready'])}</b> <span className="t-sm t-mute">{L(['ya lo revisaste', 'you reviewed it'])}</span></span></label>
          <label className="row g8"><input type="checkbox" checked={c.canShow} onChange={(e) => save({ canShow: e.target.checked })} />
            <span><b>{L(['Se puede mostrar', 'Can be shown'])}</b> <span className="t-sm t-mute">{L(['el cliente lo permite', 'the client allows it'])}</span></span></label>
        </div>
      </section>

      <section className="card col g16" aria-label={L(['Datos', 'Details'])}>
        <div className="grid gap-4 md:grid-cols-2">
          <Text label={L(['Cliente o marca', 'Client or brand'])} value={c.name} onSave={(v) => save({ name: v.trim() || c.name })} />
          <Text label={L(['Año o años', 'Year(s)'])} value={c.year} placeholder="2026" onSave={(v) => save({ year: v.trim() })} />
          <Pick label={L(['Sector', 'Sector'])} value={c.sector} options={SECTOR_KEYS.map((s) => [s, sectorName(s, lang)])} onSave={(v) => save({ sector: v })} />
          <Pick label={L(['Marca en Braindy (opcional)', 'Brand in Braindy (optional)'])} value={c.brandId ?? ''}
            options={[['', L(['Ninguna', 'None'])], ...brands.filter((b) => b.kind === 'brand').map((b) => [b.id, b.name] as [string, string])]} onSave={linkBrand} />
        </div>
        <div className="col g8"><p className="label" style={{ margin: 0 }}>{L(['También encaja en', 'Also fits'])}</p>
          <div className="sector-chips">{SECTOR_KEYS.filter((s) => s !== c.sector).map((s) => {
            const on = c.sectors?.includes(s) ?? false;
            return <button key={s} type="button" aria-pressed={on} onClick={() => save({ sectors: on ? (c.sectors ?? []).filter((x) => x !== s) : [...(c.sectors ?? []), s] as SectorKey[] })}>{sectorName(s, lang)}</button>;
          })}</div>
        </div>
      </section>

      <section className="card col g16" aria-label={L(['Lo que se logró', 'What was achieved'])}>
        <p className="label" style={{ margin: 0 }}>{L(['Lo que se logró', 'What was achieved'])}</p>
        <div className="grid gap-4 md:grid-cols-2">
          <Text label={L(['Titular · español', 'Headline · Spanish'])} value={c.title} placeholder={L(['De marca plana a la más pedida en DoorDash', 'From flat brand to the most ordered on DoorDash'])} onSave={(v) => save({ title: v.trim() })} />
          <Text label={L(['Titular · inglés', 'Headline · English'])} value={c.titleEn} onSave={(v) => save({ titleEn: v.trim() })} />
          <Text area label={L(['Qué hicimos · español', 'What we did · Spanish'])} value={c.summary} onSave={(v) => save({ summary: v.trim() })} />
          <Text area label={L(['Qué hicimos · inglés', 'What we did · English'])} value={c.summaryEn} onSave={(v) => save({ summaryEn: v.trim() })} />
          <Text label={L(['Lo realizado, en burbujas · español (separa con comas)', 'What we made, as bubbles · Spanish (comma separated)'])} value={c.done} placeholder={L(['Investigación de marca, Nuevo logo, 65 empaques', 'Brand research, New logo, 65 packs'])} onSave={(v) => save({ done: v.trim() })} />
          <Text label={L(['Lo realizado, en burbujas · inglés', 'What we made, as bubbles · English'])} value={c.doneEn} onSave={(v) => save({ doneEn: v.trim() })} />
        </div>
        <div className="col g8">
          <p className="label" style={{ margin: 0 }}>{L(['Cifras (hasta 4)', 'Figures (up to 4)'])}</p>
          {metrics.map((m, i) => (
            <div key={`${i}-${m.value}`} className="row g8 wrap" style={{ alignItems: 'flex-end' }}>
              <Text label={L(['Cifra', 'Figure'])} value={m.value} placeholder="6x" width="7rem" onSave={(v) => setMetrics(metrics.map((x, j) => (j === i ? { ...x, value: v.trim() } : x)))} />
              <Text label={L(['Qué mide · ES', 'What it measures · ES'])} value={m.label} placeholder="retorno en DoorDash" width="14rem" onSave={(v) => setMetrics(metrics.map((x, j) => (j === i ? { ...x, label: v.trim() } : x)))} />
              <Text label={L(['Qué mide · EN', 'What it measures · EN'])} value={m.labelEn} width="14rem" onSave={(v) => setMetrics(metrics.map((x, j) => (j === i ? { ...x, labelEn: v.trim() } : x)))} />
              <button type="button" className="btn btn-icon btn-ghost" aria-label={L(['Quitar cifra', 'Remove figure'])} onClick={() => setMetrics(metrics.filter((_, j) => j !== i))}><Icon name="trash" /></button>
            </div>
          ))}
          {metrics.length < 4 && <button type="button" className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setMetrics([...metrics, { value: '', label: '' }])}>+ {L(['Agregar cifra', 'Add figure'])}</button>}
          <p className="t-xs t-mute" style={{ margin: 0 }}>{L(['Solo cifras reales. Sin cifras, el caso muestra lo que se hizo.', 'Real figures only. Without figures, the case shows what was done.'])}</p>
        </div>
      </section>

      <section className="card col g16" aria-label={L(['Imágenes', 'Images'])}>
        <div className="row between g8 wrap"><p className="label" style={{ margin: 0 }}>{L(['Imágenes · la primera es la portada', 'Images · the first one is the cover'])}</p>
          <label className="btn btn-secondary btn-sm"><Icon name="upload" />{L(['Subir imágenes', 'Upload images'])}
            <input type="file" accept="image/*" multiple hidden onChange={(e) => { void upload(e.target.files); e.target.value = ''; }} /></label></div>
        {up != null && <p className="t-sm" role="status">{L(['Subiendo…', 'Uploading…'])} {Math.round(up * 100)} %</p>}
        {err && <p className="t-sm" role="alert" style={{ color: 'var(--danger)' }}>{err}</p>}
        <div className="case-thumbs">
          {(c.images ?? []).map((im: CaseImage, i) => (
            <figure key={im.url}>
              <img src={im.url} alt={im.alt ?? ''} />
              <button type="button" className="btn btn-icon btn-sm btn-secondary" aria-label={L(['Quitar imagen', 'Remove image'])} onClick={() => save({ images: arrayRemove(im) })}><Icon name="x" size={14} /></button>
              {i > 0 && <button type="button" className="btn btn-sm btn-secondary" style={{ top: 'auto', bottom: '.25rem', right: 'auto', left: '.25rem' }}
                onClick={() => save({ images: [im, ...(c.images ?? []).filter((x) => x.url !== im.url)] })}>{L(['Portada', 'Cover'])}</button>}
            </figure>
          ))}
          {!c.images?.length && <p className="t-sm t-mute" style={{ margin: 0 }}>{L(['Sin imágenes todavía. Sin portada, la propuesta muestra el logo.', 'No images yet. Without a cover, the proposal shows the logo.'])}</p>}
        </div>
        <Text label={L(['Logo (enlace)', 'Logo (link)'])} value={c.logoUrl ?? ''} onSave={(v) => save({ logoUrl: v.trim() || null })} />
        <Text label={L(['Dónde está el trabajo (Drive), solo para ti', 'Where the work lives (Drive), only for you'])} value={c.sourceUrl} onSave={(v) => save({ sourceUrl: v.trim() })} />
      </section>

      <button type="button" className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start', color: 'var(--danger)' }} onClick={() => setDel(true)}><Icon name="trash" />{L(['Borrar caso', 'Delete case'])}</button>
      {del && (
        <ConfirmDialog danger title={L([`¿Borrar «${c.name}»?`, `Delete «${c.name}»?`])} confirmLabel={L(['Borrar', 'Delete'])}
          onCancel={() => setDel(false)} onConfirm={async () => { await deleteDoc(ref); navigate('/admin/proposals/cases'); }}>
          {L(['Las propuestas ya enviadas dejan de mostrarlo.', 'Proposals already sent stop showing it.'])}
        </ConfirmDialog>
      )}
    </div>
  );
}

function Text({ label, value, onSave, area, placeholder, width }: { label: string; value?: string; onSave: (v: string) => void; area?: boolean; placeholder?: string; width?: string }) {
  const [v, setV] = useState(value ?? '');
  const id = `c-${label.replace(/\W+/g, '-')}-${Math.abs(hash(placeholder ?? ''))}`;
  const commit = () => { if (v !== (value ?? '')) onSave(v); };
  return (
    <div className="field" style={width ? { width } : undefined}>
      <label htmlFor={id}>{label}</label>
      {area ? <textarea id={id} className="input" style={{ height: '7rem', padding: '.75rem 1rem', resize: 'vertical' }} value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} onBlur={commit} />
        : <input id={id} className="input" value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} onBlur={commit} />}
    </div>
  );
}
const hash = (s: string) => [...s].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) | 0, 0);

function Pick({ label, value, options, onSave }: { label: string; value: string; options: Array<[string, string]>; onSave: (v: string) => void }) {
  const id = `p-${label.replace(/\W+/g, '-')}`;
  return (
    <div className="field"><label htmlFor={id}>{label}</label>
      <select id={id} className="input" value={value} onChange={(e) => onSave(e.target.value)}>{options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
    </div>
  );
}
