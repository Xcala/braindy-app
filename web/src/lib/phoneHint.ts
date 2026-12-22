/**
 * The phone prefix and example for where the person is (from the browser's time zone, then its language region).
 * No location permission is asked: the time zone is enough to tell Colombia from the US or Spain.
 */
type Hint = { code: string; example: string };

const BY_COUNTRY: Record<string, Hint> = {
  CO: { code: '57', example: '+57 300 000 0000' },
  US: { code: '1', example: '+1 305 555 0123' },
  CA: { code: '1', example: '+1 416 555 0123' },
  MX: { code: '52', example: '+52 55 1234 5678' },
  PA: { code: '507', example: '+507 6000 0000' },
  CR: { code: '506', example: '+506 8000 0000' },
  EC: { code: '593', example: '+593 99 000 0000' },
  PE: { code: '51', example: '+51 900 000 000' },
  CL: { code: '56', example: '+56 9 0000 0000' },
  AR: { code: '54', example: '+54 9 11 0000 0000' },
  VE: { code: '58', example: '+58 412 000 0000' },
  BR: { code: '55', example: '+55 11 90000 0000' },
  DO: { code: '1', example: '+1 809 555 0123' },
  ES: { code: '34', example: '+34 600 000 000' },
  GB: { code: '44', example: '+44 7700 900000' },
};

const BY_ZONE: Record<string, string> = {
  'America/Bogota': 'CO', 'America/Mexico_City': 'MX', 'America/Monterrey': 'MX', 'America/Cancun': 'MX', 'America/Tijuana': 'MX',
  'America/Panama': 'PA', 'America/Costa_Rica': 'CR', 'America/Guayaquil': 'EC', 'America/Lima': 'PE', 'America/Santiago': 'CL',
  'America/Caracas': 'VE', 'America/Sao_Paulo': 'BR', 'America/Santo_Domingo': 'DO', 'America/Toronto': 'CA', 'America/Vancouver': 'CA',
  'America/Edmonton': 'CA', 'America/Winnipeg': 'CA', 'America/Halifax': 'CA', 'Europe/Madrid': 'ES', 'Europe/London': 'GB', 'Pacific/Honolulu': 'US',
};

function country(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
    if (BY_ZONE[tz]) return BY_ZONE[tz];
    if (tz.startsWith('America/Argentina') || tz === 'America/Buenos_Aires') return 'AR';
    // The other America/* zones the US uses (New_York, Chicago, Denver, Los_Angeles, Phoenix, Detroit, Indiana/*, …).
    if (/^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Indiana|Kentucky|North_Dakota|Juneau|Adak|Menominee|Nome|Sitka|Yakutat|Metlakatla)/.test(tz)) return 'US';
  } catch { /* old browsers */ }
  const region = (navigator.language.split('-')[1] ?? '').toUpperCase();
  return BY_COUNTRY[region] ? region : 'CO';
}

let cached: Hint | null = null;
export function phoneHint(): Hint {
  return (cached ??= BY_COUNTRY[country()]);
}

/** On focus of an empty phone field, start it with «+code » so a local number is not saved without its country. */
export function withPrefix(value: string): string {
  return value.trim() ? value : `+${phoneHint().code} `;
}
