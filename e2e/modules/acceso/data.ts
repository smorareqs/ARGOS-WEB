import { expect } from '@playwright/test';
import { ReadTheMail } from '@screenplay';
import { API_URL, Account, NewCompany, PASSWORD, Stage, token } from '@support';

type Company = Pick<NewCompany, 'id' | 'name' | 'admin'>;

const tokenOf = (link: string) => new URL(link, 'http://localhost').searchParams.get('token');

/** Invita por la API y devuelve el enlace del correo nuevo (no uno anterior). */
export async function inviteByApi(stage: Stage, company: Company, email: string, roleKey: string): Promise<string> {
  const mail = new ReadTheMail();
  const links = () =>
    mail
      .sentTo(email)
      .map((m) => /href="[^"]*?(\/invitacion[^"]*)"/.exec(m.html)?.[1]?.replaceAll('&amp;', '&'))
      .filter((l): l is string => !!l);
  const before = new Set(links());
  await stage.apiOf(company.admin).post(`/tenants/${company.id}/invitations`, { email, role_key: roleKey });
  const fresh = () => links().find((l) => !before.has(l)) ?? null;
  await expect.poll(fresh, { message: `invitación nueva para ${email}`, timeout: 20_000 }).not.toBeNull();
  return fresh()!;
}

/** Suma a una empresa a alguien que ya tiene cuenta (acepta por la API). */
export async function joinByApi(stage: Stage, company: Company, account: Account, roleKey: string): Promise<void> {
  const link = await inviteByApi(stage, company, account.email, roleKey);
  await accept(link, {});
}

async function accept(link: string, extra: { full_name?: string }): Promise<void> {
  const res = await fetch(`${API_URL}/auth/invitations/accept`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...extra, token: tokenOf(link), password: PASSWORD, device: { id: token(), name: 'Pruebas', platform: 'web' } }),
  });
  if (!res.ok) throw new Error(`No se pudo aceptar la invitación: ${res.status} ${await res.text()}`);
}

/** La administradora suspende a esa persona (se le cierran las sesiones). */
export async function suspendByApi(stage: Stage, company: Company, member: Account): Promise<void> {
  const api = stage.apiOf(company.admin);
  const list = await api.get<{ items: { id: string; email: string }[] }>(`/tenants/${company.id}/members`, { limit: 200 });
  const found = list.items.find((m) => m.email === member.email);
  if (!found) throw new Error(`${member.email} no está en la empresa.`);
  await api.post(`/tenants/${company.id}/members/${found.id}/suspend`);
}
