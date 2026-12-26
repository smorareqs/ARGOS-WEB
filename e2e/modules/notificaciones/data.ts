import { expect } from '@playwright/test';
import { Account, NewCompany, Stage, dayFromToday, token } from '@support';
import { Question } from '@screenplay';
import { giveStaffRecord } from '../chat/members';

export interface Operation {
  readonly company: NewCompany;
  readonly admin: Account;
  readonly property: { readonly id: string; readonly code: string };
}

/** Una empresa propia con una propiedad. */
export async function anOperation(stage: Stage): Promise<Operation> {
  const company = await stage.newCompany();
  const code = `N${token()}`.toUpperCase().slice(0, 12);
  const property = await stage.apiOf(company.admin).post<{ id: string }>('/properties', { code, name: `Casa ${code}`, type: 'house' });
  return { company, admin: company.admin, property: { id: property.id, code } };
}

export async function staff(stage: Stage, op: Operation, role: string): Promise<Account & { readonly userId: string }> {
  const account = await stage.newMember(op.company, role, 'Equipo');
  await giveStaffRecord(stage, op.company, account.email);
  const members = await stage
    .apiOf(op.admin)
    .get<{ items: { user_id: string; email: string }[] }>(`/tenants/${op.company.id}/members`, { limit: 200 });
  const userId = members.items.find((m) => m.email === account.email)!.user_id;
  await stage.apiOf(op.admin).put(`/property-assignments/${userId}`, { property_ids: [op.property.id] });
  return { ...account, userId };
}

export async function assignTicket(stage: Stage, op: Operation, to: { userId: string }, title: string): Promise<string> {
  const api = stage.apiOf(op.admin);
  const ticket = await api.post<{ id: string }>('/tickets', { property_id: op.property.id, title, urgency: 'medium' });
  await api.post(`/tickets/${ticket.id}/assign`, { assignee_id: to.userId });
  return ticket.id;
}

export async function assignTask(stage: Stage, op: Operation, to: { userId: string }, inDays = 0): Promise<string> {
  const task = await stage.apiOf(op.admin).post<{ id: string }>('/tasks', {
    type: 'deep_cleaning',
    property_id: op.property.id,
    date: dayFromToday(inDays),
    start: '09:00',
    end: '11:00',
    assignee_id: to.userId,
  });
  return task.id;
}

/** Espera a que el aviso ya esté guardado, para que la pantalla lo encuentre al cargar. */
export async function waitForNotice(stage: Stage, who: Account, type: string): Promise<{ id: string; title: string; data: { route: string } }> {
  const api = stage.apiOf(who);
  const find = async () =>
    (await api.get<{ items: { id: string; type: string; title: string; data: { route: string } }[] }>('/notifications')).items.find(
      (n) => n.type === type,
    );
  await expect.poll(async () => !!(await find()), { message: `aviso ${type} para ${who.email}` }).toBe(true);
  return (await find())!;
}

export const unreadCount = (stage: Stage, who: Account) =>
  Question.about(`cuántos avisos sin leer tiene ${who.name}`, async () => (await stage.apiOf(who).get<{ unread: number }>('/notifications')).unread);

/** Si ese aviso ya quedó leído para esa persona. */
export const isRead = (stage: Stage, who: Account, id: string) =>
  Question.about(`si ${who.name} ya leyó el aviso`, async () =>
    (await stage.apiOf(who).get<{ items: { id: string; read_at: string | null }[] }>('/notifications')).items.some(
      (n) => n.id === id && !!n.read_at,
    ),
  );
