import { Injectable, inject } from '@angular/core';
import { ApiClient } from '../../../core/http/http-api';
import { Page } from '../../../core/http/page';
import { SessionStore } from '../../../core/store/session.store';
import { SelectOption } from '../../../shared/atoms/select/select.component';

/** Contrato de métricas (fase05.md §4 · módulo `metrics`). */

export type MetricsRange = '7d' | '30d' | 'month';

export interface PersonMetrics {
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly cleanings: number;
  /** 0–100: finalizadas dentro de la ventana. */
  readonly on_time: number;
  readonly avg_minutes: number;
  readonly late: number;
  readonly returned: number;
}

export interface PropertyMetrics {
  readonly code: string;
  readonly name: string;
  readonly cleanings: number;
  readonly avg_minutes: number;
}

export interface MetricsBoard {
  readonly range: MetricsRange;
  readonly per_day: readonly { readonly date: string; readonly count: number }[];
  readonly people: readonly PersonMetrics[];
  readonly properties: readonly PropertyMetrics[];
}

export type GoalMetric =
  | 'cleanings_done'
  | 'checklist_compliance'
  | 'on_time_rate'
  | 'late_count'
  | 'returned_count'
  | 'avg_minutes'
  | 'tickets_reported';
export type GoalPeriod = 'weekly' | 'monthly';
export type GoalAudience = 'all' | 'role' | 'user';

export interface Goal {
  readonly id: string;
  readonly title: string;
  readonly scope: string;
  readonly target: number;
  readonly current: number;
  readonly unit: string;
  readonly reward: string;
  /** false si nadie tiene cifras en el período: `current` es 0, pero no cuenta. */
  readonly has_data: boolean;
  readonly met: boolean;
  readonly metric: GoalMetric;
  /** `<=`: se cumple por debajo (retrasos, minutos…). */
  readonly comparator: '>=' | '<=';
  readonly period_kind: GoalPeriod;
  readonly applies_to: GoalAudience;
  readonly incentive_amount: number | null;
  readonly reward_text: string | null;
  readonly active: boolean;
}

/** Cuerpo de POST /metrics/goals. Lo que mide y a quién aplica no cambia después. */
export interface GoalDraft {
  readonly name: string;
  readonly metric: GoalMetric;
  readonly target: number;
  readonly period_kind: GoalPeriod;
  readonly applies_to: GoalAudience;
  readonly applies_id?: string;
  readonly applies_role?: string;
  readonly incentive_amount?: number;
  readonly reward_text?: string;
}

/** Cuerpo de PATCH /metrics/goals/{id}: 0 y "" quitan el premio. */
export interface GoalChanges {
  readonly name: string;
  readonly target: number;
  readonly incentive_amount: number;
  readonly reward_text: string;
  readonly active: boolean;
}

export interface Incentive {
  readonly id: string;
  readonly person_name: string;
  readonly goal_title: string;
  readonly amount: number;
  readonly status: 'pending' | 'approved' | 'rejected';
  readonly period: string;
}

/** Servicio puro de métricas. Sin estado. */
export abstract class MetricsApi {
  abstract board(range: MetricsRange): Promise<MetricsBoard>;
  /** `all` incluye las desactivadas. */
  abstract goals(all: boolean): Promise<readonly Goal[]>;
  abstract createGoal(draft: GoalDraft): Promise<Goal>;
  abstract updateGoal(id: string, changes: GoalChanges): Promise<Goal>;
  /** Colaboradores activos y roles entre los que elegir a quién aplica. */
  abstract staff(): Promise<readonly SelectOption[]>;
  abstract roles(): Promise<readonly SelectOption[]>;
  abstract incentives(): Promise<readonly Incentive[]>;
  abstract decide(ids: readonly string[], status: 'approved' | 'rejected'): Promise<readonly Incentive[]>;
}

interface EmployeeRow {
  readonly id: string;
  readonly full_name: string;
  readonly employee_code: string;
  readonly position: string | null;
  readonly termination_date: string | null;
}

@Injectable()
export class HttpMetricsApi extends MetricsApi {
  private readonly http = inject(ApiClient);
  private readonly session = inject(SessionStore);

  board(range: MetricsRange): Promise<MetricsBoard> {
    return this.http.get<MetricsBoard>('/metrics/board', { range });
  }
  goals(all: boolean): Promise<readonly Goal[]> {
    return this.http.get<readonly Goal[]>('/metrics/goals', all ? { all: 'true' } : {});
  }
  createGoal(draft: GoalDraft): Promise<Goal> {
    return this.http.post<Goal>('/metrics/goals', draft);
  }
  updateGoal(id: string, changes: GoalChanges): Promise<Goal> {
    return this.http.patch<Goal>(`/metrics/goals/${id}`, changes);
  }
  async staff(): Promise<readonly SelectOption[]> {
    const page = await this.http.get<Page<EmployeeRow>>('/employees', { limit: '500' });
    return page.items.filter((e) => !e.termination_date).map((e) => ({ value: e.id, label: `${e.full_name} · ${e.position || e.employee_code}` }));
  }
  async roles(): Promise<readonly SelectOption[]> {
    const page = await this.http.get<Page<{ key: string; name: string }>>(`/tenants/${this.session.tenant()?.id}/roles`);
    return page.items.map((r) => ({ value: r.key, label: r.name }));
  }
  incentives(): Promise<readonly Incentive[]> {
    return this.http.get<readonly Incentive[]>('/metrics/incentives');
  }
  decide(ids: readonly string[], status: 'approved' | 'rejected'): Promise<readonly Incentive[]> {
    return this.http.post<readonly Incentive[]>('/metrics/incentives/decide', { ids, status });
  }
}
