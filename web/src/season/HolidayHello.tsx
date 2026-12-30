import { useI18n } from '../i18n/I18nProvider';
import { isHolidays, useFirstName } from './season';
import './season.css';

/** «Felices fiestas, Nicolas» above the title of Home and of Admin › Today, only in the season. */
export function HolidayHello() {
  const { t } = useI18n();
  const name = useFirstName();
  if (!isHolidays()) return null;
  return <p className="hello-xmas"><span aria-hidden="true">❄</span> {t('season.hello')}{name ? `, ${name}` : ''}</p>;
}
