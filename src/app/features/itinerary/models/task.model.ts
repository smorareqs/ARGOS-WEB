import { BadgeTone } from '../../../shared/atoms/badge/badge.component';
import { InkToolName } from '../../../shared/atoms/ink-tool/ink-tool.component';
import { tr } from '../../../core/i18n/i18n';

/** Contrato de tareas (fase02.md §4 · `GET /tasks`, lo sirve el módulo de Persona B). */

export type TaskType = 'checkout_cleaning' | 'deep_cleaning' | 'touch_up' | 'inspection' | 'maintenance';
export type TaskStatus = 'pending' | 'in_progress' | 'done' | 'validated' | 'returned' | 'cancelled';
export type TaskPriority = 'normal' | 'high';

export interface TaskEvent {
  readonly at: string;
  readonly text: string;
  readonly actor: string;
}

export interface ChecklistSection {
  readonly name: string;
  readonly total: number;
  readonly done: number;
}

export interface TaskConsumption {
  readonly item: string;
  readonly qty: number;
  readonly unit: string;
}

export type EvidenceKind = 'before' | 'after' | 'evidence';

/** Foto que tomó el colaborador; la URL firmada dura 5 minutos. */
export interface EvidencePhoto {
  readonly id: string;
  readonly kind: EvidenceKind;
  /** `null` si no se pudo firmar. */
  readonly url: string | null;
}

/** Fotos de una sección del checklist (o de la tarea en general, sin nombre). */
export interface EvidenceSection {
  readonly name: string | null;
  readonly photos: readonly EvidencePhoto[];
}

export interface Task {
  readonly id: string;
  readonly number: number;
  readonly type: TaskType;
  readonly status: TaskStatus;
  readonly priority: TaskPriority;
  readonly property_id: string;
  readonly property_code: string;
  readonly property_name: string;
  readonly building_id: string | null;
  readonly assignee_id: string | null;
  readonly assignee_name: string | null;
  /** Día local `AAAA-MM-DD`. */
  readonly date: string;
  /** Ventana `HH:MM`. */
  readonly start: string;
  readonly end: string;
  /** La marca la API en la hora de la empresa; de ahí salen también las alertas y el conteo de Inicio. */
  readonly late?: boolean;
  readonly checklist: readonly ChecklistSection[];
  readonly photos: number;
  readonly started_at: string | null;
  readonly finished_at: string | null;
  readonly reservation_code: string | null;
  readonly notes: string | null;
  readonly consumption: readonly TaskConsumption[];
  readonly discrepancy: string | null;
  readonly timeline: readonly TaskEvent[];
}

/** Cola del día por orden de salida (fase07.md §4.5, `GET /tasks/queue`, Persona B). */
export interface QueueReservation {
  readonly id: string;
  readonly code: string;
  readonly guest_name: string;
  /** Hora de salida prevista `HH:MM`. */
  readonly check_out_time: string;
  /** Cuándo salió de verdad (null = sigue en casa). */
  readonly checked_out_at: string | null;
}

export interface QueueTask extends Task {
  /** Desde cuándo se puede limpiar (al salir el huésped). */
  readonly ready_at: string | null;
  /** Cuándo tiene que estar lista: el check-in siguiente o el fin del día. */
  readonly due_at: string | null;
  readonly reservation: QueueReservation | null;
  readonly next_arrival: { readonly code: string; readonly check_in_time: string } | null;
}

export interface TaskQueue {
  readonly date: string;
  /** Salidas del día con el huésped aún en casa, por hora de salida prevista. */
  readonly waiting: readonly QueueTask[];
  /** Listas para limpiar, primero la que salió primero. */
  readonly ready: readonly QueueTask[];
  readonly in_progress: readonly QueueTask[];
  readonly done: readonly QueueTask[];
}

/** Tipos de tarea de cada área (permisos `tasks.housekeeping` y `tasks.maintenance`, fase 7). */
export const AREA_TYPES: { readonly housekeeping: readonly TaskType[]; readonly maintenance: readonly TaskType[] } = {
  housekeeping: ['checkout_cleaning', 'deep_cleaning', 'touch_up', 'inspection'],
  maintenance: ['maintenance'],
};

export interface TaskDraft {
  readonly type: TaskType;
  readonly property_id: string;
  readonly date: string;
  readonly start: string;
  readonly end: string;
  readonly assignee_id: string | null;
  readonly priority: TaskPriority;
  readonly notes: string | null;
}

export interface TaskMove {
  readonly assignee_id?: string | null;
  readonly date?: string;
  readonly reason: string;
}

/**
 * Cada tipo con su ícono con volumen y su color (fondo suave + tinta), para
 * que en el calendario se distinga de un vistazo qué es cada bloque.
 */
export const TYPE_META: Record<TaskType, { label: string; short: string; drawing: InkToolName; bg: string; ink: string }> = {
  checkout_cleaning: { label: tr('Limpieza de salida'), short: tr('Salida##estancia'), drawing: 'bucket', bg: '#fbe3d4', ink: '#a2481d' },
  deep_cleaning: { label: tr('Limpieza profunda'), short: tr('Profunda'), drawing: 'house', bg: '#dcece4', ink: '#2f6a52' },
  touch_up: { label: tr('Repaso antes de llegada'), short: tr('Repaso'), drawing: 'bed', bg: '#fcefd0', ink: '#8a5a1a' },
  inspection: { label: tr('Inspección'), short: tr('Inspección'), drawing: 'search', bg: '#dbeaf0', ink: '#2c6378' },
  maintenance: { label: tr('Mantenimiento'), short: tr('Manten.'), drawing: 'wrench', bg: '#f6dcd8', ink: '#892f26' },
};

export const STATUS_META: Record<TaskStatus, { label: string; tone: BadgeTone; color: string }> = {
  pending: { label: tr('Pendiente'), tone: 'neutral', color: 'var(--color-teal-muted)' },
  in_progress: { label: tr('En progreso'), tone: 'info', color: 'var(--color-secondary)' },
  done: { label: tr('Finalizada'), tone: 'success', color: 'var(--color-success)' },
  validated: { label: tr('Validada'), tone: 'validated', color: 'var(--color-primary)' },
  returned: { label: tr('Devuelta'), tone: 'warning', color: 'var(--color-warning)' },
  cancelled: { label: tr('Cancelada'), tone: 'muted', color: 'var(--color-text-muted)' },
};

/** Retrasada: pasó su hora de inicio sin empezar, o su hora de fin sin terminar (fase02.md §3). */
export function isLate(t: Task, now = new Date()): boolean {
  if (t.status !== 'pending' && t.status !== 'in_progress' && t.status !== 'returned') return false;
  if (t.late !== undefined) return t.late;
  const [h, m] = (t.status === 'pending' ? t.start : t.end).split(':').map(Number);
  const [y, mo, d] = t.date.split('-').map(Number);
  return new Date(y, mo - 1, d, h, m).getTime() < now.getTime();
}

export function progress(t: Task): number {
  const total = t.checklist.reduce((a, s) => a + s.total, 0);
  const done = t.checklist.reduce((a, s) => a + s.done, 0);
  return total ? Math.round((done / total) * 100) : 0;
}
