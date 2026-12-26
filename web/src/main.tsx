import './styles/order';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { AuthProvider } from './auth/AuthProvider';
import { I18nProvider } from './i18n/I18nProvider';
import { router } from './app/router';
import { installErrorReporting } from './lib/reportError';
import { installExternalLinks } from './lib/externalLinks';
import { applyTheme, readTheme } from './theme/useTheme';
import { installPwa } from './pwa/pwa';
import { PwaBar } from './pwa/PwaBar';
import { installTracking } from './consent/track';
import { ConsentBanner } from './consent/ConsentBanner';
import './tour/tour.css';
import './index.css';
// Demo build only: answer the server from the made-up brand (src/demo). Dropped from the real build.
if (import.meta.env.VITE_DEMO === '1') await import('./demo/install');

installErrorReporting();
installExternalLinks();
installPwa();
installTracking();
applyTheme(readTheme());
// "System" follows the device even when the account page is not open.
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (readTheme() === 'system') applyTheme('system'); });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <AuthProvider>
        <PwaBar />
        <ConsentBanner />
        <RouterProvider router={router} />
      </AuthProvider>
    </I18nProvider>
  </StrictMode>,
);
