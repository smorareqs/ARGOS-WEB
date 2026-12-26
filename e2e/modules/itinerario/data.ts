import { API_URL, Account, NewCompany, Stage, aPhoto, dayFromToday, token, unique } from '@support';

export interface Member extends Account {
  readonly id: string;
}

export interface Home {
  readonly company: NewCompany;
  readonly property: { readonly id: string; readonly code: string; readonly name: string };
  readonly cleaner: Member;
  readonly technician: Member;
}

/** Persona nueva de la empresa, con el id que usan las tareas. */
export async function joinTeam(stage: Stage, company: NewCompany, roleKey: string, name: string): Promise<Member> {
  const account = await stage.newMember(company, roleKey, name);
  const people = await stage.apiOf(company.admin).get<{ id: string; name: string }[]>('/tasks/assignables');
  const found = people.find((p) => p.name === account.name);
  if (!found) throw new Error(`${account.name} no aparece entre quienes atienden tareas.`);
  return { ...account, id: found.id };
}

/** Empresa propia con una casa y dos personas que la atienden. */
export async function aHome(stage: Stage): Promise<Home> {
  const company = await stage.newCompany();
  const api = stage.apiOf(company.admin);
  const code = `P${token().slice(-6)}`.toUpperCase();
  const name = unique('Casa');
  const property = await api.post<{ id: string }>('/properties', { code, name, type: 'house' });
  const cleaner = await joinTeam(stage, company, 'cleaner', 'Lucía');
  const technician = await joinTeam(stage, company, 'maintenance', 'Tomás');
  for (const person of [cleaner, technician]) await api.put(`/property-assignments/${person.id}`, { property_ids: [property.id] });
  return { company, property: { id: property.id, code, name }, cleaner, technician };
}

export interface Task {
  readonly id: string;
  readonly number: number;
  readonly type: string;
  readonly status: string;
  readonly date: string;
  readonly start: string;
  readonly end: string;
  readonly assignee_id: string | null;
  readonly notes: string | null;
  readonly priority: string;
  readonly property_id: string;
  readonly photos: number;
}

export function aTask(
  stage: Stage,
  home: Home,
  given: { type?: string; date?: string; start?: string; end?: string; assignee?: Member | null } = {},
): Promise<Task> {
  return stage.apiOf(home.company.admin).post<Task>('/tasks', {
    type: given.type ?? 'maintenance',
    property_id: home.property.id,
    date: given.date ?? dayFromToday(0),
    start: given.start ?? '10:00',
    end: given.end ?? '12:00',
    assignee_id: given.assignee?.id ?? null,
    priority: 'normal',
    notes: null,
  });
}

/** Una tarea que su responsable ya empezó y cerró (queda «por validar»). */
export async function aFinishedTask(stage: Stage, home: Home): Promise<Task> {
  const task = await aTask(stage, home, { assignee: home.technician });
  const worker = stage.apiOf(home.technician);
  await worker.post(`/tasks/${task.id}/start`, { lat: 14.6, lng: -90.5 });
  await worker.post(`/tasks/${task.id}/complete`, { lat: 14.6, lng: -90.5, custody: [] });
  return task;
}

/** Sube una foto a un punto del checklist, como lo hace la app. */
export async function attachPhoto(stage: Stage, account: Account, itemId: string): Promise<void> {
  const api = stage.apiOf(account);
  const photo = aPhoto();
  const signed = await api.post<{ file_id: string; upload_url: string; headers: Record<string, string> }>('/files/presign-upload', {
    module: 'tasks', kind: 'before', content_type: photo.mimeType, size: photo.buffer.length,
    entity_type: 'task_checklist_item', entity_id: itemId,
  });
  const url = new URL(signed.upload_url, API_URL);
  if (!['localhost', '127.0.0.1'].includes(url.hostname)) throw new Error(`La subida apunta fuera de las pruebas: ${url.hostname}`);
  const sent = await fetch(url, { method: 'PUT', headers: signed.headers, body: new Uint8Array(photo.buffer) });
  if (!sent.ok) throw new Error(`No se pudo subir la foto: ${sent.status}`);
  await api.post(`/files/${signed.file_id}/confirm`, {});
}

/**
 * Reserva que sale hoy a `checkOut`, por un canal sin registro de huéspedes
 * (no pide documento ni fotos para que el huésped salga).
 */
export async function aStayLeavingToday(stage: Stage, home: Home, guest: string, checkOut: string): Promise<string> {
  const api = stage.apiOf(home.company.admin);
  const channel = await api.post<{ id: string }>('/channels', { name: unique('Canal'), kind: 'other', has_checkin: false, requires_deposit: false });
  const booking = await api.post<{ id: string }>('/reservations', {
    property_id: home.property.id, channel_id: channel.id,
    check_in_date: dayFromToday(-2), check_out_date: dayFromToday(0), check_out_time: checkOut,
    guest: { full_name: guest }, send_email: false,
  });
  return booking.id;
}
