import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { api } from '../lib/api';
import { useAuth } from '../auth/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';
import { AuthLayout } from '../components/AuthLayout';

/** Consent for the remote Braindy connector. The admin connects as NickMark (full connector); a client connects only to
 *  their brands that NickMark switched on (server: connector/clientAccess.ts), with the client tools. */
export function Connect() {
  const { t } = useI18n();
  const { profile } = useAuth();
  const [params] = useSearchParams();
  const req = params.get('req') ?? '';
  type Info = { clientName: string; redirectHost: string; mode?: 'admin' | 'client' | 'none'; brands?: Array<{ id: string; name: string }> };
  const [info, setInfo] = useState<Info | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'expired' | 'busy' | 'done'>('loading');

  useEffect(() => {
    if (!req) { setState('expired'); return; }
    api<Info>(`/v1/connector/requests/${encodeURIComponent(req)}`)
      .then((r) => { setInfo(r); setState('ready'); }).catch(() => setState('expired'));
  }, [req]);

  async function decide(decision: 'approve' | 'deny') {
    setState('busy');
    try {
      const { redirect } = await api<{ redirect: string }>(`/v1/connector/requests/${encodeURIComponent(req)}/${decision}`, { method: 'POST', body: '{}' });
      setState('done');
      window.location.assign(redirect);
    } catch { setState('expired'); }
  }

  // Older servers do not send mode: then only the admin can connect, as before.
  const mode = info?.mode ?? (profile?.role === 'admin' ? 'admin' : 'none');
  const client = mode === 'client';
  const names = (info?.brands ?? []).map((b) => b.name).join(', ');
  return (
    <AuthLayout>
      <div className="col g16" style={{ maxWidth: '26.25rem' }}>
        <img src="/brand/braindy-logo.svg" alt="Braindy" style={{ height: '1.75rem', width: 'auto', alignSelf: 'flex-start' }} />
        {state === 'loading' ? <div className="skel" style={{ height: '7.5rem' }} />
          : mode === 'none' && state === 'ready' ? <p className="t-mute">{t('connect.noBrand')}</p>
          : state === 'expired' ? <p className="t-mute">{t('connect.expired')}</p>
          : state === 'done' ? <p className="t-mute">{t('connect.done')}</p>
          : (
            <>
              <h1 className="h2">{t(client ? 'connect.cTitle' : 'connect.title', { client: info?.clientName ?? 'Claude', brands: names })}</h1>
              <p className="t-sm t-mute">{t(client ? 'connect.cSub' : 'connect.sub')}</p>
              <ul className="col g8 t-sm" style={{ paddingLeft: '1.125rem', listStyle: 'disc' }}>
                {client
                  ? <><li>{t('connect.cCan1')}</li><li>{t('connect.cCan2')}</li><li>{t('connect.cCan3')}</li></>
                  : <><li>{t('connect.can1')}</li><li>{t('connect.can2')}</li><li>{t('connect.can3')}</li></>}
              </ul>
              <p className="t-xs t-mute">{t(client ? 'connect.cNever' : 'connect.never')}</p>
              <p className="t-xs t-mute">{t('connect.returnTo', { host: info?.redirectHost ?? '' })}</p>
              <div className="row g12">
                <button type="button" className="btn btn-primary" disabled={state === 'busy'} onClick={() => decide('approve')}>{t('connect.allow')}</button>
                <button type="button" className="btn btn-secondary" disabled={state === 'busy'} onClick={() => decide('deny')}>{t('common.cancel')}</button>
              </div>
            </>
          )}
      </div>
    </AuthLayout>
  );
}
