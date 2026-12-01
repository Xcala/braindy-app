// Demo build only (main.tsx loads it before the app): every call to the Braindy server is answered by api.ts.
import { demoApi } from './api';

// The API base can be empty (built in GitHub): then calls go to /v1/… on the page's own address.
const API_URL = import.meta.env.VITE_API_URL || '';
const real = window.fetch.bind(window);
window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (API_URL && url.startsWith(API_URL)) return demoApi(url.slice(API_URL.length), init);
  const u = new URL(url, location.href);
  if (u.origin === location.origin && u.pathname.startsWith('/v1/')) return demoApi(u.pathname + u.search, init);
  return real(input, init);
};

// The demo has no landing or sign-in: it opens on the brand's home.
if (['/', '/login'].includes(location.pathname)) history.replaceState(null, '', '/home');

// Only the welcome tour greets a visitor: the «new: assistant» notes would stack on top of it.
try { for (const k of ['bd-assistant-intro', 'bd-help-intro']) localStorage.setItem(k, '1'); } catch { /* private mode */ }

// A small pill says what this is, in the visitor's language. It can be closed.
const es = !/^en/i.test(navigator.language);
const pill = document.createElement('div');
pill.setAttribute('role', 'note');
pill.className = 'demo-pill';
const css = document.createElement('style');
css.textContent = '.demo-pill{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:2147483000;display:flex;gap:10px;align-items:center;white-space:nowrap;'
  + 'padding:6px 6px 6px 14px;border-radius:999px;background:#0b1020;color:#fff;font:500 13px/1.3 "Red Hat Display",system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25)}'
  + '@media (max-width:767px){.demo-pill{bottom:auto;top:calc(env(safe-area-inset-top) + 64px);font-size:12px;gap:6px;padding-left:12px}.demo-pill .long{display:none}}';
document.head.appendChild(css);
pill.innerHTML = `<span><b>Demo</b> · ${es ? 'Marca inventada<span class="long">, Aurora Café</span>. Nada se guarda.' : 'Made-up brand<span class="long">, Aurora Café</span>. Nothing is saved.'}</span>`
  + `<a href="https://braindy.co" target="_blank" rel="noopener" style="color:#fff;background:#2A7FFF;border-radius:999px;padding:5px 12px;text-decoration:none;white-space:nowrap">${es ? 'Conoce Braindy' : 'Meet Braindy'}</a>`
  + `<button type="button" aria-label="${es ? 'Cerrar' : 'Close'}" style="all:unset;cursor:pointer;padding:2px 8px;opacity:.7">✕</button>`;
pill.querySelector('button')!.addEventListener('click', () => pill.remove());
const mount = () => document.body.appendChild(pill);
if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
