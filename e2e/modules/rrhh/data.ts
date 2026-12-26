import { Account, NewCompany, Stage, dayFromToday } from '@support';

export interface Person {
  readonly account: Account;
  readonly name: string;
  readonly userId: string;
  readonly employeeId: string;
}

export interface Office {
  readonly company: NewCompany;
  readonly people: Person[];
}

/** Empresa propia con colaboradoras de limpieza que ya tienen ficha laboral (Q 3,500 al mes). */
export async function anOffice(stage: Stage, names: readonly string[] = ['Lucía']): Promise<Office> {
  const company = await stage.newCompany();
  const api = stage.apiOf(company.admin);
  const people: Person[] = [];
  for (const first of names) {
    const account = await stage.newMember(company, 'cleaner', first);
    const members = await api.get<{ id: string; name: string }[]>('/tasks/assignables');
    const userId = members.find((m) => m.name === account.name)!.id;
    const employee = await api.post<{ id: string }>('/employees', {
      user_id: userId,
      position: 'Limpieza',
      hire_date: dayFromToday(-400),
      pay_type: 'fixed_monthly',
      pay_rate: 3500,
      on_payroll: true,
      area: 'housekeeping',
      schedule: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, starts_at: '07:00', ends_at: '15:00' })),
    });
    people.push({ account, name: account.name, userId, employeeId: employee.id });
  }
  return { company, people };
}

/** El lunes de la semana que está `weeks` semanas después de la actual. */
export function monday(weeks = 0): string {
  const today = new Date(`${dayFromToday(0)}T12:00:00Z`);
  today.setUTCDate(today.getUTCDate() - ((today.getUTCDay() + 6) % 7) + weeks * 7);
  return today.toISOString().slice(0, 10);
}

export const plusDays = (date: string, days: number): string => new Date(Date.parse(`${date}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Ayer, salvo que sea de otro mes: la asistencia muestra el mes en curso. */
export function aRecentDay(): { date: string; in: string; out: string } {
  const yesterday = dayFromToday(-1);
  return yesterday.slice(0, 7) === dayFromToday(0).slice(0, 7)
    ? { date: yesterday, in: '07:00', out: '15:00' }
    : { date: dayFromToday(0), in: '00:01', out: '00:02' };
}
