import { Injectable, inject } from '@angular/core';
import { RoleKey } from '../../../core/auth/permissions';
import { SessionStore } from '../../../core/store/session.store';
import { mockTenantKey } from '../../../core/mocks/demo-seed';
import { opsPeople } from '../../../core/mocks/demo-ops';
import { MockTable, latency, uid } from '../../../core/mocks/mock-utils';
import { ApiError } from '../../../core/http/api-error';
import { addDays, dayKey, toDayKey } from '../../../shared/utils/time';
import {
  ApproveBody,
  Area,
  DayKind,
  EmployeeRequest,
  PlanDay,
  Roster,
  RosterDay,
  RotationOwner,
  Shift,
  ShiftDraft,
  ShiftTemplate,
  VacationBalance,
} from '../models/plan.model';
import { PlanApi, RequestFilter } from './plan-api.service';

const AREA_OF: Partial<Record<RoleKey, Area>> = {
  cleaner: 'housekeeping', housekeeper: 'housekeeping', maintenance: 'maintenance', maintenance_lead: 'maintenance',
  security: 'security', supervisor: 'admin', admin: 'admin',
};
const POSITION: Partial<Record<RoleKey, string>> = {
  cleaner: 'Colaboradora de limpieza', housekeeper: 'Ama de llaves', maintenance: 'Técnico de mantenimiento',
  maintenance_lead: 'Jefe de mantenimiento', security: 'Agente de seguridad', supervisor: 'Supervisor de operaciones',
};

/** Una celda armada a mano (roster_entries). */
interface MockEntry {
  kind: DayKind;
  template_id: string | null;
  starts_at: string | null;
  ends_at: string | null;
  note: string | null;
}

interface MockData {
  shifts: ShiftTemplate[];
  people: RotationOwner[];
  requests: EmployeeRequest[];
  /** `empleado|fecha` → celda armada. */
  entries: Record<string, MockEntry>;
}

const SEED_SHIFTS: readonly Omit<ShiftTemplate, 'id' | 'people_count'>[] = [
  { name: 'Mañana', code: 'M', starts_at: '07:00', ends_at: '15:00', color: 'sun', is_active: true, crosses_midnight: false, hours: 8 },
  { name: 'Tarde', code: 'T', starts_at: '15:00', ends_at: '23:00', color: 'sky', is_active: true, crosses_midnight: false, hours: 8 },
  { name: 'Noche', code: 'N', starts_at: '23:00', ends_at: '07:00', color: 'night', is_active: true, crosses_midnight: true, hours: 8 },
  { name: 'Guardia 24 h', code: '24', starts_at: '07:00', ends_at: '07:00', color: 'terracotta', is_active: true, crosses_midnight: true, hours: 24 },
  // La nomenclatura del cliente (su hoja "Calendario de Horarios", fase07.md §4.7).
  { name: 'Día completo', code: 'DC', starts_at: '07:30', ends_at: '16:30', color: 'sage', is_active: true, crosses_midnight: false, hours: 9 },
  { name: 'Media jornada', code: 'MJ', starts_at: '07:30', ends_at: '11:30', color: 'sun', is_active: true, crosses_midnight: false, hours: 4 },
  { name: 'Oficina', code: 'OF', starts_at: '07:30', ends_at: '16:30', color: 'olive', is_active: true, crosses_midnight: false, hours: 9 },
  { name: 'Garita', code: 'G', starts_at: '16:00', ends_at: '07:00', color: 'slate', is_active: true, crosses_midnight: true, hours: 15 },
  { name: 'Entre Arenas', code: 'EA', starts_at: '07:30', ends_at: '16:30', color: 'aqua', is_active: true, crosses_midnight: false, hours: 9 },
];

/** Celdas de la hoja del cliente: sigla de la leyenda o día sin turno, otro horario y nota. */
const TOKENS: Record<string, { code?: string; kind?: DayKind; starts?: string; ends?: string; note?: string }> = {
  DC: { code: 'DC' }, DC8: { code: 'DC', starts: '08:00', ends: '17:00' }, R3: { code: 'DC', starts: '09:00', ends: '17:00', note: 'Repone 3 horas' },
  MJ: { code: 'MJ' }, MJT: { code: 'MJ', starts: '11:30', ends: '16:30' }, MJ12: { code: 'MJ', starts: '07:30', ends: '12:00' }, MJ8: { code: 'MJ', starts: '08:00', ends: '12:00' },
  OF: { code: 'OF' }, OFB: { code: 'OF', note: 'Breogán' }, G: { code: 'G' }, EA: { code: 'EA' },
  D: { kind: 'rest' }, P: { kind: 'leave' }, A: { kind: 'holiday' },
};

/**
 * Semanas de la hoja del cliente (diciembre de 2026: semanas #2, #3 y #4, y
 * una de fin de año con Entre Arenas y el asueto del 1 de enero). Una fila
 * por persona, en el orden de SHEET_ROWS (en la hoja: Glenda, Claudia,
 * Azucena, Waleska, Eduardo y Gilma).
 */
const SHEET_WEEKS: readonly (readonly string[])[] = [
  ['DC DC MJ D DC DC DC8', 'MJ DC DC DC DC MJ D', 'OF OFB OF DC DC D DC8', 'DC D MJ R3 DC DC DC8', 'DC DC DC MJ D DC DC8', 'DC DC DC D MJ DC DC8'],
  ['DC P P P DC DC DC8', 'DC DC DC DC DC DC D', 'DC MJ DC DC MJ D DC8', 'DC DC D MJ DC DC DC8', 'DC D MJ DC DC DC DC8', 'DC DC DC D MJT DC DC8'],
  ['DC DC DC DC D DC DC8', 'MJ DC DC DC DC DC D', 'OF OFB MJ12 D DC DC DC8', 'D MJ DC DC DC DC DC8', 'DC G G DC DC D MJ8', 'DC DC DC MJ D DC DC8'],
  ['DC EA EA EA D MJ DC8', 'DC DC DC MJ A DC D', 'OF OF OF DC A MJ D', 'DC DC D MJ A DC DC8', 'MJ D DC DC A DC DC8', 'DC DC DC D A DC DC8'],
];
/** Quién lleva cada fila de la hoja en la demo (por persona demo; si falta, la siguiente de limpieza). */
const SHEET_ROWS = ['us_maria', 'us_sofia', 'us_elena', 'us_luis', 'us_diego', 'us_mario'];

/**
 * Lunes de la semana #3 de diciembre de 2026 (la de la hoja) si hoy cae entre
 * la semana #2 y la de fin de año; si no, el lunes de esta semana.
 */
function sheetAnchor(): string {
  const now = monday();
  return now >= '2026-12-07' && now <= '2026-12-28' ? '2026-12-14' : now;
}

function seedEntries(shifts: readonly ShiftTemplate[], people: readonly RotationOwner[]): Record<string, MockEntry> {
  const code = new Map(shifts.map((s) => [s.code, s.id]));
  const pool = [...people].sort((a, b) => Number(b.area === 'housekeeping') - Number(a.area === 'housekeeping'));
  const rows: (RotationOwner | undefined)[] = SHEET_ROWS.map((id) => people.find((p) => p.id === `emp_${id}`));
  for (let i = 0; i < rows.length; i++) rows[i] ??= pool.find((p) => !rows.includes(p));
  const out: Record<string, MockEntry> = {};
  const first = addDays(new Date(`${sheetAnchor()}T12:00:00`), -7);
  SHEET_WEEKS.forEach((week, w) =>
    week.forEach((row, r) => {
      const who = rows[r];
      if (!who) return;
      row.split(' ').forEach((tok, d) => {
        const t = TOKENS[tok];
        const date = toDayKey(addDays(first, w * 7 + d));
        out[`${who.id}|${date}`] = {
          kind: t.kind ?? 'shift', template_id: t.code ? (code.get(t.code) ?? null) : null,
          starts_at: t.starts ?? null, ends_at: t.ends ?? null, note: t.note ?? null,
        };
      });
    }),
  );
  return out;
}

function monday(): string {
  const d = new Date();
  return toDayKey(addDays(d, -((d.getDay() + 6) % 7)));
}

function seed(tenant: string): MockData[] {
  const shifts = SEED_SHIFTS.map((s, i) => ({ ...s, id: `st_${tenant}_${i}`, people_count: 0 }));
  const [m, t, , g] = shifts.map((s) => s.id);
  const staff = opsPeople(tenant, ['housekeeper', 'cleaner', 'maintenance_lead', 'maintenance', 'security', 'supervisor']);
  const start = monday();
  let cleaners = 0;
  const people: RotationOwner[] = staff.map((p) => {
    let rotation: RotationOwner['rotation'] = null;
    if (p.role === 'cleaner' && cleaners < 2) {
      rotation = { starts_on: start, cycle_days: 6, slots: cleaners === 0 ? [m, m, t, t, null, null] : [t, t, null, null, m, m] };
      cleaners++;
    } else if (p.role === 'security') {
      rotation = { starts_on: start, cycle_days: 3, slots: [g, null, null] };
    }
    return { id: `emp_${p.id}`, full_name: p.name, position: POSITION[p.role] ?? 'Colaborador', area: AREA_OF[p.role] ?? 'other', rotation };
  });
  const now = new Date().toISOString();
  // Las solicitudes van por rol (no por posición) para que cada jefatura tenga
  // pendientes de su propia gente: limpieza para el ama de llaves, mantenimiento
  // para el jefe de mantenimiento.
  const ofRole = (role: RoleKey, n = 0) => staff.filter((p) => p.role === role)[n];
  let number = 0;
  const req = (who: { id: string } | undefined, over: Partial<EmployeeRequest>): EmployeeRequest | null => {
    const e = who && people.find((p) => p.id === `emp_${who.id}`);
    if (!e) return null;
    return {
      id: uid('rq'), number: ++number, type: 'vacation', status: 'pending',
      employee: { id: e.id, user_id: e.id.slice(4), full_name: e.full_name, position: e.position, area: e.area },
      starts_on: dayKey(21), ends_on: dayKey(30), start_time: null, end_time: null, days: 8, leave_reason: null, with_pay: true,
      peer: null, peer_date: null, peer_responded_at: null, note: null, decision_note: null, decided_by_name: null, decided_at: null,
      file_url: null, created_at: now, updated_at: now, can: { approve: true, reject: true, cancel: false, respond: false },
      ...over,
    };
  };
  const requests = [
    req(ofRole('cleaner', 0), { note: 'Viaje a Xela con mi familia.' }),
    req(ofRole('cleaner', 1), { type: 'leave', leave_reason: 'medical', starts_on: dayKey(2), ends_on: dayKey(2), start_time: '08:00', end_time: '10:30', days: 0.5, note: 'Cita en el centro de salud.' }),
    req(ofRole('maintenance'), { type: 'leave', leave_reason: 'igss', starts_on: dayKey(3), ends_on: dayKey(3), days: 1, note: 'Consulta de seguimiento en el IGSS.' }),
    req(ofRole('security'), { starts_on: dayKey(24), ends_on: dayKey(27), days: 4, note: 'Boda de mi hermano en Cobán.' }),
    req(ofRole('cleaner', 2), { status: 'approved', starts_on: dayKey(35), ends_on: dayKey(37), days: 3, decided_by_name: ofRole('housekeeper')?.name ?? 'Ana López', decided_at: now, can: { approve: false, reject: false, cancel: false, respond: false } }),
  ].filter((r): r is EmployeeRequest => !!r);
  return [{ shifts, people, requests, entries: seedEntries(shifts, people) }];
}

/** Turnos, rotaciones y solicitudes simulados por empresa (modo demo). */
@Injectable()
export class MockPlanApi extends PlanApi {
  private readonly session = inject(SessionStore);

  private table(): MockTable<MockData> {
    const t = mockTenantKey(this.session.tenant());
    // v2: suma el cuadro armado a mano; quien ya abrió la demo recibe la semilla nueva.
    return new MockTable<MockData>(`plan_v2_${t}`, () => seed(t));
  }
  private data(): MockData {
    return this.table().all()[0];
  }
  private save(d: MockData): void {
    this.table().save([d]);
  }

  /** Área que ve la sesión, como en la API: todas con `hr.requests.manage` o si es de administración; si no, la de su rol. */
  private scope(): Area | null {
    if (this.session.can('hr.requests.manage') || this.session.can('hr.schedules.manage')) return null;
    const role = this.session.user()?.roleKey;
    const area = (role && AREA_OF[role]) || null;
    return area === 'admin' ? null : area;
  }

  /** Puede armar el cuadro de esa área (hr.schedules.manage: todas; hr.schedules.team: la suya). */
  private plans(area: Area): boolean {
    if (this.session.can('hr.schedules.manage')) return true;
    if (!this.session.can('hr.schedules.team')) return false;
    const scope = this.scope();
    return !scope || scope === area;
  }

  async requests(f: RequestFilter = {}): Promise<EmployeeRequest[]> {
    await latency(300, 600);
    const area = this.scope();
    return this.data()
      .requests.filter((r) => (!area || r.employee.area === area) && (!f.status || r.status === f.status) && (!f.type || r.type === f.type) && (!f.employee_id || r.employee.id === f.employee_id))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  private decide(id: string, patch: Partial<EmployeeRequest>): EmployeeRequest {
    const d = this.data();
    const i = d.requests.findIndex((r) => r.id === id);
    if (i < 0) throw new ApiError(404, 'La solicitud no existe.');
    if (d.requests[i].status !== 'pending' && patch.status !== 'cancelled') throw new ApiError(409, 'La solicitud ya no está pendiente.');
    const r: EmployeeRequest = {
      ...d.requests[i], ...patch, decided_by_name: this.session.user()?.nombre ?? 'Tú', decided_at: new Date().toISOString(),
      updated_at: new Date().toISOString(), can: { approve: false, reject: false, cancel: false, respond: false },
    };
    d.requests[i] = r;
    this.save(d);
    return r;
  }
  async approve(id: string, b: ApproveBody): Promise<EmployeeRequest> {
    await latency(350, 600);
    const cur = this.data().requests.find((r) => r.id === id);
    return this.decide(id, { status: 'approved', decision_note: b.note ?? null, days: b.days ?? cur?.days ?? 0, with_pay: b.with_pay ?? cur?.with_pay ?? null });
  }
  async reject(id: string, note: string): Promise<EmployeeRequest> {
    await latency(350, 600);
    return this.decide(id, { status: 'rejected', decision_note: note });
  }
  async cancel(id: string): Promise<EmployeeRequest> {
    await latency(350, 600);
    return this.decide(id, { status: 'cancelled' });
  }

  async balance(employeeId: string): Promise<VacationBalance> {
    await latency(200, 400);
    const mine = this.data().requests.filter((r) => r.employee.id === employeeId && r.type === 'vacation');
    const taken = mine.filter((r) => r.status === 'approved').reduce((s, r) => s + r.days, 0);
    const pending = mine.filter((r) => r.status === 'pending').reduce((s, r) => s + r.days, 0);
    return { employee_id: employeeId, hire_date: '2024-03-11', years: 2, per_year: 15, earned: 30, taken, pending, available: 30 - taken - pending, next_on: '2027-03-11' };
  }

  async roster(from: string, to: string, area?: Area): Promise<Roster> {
    await latency(300, 600);
    const d = this.data();
    const byId = new Map(d.shifts.map((s) => [s.id, s]));
    const toShift = (s: ShiftTemplate): Shift => ({ template_id: s.id, label: s.name, code: s.code, color: s.color, starts_at: s.starts_at, ends_at: s.ends_at, crosses_midnight: s.crosses_midnight });
    const weekly = (wd: number): Shift | null =>
      wd === 0 ? null : { template_id: null, label: wd === 6 ? '08:00–12:00' : '07:00–15:00', code: '', color: 'teal', starts_at: wd === 6 ? '08:00' : '07:00', ends_at: wd === 6 ? '12:00' : '15:00', crosses_midnight: false };
    const only = this.scope() ?? area;
    const people = d.people
      .filter((p) => !only || p.area === only)
      .map((p) => {
        const days: RosterDay[] = [];
        for (let x = new Date(`${from}T12:00:00`); toDayKey(x) <= to; x = addDays(x, 1)) {
          const date = toDayKey(x);
          let shift: Shift | null;
          if (p.rotation) {
            const n = Math.round((x.getTime() - new Date(`${p.rotation.starts_on}T12:00:00`).getTime()) / 864e5);
            const id = p.rotation.slots[((n % p.rotation.cycle_days) + p.rotation.cycle_days) % p.rotation.cycle_days];
            const t = id ? byId.get(id) : undefined;
            shift = t ? toShift(t) : null;
          } else shift = weekly(x.getDay());
          const abs = d.requests.find((r) => r.employee.id === p.id && r.status === 'approved' && r.type !== 'shift_swap' && r.starts_on <= date && r.ends_on >= date);
          const entry = d.entries[`${p.id}|${date}`];
          let kind: DayKind = shift ? 'shift' : 'rest';
          let note: string | null = null;
          if (entry) {
            kind = entry.kind;
            note = entry.note;
            shift = null;
            if (entry.kind === 'shift') {
              const t = entry.template_id ? byId.get(entry.template_id) : undefined;
              const starts = entry.starts_at ?? t?.starts_at ?? '07:30';
              const ends = entry.ends_at ?? t?.ends_at ?? '16:30';
              shift = { template_id: t?.id ?? null, label: t?.name ?? `${starts}–${ends}`, code: t?.code ?? '', color: t?.color ?? 'teal', starts_at: starts, ends_at: ends, crosses_midnight: ends <= starts };
            }
          }
          days.push({
            date, shift, kind, note, source: entry ? 'plan' : p.rotation ? 'rotation' : 'weekly',
            absence: abs ? { request_id: abs.id, type: abs.type as 'vacation' | 'leave', reason: abs.leave_reason, start_time: abs.start_time, end_time: abs.end_time } : null,
          });
        }
        return {
          employee_id: p.id, user_id: p.id.slice(4), full_name: p.full_name, position: p.position, area: p.area,
          mode: p.rotation ? ('rotating' as const) : ('weekly' as const), can_plan: this.plans(p.area), days,
        };
      });
    return { from, to, today: dayKey(), people };
  }

  async plan(days: readonly PlanDay[]): Promise<Roster> {
    await latency(250, 450);
    const d = this.data();
    const active = new Set(d.shifts.filter((s) => s.is_active).map((s) => s.id));
    days.forEach((c, i) => {
      const p = d.people.find((x) => x.id === c.employee_id);
      if (!p || !this.plans(p.area)) throw new ApiError(404, 'Ese colaborador no existe.');
      if (c.kind === 'shift' && c.shift_template_id && !active.has(c.shift_template_id)) {
        throw new ApiError(422, 'Revisa los datos.', [{ location: `body.days[${i}].shift_template_id`, message: 'Ese turno no existe o está apagado.' }]);
      }
    });
    for (const c of days) {
      const key = `${c.employee_id}|${c.date}`;
      if (c.kind === 'clear') delete d.entries[key];
      else d.entries[key] = { kind: c.kind, template_id: c.shift_template_id ?? null, starts_at: c.starts_at ?? null, ends_at: c.ends_at ?? null, note: c.note?.trim() || null };
    }
    this.save(d);
    const dates = days.map((c) => c.date).sort();
    const ids = new Set(days.map((c) => c.employee_id));
    const r = await this.roster(dates[0], dates[dates.length - 1]);
    return { ...r, people: r.people.filter((p) => ids.has(p.employee_id)) };
  }

  async copyWeek(from: string, to: string, area?: Area): Promise<Roster> {
    await latency(300, 500);
    const d = this.data();
    const offset = Math.round((new Date(`${to}T12:00:00`).getTime() - new Date(`${from}T12:00:00`).getTime()) / 864e5);
    const who = d.people.filter((p) => this.plans(p.area) && (!area || p.area === area));
    const inWeek = (date: string, start: string) => date >= start && date <= toDayKey(addDays(new Date(`${start}T12:00:00`), 6));
    const source = Object.entries(d.entries).filter(([k, e]) => {
      const [emp, date] = k.split('|');
      return who.some((p) => p.id === emp) && inWeek(date, from) && (e.kind === 'shift' || e.kind === 'rest');
    });
    if (!source.length) throw new ApiError(422, 'Revisa los datos.', [{ location: 'body.from', message: 'La semana que quieres copiar no tiene nada armado.' }]);
    for (const k of Object.keys(d.entries)) {
      const [emp, date] = k.split('|');
      if (who.some((p) => p.id === emp) && inWeek(date, to)) delete d.entries[k];
    }
    for (const [k, e] of source) {
      const [emp, date] = k.split('|');
      d.entries[`${emp}|${toDayKey(addDays(new Date(`${date}T12:00:00`), offset))}`] = { ...e, note: null };
    }
    this.save(d);
    const r = await this.roster(to, toDayKey(addDays(new Date(`${to}T12:00:00`), 6)), area);
    return { ...r, people: r.people.filter((p) => who.some((x) => x.id === p.employee_id)) };
  }

  async shifts(): Promise<ShiftTemplate[]> {
    await latency(200, 400);
    const d = this.data();
    return d.shifts.map((s) => ({ ...s, people_count: d.people.filter((p) => p.rotation?.slots.includes(s.id)).length }));
  }
  private checkCode(d: MockData, code: string, self?: string): void {
    if (d.shifts.some((s) => s.code.toUpperCase() === code.toUpperCase() && s.id !== self)) {
      throw new ApiError(422, 'Revisa los datos.', [{ location: 'body.code', message: 'Ya hay un turno con esa sigla.' }]);
    }
  }
  async createShift(draft: ShiftDraft): Promise<ShiftTemplate> {
    await latency(300, 500);
    const d = this.data();
    this.checkCode(d, draft.code);
    const s: ShiftTemplate = { ...draft, code: draft.code.toUpperCase(), id: uid('st'), is_active: true, crosses_midnight: draft.ends_at <= draft.starts_at, hours: hoursOf(draft.starts_at, draft.ends_at), people_count: 0 };
    d.shifts.push(s);
    this.save(d);
    return s;
  }
  async updateShift(id: string, draft: Partial<ShiftDraft>): Promise<ShiftTemplate> {
    await latency(300, 500);
    const d = this.data();
    const i = d.shifts.findIndex((s) => s.id === id);
    if (i < 0) throw new ApiError(404, 'El turno no existe.');
    if (draft.code) this.checkCode(d, draft.code, id);
    const n = { ...d.shifts[i], ...draft };
    d.shifts[i] = { ...n, code: n.code.toUpperCase(), crosses_midnight: n.ends_at <= n.starts_at, hours: hoursOf(n.starts_at, n.ends_at) };
    this.save(d);
    return d.shifts[i];
  }

  async rotations(): Promise<RotationOwner[]> {
    await latency(200, 400);
    const area = this.scope();
    return this.data().people.filter((p) => !area || p.area === area);
  }
  async setRotation(employeeId: string, startsOn: string, slots: readonly (string | null)[]): Promise<RotationOwner> {
    await latency(300, 500);
    if (!slots.some((s) => s)) throw new ApiError(422, 'Revisa los datos.', [{ location: 'body.slots', message: 'El ciclo necesita al menos un día con turno y hasta 56 días.' }]);
    return this.patchPerson(employeeId, { starts_on: startsOn, cycle_days: slots.length, slots: [...slots] });
  }
  async clearRotation(employeeId: string): Promise<RotationOwner> {
    await latency(300, 500);
    return this.patchPerson(employeeId, null);
  }
  private patchPerson(id: string, rotation: RotationOwner['rotation']): RotationOwner {
    const d = this.data();
    const i = d.people.findIndex((p) => p.id === id);
    if (i < 0) throw new ApiError(404, 'Esa persona no tiene ficha laboral.');
    d.people[i] = { ...d.people[i], rotation };
    this.save(d);
    return d.people[i];
  }
}

function hoursOf(a: string, b: string): number {
  const m = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  const diff = m(b) - m(a);
  return Math.round(((diff <= 0 ? diff + 1440 : diff) / 60) * 10) / 10;
}
