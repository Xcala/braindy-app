import type { ReactNode } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { LangToggle } from '../i18n/LangToggle';
import { LoginStudio } from './LoginStudio';
import { Snow } from '../season/Snow';

/** Split layout from the design: brand stage with the SF studio at work on the left (desktop only), content on the right. */
export function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-full bg-white p-0 lg:p-6">
      <section className="stage hidden min-w-0 flex-1 basis-0 flex-col justify-between gap-10 rounded-[1.25rem] px-14 pb-10 pt-12 lg:flex">
        <Snow tone="night" />
        <div className="col g32">
          <img src="/brand/braindy-logo-light.svg" alt="Braindy" className="h-[2.125rem] w-auto self-start" />
          <LoginStudio />
        </div>
        <div className="col g20" style={{ maxWidth: '31.25rem' }}>
          <p className="label">{t('login.kicker')}</p>
          <h1 className="d-xl" style={{ color: '#fff', fontSize: '3.5rem', lineHeight: '58px' }}>
            <span className="w9">{t('login.hero1')}</span> {t('login.hero2')}
          </h1>
          <p className="t-lg muted" style={{ maxWidth: '26.875rem' }}>{t('login.heroBody2')}</p>
        </div>
        <div className="col g16">
          <div className="rule-line" />
          <p className="kicker" style={{ fontSize: '1.125rem', lineHeight: '24px' }}>
            <b>{t('login.line1')}</b> {t('login.line2')}
          </p>
        </div>
      </section>
      <section className="flex min-w-0 flex-1 basis-0 flex-col px-4 py-4 sm:px-8 lg:pl-16">
        <div className="flex items-center justify-between lg:justify-end">
          <img src="/brand/braindy-logo.svg" alt="Braindy" className="h-7 w-auto lg:hidden" />
          <LangToggle />
        </div>
        <div className="flex flex-1 items-center justify-center py-10">{children}</div>
        <p className="t-xs t-mute text-center">app.braindy.co</p>
      </section>
    </div>
  );
}
