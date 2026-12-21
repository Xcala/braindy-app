/** Greeting at the start of a message («Hola Nicolas,», «Buenos días.», «Hi Nick!»), up to two names after it. */
const GREETING = /^(?:hola|hi|hello|hey|buen[oa]s?(?:\s+(?:d[ií]as?|tardes|noches))?|saludos|qu[eé]\s+tal)(?:\s+\p{L}+){0,2}\s*(?:[,.!:;]+\s*|$)/iu;

/** A request title from a message: the first line that says something once the greeting is gone (audit HY, 30 nov). */
export function titleLine(text: string, max = 80) {
  const lines = text.split('\n').map((s) => s.trim()).filter(Boolean);
  for (const l of lines) {
    const s = l.replace(GREETING, '').trim();
    if (s) return (s[0].toUpperCase() + s.slice(1)).slice(0, max);
  }
  return (lines[0] ?? '').slice(0, max);
}
