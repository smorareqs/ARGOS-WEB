import { CompanyChanges, CompanySettings } from '../services/settings-api.service';
import { hhmm, minutes } from '../../../shared/utils/time';
import { tr } from '../../../core/i18n/i18n';

/** Campos de texto y número que se editan en la pestaña Empresa. */
export type CompanyFields = Partial<Omit<CompanySettings, 'logo_url' | 'wordmark_url' | 'brand' | 'features'>>;

/** Solo lo que cambió, para no reescribir lo que otra persona guardó. */
export function changedFields(c: CompanySettings, next: CompanyFields): CompanyChanges {
  return Object.fromEntries(Object.entries(next).filter(([k, v]) => v !== c[k as keyof CompanySettings])) as CompanyChanges;
}

/** "4 h", "3 h 30 min", "45 min". */
export function durationLabel(min: number): string {
  const [h, m] = [Math.floor(min / 60), min % 60];
  return [h ? `${h} h` : '', m || !h ? tr('{0} min', m) : ''].filter(Boolean).join(' ');
}

export interface StayLine {
  /** Minutos que quedan para limpiar entre la salida y la entrada (≤ 0 = no alcanza). */
  readonly gap: number;
  /** Hora del aviso previo a seguridad, o null si solo suena a la hora de salida. */
  readonly alarm: string | null;
  /** Posiciones en el eje, de 0 a 100. */
  readonly out: number;
  readonly in: number;
  readonly alarmAt: number;
}

/** El día de cambio de huésped sobre un eje que deja aire a los dos lados. */
export function stayLine(checkout: string, checkin: string, alarmMinutes: number): StayLine {
  const [out, inn] = [minutes(checkout), minutes(checkin)];
  const lead = Math.min(Math.max(0, alarmMinutes), out);
  const from = Math.max(0, out - Math.max(150, lead + 60));
  const to = Math.min(24 * 60, Math.max(inn, out + 60) + 180);
  const at = (m: number) => ((m - from) / (to - from)) * 100;
  return { gap: inn - out, alarm: lead ? hhmm(out - lead) : null, out: at(out), in: at(Math.max(inn, out)), alarmAt: at(out - lead) };
}

/** Variables del mensaje al huésped (las llena el backend en correos y en "Mi reserva"). */
export const MESSAGE_VARS = [
  { key: 'huesped', label: tr('Nombre') },
  { key: 'propiedad', label: tr('Propiedad') },
  { key: 'fecha_entrada', label: tr('Día de entrada') },
  { key: 'hora_entrada', label: tr('Hora de entrada') },
] as const;

export type MessageVar = (typeof MESSAGE_VARS)[number]['key'];

export interface MessagePart {
  readonly text: string;
  /** Vino de una variable: se resalta en la vista previa. */
  readonly filled: boolean;
}

/** Parte el mensaje en texto y variables ya llenas con el ejemplo. */
export function fillMessage(text: string, sample: Readonly<Record<MessageVar, string>>): MessagePart[] {
  return text
    .split(/(\{\{[a-z_]+\}\})/)
    .filter(Boolean)
    .map((t) => {
      const value = sample[t.slice(2, -2) as MessageVar];
      return t.startsWith('{{') && value !== undefined ? { text: value, filled: true } : { text: t, filled: false };
    });
}
