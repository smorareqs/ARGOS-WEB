import { NewCompany, Stage, dayFromToday } from '@support';

/** Le crea ficha laboral. */
export async function giveStaffRecord(stage: Stage, company: NewCompany, email: string): Promise<void> {
  const api = stage.apiOf(company.admin);
  const members = await api.get<{ items: { user_id: string; email: string }[] }>(`/tenants/${company.id}/members`, { limit: 200 });
  await api.post('/employees', {
    user_id: members.items.find((m) => m.email === email)!.user_id,
    position: 'Equipo',
    hire_date: dayFromToday(-30),
    pay_type: 'fixed_monthly',
    pay_rate: 3000,
  });
}
