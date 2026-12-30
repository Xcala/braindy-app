import { useState } from 'react';
import { api } from '../../lib/api';
import { useI18n } from '../../i18n/I18nProvider';
import { useToast } from '../../components/Toaster';

/**
 * «Ayúdame a escribirlo» (Nicolas 2026-12-06): the AI drafts the request's title and description from the piece picked
 * and what the Brand Brain knows; with text already there it makes it clearer. Runs on the server (requestAssist.ts).
 * Undo puts back what the person had.
 */
export function AssistWrite({ brandId, piece, catalogId, answers, title, text, onDraft }: {
  brandId: string; piece: string; catalogId?: string; answers: string; title: string; text: string;
  onDraft: (d: { title: string; text: string }) => void;
}) {
  const { t, lang } = useI18n();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    const before = { title, text };
    try {
      const d = await api<{ title: string; text: string }>(`/v1/brands/${brandId}/requests/assist`, {
        method: 'POST', body: JSON.stringify({ lang, piece, catalogId, answers, title, text }),
      });
      if (!d.text) throw new Error('empty');
      onDraft({ title: title.trim() ? title : d.title, text: d.text });
      toast({ text: t('aw.done'), undo: () => onDraft(before) });
    } catch { toast({ text: t('aw.error') }); } finally { setBusy(false); }
  }
  return (
    <button type="button" className="btn btn-secondary btn-sm self-start" disabled={busy} onClick={go} aria-busy={busy}>
      <span aria-hidden="true" style={{ color: 'var(--azul)' }}>✦</span>
      {busy ? t('aw.busy') : text.trim() ? t('aw.improve') : t('aw.write')}
    </button>
  );
}
