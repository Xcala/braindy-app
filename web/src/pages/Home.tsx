import { useTour } from '../tour/useTour';
import { homeSteps } from '../tour/steps';
import { Link } from 'react-router';
import { useBrands } from '../brands/BrandProvider';
import { useI18n } from '../i18n/I18nProvider';
import { useBrandsRequests } from '../requests/useBrandsRequests';
import { HomeHero } from '../home/HomeHero';
import { HomeStudio } from '../home/HomeStudio';
import { HomeDelivered } from '../home/HomeDelivered';
import { Launches } from '../studio/Launches';
import { HomeProduction } from '../home/HomeProduction';
import { HomeMeetingsRow, NextMeetingTop } from '../home/HomeMeetingsRow';
import { InsightsCard } from '../brains/BrainPanels';
import { LiveBanner } from '../home/HomeExtras';
import { LessonOfTheWeek } from '../criterio/LessonCards';
import { HomeThisMonth } from '../home/HomeThisMonth';
import { HomeBrainLoop } from '../brain/BrainLoop';
import { useLessons } from '../criterio/useCriterio';
import { GroupHome } from '../brands/GroupHome';
import { HomeTourOffer } from '../home/HomeTourOffer';
import { WrapOffer } from '../wrap/WrapOffer';

/**
 * Home, by hierarchy (Plan UX «Inicio», 2026-12-06): the day line with «Make a request», what was delivered and waits for
 * approval, the studio, the offers, the Brain, this month, what is in production on its 48-business-hour clock, launches,
 * meetings and, last, the lesson and insights.
 */
export function Home() {
  const { current, brands } = useBrands();
  const { t, lang } = useI18n();
  const scope = current ? [current.id, ...brands.filter((b) => b.groupId && (b.groupId === current.id || brands.find((p) => p.id === b.groupId)?.groupId === current.id)).map((b) => b.id)] : [];
  const all = useBrandsRequests(scope);
  // The tour offers the how-to videos too: the overview in this person's language, else the Learn shelf.
  const tutorials = useLessons().list.filter((l) => l.kind && l.status === 'published' && l.videos?.[lang]);
  const overview = tutorials.find((l) => l.kind === 'general');
  const videos = overview ? `/learn/${overview.id}` : tutorials.length ? '/learn' : undefined;
  // Offered by a card, never launched on arrival (2026-12-01); also from «?» Guía and Account.
  useTour('home', () => homeSteps(lang, videos), !!current, false);
  if (!current) return <p className="t-mute">{t('brand.none')}</p>;
  // A group's Home is its companies; requests, brand and files live inside each one (2026-11-20).
  if (current.kind === 'group') return <GroupHome group={current} />;

  const needsYou = all.filter((r) => r.status === 'to_approve');
  const inProd = all.filter((r) => r.status === 'in_production')
    .sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));

  return (
    <div className="col g40">
      {current.onboarding && current.onboarding.step !== 'live' && (
        <Link to="/onboarding" className="card row between g16 wrap" style={{ textDecoration: 'none', color: 'var(--ink)', background: 'var(--hielo)', border: 0 }}>
          <span className="col"><span className="w7">{t('ob.continue')}</span><span className="t-sm t-mute">{t('ob.continueSub', { step: t(`ob.a.step.${current.onboarding.step}`) })}</span></span>
          <span className="btn btn-primary btn-sm">{t('common.continue')}</span>
        </Link>
      )}
      {current.onboarding?.step === 'live' && <LiveBanner liveAt={current.onboarding.liveAt} />}
      <NextMeetingTop brandId={current.id} brandName={current.name} />
      {/* Plan UX IN1 (2026-12-06): what needs the client first (day line, «Make a request», the piece to approve), then the
          studio, then the offers (Wrap, tour), so on phones the piece is on the first screen. */}
      <HomeHero brandName={current.name} needsYou={needsYou} />
      <HomeDelivered items={needsYou} />
      <div data-tour="home-brains"><HomeStudio requests={all} /></div>
      <WrapOffer />
      <HomeTourOffer />
      {current.kind === 'brand' && <HomeBrainLoop brandId={current.id} fresh={!all.some((r) => r.status === 'approved' || r.status === 'published')} />}
      <HomeThisMonth brandId={current.id} requests={all} />
      <HomeProduction items={inProd} />
      {/* «Just launched» used to sit under the studio; it stays on Home on its own. */}
      <Launches />
      <div data-tour="home-meetings"><HomeMeetingsRow brandId={current.id} brandName={current.name} /></div>
      {/* Side by side only when both have something; alone, the lesson takes the width (IN5). */}
      <div className="grid items-start gap-4 lg:grid-cols-2 home-pair">
        <LessonOfTheWeek />
        <InsightsCard brandId={current.id} />
      </div>
    </div>
  );
}
