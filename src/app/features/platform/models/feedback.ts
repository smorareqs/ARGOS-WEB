import { ActivityEntry } from '../../../core/activity/activity-recorder';
import { InkToolName } from '../../../shared/atoms/ink-tool/ink-tool.component';
import { LOCALE, tr } from '../../../core/i18n/i18n';

/** Contrato de `/platform/feedback` (snake_case, tal como lo manda la API). */
export type FeedbackStatus = 'new' | 'reviewing' | 'done' | 'dismissed';

export interface Feedback {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly status: FeedbackStatus;
  readonly company: { readonly id: string; readonly name: string; readonly logo_url: string | null };
  /** null si la cuenta ya no existe. */
  readonly author: { readonly id: string; readonly name: string; readonly email: string } | null;
  readonly role: string;
  readonly route: string;
  readonly screen: string;
  readonly platform: 'web' | 'android' | 'ios';
  /** Fallas que hubo justo antes. */
  readonly errors: number;
  readonly has_screenshot: boolean;
  readonly handled_by: string | null;
  readonly handled_at: string | null;
  readonly created_at: string;
}

/** Petición con error que vio el servidor, con la causa que no se le mostró a la persona. */
export interface ServerFailure {
  readonly at: string;
  readonly method: string;
  readonly path: string;
  readonly status: number;
  readonly duration_ms: number;
  readonly request_id: string;
  readonly error: string;
}

export interface FeedbackDetail extends Feedback {
  readonly screenshot_url: string | null;
  readonly screenshot_expires_at: string | null;
  readonly viewport: string;
  readonly user_agent: string;
  readonly app_version: string;
  readonly language: string;
  readonly activity: readonly ActivityEntry[];
  readonly server_log: readonly ServerFailure[];
}

export type FeedbackCounts = Readonly<Record<FeedbackStatus, number>>;

export interface FeedbackPage {
  readonly items: readonly Feedback[];
  readonly next_cursor: string | null;
  readonly counts: FeedbackCounts;
}

export const FEEDBACK_STATUS: readonly { readonly value: FeedbackStatus; readonly one: string; readonly many: string; readonly ink: InkToolName }[] = [
  { value: 'new', one: tr('Nueva##sugerencia'), many: tr('Nuevas##sugerencias'), ink: 'mailbox' },
  { value: 'reviewing', one: tr('En revisión'), many: tr('En revisión'), ink: 'search' },
  { value: 'done', one: tr('Resuelta##sugerencia'), many: tr('Resueltas'), ink: 'done' },
  { value: 'dismissed', one: tr('Descartada'), many: tr('Descartadas'), ink: 'box' },
];

/** Un renglón de "Qué pasó justo antes". */
export interface Step {
  readonly at: string;
  readonly label: string;
  readonly text: string;
  readonly detail: string;
  /** Lo que dijo el servidor por dentro. */
  readonly cause: string;
  readonly requestId: string;
  readonly bad: boolean;
}

const LABELS: Record<ActivityEntry['kind'], string> = {
  nav: tr('Abrió'), click: tr('Tocó'), http: tr('Pidió'), error: tr('Falló la web'), notice: tr('Vio el aviso'),
};

/** Junta lo que anotó la web con lo que vio el servidor: cada petición con su causa. */
export function timeline(d: Pick<FeedbackDetail, 'activity' | 'server_log'>): readonly Step[] {
  const failures = new Map(d.server_log.map((f) => [f.request_id, f]));
  const steps = d.activity.map((a): Step => {
    const failure = a.request_id ? failures.get(a.request_id) : undefined;
    if (failure) failures.delete(failure.request_id);
    const cause = failure?.error ?? '';
    return {
      at: a.at,
      label: LABELS[a.kind],
      text: a.kind === 'http' ? `${a.method} ${a.text} → ${a.status || tr('sin respuesta')} (${a.duration_ms ?? 0} ms)` : a.text,
      detail: a.detail ?? '',
      // Los errores esperados dicen lo mismo por dentro y por fuera.
      cause: cause && !(a.detail ?? '').includes(cause) ? cause : '',
      requestId: a.request_id ?? '',
      bad: a.kind === 'error' || a.kind === 'notice' || (a.kind === 'http' && (!a.status || a.status >= 400)),
    };
  });
  for (const f of failures.values()) {
    steps.push({ at: f.at, label: tr('Servidor'), text: `${f.method} ${f.path} → ${f.status} (${f.duration_ms} ms)`, detail: '', cause: f.error, requestId: f.request_id, bad: true });
  }
  return steps.sort((a, b) => a.at.localeCompare(b.at));
}

/** Las horas van en la de Guatemala, como en todo el panel. */
const TZ = 'America/Guatemala';
export const clock = (iso: string): string =>
  new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: TZ }).format(new Date(iso));

/** "Chrome 143 en Windows", para no leer el agente de usuario completo. */
export function device(ua: string): string {
  const browser =
    ([['Edge', /Edg\w*\/(\d+)/], ['Opera', /OPR\/(\d+)/], ['Samsung Internet', /SamsungBrowser\/(\d+)/], ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/], ['Chrome', /(?:Chrome|CriOS)\/(\d+)/], ['Safari', /Version\/(\d+).*Safari/]] as const)
      .map(([name, re]) => [name, re.exec(ua)?.[1]] as const)
      .find(([, v]) => v);
  const system = ([['iPhone', /iPhone/], ['iPad', /iPad/], ['Android', /Android/], ['Windows', /Windows/], ['Mac', /Mac OS X/], ['Linux', /Linux/]] as const).find(([, re]) => re.test(ua))?.[0];
  if (!browser) return system ?? (ua || '—');
  const name = `${browser[0]} ${browser[1]}`;
  return system ? tr('{0} en {1}', name, system) : name;
}

/** La sugerencia completa en Markdown, para pegarla en una tarea o dársela a quien la va a arreglar. */
export function report(d: FeedbackDetail): string {
  const facts = [
    [tr('Empresa'), d.company.name],
    [tr('Persona'), [d.author?.name ?? tr('Cuenta eliminada'), d.role].filter(Boolean).join(', ')],
    [tr('Fecha'), new Date(d.created_at).toLocaleString(LOCALE, { timeZone: TZ })],
    [tr('Pantalla'), d.screen],
    [tr('Ruta##pantalla'), d.route],
    [tr('Dispositivo'), [device(d.user_agent), d.viewport].filter(Boolean).join(', ')],
    [tr('Versión'), d.app_version],
  ].filter(([, v]) => v);
  const steps = timeline(d).map((s) => {
    const more = [s.detail, s.cause && tr('Causa en el servidor: {0}', s.cause), s.bad && s.requestId && `request_id: ${s.requestId}`].filter(Boolean) as string[];
    const extra = more.map((m) => m.split('\n').map((l) => `    ${l}`).join('\n')).join('\n');
    return `- ${s.bad ? '**' : ''}${clock(s.at)} ${s.label}: ${s.text}${s.bad ? '**' : ''}${extra ? `\n\n${extra}\n` : ''}`;
  });
  return [`# ${d.title}`, d.description, facts.map(([k, v]) => `- ${k}: ${v}`).join('\n'), `## ${tr('Qué pasó justo antes')}`, steps.join('\n') || tr('Sin registros.')].join('\n\n') + '\n';
}
