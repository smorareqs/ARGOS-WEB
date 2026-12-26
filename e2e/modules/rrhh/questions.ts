import { CallTheApi, Question } from '@screenplay';

/** Lo que quedó guardado, preguntado a la API con la cuenta de quien mira. */
export const Saved = <T>(what: string, read: (api: CallTheApi) => Promise<T>) =>
  Question.about(what, (actor) => read(CallTheApi.as(actor)));

export interface Attendance {
  readonly items: { readonly employee_id: string; readonly worked_minutes: number | null; readonly edit_reason: string | null }[];
}

export const TheAttendance = (employeeId: string, date: string) =>
  Saved('los marcajes guardados', async (api) =>
    (await api.get<Attendance>('/attendance', { from: date, to: date, limit: 500 })).items
      .filter((r) => r.employee_id === employeeId)
      .map((r) => ({ minutes: r.worked_minutes, reason: r.edit_reason })),
  );

export interface Period {
  readonly id: string;
  readonly name: string;
  readonly status: string;
  readonly entries: {
    readonly id: string;
    readonly full_name: string;
    readonly base_amount: number;
    readonly overtime_amount: number;
    readonly incentive_bonus_amount: number;
    readonly net_amount: number;
    readonly notes: string | null;
  }[];
}

export const ThePeriods = Saved('los períodos guardados', async (api) =>
  (await api.get<{ items: Period[] }>('/payroll/periods')).items.map((p) => ({ name: p.name, status: p.status })),
);

export const ThePeriod = (id: () => string) => Saved('el período guardado', (api) => api.get<Period>(`/payroll/periods/${id()}`));
