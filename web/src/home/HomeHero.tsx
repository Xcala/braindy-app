import { useI18n } from '../i18n/I18nProvider';
import type { ScopedRequest } from '../requests/useBrandsRequests';
import { Link } from 'react-router';
import { HomeAsk } from './HomeAsk';
import { HomeStudio } from './HomeStudio';
import { HowLink } from '../learn/tutorials';

/**
 * Home hero: one line (date + what needs you, or "anything is possible"), «Make a request» (opens the same «What do you need?» panel as Requests; contacting Nick lives in «More», 2026-12-06),
 * and the ask box. The studio with him and his Brains comes first, above «How it works» (left Home 2026-11-24, back 2026-11-30 on top, at Nicolas' request).
 */
export function HomeHero({ brandName, needsYou, open }: { brandName: string; needsYou: ScopedRequest[]; open: ScopedRequest[] }) {
  const { t, lang } = useI18n();
  const today = new Date().toLocaleDateString(lang === 'es' ? 'es-CO' : 'en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <section className="col g16" aria-labelledby="h-home">
      <div data-tour="home-brains"><HomeStudio requests={open} /></div>
      <HowLink row />
      <div className="row between g16 wrap" data-tour="home-needs">
        <div className="col g4 min-w-0">
          <p className="label">{today} · {brandName}</p>
          <h1 className="h2" id="h-home">
            {needsYou.length
              ? <><span className="w9">{t(needsYou.length === 1 ? 'home.needsOne' : 'home.needsN', { n: needsYou.length })}</span> {t('home.restMoving')}</>
              : <><span className="w9">{t('home.nothingNeeds')}</span> {t('home.possibleSub')}</>}
          </h1>
        </div>
        <Link to="/requests?new=1" className="btn btn-primary" data-tour="home-request">+ {t('hg.askCta')}</Link>
      </div>
      <div data-tour="home-ask"><HomeAsk /></div>
    </section>
  );
}
