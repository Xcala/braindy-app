import { apiResponse } from '../../lib/api';

/** Sends one message to the proposal chat and follows the answer live: text as it is written, and the step it is on. */
export async function streamProposalChat(id: string, text: string, files: string[], on: { text: (soFar: string) => void; step: (s: string) => void }) {
  const res = await apiResponse(`/v1/admin/proposals/${id}/chat/stream`, { method: 'POST', body: JSON.stringify({ text, files }) });
  if (!res.ok || !res.body) {
    const j = await res.json().catch(() => ({})) as { error?: string };
    throw new Error(j.error ?? `API ${res.status}`);
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = '', soFar = '', done: { status?: number; error?: string } | null = null;
  for (;;) {
    const { value, done: end } = await reader.read();
    if (end) break;
    buf += value;
    let cut: number;
    while ((cut = buf.indexOf('\n\n')) >= 0) {
      const chunk = buf.slice(0, cut); buf = buf.slice(cut + 2);
      const event = chunk.split('\n').find((l) => l.startsWith('event:'))?.slice(6).trim();
      const data = chunk.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('\n');
      if (!data) continue;
      if (event === 'delta') { soFar += JSON.parse(data) as string; on.text(soFar); }
      else if (event === 'reset') { soFar = ''; on.text(''); }
      else if (event === 'step') on.step(JSON.parse(data) as string);
      else if (event === 'done') done = JSON.parse(data);
    }
  }
  if (!done) throw new Error('stream');
  if (done.status && done.status >= 400) throw new Error(done.error ?? `API ${done.status}`);
}
