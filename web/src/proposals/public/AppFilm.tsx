import { useEffect, useState } from 'react';
import { SiteVideo } from './SiteVideo';

// «¿Qué puedo hacer con tu app?» (60 s, 2026-12-10): 16:9 on a computer, 9:16 on a phone. Stored in the app's bucket.
const B = 'https://firebasestorage.googleapis.com/v0/b/braindy-app-files/o/public%2Fproposals%2F';
const FILES = {
  es: {
    wide: ['app-60s-es-16x9.mp4?alt=media&token=75e35f70-f04a-444b-b0f6-19f1bf1985f0', 'app-60s-es-16x9.jpg?alt=media&token=2d4a4f54-2e12-4b4c-80ed-954a4026b87f'],
    tall: ['app-60s-es-9x16.mp4?alt=media&token=fa94ffa9-909e-4278-9a9b-32f16db4cd08', 'app-60s-es-9x16.jpg?alt=media&token=276af285-6dab-41ba-ba12-66b9081075e7'],
  },
  en: {
    wide: ['app-60s-en-16x9.mp4?alt=media&token=0e3b5c0c-56db-4eb6-b1c4-1ee16e45507b', 'app-60s-en-16x9.jpg?alt=media&token=d3e34c27-3f0c-404d-b065-5793f49c2aa9'],
    tall: ['app-60s-en-9x16.mp4?alt=media&token=dc2ae1bf-b88f-4069-b42c-688aefb1e398', 'app-60s-en-9x16.jpg?alt=media&token=ed788ee6-74a6-4afb-8142-ac620f80ae4a'],
  },
} as const;
const PHONE = '(max-width: 767px)';

export function AppFilm({ lang }: { lang: 'en' | 'es' }) {
  const s = (es: string, en: string) => (lang === 'es' ? es : en);
  const [tall, setTall] = useState(() => typeof window !== 'undefined' && window.matchMedia(PHONE).matches);
  useEffect(() => {
    const m = window.matchMedia(PHONE);
    const on = () => setTall(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  const [video, poster] = FILES[lang][tall ? 'tall' : 'wide'];
  return (
    <section className="col g24 px-5 py-16 sm:px-14" data-section="0" data-block="appfilm">
      <div className="col g12" style={{ maxWidth: '48rem' }}>
        <span className="sec-num">Braindy app</span>
        <h2 className="d-lg"><span className="w3">{s('¿Qué puedes hacer', 'What can you do')}</span> <span className="w9">{s('con tu app?', 'with your app?')}</span></h2>
      </div>
      <SiteVideo key={video} className={tall ? 'mt-film tall' : 'mt-film'} src={B + video} poster={B + poster}
        sound={s('Ver con sonido', 'Watch with sound')} label={s('Video de Braindy App', 'Braindy App video')} />
    </section>
  );
}
