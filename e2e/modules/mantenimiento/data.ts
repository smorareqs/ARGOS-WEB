import { CallTheApi } from '@screenplay';
import { unique } from '@support';

export interface Property { id: string; code: string; name: string; building_id: string | null }
export interface Assignable { user_id: string; full_name: string }
export interface TicketRow {
  id: string; number: number; title: string; status: string; urgency: string; cost: number | null;
  assigned_to: string | null; assignee_name: string | null; vendor_name: string | null; scheduled_for: string | null;
  resolution: string | null; photos_count: number; asset_id: string | null; property_id: string | null;
}

export async function properties(api: CallTheApi): Promise<Property[]> {
  return (await api.get<{ items: Property[] }>('/properties', { limit: 200 })).items;
}

export async function aProperty(api: CallTheApi, code = 'TB-504'): Promise<Property> {
  const list = await properties(api);
  return list.find((p) => p.code === code) ?? list[0];
}

export const labelOf = (p: Property) => `${p.code} · ${p.name}`;

export async function assignee(api: CallTheApi, name: string): Promise<Assignable> {
  const { items } = await api.get<{ items: Assignable[] }>('/maintenance/assignables');
  const found = items.find((a) => a.full_name.startsWith(name));
  if (!found) throw new Error(`No hay nadie llamado ${name} para asignar.`);
  return found;
}

export async function aTicket(api: CallTheApi, extra: Record<string, unknown> = {}): Promise<TicketRow> {
  const p = await aProperty(api);
  return api.post<TicketRow>('/tickets', { property_id: p.id, title: unique('Fuga'), urgency: 'medium', ...extra });
}

export async function anAsset(api: CallTheApi, extra: Record<string, unknown> = {}): Promise<{ id: string; name: string }> {
  const p = await aProperty(api);
  return api.post('/assets', { property_id: p.id, category: 'hvac', name: unique('Aire'), ...extra });
}
