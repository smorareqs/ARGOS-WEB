import { Account, Stage, dayFromToday, token, unique } from '@support';

/** Una propiedad propia con un activo, para que haya algo que mirar. */
export async function aProperty(stage: Stage, admin: Account) {
  const code = `IN-${token().slice(-6)}`.toUpperCase();
  const name = unique('Casa');
  const { id } = await stage.apiOf(admin).post<{ id: string }>('/properties', { code, name, type: 'house' });
  return { id, code, name };
}

/** Un activo fuera de servicio levanta una alerta de prioridad alta. */
export async function aBrokenAsset(stage: Stage, admin: Account, property: { id: string; code: string }) {
  const name = unique('Bomba');
  const { id } = await stage
    .apiOf(admin)
    .post<{ id: string }>('/assets', { property_id: property.id, category: 'water', name, status: 'out_of_service' });
  return { id, name, alert: `${name} en ${property.code}: fuera de servicio` };
}

export async function anIncidentAndAPlan(stage: Stage, admin: Account, property: { id: string }, assetId: string) {
  const api = stage.apiOf(admin);
  await api.post('/tickets', { property_id: property.id, title: unique('Fuga'), urgency: 'high' });
  const plan = unique('Revisión');
  await api.post(`/assets/${assetId}/plans`, { name: plan, frequency_days: 30, next_due_at: dayFromToday(5) });
  return { plan };
}
