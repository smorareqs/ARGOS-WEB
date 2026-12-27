import { LANG } from '../../../core/i18n/i18n';

/**
 * Captura del panel en el idioma de quien visita. Todas son del mismo día
 * (sábado 26 de diciembre, 12:30), que también es el de las pantallas de la app:
 * si se vuelve a tomar una, hay que revisar que la historia siga cuadrando.
 */
export const shotUrl = (name: string): string => `images/producto/${name}${LANG === 'es' ? '' : '-' + LANG}.webp`;
