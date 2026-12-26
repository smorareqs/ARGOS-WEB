import { CallTheApi } from '@screenplay';
import { NewCompany, Stage, dayFromToday, token, unique, aPhoto } from '@support';

export interface Property { id: string; code: string; name: string }
export interface Channel { id: string; name: string; kind: string; requires_deposit: boolean; has_checkin: boolean; is_active: boolean }
export interface Booking {
  id: string; code: string; status: string; property_id: string; channel_name: string;
  check_in_date: string; check_out_date: string; guest_name: string | null; guest_email: string | null;
  deposit_amount: number | null; deposit_status: string;
}
export interface GuestRow { id: string; full_name: string; email: string | null; document_number: string | null; blacklisted: boolean }

export const labelOf = (p: Property) => `${p.code} · ${p.name}`;

/** Un número de DPI (13 dígitos) que no se repite. */
export const aDpi = () => `${Date.now()}`.slice(-9) + `${Math.floor(1000 + Math.random() * 9000)}`;

export function aProperty(api: CallTheApi, name = 'Casa de pruebas'): Promise<Property> {
  const code = `P-${token().slice(-6).toUpperCase()}`;
  return api.post<Property>('/properties', { code, name: unique(name), type: 'apartment' });
}

export async function channel(api: CallTheApi, kind: 'direct' | 'other' = 'direct'): Promise<Channel> {
  const { items } = await api.get<{ items: Channel[] }>('/channels');
  return items.find((c) => (kind === 'direct' ? c.kind === 'direct' : c.kind !== 'direct'))!;
}

/** Empresa vacía con una propiedad: su calendario no lo toca nadie más. */
export async function aHotel(stage: Stage): Promise<{ company: NewCompany; api: CallTheApi; property: Property; direct: Channel }> {
  const company = await stage.newCompany();
  const api = stage.apiOf(company.admin);
  return { company, api, property: await aProperty(api), direct: await channel(api) };
}

export interface Stay {
  propertyId: string; channelId: string; from?: number; to?: number; deposit?: number;
  guest?: { full_name: string; email?: string; document_type?: 'dpi' | 'passport'; document_number?: string } | null;
}

/** Cuerpo de una reserva; `from` y `to` son días contados desde hoy. */
export const stay = (s: Stay) => ({
  property_id: s.propertyId,
  channel_id: s.channelId,
  check_in_date: dayFromToday(s.from ?? 5),
  check_out_date: dayFromToday(s.to ?? 8),
  ...(s.deposit === undefined ? {} : { deposit_amount: s.deposit }),
  ...(s.guest === null ? {} : { guest: s.guest ?? { full_name: unique('Huésped'), email: `h.${token()}@pruebas.gt` } }),
  send_email: false,
});

export const aBooking = (api: CallTheApi, s: Stay) => api.post<Booking>('/reservations', stay(s));

/** Sube una foto del documento y la asocia al huésped (presign → S3 → confirm). */
export async function attachIdPhoto(api: CallTheApi, guestId: string, kind: 'id_front' | 'id_back'): Promise<void> {
  const file = aPhoto(`${kind}.png`);
  const upload = await api.post<{ file_id: string; upload_url: string; headers: Record<string, string> }>('/files/presign-upload', {
    module: 'guests', kind, content_type: file.mimeType, size: file.buffer.length, filename: file.name,
  });
  const res = await fetch(upload.upload_url, { method: 'PUT', headers: upload.headers, body: new Uint8Array(file.buffer) });
  if (!res.ok) throw new Error(`No se pudo subir la foto: ${res.status}`);
  await api.post(`/files/${upload.file_id}/confirm`);
  await api.post(`/guests/${guestId}/documents`, { kind, file_id: upload.file_id });
}
