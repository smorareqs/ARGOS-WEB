import { Injectable, inject } from '@angular/core';
import { SessionStore } from '../../../core/store/session.store';
import { mockTenantKey } from '../../../core/mocks/demo-seed';
import { MockTable, latency } from '../../../core/mocks/mock-utils';
import { opsPeople, opsProperties, seeded } from '../../../core/mocks/demo-ops';
import { ROLE_NAMES } from '../../../core/auth/permissions';
import { dayKey } from '../../../shared/utils/time';
import { SelectOption } from '../../../shared/atoms/select/select.component';
import { Goal, GoalChanges, GoalDraft, GoalMetric, Incentive, MetricsApi, MetricsBoard, MetricsRange } from './metrics-api.service';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** Mock de métricas por empresa (determinista por período). */
@Injectable()
export class MockMetricsApi extends MetricsApi {
  private readonly session = inject(SessionStore);

  private get tenant(): string {
    return mockTenantKey(this.session.tenant());
  }
  private incentiveTable(): MockTable<Incentive> {
    const t = this.tenant;
    return new MockTable<Incentive>(`incentives_${t}_${dayKey().slice(0, 7)}`, () => seedIncentives(t));
  }

  private goalTable(): MockTable<Goal> {
    const t = this.tenant;
    return new MockTable<Goal>(`goals_${t}_${dayKey().slice(0, 7)}`, () => seedGoals(t));
  }

  async board(range: MetricsRange): Promise<MetricsBoard> {
    await latency(450, 800);
    const days = range === '7d' ? 7 : range === '30d' ? 30 : new Date().getDate();
    const rnd = seeded(`met-${this.tenant}-${range}-${dayKey()}`);
    const people = opsPeople(this.tenant, ['cleaner', 'maintenance']);
    const props = opsProperties(this.tenant);
    const per_day = Array.from({ length: days }, (_, i) => {
      const date = dayKey(i - days + 1);
      const dow = new Date(`${date}T12:00:00`).getDay();
      return { date, count: Math.round((dow === 0 ? 2 : dow === 6 ? 8 : 5) * (props.length / 6) + rnd() * 4) };
    });
    const total = per_day.reduce((a, d) => a + d.count, 0);
    const weights = people.map(() => 0.6 + rnd());
    const wsum = weights.reduce((a, b) => a + b, 0);
    return {
      range,
      per_day,
      people: people.map((p, i) => {
        const cleanings = Math.round((total * weights[i]) / wsum);
        const late = Math.round(cleanings * (0.02 + rnd() * 0.12));
        return { id: p.id, name: p.name, role: ROLE_NAMES[p.role], cleanings, on_time: Math.round(((cleanings - late) / Math.max(1, cleanings)) * 100), avg_minutes: Math.round(110 + rnd() * 70), late, returned: Math.floor(rnd() * 3) };
      }),
      properties: props.map((p) => ({ code: p.code, name: p.name, cleanings: Math.round((total / props.length) * (0.5 + rnd())), avg_minutes: Math.round(90 + rnd() * 110) })),
    };
  }

  async goals(all: boolean): Promise<readonly Goal[]> {
    await latency(250, 450);
    return this.goalTable().all().filter((g) => all || g.active);
  }

  async createGoal(draft: GoalDraft): Promise<Goal> {
    await latency(400, 700);
    const [staff, roles] = await Promise.all([this.staff(), this.roles()]);
    const who = staff.find((p) => p.value === draft.applies_id)?.label.split(' · ')[0];
    const role = roles.find((r) => r.value === draft.applies_role)?.label;
    const goal = mockGoal(`gl_${Date.now()}`, draft.name, draft.metric, draft.target, 0, {
      scope: who ?? (role ? `Rol: ${role}` : 'Todo el equipo'),
      period_kind: draft.period_kind,
      applies_to: draft.applies_to,
      incentive_amount: draft.incentive_amount ?? null,
      reward_text: draft.reward_text ?? null,
      has_data: false,
    });
    this.goalTable().update((rows) => [...rows, goal]);
    return goal;
  }

  async updateGoal(id: string, changes: GoalChanges): Promise<Goal> {
    await latency(400, 700);
    const { name, ...rest } = changes;
    const rows = this.goalTable().update((list) =>
      list.map((g) => (g.id === id ? mockGoal(id, name, g.metric, changes.target, g.current, { ...g, ...rest, title: name }) : g)),
    );
    return rows.find((g) => g.id === id)!;
  }

  async staff(): Promise<readonly SelectOption[]> {
    return opsPeople(this.tenant, ['cleaner', 'maintenance']).map((p) => ({ value: p.id, label: `${p.name} · ${ROLE_NAMES[p.role]}` }));
  }

  async roles(): Promise<readonly SelectOption[]> {
    return Object.entries(ROLE_NAMES).map(([value, label]) => ({ value, label }));
  }

  async incentives(): Promise<readonly Incentive[]> {
    await latency(250, 450);
    return this.incentiveTable().all();
  }

  async decide(ids: readonly string[], status: 'approved' | 'rejected'): Promise<readonly Incentive[]> {
    await latency(400, 700);
    return this.incentiveTable().update((rows) => rows.map((r) => (ids.includes(r.id) ? { ...r, status } : r)));
  }
}

const UNITS: Record<GoalMetric, string> = {
  cleanings_done: 'limpiezas',
  checklist_compliance: '%',
  on_time_rate: '%',
  late_count: 'retrasos',
  returned_count: 'devueltas',
  avg_minutes: 'min',
  tickets_reported: 'reportes',
};

/** Una meta como la devuelve la API: calcula lo que allá calcula el servidor. */
function mockGoal(id: string, title: string, metric: GoalMetric, target: number, current: number, extra: Partial<Goal>): Goal {
  const comparator = metric === 'late_count' || metric === 'returned_count' || metric === 'avg_minutes' ? ('<=' as const) : ('>=' as const);
  const g = { scope: 'Todo el equipo', has_data: true, period_kind: 'monthly' as const, applies_to: 'all' as const, incentive_amount: null, reward_text: null, active: true, ...extra };
  const reward = [g.incentive_amount ? `Q${g.incentive_amount}` : '', g.reward_text ?? ''].filter(Boolean).join(' · ') || 'Reconocimiento';
  return { ...g, id, title, metric, target, current, comparator, unit: UNITS[metric], reward, met: g.has_data && (comparator === '<=' ? current <= target : current >= target) };
}

function seedGoals(tenant: string): Goal[] {
  const d = new Date().getDate();
  const month = MONTHS[new Date().getMonth()];
  return [
    mockGoal('gl_team', 'Limpiezas a tiempo', 'on_time_rate', 95, 92, { reward_text: 'Almuerzo de equipo' }),
    mockGoal('gl_eval', 'Sin devoluciones de supervisor', 'returned_count', 3, 5, { incentive_amount: 100 }),
    ...opsPeople(tenant, ['cleaner']).map((p, i) =>
      mockGoal(`gl_${p.id}`, `30 limpiezas en ${month}`, 'cleanings_done', 30, Math.min(30, Math.round(d * (0.8 + i * 0.25))), { scope: p.name, applies_to: 'user', incentive_amount: 300 }),
    ),
  ];
}

function seedIncentives(tenant: string): Incentive[] {
  const people = opsPeople(tenant, ['cleaner', 'maintenance']);
  const prev = MONTHS[(new Date().getMonth() + 11) % 12];
  return people.flatMap((p, i) => [
    { id: `in_${p.id}_a`, person_name: p.name, goal_title: `30 limpiezas en ${prev}`, amount: 300, status: i === 0 ? ('approved' as const) : ('pending' as const), period: prev },
    ...(i % 2 === 0 ? [{ id: `in_${p.id}_b`, person_name: p.name, goal_title: 'Calificación 5 estrellas de huéspedes', amount: 150, status: 'pending' as const, period: prev }] : []),
  ]);
}
