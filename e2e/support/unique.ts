let n = 0;

/** Sufijo irrepetible: cada prueba crea lo suyo y lo encuentra por su nombre. */
export function unique(prefix: string): string {
  return `${prefix} ${token()}`;
}

/** Trozo irrepetible en minúsculas y números, para códigos, correos y slugs. */
export function token(): string {
  return `${Date.now().toString(36).slice(-5)}${process.pid.toString(36).slice(-3)}${(n++).toString(36)}`;
}

/** Fecha local (Guatemala) a `days` de hoy, como AAAA-MM-DD. */
export function dayFromToday(days: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala' }).format(Date.now() + days * 86_400_000);
}
