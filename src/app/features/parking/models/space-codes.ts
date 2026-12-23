/** Cuántos espacios se agregan como máximo de una vez. */
export const MAX_SPACES = 100;

/**
 * Los códigos que escribió la persona: uno, varios separados por coma o un
 * rango ("E-01 a E-20", que respeta los ceros). Sin repetidos. `null` si algún
 * rango no se entiende o son demasiados.
 */
export function parseSpaceCodes(text: string): readonly string[] | null {
  const out = new Set<string>();
  for (const raw of text.split(/[,\n;]/)) {
    const part = raw.trim().toUpperCase();
    if (!part) continue;
    const range = /^(.*?)(\d+)\s+AL?\s+(.*?)(\d+)$/.exec(part);
    if (!range) {
      if (part.length > 16) return null;
      out.add(part);
      continue;
    }
    const [, prefix, first, prefixEnd, last] = range;
    const from = Number(first);
    const to = Number(last);
    // "E-01 a 20" también vale.
    if ((prefixEnd && prefixEnd !== prefix) || to < from || to - from >= MAX_SPACES) return null;
    for (let n = from; n <= to; n++) out.add(prefix + String(n).padStart(first.length, '0'));
  }
  return out.size > MAX_SPACES ? null : [...out];
}
