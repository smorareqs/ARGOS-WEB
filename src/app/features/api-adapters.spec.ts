import { toMessage, WireMessage } from './chat/services/chat-api.service';
import { QueueBooking, buildQueue } from './itinerary/models/queue';
import { Task } from './itinerary/models/task.model';

/** Adaptadores entre lo que la web espera (fase 7) y lo que la API tiene hoy. */
describe('cola del itinerario', () => {
  const day = '2026-12-21';
  const task = (id: string, o: Partial<Task> = {}): Task =>
    ({ id, status: 'pending', date: day, start: '11:00', end: '15:00', property_id: `p-${id}`, reservation_code: `R-${id}`, ...o }) as unknown as Task;
  const booking = (id: string, o: Partial<QueueBooking> = {}): QueueBooking => ({
    id, code: `R-${id}`, property_id: `p-${id}`, guest_name: 'Ana', status: 'checked_in',
    check_in_date: '2026-12-18', check_out_date: day, check_in_time: '15:00', check_out_time: '11:00', checked_out_at: null, ...o,
  });

  it('espera al huésped y ordena las listas por salida real', () => {
    const q = buildQueue(day, [task('a'), task('b'), task('c')], [
      booking('a', { checked_out_at: `${day}T17:30:00Z` }),
      booking('b'),
      booking('c', { checked_out_at: `${day}T16:00:00Z` }),
    ]);
    expect(q.waiting.map((t) => t.id)).toEqual(['b']);
    expect(q.ready.map((t) => t.id)).toEqual(['c', 'a']);
  });

  it('sin salida hoy la tarea ya está lista, y las canceladas o de otro día no entran', () => {
    const q = buildQueue(day, [task('a', { reservation_code: null }), task('b', { status: 'cancelled' }), task('c', { date: '2026-12-22' })], []);
    expect(q.ready.map((t) => t.id)).toEqual(['a']);
    expect(q.ready[0].reservation).toBeNull();
    expect(q.waiting).toEqual([]);
  });

  it('el plazo es la llegada siguiente a la misma propiedad y separa en curso y terminadas', () => {
    const next = booking('n', { property_id: 'p-a', check_in_date: day, check_out_date: '2026-12-24', check_in_time: '14:00' });
    const q = buildQueue(day, [task('a'), task('b', { status: 'in_progress' }), task('c', { status: 'validated' })], [booking('a'), next]);
    expect(q.waiting[0].next_arrival).toEqual({ code: 'R-n', check_in_time: '14:00' });
    expect(q.waiting[0].due_at).toBe(new Date(`${day}T14:00:00`).toISOString());
    expect(q.in_progress.map((t) => t.id)).toEqual(['b']);
    expect(q.done.map((t) => t.id)).toEqual(['c']);
  });
});

describe('mensajes del chat', () => {
  const base = { id: 'm1', body: null, sender_name: 'Ana' } as unknown as WireMessage;
  it('pasa la foto de la API a adjuntos', () => {
    expect(toMessage({ ...base, file_url: 'https://s3/x' }).attachments.map((a) => a.url)).toEqual(['https://s3/x']);
    expect(toMessage({ ...base, file_url: null }).attachments).toEqual([]);
  });
  it('respeta los adjuntos cuando la API ya los mande', () => {
    expect(toMessage({ ...base, attachments: [] }).attachments).toEqual([]);
  });
});
