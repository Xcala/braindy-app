import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';
import { iniciarTour, tourVisto, type Paso } from '../tour/engine.js';
import { CHAT_TOUR, guideClosed } from '../tour/guide';

/**
 * Three short steps point at «+» (attach), the mic and the clock (your chats). The first time: when the person taps the
 * empty chat's box (`ready`). Again whenever «?» Guía asks for it (`canReplay`: the chat is open).
 * The mic step is left out where the browser cannot dictate.
 */
export function useChatTour(ready: boolean, canReplay: boolean) {
  const { user } = useAuth();
  const { t } = useI18n();
  const [asked, setAsked] = useState(0);
  useEffect(() => {
    const on = () => setAsked((n) => n + 1);
    window.addEventListener(CHAT_TOUR, on);
    return () => window.removeEventListener(CHAT_TOUR, on);
  }, []);
  useEffect(() => {
    if (!user) return;
    const id = `help-chat-${user.uid}`;
    const replay = asked > 0 && canReplay;
    if (!replay && (!ready || tourVisto(id))) return;
    const timer = window.setTimeout(() => {
      if (document.querySelector('.tg-tour')) return;
      const steps: Paso[] = [
        { el: '[data-tour="help-attach"]', titulo: t('ct.t1'), texto: t('ct.x1') },
        { el: '[data-tour="help-mic"]', titulo: t('ct.t2'), texto: t('ct.x2') },
        { el: '[data-tour="help-hist"]', titulo: t('ct.t3'), texto: t('ct.x3') },
      ].filter((p) => document.querySelector(p.el));
      if (!steps.length) return;
      setAsked(0);
      let done = false;
      iniciarTour(id, steps, { confeti: false,
        colores: ['#8B5CF6', '#F5B301', '#06B6D4', '#2A7FFF'],
        alCompletar: () => { done = true; },
        alCerrar: () => window.setTimeout(() => { if (!done) guideClosed(); }, 0),
        textos: { saltar: t('tour.skip'), atras: t('tour.back'), siguiente: t('tour.next'), empezar: t('tour.next'), listo: t('tour.done'), empezarFin: t('tour.done'), de: t('tour.of') },
      });
    }, 900);
    return () => window.clearTimeout(timer);
  }, [ready, canReplay, asked, user, t]);
}
