import { isOne, tr } from '../../core/i18n/i18n';

/** "1 crítica", "3 críticas": número y palabra concordando (ux-ui.md §3.7). Traduce las dos palabras. */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${tr(isOne(n) ? one : many)}`;
}
