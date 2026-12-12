import { useEffect, useRef, useState, type ReactNode } from 'react';
import { publicApi } from '../api';
import { PUBLIC_COPY } from '../public/copy';
import { AcceptDialog } from '../public/AcceptDialog';
import { Signed } from '../public/Signed';
import { Braintrust, Days, FromAtoB, Hero, Options, Proof, Talk, type PublicProposal as Data } from '../public/Sections';
import type { OptionKey } from '../types';
import { HowWeWork, OfferSummary } from '../public/OfferSections';
import { DeckBar, sectionLabels, useDeck } from './DeckBar';
import { DayBraintrust, DayHero } from '../public/DaySections';
import { WorkReel } from '../public/WorkReel';
import { Credentials } from '../public/Credentials';
import { AppTour, StartSteps } from '../public/StartAndApp';
import { CasesSection, CustomSection, LevelsSection, type PublicCase } from '../public/BlockSections';
import { AnchorSection, AuditSection, CapabilitiesSection, ShotsSection, type Shot, GoalsSection, NickMarkSection, type Audit, type Goals } from '../public/MethodSections';
import { useReveal } from '../public/useReveal';
import { AppFilm } from '../public/AppFilm';
import './day.css';
import './blocks.css';
import { BOS, PHASES, PHASE_KEYS, pathOf, type Offer } from '../offer/catalog';
import { blocksOf, type BlockItem, type BlockKey, type ProposalView } from '../blocks/blocks';
import type { Levels } from '../blocks/levels';

export type Full = Data & { sessionId: string; cases?: PublicCase[]; sector?: string; blocks?: BlockItem[]; levels?: Levels; custom?: { title?: string; body?: string }; view?: ProposalView; audit?: Audit; goals?: Goals; shots?: Shot[] };

/** The proposal itself: a list of blocks in Nicolas's order, read as a page or as slides (with an index to jump).
 *  Used by the public link (token: accept, sign, pay, files) and by the admin's live preview (no token: nothing is sent). */
export function ProposalDeck({ data, token, preview = false }: { data: Full; token?: string; preview?: boolean }) {
  const [lang, setLang] = useState<'en' | 'es'>(data.lang === 'es' ? 'es' : 'en');
  const [accepting, setAccepting] = useState<{ option: string; label?: string } | null>(null);
  useEffect(() => { setLang(data.lang === 'es' ? 'es' : 'en'); }, [data.lang]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  // Sections are numbered in reading order (tracking reports the furthest one), whatever order the blocks have.
  useEffect(() => { document.querySelectorAll<HTMLElement>('[data-section]').forEach((el, i) => { el.dataset.section = String(i); }); });
  const deck = useDeck(true);
  useReveal(true);

  // How it opens: the proposal's choice (auto = slides on a computer, page on a phone), unless the link says ?slides=.
  // The admin preview always shows slides.
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current || new URLSearchParams(window.location.search).has('slides')) return;
    opened.current = true;
    const view = preview ? (new URLSearchParams(location.search).get('as') === 'phone' ? 'page' : 'slides') : data.view ?? (data.blocks ? 'auto' : 'page');
    const desk = window.innerWidth >= 1024 && window.matchMedia('(pointer: fine)').matches;
    if (view === 'slides' || ((view === 'auto' || view === 'experience') && desk)) setTimeout(() => deck.start(false), 50);
  }, [data, deck, preview]);
  // The editor drives the preview: {go: n} jumps to slide n; the preview reports where it is.
  useEffect(() => {
    if (!preview) return;
    const on = (e: MessageEvent) => { if (e.origin === location.origin && typeof e.data?.go === 'number') deck.go(e.data.go); };
    addEventListener('message', on);
    return () => removeEventListener('message', on);
  }, [preview, deck]);
  useEffect(() => { if (preview) parent.postMessage({ at: deck.at, labels: sectionLabels(lang) }, location.origin); });

  const c = PUBLIC_COPY[lang];
  const locale = lang === 'es' ? 'es-CO' : 'en-US';
  const dateLabel = new Date().toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  const validLabel = data.validUntil ? new Date(`${data.validUntil}T12:00:00`).toLocaleDateString(locale, { month: 'short', day: 'numeric', year: 'numeric' }) : undefined;
  const offer = (data.options as Record<string, unknown> | undefined)?.offer as Offer | undefined;
  const levels = data.levels;
  const offerLabel = offer ? [...PHASE_KEYS.filter((k) => k in offer.phases).map((k) => PHASES[k].name), ...(offer.bos ? [`BOS ${BOS[offer.bos].name}`] : [])].join(' + ') : undefined;
  const pickLevel = (n: 1 | 2 | 3) => !preview && setAccepting({ option: `level${n}`, label: `${lang === 'es' ? 'Nivel' : 'Level'} ${n} · ${levels?.items[n - 1]?.name ?? ''}` });
  const pick = () => preview ? undefined : (levels ? pickLevel(levels.recommended)
    : setAccepting({ option: offer ? pathOf(offer) : data.recommended ?? 'transform', label: offerLabel }));
  // «Aceptar» on the 3D tour (braindy.co/p/…) lands here with ?accept=1: open the signing once.
  const askedAccept = useRef(false);
  useEffect(() => {
    if (askedAccept.current || preview || data.acceptance || new URLSearchParams(location.search).get('accept') !== '1') return;
    askedAccept.current = true;
    pick();
  });
  const openFile = async (id: string) => { if (token) window.open(await publicApi.fileUrl(token, id), '_blank', 'noopener'); };
  const signed = data.acceptance && <Signed c={c} acceptance={data.acceptance} locale={locale} paid={new URLSearchParams(window.location.search).get('paid')}
    onPayAgain={() => token && publicApi.pay(token).then((r) => { if (r.payUrl) window.location.href = r.payUrl; }).catch(() => undefined)} />;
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
    appfilm: () => <AppFilm lang={lang} />,
    shots: () => <ShotsSection shots={data.shots} lang={lang} name={data.prospect.company || data.prospect.name || ''} />,
    audit: () => <AuditSection audit={data.audit} lang={lang} name={data.prospect.company || data.prospect.name || ''} />,
    goals: () => <GoalsSection goals={data.goals} lang={lang} />,
    anchor: () => <AnchorSection lang={lang} />,
    nickmark: () => <NickMarkSection lang={lang} />,
    capabilities: () => <CapabilitiesSection lang={lang} />,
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
            <Options c={c} p={data} onPick={(k: OptionKey) => !preview && setAccepting({ option: k })} />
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
      {accepting && token && (
        <AcceptDialog c={c} token={token} option={accepting.option} label={accepting.label} validLabel={validLabel}
          prospectName={data.prospect.company || data.prospect.name || ''} onClose={() => setAccepting(null)} />
      )}
    </div>
  );
}

const Slot = ({ children }: { children: ReactNode }) => <>{children}</>;
