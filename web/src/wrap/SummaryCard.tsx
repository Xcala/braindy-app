import { brainName } from '../components/BrainStack';
import { Count } from './parts';
import type { Summary } from './summary';

type L = { k: string; pieces: string; top: string; nums: string; asked: string; month: string; brain: string; word: string; save: string; sign: string; next: string; again: string };

/** The year in one screen, Spotify-style: what the share image shows, with a button to save it. */
export function SummaryCard({ s, l, num, logoUrl, onSave, onNext, onAgain }: { s: Summary; l: L; num: (n: number) => string; logoUrl: string | null; onSave: () => void; onNext: () => void; onAgain: () => void }) {
  const rows: Array<[string, string]> = s.requests ? [[l.asked, num(s.requests)]] : [];
  if (s.month) rows.push([l.month, s.month]);
  if (s.brain) rows.push([l.brain, brainName(s.brain)]);
  if (s.word) rows.push([l.word, `«${s.word}»`]);
  return (
    <div className="wr-sum">
      <div className="wr-sum-head">
        {logoUrl ? <img className="wr-sum-logo" src={logoUrl} alt="" /> : <span className="wr-k">{s.brand}</span>}
        <span className="wr-k">{l.k}</span>
      </div>
      {s.pieces > 0 && <div className="wr-sum-hero"><b className="wr-grad"><Count to={s.pieces} fmt={num} ms={1600} />+</b><span>{l.pieces}</span></div>}
      <div className="wr-sum-cols">
        {s.top.length > 0 && <div><em>{l.top}</em><ol>{s.top.map((c, i) => <li key={c}><i>{i + 1}</i>{c}</li>)}</ol></div>}
        <div><em>{l.nums}</em><dl>{rows.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></div>
      </div>
      {s.win && <p className="wr-sum-win"><b>{s.win.n}</b> {s.win.label}</p>}
      <div className="wr-sum-foot"><i className="wr-blogo" aria-hidden="true" /><span>{l.sign}</span></div>
      <div className="wr-actions">
        <button type="button" className="wr-btn" onClick={onSave}>{l.save}</button>
        <button type="button" className="wr-btn is-ghost" onClick={onNext}>{l.next}</button>
        <button type="button" className="wr-btn is-link" onClick={onAgain}>{l.again}</button>
      </div>
    </div>
  );
}
