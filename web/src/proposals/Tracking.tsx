import { useI18n } from '../i18n/I18nProvider';
import { Icon } from '../components/Icon';
import { fmtWhen } from './ActivityLine';
import { useEvents, useSends } from './useProposals';
import { SECTION_KEYS, type Proposal, type Send } from './types';
import { blocksOf, blockName } from './blocks/blocks';
import type { StringKey } from '../i18n/strings';

const minutes = (s: number) => (s < 60 ? `${s} s` : `${Math.round(s / 60)} min`);
const gap = (a?: Date, b?: Date) => {
  if (!a || !b) return '';
  const h = (b.getTime() - a.getTime()) / 3_600_000;
  return h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : h < 48 ? `${Math.round(h)} h` : `${Math.round(h / 24)} d`;
};

export function Tracking({ id, p }: { id: string; p?: Proposal }) {
  const { t, lang } = useI18n();
  const sends = useSends(id);
  return (
    <section className="card col g20" aria-labelledby="ptrack">
      <div className="row between"><h2 className="h3" id="ptrack">{t('proposals.tracking')}</h2><span className="t-sm t-mute">{t('proposals.perSend')}</span></div>
      {sends.length === 0 ? <p className="t-sm t-mute">{t('proposals.noSends')}</p> : sends.map((s) => <SendCard key={s.id} proposalId={id} send={s} names={p ? visibleNames(p, lang) : undefined} />)}
    </section>
  );
}

/** Section names in the order the page shows them (blocks that are off, or empty, are not on the page). */
function visibleNames(p: Proposal, lang: 'es' | 'en') {
  const offer = (p.options as Record<string, unknown> | undefined)?.offer;
  if (!p.levels && !offer) return undefined;
  return blocksOf(p.blocks, p.levels ? 'levels' : 'offer')
    .filter((b) => b.on && !(b.key === 'cases' && !p.caseIds?.length) && !(b.key === 'custom' && !p.custom?.title && !p.custom?.body)
      && !(b.key === 'diagnosis' && !p.fromA?.today && !p.toB?.target) && !(p.levels ? ['how', 'offer'] : ['levels']).includes(b.key))
    .map((b) => blockName(b.key, lang));
}

function SendCard({ proposalId, send, names }: { proposalId: string; send: Send; names?: string[] }) {
  const { t, lang } = useI18n();
  const events = useEvents(proposalId, send.id);
  const sentAt = send.createdAt?.toDate();
  const opens = events.filter((e) => e.type === 'open');
  const section = (n: number) => (names?.length ? names[Math.min(n, names.length - 1)] : t(`proposals.section.${SECTION_KEYS[Math.min(n, SECTION_KEYS.length - 1)]}` as StringKey));

  return (
    <div className="col g12" style={{ border: '1px solid var(--line)', borderRadius: '1.125rem', padding: '1.25rem' }}>
      <div className="row between g8 wrap">
        <span className="row g8"><Icon name={send.channel === 'link' ? 'link' : 'external'} /><span className="w7">{t(`proposals.sendTo.${send.channel}`, { to: send.to || '—' })}</span></span>
        <span className={`chip ${send.opens ? 'c-sent' : 'c-draft'}`}>{t('proposals.opens', { n: send.opens })}</span>
      </div>
      <div className="tl">
        <Item on icon="arrowLeft" title={t(`proposals.sentBy.${send.channel}`)} meta={fmtWhen(sentAt, lang)} />
        {opens.map((e, i) => (
          <Item key={e.id} ok icon="search"
            title={i === 0 ? t('proposals.openedAfter', { gap: gap(sentAt, e.at?.toDate()) }) : t('proposals.openedAgain')}
            meta={[fmtWhen(e.at?.toDate(), lang), e.seconds ? t('proposals.viewing', { time: minutes(e.seconds) }) : '', e.maxSection ? t('proposals.readTo', { section: section(e.maxSection) }) : '', e.device ? t(`proposals.device.${e.device}` as StringKey) : ''].filter(Boolean).join(' · ')} />
        ))}
        {events.filter((e) => e.type === 'accepted').map((e) => (
          <Item key={e.id} ok icon="check" title={t('proposals.acceptedBy', { name: e.name ?? '' })} meta={fmtWhen(e.at?.toDate(), lang)} />
        ))}
        {!opens.length && <Item icon="search" muted title={t('proposals.notOpened')} meta={t('proposals.followUp')} />}
      </div>
    </div>
  );
}

function Item({ title, meta, icon, on, ok, muted }: { title: string; meta?: string; icon: 'arrowLeft' | 'search' | 'check'; on?: boolean; ok?: boolean; muted?: boolean }) {
  return (
    <div className="tl-item">
      <span className={`tl-dot ${on ? 'on' : ok ? 'ok' : ''}`}><Icon name={icon} size={14} /></span>
      <div className="col g4"><span className="w7" style={muted ? { color: 'var(--graphite)' } : undefined}>{title}</span>{meta && <span className="t-sm t-mute">{meta}</span>}</div>
    </div>
  );
}
