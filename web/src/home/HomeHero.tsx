import { useI18n } from '../i18n/I18nProvider';
import type { ScopedRequest } from '../requests/useBrandsRequests';
import { Link } from 'react-router';
import { HowLink } from '../learn/tutorials';
import { HolidayHello } from '../season/HolidayHello';

/**
 * Home hero: one line (date + what needs you, or "anything is possible"), «Make a request» (opens the same «What do you need?» panel as Requests; contacting Nick lives in «More», 2026-12-06),
 * no ask box on Home (Nicolas 2026-12-06: it made it confusing; the chat lives in the Assistant). First on Home (Plan UX IN1, 2026-12-06): the studio
 * now sits under what needs the client, so on phones the piece to approve is on the first screen; «How it works» sits by the button.
 */
export function HomeHero({ brandName, needsYou }: { brandName: string; needsYou: ScopedRequest[] }) {
  const { t, lang } = useI18n();
  const today = new Date().toLocaleDateString(lang === 'es' ? 'es-CO' : 'en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <section className="col g16" aria-labelledby="h-home">
      <div className="row between g16 wrap" data-tour="home-needs">
        <div className="col g4 min-w-0">
          <HolidayHello />
          <p className="label">{today} · {brandName}</p>
          <h1 className="h2" id="h-home">
            {needsYou.length
              ? <><span className="w9">{t(needsYou.length === 1 ? 'home.needsOne' : 'home.needsN', { n: needsYou.length })}</span> {t('home.restMoving')}</>
              : <><span className="w9">{t('home.nothingNeeds')}</span> {t('home.possibleSub')}</>}
          </h1>
        </div>
        <span className="row g12 wrap" style={{ alignItems: 'center' }}>
          <HowLink />
          <Link to="/requests?new=1" className="btn btn-primary" data-tour="home-request">+ {t('hg.askCta')}</Link>
        </span>
      </div>
    </section>
  );
}
