import { CallTheApi } from '@screenplay';
import { NewCompany, Stage, token } from '@support';

export interface Member {
  readonly id: string;
  readonly user_id: string;
  readonly email: string;
  readonly role_key: string;
  readonly status: 'active' | 'suspended';
}

export interface Invitation {
  readonly id: string;
  readonly email: string;
  readonly role_key: string;
}

export interface Employee {
  readonly position: string;
  readonly document_number: string | null;
  readonly pay_type: string;
  readonly pay_rate: number;
  readonly on_payroll: boolean;
  readonly emergency_phone: string | null;
  readonly schedule: readonly { weekday: number; starts_at: string; ends_at: string }[];
}

/** Empresa propia: invitar, suspender y cambiar roles afecta cuentas. */
export async function aCompany(stage: Stage) {
  const company: NewCompany = await stage.newCompany();
  const admin = await stage.signedIn(company.admin);
  return { company, admin, api: stage.apiOf(company.admin) };
}

export const anEmail = () => `invitada.${token()}@pruebas.gt`;

export const members = async (api: CallTheApi, companyId: string) =>
  (await api.get<{ items: Member[] }>(`/tenants/${companyId}/members`, { limit: 200 })).items;

export async function memberByEmail(api: CallTheApi, companyId: string, email: string): Promise<Member> {
  const found = (await members(api, companyId)).find((m) => m.email === email);
  if (!found) throw new Error(`${email} no está en la empresa.`);
  return found;
}

export const pendingInvitations = async (api: CallTheApi, companyId: string) =>
  (await api.get<{ items: Invitation[] }>(`/tenants/${companyId}/invitations`, { status: 'pending' })).items;
