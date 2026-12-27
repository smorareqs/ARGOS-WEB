/**
 * Idioma del panel. La clave de cada texto es la frase en español tal como se
 * escribe en el código: `tr('Guardar')`. Si al diccionario le falta una, se ve
 * en español, nunca un hueco. `npm run i18n` revisa que no falte ninguna.
 *
 * El idioma se decide una sola vez, al abrir la página, para que las constantes
 * con textos también salgan traducidas; cambiarlo recarga (la pantalla abierta
 * vive en la URL). El diccionario va en su propio archivo y solo lo descarga
 * quien lo usa.
 */
export type Lang = 'es' | 'en' | 'fr';

/** `flag`: el país donde lo habla quien usa ARGOS, no el de origen del idioma. */
export const LANGS: readonly { readonly code: Lang; readonly label: string; readonly flag: 'gt' | 'us' | 'ca' }[] = [
  { code: 'es', label: 'Español', flag: 'gt' },
  { code: 'en', label: 'English', flag: 'us' },
  { code: 'fr', label: 'Français', flag: 'ca' },
];

const KEY = 'argos.lang';
/** Elegido aquí y aún no guardado en la cuenta (p. ej. en el acceso). */
const PENDING = 'argos.lang.pending';

export const isLang = (v: unknown): v is Lang => LANGS.some((l) => l.code === v);

export const LANG: Lang = read();
if (typeof document !== 'undefined') document.documentElement.lang = LANG;
/** Fechas y cifras. En inglés, el británico: 24 horas y el día antes del mes, como en el resto del panel. */
export const LOCALE = { es: 'es-GT', en: 'en-GB', fr: 'fr-FR' }[LANG];
/** Inicial de cada día, de domingo a sábado. */
export const DAY_LETTERS = LANG === 'en' ? 'SMTWTFS' : 'DLMMJVS';

const dictionary: Readonly<Record<string, string>> = await load().catch(() => ({}));

function load(): Promise<Readonly<Record<string, string>>> {
  if (LANG === 'en') return import('./en').then((m) => m.EN);
  if (LANG === 'fr') return import('./fr').then((m) => m.FR);
  return Promise.resolve({});
}

/**
 * Traduce una frase y llena sus huecos: `tr('Revocaste «{0}».', nombre)`.
 * Cuando una misma palabra se dice distinto según el caso, se aclara con `##`:
 * `tr('Entrada##turno')`. Lo que va después del `##` no se muestra.
 */
export function tr(text: string, ...values: readonly unknown[]): string {
  let out = dictionary[text];
  if (out === undefined) {
    // Un trozo puede llevar espacio a los lados: la clave va sin ellos.
    const key = text.trim();
    const hint = key.indexOf('##');
    const found = dictionary[key] ?? (hint < 0 ? key : key.slice(0, hint));
    out = found === text ? text : text.replace(key, () => found);
  }
  return values.length ? fill(out, values) : out;
}

/** En francés, «de» pierde la e ante vocal: «de Ana» se escribe «d'Ana». */
export const elides = (next: string): boolean => LANG === 'fr' && /^[aeiouhàâéèêëîïôùûœ]/i.test(next);

function fill(text: string, values: readonly unknown[]): string {
  return text.replace(/(\b[dD]e )?\{(\d)\}(\.?)/g, (_, de: string | undefined, i: string, dot: string) => {
    const v = String(values[Number(i)] ?? '');
    // Un valor que ya trae su punto ("28 déc.") no lleva otro al cerrar la frase.
    const end = v.endsWith('.') ? '' : dot;
    return (de && elides(v) ? `${de[0]}'` : (de ?? '')) + v + end;
  });
}

/** Si la cuenta va en singular: "1 día"; en francés también "0 jour". */
export const isOne = (n: number): boolean => n === 1 || (LANG === 'fr' && n >= 0 && n < 2);

/** Cambia el idioma y recarga. `saved`: ya quedó guardado en la cuenta. */
export function useLang(lang: Lang, saved: boolean): void {
  try {
    localStorage.setItem(KEY, lang);
    if (saved) localStorage.removeItem(PENDING);
    else localStorage.setItem(PENDING, '1');
  } catch {
    return;
  }
  location.reload();
}

/** Idioma elegido antes de entrar, que falta guardar en la cuenta. */
export function pendingLang(): Lang | null {
  try {
    return localStorage.getItem(PENDING) ? LANG : null;
  } catch {
    return null;
  }
}

export function clearPendingLang(): void {
  try {
    localStorage.removeItem(PENDING);
  } catch {
    /* sin almacenamiento no hay nada pendiente */
  }
}

function read(): Lang {
  try {
    const v = localStorage.getItem(KEY);
    return isLang(v) ? v : 'es';
  } catch {
    return 'es';
  }
}
