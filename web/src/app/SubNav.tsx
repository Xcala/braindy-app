import { useRef } from 'react';
import { Link, useLocation } from 'react-router';
import { useScrollFade } from '../components/useScrollFade';
import { useAuth } from '../auth/AuthProvider';
import { useBrands } from '../brands/BrandProvider';
import { useBrandLinks } from '../links/useBrandLinks';
import { useHasSocial } from '../calendar/useSocialPosts';
import { useHasPauta } from '../pauta/usePauta';
import { useLegacyAssets } from '../assets/useLegacyAssets';
import { useBrandDoc } from '../brands/useBrandDoc';
import { useI18n } from '../i18n/I18nProvider';
import { sectionOfPath, useMySections } from '../team/sections';
import { groupOfPath, pageMatch, type NavPage } from './navGroups';
import { byAccountOrder, settingsOn, settingsPages, usePlanTabs } from './planTabs';

/**
 * The tabs of a section, at the top of each of its pages (phones and desktop): My brand → Brand kit · Deliveries · Library ·
 * Sites and apps · Strategy; Results → Stats · Social calendar. A tab that groups several pages (Strategy) shows a second, smaller
 * switch. A page with nothing in it stays out for the client.
 */
export function SubNav() {
  const { pathname, search } = useLocation();
  const { t } = useI18n();
  const { can } = useMySections();
  const isAdmin = useAuth().profile?.role === 'admin';
  const filled = useFilled();
  const group = groupOfPath(pathname);
  const pages = (group?.pages ?? []).filter((p) => can(sectionOfPath(p.to)) && (isAdmin || pageMatch(pathname, p.to) || filled(p.to)));
  const here = pages.find((p) => pageMatch(pathname, p.to));
  const tabs = pages.filter((p, i) => !p.tab || pages.findIndex((q) => q.tab === p.tab) === i);
  const inTab = here?.tab ? pages.filter((p) => p.tab === here.tab) : [];
  // Mi plan's and Settings' own tabs join the row where /plan and /settings are: one bar, not two.
  const plan = usePlanTabs(tabs.some((p) => p.to === '/plan'));
  const flat = tabs.flatMap((p) => (p.to === '/plan' ? plan.pages : p.to === '/settings' ? settingsPages : [p]));
  const row = tabs.some((p) => p.to === '/plan') ? [...flat].sort(byAccountOrder) : flat;
  // Audit #38: up to four tabs share the width (nothing cut); longer rows scroll with a fade and keep the active tab in view.
  const rowRef = useRef<HTMLElement>(null);
  const subRef = useRef<HTMLElement>(null);
  useScrollFade(rowRef, `${pathname}${search}${row.length}`);
  useScrollFade(subRef, `${pathname}${search}${inTab.length}`);
  if (row.length < 2 && inTab.length < 2) return null;
  const on = (p: NavPage) => (p.to.startsWith('/plan') ? pathname === '/plan' && plan.isOn(p.to) : p.to.startsWith('/settings') ? pathname === '/settings' && settingsOn(p.to, search) : p.tab ? here?.tab === p.tab : here?.to === p.to);
  const label = (p: NavPage) => (!p.tab && p.short
    ? <span className="has-short"><span className="seg-full">{t(p.label)}</span><span className="seg-short" aria-hidden="true">{t(p.short)}</span></span>
    : <span>{t(p.tab ?? p.label)}</span>);
  return (
    <div className="col g8" style={{ marginBottom: '1.5rem' }}>
      {row.length > 1 && <nav ref={rowRef} className={`seg ${row.length <= 4 ? 'seg-fit' : 'seg-scroll'}`} aria-label={t(group!.label)}>
        {row.map((p) => <Link key={p.to} to={p.to} className={on(p) ? 'is-on' : ''} aria-current={on(p) ? 'page' : undefined} title={p.short ? t(p.label) : undefined}>{label(p)}</Link>)}
      </nav>}
      {inTab.length > 1 && <nav ref={subRef} className={`seg seg-sm ${inTab.length <= 4 ? 'seg-fit' : 'seg-scroll'}`} aria-label={t(here!.tab!)}>
        {inTab.map((p) => <Link key={p.to} to={p.to} className={here?.to === p.to ? 'is-on' : ''} aria-current={here?.to === p.to ? 'page' : undefined}>{label({ ...p, tab: undefined })}</Link>)}
      </nav>}
    </div>
  );
}

/** Whether a page has content: research needs studies or market maps, apps an app, the visual identity logos, colors, type
 *  or concept images, documents a pinned file, the calendar a social post. The rest always count. */
export function useFilled() {
  const brandId = useBrands().current?.id;
  const apps = useBrandLinks(brandId, 'apps');
  const research = useBrandLinks(brandId, 'research');
  const agents = useBrandLinks(brandId, 'agents');
  const legacy = useLegacyAssets(brandId);
  const social = useHasSocial(brandId);
  const pauta = useHasPauta(brandId);
  const maps = legacy.some((a) => a.type === 'marketmap');
  const id = (useBrandDoc(brandId, 'context/identity').data ?? {}) as Record<string, unknown[] | object | undefined>;
  const has = (k: string) => Array.isArray(id[k]) ? (id[k] as unknown[]).length > 0 : !!id[k];
  const visual = has('logos') || has('colors') || has('typography') || has('concept') || legacy.some((a) => a.type === 'logodeck');
  return (to: string) => (to === '/apps' ? apps.links.length > 0 : to === '/agents' ? agents.links.length > 0 : to === '/calendar' ? social : to === '/pauta' ? pauta : to === '/research' ? research.links.length > 0 || maps
    : to === '/brand/visual' ? visual : to === '/brand/docs' ? has('documents') : true);
}
