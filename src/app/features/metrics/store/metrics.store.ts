import { Injectable, computed, inject, signal } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';
import { SessionStore } from '../../../core/store/session.store';
import { ApiError, toApiError } from '../../../core/http/api-error';
import { SelectOption } from '../../../shared/atoms/select/select.component';
import { Goal, GoalChanges, GoalDraft, Incentive, MetricsApi, MetricsBoard, MetricsRange } from '../services/metrics-api.service';
import { tr } from '../../../core/i18n/i18n';
import { plural } from '../../../shared/utils/plural';

/** Tienda de Métricas (W-K1, W-K2). Vive con la pantalla. */
@Injectable()
export class MetricsStore {
  private readonly api = inject(MetricsApi);
  private readonly toast = inject(ToastService);
  private readonly session = inject(SessionStore);

  private readonly _board = signal<MetricsBoard | null>(null);
  private readonly _goals = signal<readonly Goal[]>([]);
  private readonly _incentives = signal<readonly Incentive[]>([]);
  private readonly _loading = signal(true);
  private readonly _error = signal<string | null>(null);
  private readonly _busy = signal(false);
  private readonly _staff = signal<readonly SelectOption[]>([]);
  private readonly _roles = signal<readonly SelectOption[]>([]);
  private readonly _saving = signal(false);
  private readonly _saveError = signal<ApiError | null>(null);

  readonly board = this._board.asReadonly();
  readonly goals = this._goals.asReadonly();
  readonly incentives = this._incentives.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly busy = this._busy.asReadonly();
  readonly staff = this._staff.asReadonly();
  readonly roles = this._roles.asReadonly();
  readonly saving = this._saving.asReadonly();
  readonly saveError = this._saveError.asReadonly();

  /** Los incentivos (montos por persona) y las metas son de quien lleva la nómina. */
  readonly canApprove = computed(() => this.session.can('hr.payroll.manage'));
  readonly canExport = computed(() => this.session.can('reports.export'));

  readonly totals = computed(() => {
    const b = this._board();
    if (!b) return { cleanings: 0, onTime: 0, avg: 0, late: 0 };
    const cleanings = b.people.reduce((a, p) => a + p.cleanings, 0);
    const late = b.people.reduce((a, p) => a + p.late, 0);
    const avg = cleanings ? Math.round(b.people.reduce((a, p) => a + p.avg_minutes * p.cleanings, 0) / cleanings) : 0;
    return { cleanings, late, avg, onTime: cleanings ? Math.round(((cleanings - late) / cleanings) * 100) : 0 };
  });

  async load(range: MetricsRange): Promise<void> {
    this._loading.set(true);
    this._error.set(null);
    try {
      const [board, goals, incentives] = await Promise.all([this.api.board(range), this.api.goals(this.canApprove()), this.canApprove() ? this.api.incentives() : []]);
      this._board.set(board);
      this._goals.set(goals);
      this._incentives.set(incentives);
    } catch (err) {
      this._error.set(toApiError(err).detail);
    } finally {
      this._loading.set(false);
    }
  }

  /** Personas y roles para el formulario de metas. */
  async loadAudience(): Promise<void> {
    this._saveError.set(null);
    try {
      const [staff, roles] = await Promise.all([this.api.staff(), this.api.roles()]);
      this._staff.set(staff);
      this._roles.set(roles);
    } catch (err) {
      this.toast.error(toApiError(err).detail);
    }
  }

  createGoal(draft: GoalDraft): Promise<boolean> {
    return this.saveGoal(() => this.api.createGoal(draft), () => tr('Meta creada.'));
  }

  updateGoal(goal: Goal, changes: GoalChanges): Promise<boolean> {
    return this.saveGoal(
      () => this.api.updateGoal(goal.id, changes),
      (g) => (g.active === goal.active ? tr('Meta actualizada.') : g.active ? tr('Meta activada.') : tr('Meta desactivada.')),
    );
  }

  private async saveGoal(send: () => Promise<Goal>, done: (g: Goal) => string): Promise<boolean> {
    this._saving.set(true);
    this._saveError.set(null);
    try {
      const saved = await send();
      this._goals.update((list) => (list.some((g) => g.id === saved.id) ? list.map((g) => (g.id === saved.id ? saved : g)) : [...list, saved]));
      this.toast.success(done(saved));
      return true;
    } catch (err) {
      this._saveError.set(toApiError(err));
      return false;
    } finally {
      this._saving.set(false);
    }
  }

  async decide(ids: readonly string[], status: 'approved' | 'rejected'): Promise<boolean> {
    this._busy.set(true);
    try {
      this._incentives.set(await this.api.decide(ids, status));
      this.toast.success(`${plural(ids.length, 'incentivo', 'incentivos')} ${status === 'approved' ? tr('aprobados: entran en la próxima nómina') : tr('rechazados')}.`);
      return true;
    } catch (err) {
      this.toast.error(toApiError(err).detail);
      return false;
    } finally {
      this._busy.set(false);
    }
  }
}
