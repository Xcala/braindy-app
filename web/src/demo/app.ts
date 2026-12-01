// Demo build only: no Firebase project is contacted.
export const initializeApp = (..._a: unknown[]) => ({ name: 'demo', options: {} });
export const getApp = initializeApp;
export const getApps = () => [];
