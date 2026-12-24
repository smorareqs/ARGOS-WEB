import { tr } from '../../../core/i18n/i18n';

/**
 * Turnos, cuadro de turnos y solicitudes del colaborador (fase07.md §4.3 y
 * §4.4, API de Persona A). Mismos nombres que la API.
 */

export type Area = 'housekeeping' | 'maintenance' | 'front_desk' | 'security' | 'admin' | 'other';
export type ShiftColor = 'sun' | 'sky' | 'night' | 'teal' | 'terracotta' | 'sage' | 'sand' | 'aqua' | 'olive' | 'slate';
/** Clase de día del cuadro: trabaja, descanso, permiso o asueto (fase07.md §4.7). */
export type DayKind = 'shift' | 'rest' | 'leave' | 'holiday';
export type RequestType = 'vacation' | 'leave' | 'shift_swap';
export type RequestStatus = 'awaiting_peer' | 'pending' | 'approved' | 'rejected' | 'cancelled';
export type LeaveReason = 'medical' | 'igss' | 'personal' | 'bereavement' | 'marriage' | 'birth' | 'court' | 'study' | 'other';

export interface ShiftTemplate {
  readonly id: string;
  readonly name: string;
  readonly code: string;
  readonly starts_at: string;
  readonly ends_at: string;
  readonly color: ShiftColor;
  readonly is_active: boolean;
  readonly crosses_midnight: boolean;
  readonly hours: number;
  readonly people_count: number;
}

export interface ShiftDraft {
  readonly name: string;
  readonly code: string;
  readonly starts_at: string;
  readonly ends_at: string;
  readonly color: ShiftColor;
  readonly is_active?: boolean;
}

/** Turno de una persona en un día (de su rotación, su horario o un cambio). */
export interface Shift {
  readonly template_id: string | null;
  readonly label: string;
  readonly code: string;
  readonly color: ShiftColor;
  readonly starts_at: string;
  readonly ends_at: string;
  readonly crosses_midnight: boolean;
}

export interface Absence {
  readonly request_id: string;
  readonly type: 'vacation' | 'leave';
  readonly reason: LeaveReason | null;
  readonly start_time: string | null;
  readonly end_time: string | null;
}

export interface RosterDay {
  readonly date: string;
  readonly shift: Shift | null;
  readonly kind: DayKind;
  /** Nota de la celda armada a mano ("repone 3 horas"). */
  readonly note: string | null;
  /** plan = armado a mano en el cuadro; manda sobre la rotación y el horario. */
  readonly source: 'weekly' | 'rotation' | 'plan' | 'swap';
  readonly absence: Absence | null;
}

export interface RosterPerson {
  readonly employee_id: string;
  readonly user_id: string;
  readonly full_name: string;
  readonly position: string;
  readonly area: Area;
  readonly mode: 'weekly' | 'rotating';
  /** Quien mira puede armar sus días (hr.schedules.manage, o hr.schedules.team de su área). */
  readonly can_plan: boolean;
  readonly days: readonly RosterDay[];
}

/** Una celda que se arma (POST /roster/plan). clear vuelve a su rotación u horario. */
export interface PlanDay {
  readonly employee_id: string;
  readonly date: string;
  readonly kind: DayKind | 'clear';
  readonly shift_template_id?: string;
  readonly starts_at?: string;
  readonly ends_at?: string;
  readonly note?: string;
}

/** Con qué se pinta el cuadro: un turno de la leyenda, un día sin turno o borrar lo armado. */
export type Brush = { readonly kind: 'shift'; readonly templateId: string } | { readonly kind: 'rest' | 'leave' | 'holiday' | 'clear' };

export interface Roster {
  readonly from: string;
  readonly to: string;
  readonly today: string;
  readonly people: readonly RosterPerson[];
}

export interface Rotation {
  readonly starts_on: string;
  readonly cycle_days: number;
  readonly slots: readonly (string | null)[];
}

/** Colaborador con su rotación, para la pestaña Turnos. */
export interface RotationOwner {
  readonly id: string;
  readonly full_name: string;
  readonly position: string;
  readonly area: Area;
  readonly rotation: Rotation | null;
}

export interface EmployeeRequest {
  readonly id: string;
  readonly number: number;
  readonly type: RequestType;
  readonly status: RequestStatus;
  readonly employee: { readonly id: string; readonly user_id: string; readonly full_name: string; readonly position: string; readonly area: Area };
  readonly starts_on: string;
  readonly ends_on: string;
  readonly start_time: string | null;
  readonly end_time: string | null;
  readonly days: number;
  readonly leave_reason: LeaveReason | null;
  readonly with_pay: boolean | null;
  readonly peer: { readonly id: string; readonly user_id: string; readonly full_name: string } | null;
  readonly peer_date: string | null;
  readonly peer_responded_at: string | null;
  readonly note: string | null;
  readonly decision_note: string | null;
  readonly decided_by_name: string | null;
  readonly decided_at: string | null;
  readonly file_url: string | null;
  readonly created_at: string;
  readonly updated_at: string;
  readonly can: { readonly approve: boolean; readonly reject: boolean; readonly cancel: boolean; readonly respond: boolean };
}

export interface ApproveBody {
  readonly note?: string;
  readonly days?: number;
  readonly with_pay?: boolean;
}

export interface VacationBalance {
  readonly employee_id: string;
  readonly hire_date: string;
  readonly years: number;
  readonly per_year: number;
  readonly earned: number;
  readonly taken: number;
  readonly pending: number;
  readonly available: number;
  readonly next_on: string;
}

export const AREA_LABEL: Record<Area, string> = {
  housekeeping: tr('Limpieza'),
  maintenance: tr('Mantenimiento'),
  front_desk: tr('Recepción'),
  security: tr('Seguridad'),
  admin: tr('Administración'),
  other: tr('Otra área'),
};

export const REQUEST_LABEL: Record<RequestType, string> = {
  vacation: tr('Vacaciones'),
  leave: tr('Permiso'),
  shift_swap: tr('Cambio de turno'),
};

export const REQUEST_STATUS: Record<RequestStatus, { label: string; tone: 'warning' | 'info' | 'success' | 'danger' | 'muted' }> = {
  awaiting_peer: { label: tr('Espera al compañero'), tone: 'info' },
  pending: { label: tr('Por decidir'), tone: 'warning' },
  approved: { label: tr('Aprobada'), tone: 'success' },
  rejected: { label: tr('Rechazada'), tone: 'danger' },
  cancelled: { label: tr('Cancelada'), tone: 'muted' },
};

export const LEAVE_LABEL: Record<LeaveReason, string> = {
  medical: tr('Cita médica'),
  igss: 'IGSS',
  personal: tr('Asunto personal'),
  bereavement: tr('Fallecimiento de familiar'),
  marriage: tr('Matrimonio'),
  birth: tr('Nacimiento de hijo'),
  court: tr('Citación judicial'),
  study: tr('Estudios'),
  other: tr('Otro motivo'),
};

/** Colores de turno: fondo suave y tinta (fase07.md §4.3). */
export const SHIFT_COLORS: Record<ShiftColor, { readonly bg: string; readonly fg: string; readonly label: string }> = {
  sun: { bg: '#f8e5bd', fg: '#7a4f0e', label: tr('Sol') },
  sky: { bg: '#dbe8f0', fg: '#2c5874', label: tr('Cielo') },
  night: { bg: '#1f3f47', fg: '#e9f1ef', label: tr('Noche') },
  teal: { bg: '#dfeae7', fg: '#003841', label: 'Teal' },
  terracotta: { bg: '#f2d9cb', fg: '#86391a', label: tr('Terracota') },
  sage: { bg: '#d7ead0', fg: '#2f5b33', label: tr('Salvia') },
  sand: { bg: '#ece6d8', fg: '#5a5a52', label: tr('Arena') },
  aqua: { bg: '#c9eef0', fg: '#155e64', label: tr('Agua') },
  olive: { bg: '#e3dbbd', fg: '#5b5220', label: tr('Oliva') },
  slate: { bg: '#d2d7db', fg: '#2f373e', label: tr('Pizarra') },
};

/**
 * Días sin turno del cuadro, con color fijo (la nomenclatura del cliente:
 * descanso rosado, permiso lila, asueto azul). No se editan en la leyenda.
 */
export const DAY_STATUS: Record<Exclude<DayKind, 'shift'>, { readonly label: string; readonly short: string; readonly bg: string; readonly fg: string }> = {
  rest: { label: tr('Descanso'), short: tr('Desc'), bg: '#f6d5d3', fg: '#8a2c33' },
  leave: { label: tr('Permiso'), short: tr('Perm'), bg: '#e2d8f0', fg: '#4f3a7a' },
  holiday: { label: tr('Asueto'), short: tr('Asu'), bg: '#cde0f4', fg: '#24507a' },
};

/** Sigla corta de un turno; los del horario semanal no tienen: su hora. */
export function shiftTag(s: Shift): string {
  return s.code || s.starts_at;
}
