import { Link } from 'react-router';
import { useI18n } from '../i18n/I18nProvider';
import { fmt } from '../credits/useCredits';
import { useCatalog } from './useCatalog';

/** The catalog in the assistant (Nicolas 2026-12-06: «mucho más conciso»): one line of groups with their price «from»;
 *  a tap opens New request on that group. */
export function CatalogLine({ onOpen }: { onOpen?: () => void }) {
  const { t, lang } = useI18n();
  const cat = useCatalog();
  const from = (g: string) => Math.min(...cat.items.filter((i) => i.group === g).map((i) => i.credits));
  return (
    <section className="cd-cat" aria-labelledby="cd-cat-h">
      <h3 id="cd-cat-h" className="cd-h">{t('cat.title')}</h3>
      <div className="cd-cat-row">
        {cat.groups.map((g) => (
          <Link key={g.id} to={`/requests?new=1&cat=${g.id}`} className="cd-cat-chip" onClick={onOpen}>
            <b>{g.name[lang]}</b><span>✦ {fmt(from(g.id), lang)}+</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
