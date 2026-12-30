import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../lib/api';
import { useI18n } from '../../i18n/I18nProvider';

type Job = { brandId: string; requestId: string };
type Offer = Job & { title: string; category: string; reason: string; dueDate?: string; cards?: Record<string, { text?: string; links?: string[] }> };
type Queue = { offers: Offer[]; running: number } | (Job & { reserved?: boolean; claimed?: boolean; expired?: boolean });
const detail = (r: Job) => `/requests/${encodeURIComponent(r.requestId)}?brand=${encodeURIComponent(r.brandId)}`;

export function SharedQueue() {
  const en = useI18n().lang === 'en';
  const [data, setData] = useState<Queue>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function refresh(job?: Offer) {
    if (busy) return;
    if (job && !window.confirm((en ? 'Reserve for ChatGPT? ' : '¿Reservar para ChatGPT? ') + job.title)) return;
    setBusy(true);
    setFailed(false);
    try {
      setData(await api<Queue>('/v1/admin/shared-queue', {
        method: 'POST', body: JSON.stringify(job ? { action: 'claim', brandId: job.brandId, requestId: job.requestId } : { action: 'list' }),
      }));
    } catch { setFailed(true); setData(undefined); } finally { setBusy(false); }
  }
  const title = en ? 'Shared queue' : 'Cola compartida';
  return (
    <section className="card card-tight col g12" aria-label={title}>
      <div className="row between wrap g8">
        <strong>{title} · Claude + ChatGPT</strong>
        <button className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void refresh()}>
          {busy ? '…' : en ? 'Check queue' : 'Consultar cola'}
        </button>
      </div>
      {failed && <p role="alert">{en ? 'Could not confirm. Check the queue again.' : 'No se pudo confirmar. Vuelve a consultar la cola.'}</p>}
      {data && ('offers' in data ? <>
        <p className="t-sm t-mute" role="status">{en ? 'Claude running' : 'Claude en curso'} · {data.running} · {en ? 'Eligible for ChatGPT' : 'Disponibles para ChatGPT'} · {data.offers.length}</p>
        {data.offers.map(job => (
          <article className="col g8" key={detail(job)}>
            <Link to={detail(job)}>{job.brandId} · {job.title}</Link>
            <span className="t-sm t-mute">{job.dueDate || ''} {job.reason === 'waiting' ? (en ? 'Waiting 15+ min' : 'Espera de 15 min o más') : job.reason === 'brand_busy' ? (en ? 'Same brand busy' : 'Marca ocupada') : (en ? 'Two jobs running' : 'Dos trabajos en curso')}</span>
            <details><summary>{en ? 'Brief' : 'Ver pedido'}</summary>
              {Object.entries(job.cards ?? {}).map(([k, v]) => <p key={k} style={{ overflowWrap: 'anywhere' }}>{v.text} {v.links?.join(' ')}</p>)}
            </details>
            <div><button className="btn btn-primary btn-sm" disabled={busy} onClick={() => void refresh(job)}>{en ? 'Reserve for ChatGPT' : 'Reservar para ChatGPT'}</button></div>
          </article>
        ))}
      </> : <div role="status">
        {data.claimed ? (en ? 'Reserved now' : 'Reserva confirmada') : (en ? 'Already reserved' : 'Ya reservado')}
        {' · '}<Link to={detail(data)}>ChatGPT · {data.brandId} · {data.requestId}</Link>
        {data.expired && <p>{en ? 'Check progress before reassigning.' : 'Revisa los avances antes de reasignar.'}</p>}
      </div>)}
    </section>
  );
}
