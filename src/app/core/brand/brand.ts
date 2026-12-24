import { tr } from '../i18n/i18n';

/**
 * Marca de la empresa: los cuatro colores que guarda `/tenants/{id}/settings`
 * y trae `/auth/me` (fase01.md §3.7). Los demás tonos salen de ellos en
 * `argos-tokens.css` (`:root[data-brand]`).
 */
export interface BrandPalette {
  /** Títulos, texto fuerte e íconos. */
  readonly primary: string;
  /** Detalles: indicadores, foco y gráficos. */
  readonly accent: string;
  /** Botón principal y enlaces. */
  readonly action: string;
  /** Fondo de las pantallas. */
  readonly background: string;
}

export type BrandColor = keyof BrandPalette;

/** Los colores de ARGOS, los que se ven sin marca propia. */
export const ARGOS_PALETTE: BrandPalette = {
  primary: '#003841',
  accent: '#C5873C',
  action: '#B5582A',
  background: '#F4F1EA',
};

/** Mismos límites que `internal/core/branding` en el backend. */
const MIN_TEXT = 4.5;
const MAX_BACKGROUND = 1.35;

/** `#rrggbb` en mayúsculas, o null si no es un color completo. */
export function normalizeHex(value: string): string | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(value.trim());
  return m ? `#${m[1].toUpperCase()}` : null;
}

export function channels(hex: string): readonly [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

/** Contraste WCAG entre un color y el blanco (1 a 21). */
export function contrastWithWhite(hex: string): number {
  const [r, g, b] = channels(hex).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

/** Por qué no sirve ese color en ese lugar, o null si está bien. */
export function brandProblem(key: BrandColor, hex: string): string | null {
  const ratio = contrastWithWhite(hex);
  if ((key === 'primary' || key === 'action') && ratio < MIN_TEXT) return tr('Es muy claro para leerse sobre blanco.');
  if (key === 'background' && ratio > MAX_BACKGROUND) return tr('Es muy oscuro para llevar texto encima.');
  return null;
}

/** El tono más parecido que sí se lee: oscurece (o aclara el fondo) de a poco. */
export function fixBrandColor(key: BrandColor, hex: string): string {
  const toward = key === 'background' ? 255 : 0;
  let out = hex;
  for (let mix = 0.02; mix <= 1 && brandProblem(key, out); mix += 0.02) {
    out = `#${channels(hex)
      .map((v) => Math.round(v + (toward - v) * mix).toString(16).padStart(2, '0'))
      .join('')}`.toUpperCase();
  }
  return out;
}

export function samePalette(a: BrandPalette, b: BrandPalette): boolean {
  return (Object.keys(ARGOS_PALETTE) as BrandColor[]).every((k) => a[k].toUpperCase() === b[k].toUpperCase());
}
