import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useParams } from 'react-router';
import { publicApi } from '../proposals/api';
import { PUBLIC_COPY } from '../proposals/public/copy';
import { usePublicTracking } from '../proposals/public/usePublicTracking';
import { AcceptDialog } from '../proposals/public/AcceptDialog';
import { Signed } from '../proposals/public/Signed';
import { Braintrust, Days, FromAtoB, Hero, Options, Proof, Talk, type PublicProposal as Data } from '../proposals/public/Sections';
import type { OptionKey } from '../proposals/types';
import { HowWeWork, OfferSummary } from '../proposals/public/OfferSections';
import { DeckBar, useDeck } from '../proposals/public/DeckBar';
import { DayBraintrust, DayHero } from '../proposals/public/DaySections';
import { WorkReel } from '../proposals/public/WorkReel';
import { Credentials } from '../proposals/public/Credentials';
import { AppTour, StartSteps } from '../proposals/public/StartAndApp';
import { CasesSection, CustomSection, LevelsSection, type PublicCase } from '../proposals/public/BlockSections';
import { useReveal } from '../proposals/public/useReveal';
import '../proposals/public/day.css';
import '../proposals/public/blocks.css';
import { BOS, PHASES, PHASE_KEYS, pathOf, type Offer } from '../proposals/offer/catalog';
import { blocksOf, type BlockItem, type BlockKey, type ProposalView } from '../proposals/blocks/blocks';
import type { Levels } from '../proposals/blocks/levels';

type Full = Data & { sessionId: string; cases?: PublicCase[]; sector?: string; blocks?: BlockItem[]; levels?: Levels; custom?: { title?: string; body?: string }; view?: ProposalView };

/** The page a prospect opens from a tracked link. No login; every open and reading time is recorded.
 *  New proposals are a list of blocks in Nicolas's order; it reads as a page or as slides (with an index to jump). */
export function PublicProposal() {
  const { token = '' } = useParams();
  const [data, setData] = useState<Full | null>(null);
  const [failed, setFailed] = useState(false);
  const [lang, setLang] = useState<'en' | 'es'>('en');
  const [accepting, setAccepting] = useState<{ option: string; label?: string } | null>(null);

  // One load per token: each load counts as an open, so never fetch twice (React dev re-runs effects).
  const loaded = useRef<string | null>(null);
  useEffect(() => {
    if (loaded.current === token) return;
    loaded.current = token;
    publicApi.load(token).then((d) => { setData(d); setLang(d.lang === 'es' ? 'es' : 'en'); }).catch(() => setFailed(true));
  }, [token]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  // Sections are numbered in reading order (tracking reports the furthest one), whatever order the blocks have.
  useEffect(() => { document.querySelectorAll<HTMLElement>('[data-section]').forEach((el, i) => { el.dataset.section = String(i); }); });
  usePublicTracking(token, data?.sessionId);
  const deck = useDeck(!!data);
  useReveal(!!data);

  // How it opens: the proposal's choice (auto = slides on a computer, page on a phone), unless the link says ?slides=.
  const opened = useRef(false);
  useEffect(() => {
    if (!data || opened.current || new URLSearchParams(window.location.search).has('slides')) return;
    opened.current = true;
    const view = data.view ?? (data.blocks ? 'auto' : 'page');
    const desk = window.innerWidth >= 1024 && window.matchMedia('(pointer: fine)').matches;
    if (view === 'slides' || (view === 'auto' && desk)) setTimeout(() => deck.start(false), 50);
  }, [data, deck]);

  const c = PUBLIC_COPY[lang];
  if (failed) return <div className="flex min-h-full items-center justify-center p-6"><p className="t-lg t-mute">{c.notFound}</p></div>;
  if (!data) return <div className="flex min-h-full items-center justify-center" aria-busy="true"><img src="/brand/braindy-logo.svg" alt="Braindy" className="h-8 opacity-60" /></div>;

  const locale = lang === 'es' ? 'es-CO' : 'en-US';
  const dateLabel = new Date().toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  const validLabel = data.validUntil ? new Date(`${data.validUntil}T12:00:00`).toLocaleDateString(locale, { month: 'short', day: 'numeric', year: 'numeric' }) : undefined;
  const offer = (data.options as Record<string, unknown> | undefined)?.offer as Offer | undefined;
  const levels = data.levels;
  const offerLabel = offer ? [...PHASE_KEYS.filter((k) => k in offer.phases).map((k) => PHASES[k].name), ...(offer.bos ? [`BOS ${BOS[offer.bos].name}`] : [])].join(' + ') : undefined;
  const pickLevel = (n: 1 | 2 | 3) => setAccepting({ option: `level${n}`, label: `${lang === 'es' ? 'Nivel' : 'Level'} ${n} · ${levels?.items[n - 1]?.name ?? ''}` });
  const pick = () => (levels ? pickLevel(levels.recommended)
    : setAccepting({ option: offer ? pathOf(offer) : data.recommended ?? 'transform', label: offerLabel }));
  const openFile = async (id: string) => window.open(await publicApi.fileUrl(token, id), '_blank', 'noopener');
  const signed = data.acceptance && <Signed c={c} acceptance={data.acceptance} locale={locale} paid={new URLSearchParams(window.location.search).get('paid')}
    onPayAgain={() => publicApi.pay(token).then((r) => { if (r.payUrl) window.location.href = r.payUrl; }).catch(() => undefined)} />;
  const talk = <Talk c={c} files={data.files} onFile={openFile} onAccept={pick} logos={data.clientLogos} />;

  // Blocks: new proposals (levels) and phase offers. Older three-path proposals keep their fixed page below.
  const day = !!(levels || offer);
  const render: Record<BlockKey, () => ReactNode> = {
    cover: () => <DayHero c={c} p={data} dateLabel={dateLabel} validLabel={validLabel} lang={lang} onLang={setLang} />,
    cases: () => <CasesSection cases={data.cases ?? []} lang={lang} sector={data.sector} />,
    credentials: () => <Credentials lang={lang} />,
    reel: () => <WorkReel c={c} lang={lang} />,
    diagnosis: () => <FromAtoB c={c} p={data} />,
    team: () => <DayBraintrust c={c} />,
    how: () => (offer ? <HowWeWork lang={lang} offer={offer} /> : null),
    offer: () => (offer ? <OfferSummary lang={lang} offer={offer} cur={data.currency ?? 'cop'} accepted={!!data.acceptance} onAccept={pick} /> : null),
    levels: () => (levels ? <LevelsSection levels={levels} lang={lang} accepted={!!data.acceptance} onPick={pickLevel} /> : null),
    custom: () => <CustomSection custom={data.custom} />,
    start: () => <StartSteps c={c} />,
    app: () => <AppTour lang={lang} />,
    talk: () => <>{signed}{talk}</>,
  };
  const blocks = day ? blocksOf(data.blocks, levels ? 'levels' : 'offer').filter((b) => b.on) : [];

  return (
    <div className={day ? 'pp-day' : undefined} style={day ? undefined : { background: '#fff' }}>
      <div className="mx-auto max-w-[90rem]">
        {day ? blocks.map((b) => <Slot key={b.key}>{render[b.key]()}</Slot>) : (
          <>
            <Hero c={c} p={data} dateLabel={dateLabel} validLabel={validLabel} lang={lang} onLang={setLang} />
            <Proof c={c} />
            <FromAtoB c={c} p={data} />
            <Braintrust c={c} />
            <Days c={c} />
            <Options c={c} p={data} onPick={(k: OptionKey) => setAccepting({ option: k })} />
            {signed}
            {talk}
          </>
        )}
        <footer className="row between g16 wrap px-5 py-10 sm:px-14" style={{ borderTop: '1px solid var(--line)' }}>
          <img src="/brand/braindy-logo.svg" alt="Braindy" style={{ height: '1.75rem' }} />
          <p className="t-sm t-mute">{c.footer}</p>
        </footer>
      </div>
      <DeckBar deck={deck} lang={lang} />
      {accepting && (
        <AcceptDialog c={c} token={token} option={accepting.option} label={accepting.label} validLabel={validLabel}
          prospectName={data.prospect.company || data.prospect.name || ''} onClose={() => setAccepting(null)} />
      )}
    </div>
  );
}

const Slot = ({ children }: { children: ReactNode }) => <>{children}</>;
