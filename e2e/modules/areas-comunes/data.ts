import { CallTheApi } from '@screenplay';
import { NewCompany, Stage, dayFromToday, token, unique } from '@support';
import { channel } from '../reservas/data';

export interface Area { id: string; name: string; capacity: number; opens: string; closes: string; rules: string; max_per_day: number }
export interface AreaBooking { id: string; area_id: string; date: string; start: string; guest_name: string; people: number }

export interface Club {
  company: NewCompany;
  api: CallTheApi;
  area: Area;
  /** Huésped en casa desde hoy hasta mañana. */
  guest: { name: string; property: string };
}

/** Empresa nueva con un edificio, un área común y un huésped hospedado. */
export async function aClub(stage: Stage, extra: Record<string, unknown> = {}): Promise<Club> {
  const company = await stage.newCompany();
  const api = stage.apiOf(company.admin);
  const building = await api.post<{ id: string }>('/buildings', { name: unique('Torre') });
  const code = `P-${token().slice(-6).toUpperCase()}`;
  const property = await api.post<{ id: string; code: string }>('/properties', { code, name: unique('Apartamento'), type: 'apartment', building_id: building.id });
  const area = await api.post<Area>('/shared-areas', {
    building_id: building.id, name: unique('Piscina'), capacity: 6, opens: '08:00', closes: '20:00',
    block: 60, max_per_day: 2, advance_hours: 0, rules: 'Ducharse antes de entrar.', photo: 'beachPool', ...extra,
  });
  const name = unique('Huésped');
  await api.post('/reservations', {
    property_id: property.id, channel_id: (await channel(api)).id, send_email: false,
    check_in_date: dayFromToday(0), check_out_date: dayFromToday(1), guest: { full_name: name },
  });
  return { company, api, area, guest: { name, property: property.code } };
}

export const bookByApi = (club: Club, start: string, people: number, day = 1) =>
  club.api.post<AreaBooking>('/shared-areas/bookings', {
    area_id: club.area.id, date: dayFromToday(day), start, guest: `${club.guest.name}|${club.guest.property}`, people,
  });
