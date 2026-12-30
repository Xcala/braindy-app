import { useAuth } from '../auth/AuthProvider';

/** The holidays in Braindy (Nicolas 2026-12-22): snow behind the app and a greeting, from December 1 to January 6. It leaves on its own. */
export const isHolidays = (d = new Date()) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);

/** First name for the greeting, or '' when there is none (or it is an email). */
export function useFirstName() {
  const { profile } = useAuth();
  const first = (profile?.name ?? '').trim().split(/\s+/)[0] ?? '';
  return first.includes('@') ? '' : first;
}
