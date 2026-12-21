import { useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { readChoice, setChoice, trackingOn, type Choice } from './track';
import './consent.css';

/** The cookie notice: small, at the bottom-left, never over the bottom bar, the help button or the install bar. */
export function ConsentBanner() {
  const { lang } = useI18n();
  const [open, setOpen] = useState(() => trackingOn && readChoice() === null);
  if (!open) return null;
  const es = lang === 'es';
  const pick = (c: Choice) => { setChoice(c); setOpen(false); };
  return (
    <aside className="ck" role="region" aria-label={es ? 'Aviso de cookies' : 'Cookie notice'}>
      <p className="ck-t">
        {es ? 'Usamos cookies para medir qué funciona y mejorar Braindy. Las de medición y anuncios solo se activan si aceptas.'
          : 'We use cookies to measure what works and improve Braindy. Measurement and ad cookies only turn on if you accept.'}
      </p>
      <div className="ck-b">
        <button type="button" className="ck-btn ck-no" onClick={() => pick('necessary')}>{es ? 'Solo necesarias' : 'Necessary only'}</button>
        <button type="button" className="ck-btn ck-yes" onClick={() => pick('all')}>{es ? 'Aceptar' : 'Accept'}</button>
      </div>
    </aside>
  );
}
