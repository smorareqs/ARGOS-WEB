import { Account, Stage, token, unique } from '@support';

/** Una propiedad con dos activos fallando: uno fuera de servicio (alta) y otro por revisar (media). */
export async function twoFailures(stage: Stage, admin: Account) {
  const api = stage.apiOf(admin);
  const code = `AL-${token().slice(-6)}`.toUpperCase();
  const property = await api.post<{ id: string }>('/properties', { code, name: unique('Casa'), type: 'house' });
  const asset = async (name: string, status: string, message: string) => {
    const full = unique(name);
    const { id } = await api.post<{ id: string }>('/assets', { property_id: property.id, category: 'water', name: full, status });
    return { id, name: full, message: `${full} en ${code}: ${message}` };
  };
  return {
    broken: await asset('Bomba', 'out_of_service', 'fuera de servicio'),
    worn: await asset('Calentador', 'needs_attention', ''),
  };
}
