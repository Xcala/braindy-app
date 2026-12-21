import { useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { Icon } from '../components/Icon';
import { fmt, type Credits } from '../credits/useCredits';
import { useCatalog, type CatalogItem } from './useCatalog';
import './catalog.css';

/**
 * The catalog inside "New request" (Nicolas 2026-12-06): everything Braindy makes, grouped, each with its price in
 * credits and how many times the brand's balance covers it. Tapping an item opens the request already filled in.
 */
export function CatalogView({ credits, onPick, onBack, start = 'social', owned = new Set<string>() }: { credits?: Credits | null; onPick: (it: CatalogItem) => void; onBack: () => void; start?: string; owned?: Set<string> }) {
  const { t, lang } = useI18n();
  const cat = useCatalog();
  const [group, setGroup] = useState(start);
  const [showOwned, setShowOwned] = useState(false);
  const fits = (it: CatalogItem) => {
    if (!credits) return '';
    const k = Math.floor(credits.left / it.credits);
    return k < 1 ? t(it.group === 'agents' ? 'cat.shortTop' : 'cat.short') : k === 1 ? t('cat.fitsOne') : t('cat.fits', { n: fmt(k, lang) });
  };

  // What the brand already has goes last, folded (12-06): first what it is missing.
  const inGroup = cat.items.filter((it) => it.group === group);
  const mine = inGroup.filter((it) => owned.has(it.id));
  const item = (it: CatalogItem) => {
              const short = !!credits && credits.left < it.credits;
    return (
      <button key={it.id} type="button" className="cat-item" onClick={() => onPick(it)}>
        <span className="col min-w-0 grow">
          <span className="w7">{it.name[lang]}</span>
          {it.desc[lang] && <span className="t-xs t-mute">{it.desc[lang]}</span>}
        </span>
        <span className="col cat-price">
          <span className="w7">✦ {fmt(it.credits, lang)}</span>
          {credits && <span className={`t-xs${short ? ' cat-short' : ' t-mute'}`}>{fits(it)}</span>}
        </span>
      </button>
    );
  };

  return (
    <div className="col g16">
      <div className="row between g8">
        <h3 className="h3" style={{ margin: 0 }}>{t('cat.title')}</h3>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}><Icon name="arrowLeft" size={16} />{t('cat.back')}</button>
      </div>
      {(
        <>
          <div className="cat-groups" role="group" aria-label={t('cat.title')}>
            {cat.groups.map((g) => (
              <button key={g.id} type="button" className={`fx-chip${group === g.id ? ' is-on' : ''}`} aria-pressed={group === g.id} onClick={() => setGroup(g.id)}>{g.name[lang]}</button>
            ))}
          </div>
          <div className="col g8">
            {inGroup.filter((it) => !owned.has(it.id)).map(item)}
            {mine.length > 0 && (
              <button type="button" className="btn btn-ghost btn-sm self-start" aria-expanded={showOwned} onClick={() => setShowOwned((v) => !v)}>
                {t(showOwned ? 'cat.ownedHide' : 'cat.ownedShow', { n: mine.length })}<Icon name="chevronDown" size={16} className={showOwned ? 'rotate-180' : ''} />
              </button>
            )}
            {showOwned && mine.map(item)}
          </div>
          <p className="t-xs t-mute" style={{ margin: 0 }}>{t('cat.rounds', { n: cat.rounds })} {group === 'brand' || group === 'web' || group === 'app' || group === 'agents' ? t('cat.big') : ''}</p>
        </>
      )}
    </div>
  );
}

/** The big pieces a brand is offered first when it lacks them, in this order. */
const NEEDS = ['logo', 'brand-kit', 'brand-manual', 'site-5', 'social-setup', 'pwa-start', 'agent-whatsapp'];

/** The catalog's door at the top of "New request" (12-06, Nicolas: it was hidden): one button per group. */
export function CatalogDoor({ onOpen, onPick, owned }: { onOpen: (group: string) => void; onPick: (it: CatalogItem) => void; owned: Set<string> }) {
  const { t, lang } = useI18n();
  const cat = useCatalog();
  const left = (g: string) => cat.items.filter((i) => i.group === g && !owned.has(i.id));
  const from = (g: string) => Math.min(...left(g).map((i) => i.credits));
  // In the catalog's order (most asked first, 12-16); groups where the brand already has everything go last.
  const groups = [...cat.groups].sort((a, b) => Number(!left(a.id).length) - Number(!left(b.id).length));
  const missing = NEEDS.filter((id) => !owned.has(id)).slice(0, 3).map((id) => cat.items.find((i) => i.id === id)!).filter(Boolean);
  return (
    <section className="cat-door col g12" aria-labelledby="cat-door-h">
      <div className="row between g8" style={{ alignItems: 'flex-end' }}>
        <span className="col g4"><h3 id="cat-door-h" className="h3" style={{ margin: 0 }}>{t('cat.title')}</h3><span className="t-xs t-mute">{t('cat.doorSub')}</span></span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onOpen('social')}>{t('cat.seeAll')}<Icon name="chevronRight" size={16} /></button>
      </div>
      <div className="cat-door-grid">
        {groups.map((g) => (
          <button key={g.id} type="button" className="cat-door-btn" onClick={() => onOpen(g.id)}>
            <span className="w7">{g.name[lang]}</span>
            <span className="t-xs t-mute">{left(g.id).length ? t('cat.from', { n: fmt(from(g.id), lang) }) : t('cat.haveAll')}</span>
          </button>
        ))}
      </div>
      {missing.length > 0 && (
        <div className="col g8">
          <span className="t-xs w7">{t('cat.youNeed')}</span>
          {missing.map((it) => (
            <button key={it.id} type="button" className="cat-item" onClick={() => onPick(it)}>
              <span className="col min-w-0 grow"><span className="w7">{it.name[lang]}</span>{it.desc[lang] && <span className="t-xs t-mute">{it.desc[lang]}</span>}</span>
              <span className="w7 cat-price">✦ {fmt(it.credits, lang)}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
