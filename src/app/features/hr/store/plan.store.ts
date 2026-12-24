import { Injectable, computed, inject, signal } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';
import { SessionStore } from '../../../core/store/session.store';
import { ApiError, toApiError } from '../../../core/http/api-error';
import { addDays, toDayKey } from '../../../shared/utils/time';
import { PlanApi } from '../services/plan-api.service';
import { ApproveBody, Area, Brush, EmployeeRequest, PlanDay, Roster, RosterDay, RotationOwner, Shift, ShiftDraft, ShiftTemplate, VacationBalance } from '../models/plan.model';
import { ConfirmService } from '../../../core/services/confirm.service';
import { tr } from '../../../core/i18n/i18n';

/** Vista del cuadro: la semana como la arma el cliente, o dos semanas compactas. */
export type RosterView = 'week' | 'fortnight';
const VIEW_KEY = 'argos.roster.view';

/**
 * Tienda de las pestañas Solicitudes y Turnos de RRHH (fase07.md §5). Vive con
 * la pantalla de RRHH.
 */
@Injectable()
export class PlanStore {
  private readonly api = inject(PlanApi);
  private readonly toast = inject(ToastService);
  private readonly session = inject(SessionStore);
  private readonly confirm = inject(ConfirmService);

  readonly canDecide = computed(() => this.session.canAny(['hr.requests.team', 'hr.requests.manage']));
  readonly canSchedules = computed(() => this.session.can('hr.schedules.manage'));
  /** Arma el cuadro día por día: todas las áreas o la suya (fase07.md §4.7). */
  readonly canPlan = computed(() => this.session.canAny(['hr.schedules.manage', 'hr.schedules.team']));
  readonly canRoster = computed(() => this.canDecide() || this.canPlan());

  readonly requests = signal<EmployeeRequest[] | null>(null);
  readonly roster = signal<Roster | null>(null);
  readonly shifts = signal<ShiftTemplate[]>([]);
  readonly people = signal<RotationOwner[]>([]);
  readonly balances = signal<Record<string, VacationBalance>>({});
  readonly error = signal<string | null>(null);
  readonly busy = signal<string | null>(null);
  readonly saveError = signal<ApiError | null>(null);
  /** Los turnos de la empresa ya llegaron (para abrir sus formularios con datos). */
  readonly shiftsReady = signal(false);
  /** Áreas que alcanza a ver quien mira el cuadro (sale de la primera carga sin filtro). */
  readonly areas = signal<Area[]>([]);

  /** Lunes del primer día del cuadro. */
  readonly from = signal(mondayKey(new Date()));
  readonly area = signal<Area | ''>('');
  readonly view = signal<RosterView>(readView());
  readonly days = computed(() => (this.view() === 'week' ? 7 : 14));
  readonly to = computed(() => toDayKey(addDays(new Date(`${this.from()}T12:00:00`), this.days() - 1)));
  /** Con qué se está pintando el cuadro (null = tocar una celda la abre). */
  readonly brush = signal<Brush | null>(null);
  /** Celdas que se están guardando (`empleado|fecha`). */
  readonly saving = signal<ReadonlySet<string>>(new Set());

  readonly pending = computed(() => (this.requests() ?? []).filter((r) => r.status === 'pending' && r.can.approve));

  async loadRequests(): Promise<void> {
    if (!this.canDecide()) return;
    try {
      this.requests.set(await this.api.requests());
      this.error.set(null);
    } catch (e) {
      this.error.set(toApiError(e).detail);
    }
  }

  async loadRoster(): Promise<void> {
    if (!this.canRoster()) return;
    this.roster.set(null);
    try {
      const area = this.area() || undefined;
      const [roster, shifts] = await Promise.all([this.api.roster(this.from(), this.to(), area), this.api.shifts()]);
      this.roster.set(roster);
      this.shifts.set(shifts);
      this.shiftsReady.set(true);
      if (!area) this.areas.set([...new Set(roster.people.map((p) => p.area))]);
      if (this.canSchedules()) this.people.set(await this.api.rotations());
      this.error.set(null);
    } catch (e) {
      this.error.set(toApiError(e).detail);
    }
  }

  /** Avanza o retrocede una vista (una semana o dos). */
  step(dir: 1 | -1): void {
    this.from.set(toDayKey(addDays(new Date(`${this.from()}T12:00:00`), dir * this.days())));
    void this.loadRoster();
  }
  setView(v: RosterView): void {
    if (v === this.view()) return;
    this.view.set(v);
    if (v === 'fortnight') this.brush.set(null);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* sin almacenamiento: dura hasta recargar */
    }
    void this.loadRoster();
  }
  goToday(): void {
    this.from.set(mondayKey(new Date()));
    void this.loadRoster();
  }
  setArea(a: Area | ''): void {
    this.area.set(a);
    void this.loadRoster();
  }

  async balance(employeeId: string): Promise<void> {
    try {
      const b = await this.api.balance(employeeId);
      this.balances.update((m) => ({ ...m, [employeeId]: b }));
    } catch {
      /* sin saldo: la ficha muestra la solicitud igual */
    }
  }

  /** Quién más del área falta en esas fechas (aprobadas, sin contar la propia). */
  othersOut(r: EmployeeRequest): EmployeeRequest[] {
    return (this.requests() ?? []).filter(
      (o) => o.id !== r.id && o.type !== 'shift_swap' && o.status === 'approved' && o.employee.area === r.employee.area && o.starts_on <= r.ends_on && o.ends_on >= r.starts_on,
    );
  }

  private replace(r: EmployeeRequest): void {
    this.requests.update((list) => (list ?? []).map((x) => (x.id === r.id ? r : x)));
  }

  async approve(r: EmployeeRequest, body: ApproveBody): Promise<boolean> {
    return this.decide(r, () => this.api.approve(r.id, body), tr('Aprobaste la solicitud de {0}. Le llega el aviso a la app.', first(r.employee.full_name)));
  }
  async reject(r: EmployeeRequest, note: string): Promise<boolean> {
    return this.decide(r, () => this.api.reject(r.id, note), tr('Rechazaste la solicitud de {0}. Verá tu motivo en la app.', first(r.employee.full_name)));
  }
  async cancel(r: EmployeeRequest): Promise<boolean> {
    return this.decide(r, () => this.api.cancel(r.id), tr('Solicitud cancelada.'));
  }
  private async decide(r: EmployeeRequest, run: () => Promise<EmployeeRequest>, done: string): Promise<boolean> {
    this.busy.set(r.id);
    try {
      this.replace(await run());
      this.toast.success(done);
      if (r.type === 'vacation') void this.balance(r.employee.id);
      return true;
    } catch (e) {
      this.toast.error(toApiError(e).detail);
      void this.loadRequests();
      return false;
    } finally {
      this.busy.set(null);
    }
  }

  clearSaveError(): void {
    this.saveError.set(null);
  }

  /**
   * Arma celdas del cuadro. Pinta enseguida lo que ya se sabe (un turno o un
   * día sin turno) y al responder la API deja lo que quedó guardado; "volver a
   * su horario" espera la respuesta, porque el horario lo resuelve la API.
   */
  async plan(days: readonly PlanDay[]): Promise<boolean> {
    if (!days.length) return true;
    const keys = days.map((d) => `${d.employee_id}|${d.date}`);
    this.saving.update((s) => new Set([...s, ...keys]));
    const before = this.roster();
    this.patchDays(days.filter((d) => d.kind !== 'clear').map((d) => this.guess(d)));
    try {
      this.merge(await this.api.plan(days));
      return true;
    } catch (e) {
      this.roster.set(before);
      this.toast.error(reason(e));
      return false;
    } finally {
      this.saving.update((s) => new Set([...s].filter((k) => !keys.includes(k))));
    }
  }

  /** Copia lo armado la semana anterior a la que se mira (pregunta antes). */
  async copyPreviousWeek(): Promise<void> {
    const to = this.from();
    const from = toDayKey(addDays(new Date(`${to}T12:00:00`), -7));
    const ok = await this.confirm.ask({
      title: tr('Copiar la semana anterior'),
      message: tr('Se copian los turnos y descansos armados la semana pasada. Lo que ya tengas armado en esta semana se reemplaza. Los permisos, asuetos y notas no se copian.'),
      confirmLabel: tr('Copiar semana'),
      tone: 'primary',
    });
    if (!ok) return;
    this.busy.set('copy');
    try {
      const r = await this.api.copyWeek(from, to, this.area() || undefined);
      this.merge(r);
      this.toast.success(tr('Semana copiada. Revisa permisos y asuetos: esos no se copian.'));
    } catch (e) {
      this.toast.error(reason(e));
    } finally {
      this.busy.set(null);
    }
  }

  /** Celda que se espera tras armarla, para pintarla antes de que responda la API. */
  private guess(d: PlanDay): { employee: string; day: RosterDay } {
    let shift: Shift | null = null;
    if (d.kind === 'shift') {
      const t = d.shift_template_id ? this.shifts().find((s) => s.id === d.shift_template_id) : undefined;
      const starts = d.starts_at ?? t?.starts_at ?? '';
      const ends = d.ends_at ?? t?.ends_at ?? '';
      shift = {
        template_id: t?.id ?? null, label: t?.name ?? `${starts}–${ends}`, code: t?.code ?? '', color: t?.color ?? 'teal',
        starts_at: starts, ends_at: ends, crosses_midnight: ends <= starts,
      };
    }
    const kind = d.kind === 'clear' ? 'rest' : d.kind;
    return { employee: d.employee_id, day: { date: d.date, shift, kind, note: d.note ?? null, source: 'plan', absence: null } };
  }

  /** Reemplaza días del cuadro (conserva las ausencias aprobadas, que no cambian al armar). */
  private patchDays(list: readonly { employee: string; day: RosterDay }[]): void {
    const r = this.roster();
    if (!r || !list.length) return;
    const by = new Map(list.map((x) => [`${x.employee}|${x.day.date}`, x.day]));
    this.roster.set({
      ...r,
      people: r.people.map((p) => ({
        ...p,
        days: p.days.map((d) => {
          const n = by.get(`${p.employee_id}|${d.date}`);
          return n ? { ...n, absence: d.absence } : d;
        }),
      })),
    });
  }

  /** Mezcla en el cuadro lo que devolvió la API (personas y días que cambiaron). */
  private merge(part: Roster): void {
    const list = part.people.flatMap((p) => p.days.map((day) => ({ employee: p.employee_id, day })));
    const r = this.roster();
    if (!r) return;
    const by = new Map(list.map((x) => [`${x.employee}|${x.day.date}`, x.day]));
    this.roster.set({ ...r, people: r.people.map((p) => ({ ...p, days: p.days.map((d) => by.get(`${p.employee_id}|${d.date}`) ?? d) })) });
  }

  async saveShift(id: string | null, draft: ShiftDraft): Promise<boolean> {
    this.busy.set('shift');
    this.saveError.set(null);
    try {
      const s = id ? await this.api.updateShift(id, draft) : await this.api.createShift(draft);
      this.shifts.update((list) => (id ? list.map((x) => (x.id === id ? s : x)) : [...list, s]));
      this.toast.success(id ? tr('Turno {0} actualizado.', s.name) : tr('Turno {0} creado. Ya puedes usarlo en las rotaciones.', s.name));
      return true;
    } catch (e) {
      this.saveError.set(toApiError(e));
      return false;
    } finally {
      this.busy.set(null);
    }
  }

  async saveRotation(employeeId: string, startsOn: string, slots: readonly (string | null)[] | null): Promise<boolean> {
    this.busy.set('rotation');
    this.saveError.set(null);
    try {
      const p = slots ? await this.api.setRotation(employeeId, startsOn, slots) : await this.api.clearRotation(employeeId);
      this.people.update((list) => list.map((x) => (x.id === p.id ? p : x)));
      this.toast.success(slots ? tr('Rotación de {0} guardada.', first(p.full_name)) : tr('{0} vuelve a su horario semanal.', first(p.full_name)));
      void this.loadRoster();
      return true;
    } catch (e) {
      this.saveError.set(toApiError(e));
      return false;
    } finally {
      this.busy.set(null);
    }
  }
}

function first(name: string): string {
  return name.split(' ')[0];
}

function mondayKey(d: Date): string {
  return toDayKey(addDays(d, -((d.getDay() + 6) % 7)));
}

function readView(): RosterView {
  try {
    return localStorage.getItem(VIEW_KEY) === 'fortnight' ? 'fortnight' : 'week';
  } catch {
    return 'week';
  }
}

/** Lo que el toast dice de un error: el motivo del campo si lo hay (un 422 trae "Revisa los datos." de detalle). */
function reason(e: unknown): string {
  const err = toApiError(e);
  return err.errors[0]?.message ?? err.detail;
}
