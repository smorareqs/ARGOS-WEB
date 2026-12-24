import { QueueTask, Task, TaskQueue } from './task.model';
import { tr } from '../../../core/i18n/i18n';

/** Lo que la cola necesita de una reserva (`GET /reservations`, Persona A). */
export interface QueueBooking {
  readonly id: string;
  readonly code: string;
  readonly property_id: string;
  readonly guest_name: string | null;
  readonly status: string;
  readonly check_in_date: string;
  readonly check_out_date: string;
  readonly check_in_time: string;
  readonly check_out_time: string;
  readonly checked_out_at: string | null;
}

const at = (date: string, hhmm: string) => new Date(`${date}T${hhmm}:00`).toISOString();
const byText = (key: (t: QueueTask) => string) => (a: QueueTask, b: QueueTask) => key(a).localeCompare(key(b));

/**
 * Arma la cola del día (fase07.md §4.5) con las tareas y las reservas, mientras
 * la API no tenga `GET /tasks/queue`: una limpieza de salida espera hasta que
 * sale su huésped y queda lista en ese orden; lo que no depende de una salida
 * de hoy está listo desde su hora.
 */
export function buildQueue(date: string, tasks: readonly Task[], bookings: readonly QueueBooking[]): TaskQueue {
  const live = bookings.filter((b) => b.status !== 'cancelled' && b.status !== 'no_show');
  const items = tasks
    .filter((t) => t.date === date && t.status !== 'cancelled')
    .map((t): QueueTask => {
      const out = live.find((b) => b.code === t.reservation_code && b.check_out_date === date);
      const next = live.find((b) => b.property_id === t.property_id && b.check_in_date === date);
      return {
        ...t,
        reservation: out
          ? { id: out.id, code: out.code, guest_name: out.guest_name ?? tr('Sin huésped'), check_out_time: out.check_out_time, checked_out_at: out.checked_out_at }
          : null,
        ready_at: out ? out.checked_out_at : at(date, t.start),
        due_at: at(date, next ? next.check_in_time : t.end),
        next_arrival: next ? { code: next.code, check_in_time: next.check_in_time } : null,
      };
    });
  const open = items.filter((t) => t.status === 'pending' || t.status === 'returned');
  return {
    date,
    waiting: open.filter((t) => !t.ready_at).sort(byText((t) => t.reservation?.check_out_time ?? '')),
    ready: open.filter((t) => t.ready_at).sort(byText((t) => t.ready_at ?? '')),
    in_progress: items.filter((t) => t.status === 'in_progress'),
    done: items.filter((t) => t.status === 'done' || t.status === 'validated'),
  };
}
