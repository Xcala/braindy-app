import { useNavigate } from 'react-router';
import { useI18n } from '../i18n/I18nProvider';
import { Icon } from './Icon';
import type { StringKey } from '../i18n/strings';
import './cricket.css';

export type CricketTab = 'cal' | 'pauta' | 'apps' | 'agents' | 'research' | 'files' | 'report';

/**
 * Any tab with nothing in it yet (Plan UX #pedidos-vacio, carried to every tab on 2026-12-08): the cricket, «Aquí se oyen
 * grillos.», what this tab will hold, and three things to ask for that open a new request already written.
 */
export function CricketEmpty({ tab, note }: { tab: CricketTab; note?: string }) {
  const { t } = useI18n();
  const go = useNavigate();
  const ask = (text?: string) => go(text ? `/requests?new=1&text=${encodeURIComponent(text)}` : '/requests?new=1');
  const ideas = [0, 1, 2].map((i) => t(`ce.${tab}.${i}` as StringKey));
  return (
    <div className="card col g16 cricket">
      <div className="col g8 cricket-head">
        <span className="cricket-emoji" aria-hidden>🦗</span>
        <p className="h2" style={{ margin: 0 }}>{t('re.joke')}</p>
        <p className="t-mute" style={{ margin: 0, maxWidth: '34rem' }}>{note ?? t(`ce.${tab}.sub` as StringKey)}</p>
      </div>
      <div className="col g8 cricket-ideas">
        <p className="label" style={{ margin: 0 }}>{t('ce.pick')}</p>
        {/* One tidy list: same height rows, the last one «Pedir otra cosa» (it no longer sits under the phone's «+»). */}
        <div className="cricket-list">
          {ideas.map((x) => (
            <button key={x} type="button" className="cricket-item" onClick={() => ask(x)}><span>{x}</span><Icon name="chevronRight" size={16} /></button>
          ))}
          <button type="button" className="cricket-item is-other" onClick={() => ask()}><span className="row g8"><Icon name="plus" size={16} />{t('ce.other')}</span></button>
        </div>
      </div>
    </div>
  );
}
