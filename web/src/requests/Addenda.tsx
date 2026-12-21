import { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../auth/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';
import { useToast } from '../components/Toaster';
import type { AttachedFile, RequestComment } from './types';
import { useDraft } from '../lib/useDraft';
import { AskAttachments } from './AskAttachments';
import { AttachedFiles } from './AttachedFiles';

/** Details added to a request after it was sent (Karol's wish): comments of kind "addendum", listed under the brief
 *  and beside Approve. A note can carry photos and any file. The worker reads them with the rest of the comments, and a
 *  note on a request whose work stopped (or was delivered) puts it back to work on brands with free action. */
export function AddendaList({ items, brandId, requestId }: { items: RequestComment[]; brandId?: string; requestId?: string }) {
  const { t, lang } = useI18n();
  if (!items.length) return null;
  return (
    <div className="col g8">
      <p className="scan-head" style={{ margin: 0 }}>{t('kw.addenda')}</p>
      <ul className="col g8" style={{ margin: 0, paddingLeft: '1.1rem' }}>
        {items.map((c) => (
          <li key={c.id} className="t-sm" style={{ whiteSpace: 'pre-line' }}>
            {c.text} <span className="t-xs t-mute">· {c.createdAt?.toDate().toLocaleDateString(lang === 'es' ? 'es-CO' : 'en-US', { day: 'numeric', month: 'short' })}</span>
            {brandId && <AttachedFiles brandId={brandId} files={c.files} requestId={requestId} commentId={c.id} owner={c.author} />}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AddendumForm({ brandId, requestId, missing }: { brandId: string; requestId: string;
  /** Why the work stopped (work.summary of a failed run): shown as what to send. */
  missing?: string }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
  const [text, setText] = useDraft(`addendum:${brandId}:${requestId}`);
  const [files, setFiles] = useState<AttachedFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  async function add() {
    const v = text.trim() || files.map((f) => `📎 ${f.name}`).join('\n');
    if (!v || !user) return;
    setBusy(true);
    try {
      await addDoc(collection(db, 'brands', brandId, 'requests', requestId, 'comments'), {
        author: user.uid, text: v.slice(0, 5000), kind: 'addendum', ...(files.length ? { files } : {}), createdAt: serverTimestamp(),
      });
      setText(''); setFiles([]);
      toast({ text: t(missing ? 'kw.addedResume' : 'kw.added'), tone: 'ok' });
    } finally { setBusy(false); }
  }
  return (
    <div className="col g8">
      {missing && (
        <div className="col g4" role="status" style={{ padding: '0.75rem 0.875rem', borderRadius: '0.75rem', background: '#FFF7E6', border: '1px solid #F5C77A' }}>
          <span className="t-sm w7">{t('kw.missingTitle')}</span>
          <span className="t-sm" style={{ whiteSpace: 'pre-line' }}>{missing}</span>
          <span className="t-xs t-mute">{t('kw.missingHint')}</span>
        </div>
      )}
      <label htmlFor="addendum" className="t-sm w7">{t(missing ? 'kw.addMissing' : 'kw.addTitle')}</label>
      <textarea id="addendum" className="input" rows={2} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('kw.addPh')} />
      <AskAttachments brandId={brandId} files={files} onChange={setFiles} onBusy={setUploading} />
      <button type="button" className="btn btn-secondary btn-sm self-start" disabled={busy || uploading || (!text.trim() && !files.length)} onClick={add}>{t('kw.addBtn')}</button>
    </div>
  );
}
