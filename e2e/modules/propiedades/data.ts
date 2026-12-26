import { CallTheApi } from '@screenplay';
import { NewCompany, Stage, token } from '@support';

export interface Property {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly is_active: boolean;
  readonly building_id: string | null;
  readonly checklist_template_id: string | null;
  readonly cover_url: string | null;
  readonly has_access_info: boolean;
  readonly max_guests: number | null;
  readonly assigned: readonly { readonly user_id: string; readonly full_name: string }[];
  readonly owners: readonly { readonly user_id: string; readonly full_name: string }[];
}

export interface Named {
  readonly id: string;
  readonly name: string;
}

/** Empresa propia: los filtros y conteos no dependen de lo que hagan otras pruebas. */
export async function aCompany(stage: Stage) {
  const company: NewCompany = await stage.newCompany();
  const admin = await stage.signedIn(company.admin);
  return { company, admin, api: stage.apiOf(company.admin) };
}

export const aCode = (prefix = 'P') => `${prefix}-${token()}`.toUpperCase();

export const createProperty = (api: CallTheApi, data: Record<string, unknown> & { code: string; name: string }) =>
  api.post<Property>('/properties', { type: 'apartment', ...data });

export const createBuilding = (api: CallTheApi, name: string) => api.post<Named>('/buildings', { name });

export const createTemplate = (api: CallTheApi, name: string) =>
  api.post<Named>('/checklist-templates', {
    name,
    items: [{ section: 'Cocina', text: 'Lavar la vajilla', requires_photo: true, requires_before_after: false }],
  });

export const properties = async (api: CallTheApi) => (await api.get<{ items: Property[] }>('/properties', { limit: 500 })).items;

export const propertyByCode = async (api: CallTheApi, code: string) => {
  const found = (await properties(api)).find((p) => p.code === code);
  if (!found) throw new Error(`No existe la propiedad ${code}.`);
  return found;
};

export async function userId(api: CallTheApi, companyId: string, email: string): Promise<string> {
  const page = await api.get<{ items: { user_id: string; email: string }[] }>(`/tenants/${companyId}/members`, { limit: 200 });
  const found = page.items.find((m) => m.email === email);
  if (!found) throw new Error(`${email} no está en la empresa.`);
  return found.user_id;
}
