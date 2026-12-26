import { CallTheApi } from '@screenplay';
import { NewCompany, Stage, dayFromToday, token, unique } from '@support';
import { channel } from '../reservas/data';

export interface Space { id: string; code: string; blocked: boolean }
export interface Assignment { id: string; space_id: string; reservation_code: string; plate: string; guest_name: string }
export interface Stay { code: string; guest: string; property: string }

export interface Lot {
  company: NewCompany;
  api: CallTheApi;
  building: string;
  spaces: Space[];
  stays: Stay[];
}

/** Empresa nueva con un edificio, dos espacios y dos estancias sin parqueo (desde hoy). */
export async function aLot(stage: Stage): Promise<Lot> {
  const company = await stage.newCompany();
  const api = stage.apiOf(company.admin);
  const building = await api.post<{ id: string; name: string }>('/buildings', { name: unique('Torre') });
  const spaces: Space[] = [];
  for (const code of ['A-01', 'A-02']) {
    spaces.push(await api.post<Space>('/parking/spaces', { building_id: building.id, code, level: 'Sótano 1', kind: 'guest', covered: true }));
  }
  const channelId = (await channel(api)).id;
  const stays: Stay[] = [];
  for (const who of ['Primera', 'Segunda']) {
    const code = `P-${token().slice(-5).toUpperCase()}${who[0]}`;
    const property = await api.post<{ id: string; code: string }>('/properties', { code, name: unique('Apartamento'), type: 'apartment', building_id: building.id });
    const guest = unique(who);
    const booking = await api.post<{ code: string }>('/reservations', {
      property_id: property.id, channel_id: channelId, send_email: false,
      check_in_date: dayFromToday(0), check_out_date: dayFromToday(3), guest: { full_name: guest },
    });
    stays.push({ code: booking.code, guest, property: property.code });
  }
  return { company, api, building: building.name, spaces, stays };
}
