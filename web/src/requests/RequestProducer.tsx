import { useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { api } from '../lib/api';
import type { BrandRequest } from './types';

export function RequestProducer({ brandId, r }: { brandId: string; r: BrandRequest }) {
  const en = useI18n().lang === 'en';
  const expected = r.producer ?? 'claude';
  const [producer, setProducer] = useState<string>(expected);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const running = r.work?.state === 'running';
  const title = en ? 'Responsible for this request and edits' : 'Responsable del pedido y sus ajustes';

  async function save() {
    setSaving(true);
    setError('');
    try {
      await api(`/v1/admin/brands/${brandId}/requests/${r.id}/producer`, {
        method: 'POST', body: JSON.stringify({ expected, producer }),
      });
    } catch (e) {
      setError((e as { status?: number }).status === 409
        ? (en ? 'Assignment changed or work is in progress. Check before retrying.' : 'Cambió el responsable o hay trabajo en curso. Revisa antes de reintentar.')
        : (en ? 'Could not reassign. Try again.' : 'No se pudo reasignar. Inténtalo de nuevo.'));
    } finally { setSaving(false); }
  }

  return (
    <section className="card card-tight col g12" aria-label={title}>
      <label htmlFor="request-producer"><strong>{title}</strong></label>
      <div className="row g8 wrap">
        <select className="input" style={{ flex: '1 1 130px' }} id="request-producer" value={producer}
          disabled={saving || running} onChange={e => { setProducer(e.target.value); setError(''); }}>
          <option value="claude">Claude</option>
          <option value="chatgpt">ChatGPT</option>
        </select>
        <button type="button" className="btn btn-secondary" disabled={saving || running || expected === producer}
          onClick={() => void save()}>{saving ? '…' : en ? 'Reassign' : 'Reasignar'}</button>
      </div>
      <p className="t-sm t-mute" style={{ margin: 0 }} aria-live="polite">
        {running ? (en ? 'Wait for the current run to finish.' : 'Espera a que termine la ejecución actual.')
          : (en ? 'Currently assigned to ' : 'Asignado a ') + (expected === 'claude' ? 'Claude' : 'ChatGPT')}
      </p>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
