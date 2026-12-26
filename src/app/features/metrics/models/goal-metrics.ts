import { SelectOption } from '../../../shared/atoms/select/select.component';
import { tr } from '../../../core/i18n/i18n';
import { Goal, GoalMetric } from '../services/metrics-api.service';

export interface GoalMetricInfo {
  readonly label: string;
  /** Qué se escribe en la cifra. */
  readonly hint: string;
  readonly percent?: boolean;
  /** Se cumple por debajo de la cifra (el servidor usa `<=` por defecto). */
  readonly lower?: boolean;
}

/** Lo que puede medir una meta, en palabras (fase05.md §2 · `goals.metric`). */
export const GOAL_METRICS: Readonly<Record<GoalMetric, GoalMetricInfo>> = {
  cleanings_done: { label: tr('Limpiezas hechas'), hint: tr('Limpiezas por persona en el período.') },
  on_time_rate: { label: tr('Limpiezas a tiempo'), hint: tr('Porcentaje de limpiezas dentro de la ventana.'), percent: true },
  checklist_compliance: { label: tr('Checklist cumplido'), hint: tr('Porcentaje de puntos del checklist completados.'), percent: true },
  avg_minutes: { label: tr('Minutos por limpieza'), hint: tr('Minutos que toma cada limpieza, en promedio.'), lower: true },
  late_count: { label: tr('Retrasos'), hint: tr('Retrasos por persona en el período.'), lower: true },
  returned_count: { label: tr('Limpiezas devueltas'), hint: tr('Devoluciones por persona en el período.'), lower: true },
  tickets_reported: { label: tr('Incidencias reportadas'), hint: tr('Incidencias por persona en el período.') },
};

export const GOAL_METRIC_OPTIONS: readonly SelectOption[] = Object.entries(GOAL_METRICS).map(([value, m]) => ({ value, label: m.label }));

/** "Retrasos: como máximo 3 al mes". */
export function goalRule(g: Goal): string {
  const { label, percent } = GOAL_METRICS[g.metric];
  const target = `${g.target}${percent ? ' %' : ''}`;
  if (g.comparator === '<=') {
    return g.period_kind === 'weekly' ? tr('{0}: como máximo {1} a la semana', label, target) : tr('{0}: como máximo {1} al mes', label, target);
  }
  return g.period_kind === 'weekly' ? tr('{0}: al menos {1} a la semana', label, target) : tr('{0}: al menos {1} al mes', label, target);
}

/** Avance de 0 a 100 para la barra. */
export function goalProgress(g: Goal): number {
  if (g.met) return 100;
  if (!g.has_data) return 0;
  const pct = g.comparator === '<=' ? (g.target / g.current) * 100 : (g.current / Math.max(1, g.target)) * 100;
  return Math.max(0, Math.min(99, Math.round(pct)));
}
