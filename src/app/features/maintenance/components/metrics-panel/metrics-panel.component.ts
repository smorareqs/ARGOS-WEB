import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MaintenanceStore } from '../../store/maintenance.store';
import { CATEGORY_META } from '../../models/maintenance.model';
import { StatStripComponent } from '../../../../shared/molecules/stat-strip/stat-strip.component';
import { StatTileComponent } from '../../../../shared/molecules/stat-tile/stat-tile.component';
import { BarChartComponent, ChartDatum } from '../../../../shared/molecules/bar-chart/bar-chart.component';
import { LineChartComponent } from '../../../../shared/molecules/line-chart/line-chart.component';
import { gtq } from '../../../../shared/utils/time';
import { plural } from '../../../../shared/utils/plural';
import { tr } from '../../../../core/i18n/i18n';

const MONTHS = [tr('ene'), tr('feb'), tr('mar##mes'), tr('abr'), tr('may'), tr('jun'), tr('jul'), tr('ago'), tr('sep'), tr('oct'), tr('nov'), tr('dic')];

/**
 * W-G5 · Indicadores: abiertas, urgentes, preventivos y gasto; dónde se
 * concentra el trabajo (barras), cuánto tarda resolver (línea mensual) y en
 * qué se gasta (barras por categoría). Una serie por gráfico, el dato a
 * mirar en dorado (skill dataviz).
 */
@Component({
  selector: 'app-metrics-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StatStripComponent, StatTileComponent, BarChartComponent, LineChartComponent],
  template: `
    @if (store.metrics(); as m) {
      <app-stat-strip class="grid-cols-2 lg:grid-cols-4">
        <app-stat-tile [label]="tr('Abiertas')" [value]="m.open" ink="wrench" tone="danger" [note]="plural(m.urgent, 'urgente', 'urgentes') + ' · ' + plural(m.unassigned, tr('sin responsable'), tr('sin responsable'))" />
        <app-stat-tile [label]="tr('Resuelven en')" [value]="avg()" unit="h" ink="clock" [note]="tr('Promedio de los últimos 90 días')" />
        <app-stat-tile [label]="tr('Gasto del mes (Q)')" [value]="m.cost_month" ink="cash" tone="primary" [note]="tr('Q {0} en el año', money(m.cost_year))" />
        <app-stat-tile [label]="tr('Preventivos vencidos')" [value]="m.overdue_plans" ink="cone" tone="warning" [note]="plural(m.due_plans, tr('toca pronto'), tr('tocan pronto'))" />
      </app-stat-strip>
      <div class="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-2">
        <section class="rounded-card border border-border-card bg-surface p-5 shadow-e1">
          <h2 class="text-[13px] font-bold text-primary">{{ tr('Abiertas por lugar') }}</h2>
          <p class="mb-4 text-[12px] text-text-secondary">{{ tr('Dónde se concentra el trabajo pendiente.') }}</p>
          @if (byPlace().length) {
            <app-bar-chart [data]="byPlace()" [horizontal]="true" [ariaLabel]="tr('Incidencias abiertas por propiedad o edificio')" />
          } @else {
            <p class="py-10 text-center text-[12.5px] text-text-secondary">{{ tr('No hay incidencias abiertas.') }}</p>
          }
        </section>
        <section class="rounded-card border border-border-card bg-surface p-5 shadow-e1">
          <h2 class="text-[13px] font-bold text-primary">{{ tr('Tiempo promedio de resolución') }}</h2>
          <p class="mb-2 text-[12px] text-text-secondary">{{ tr('Horas desde el reporte hasta resolverla, por mes.') }}</p>
          @if (resolution().length > 1) {
            <app-line-chart [data]="resolution()" [format]="hours" [ariaLabel]="tr('Horas promedio de resolución por mes')" />
          } @else {
            <p class="py-10 text-center text-[12.5px] text-text-secondary">{{ tr('Hace falta resolver incidencias en al menos dos meses para ver la tendencia.') }}</p>
          }
        </section>
        <section class="rounded-card border border-border-card bg-surface p-5 shadow-e1 xl:col-span-2">
          <h2 class="text-[13px] font-bold text-primary">{{ tr('Gasto por categoría') }}</h2>
          <p class="mb-4 text-[12px] text-text-secondary">{{ tr('Costo de las incidencias del año según el tipo de activo.') }}</p>
          @if (byCategory().length) {
            <app-bar-chart [data]="byCategory()" [horizontal]="true" [format]="moneyQ" [ariaLabel]="tr('Gasto por categoría en quetzales')" />
          } @else {
            <p class="py-10 text-center text-[12.5px] text-text-secondary">{{ tr('Aún no hay costos registrados este año.') }}</p>
          }
        </section>
      </div>
    } @else {
      <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
        @for (i of [0, 1, 2, 3]; track i) { <div class="skeleton h-[136px] !rounded-card"></div> }
      </div>
      <div class="skeleton mt-5 h-[320px] !rounded-card"></div>
    }
  `,
})
export class MetricsPanelComponent {
  protected readonly tr = tr;
  protected readonly store = inject(MaintenanceStore);
  protected readonly plural = plural;
  protected readonly money = (v: number) => gtq(v, 0).replace(/^Q\s?/, '');
  protected readonly moneyQ = (v: number) => gtq(v, 0);
  protected readonly hours = (v: number) => `${v} h`;

  constructor() {
    void this.store.loadMetrics();
  }

  protected readonly avg = computed(() => Math.round(this.store.metrics()?.avg_hours ?? 0));

  protected readonly byPlace = computed<ChartDatum[]>(() => {
    const list = this.store.metrics()?.open_by_place ?? [];
    return list.map((p, i) => ({ label: p.name || p.code || '', value: p.open, highlight: i === 0 }));
  });

  protected readonly resolution = computed<ChartDatum[]>(() =>
    // Un mes sin resoluciones no es "0 horas": se omite para no hundir la línea.
    (this.store.metrics()?.resolution ?? []).filter((r) => r.resolved > 0 && r.hours !== null).map((r, i, all) => ({
      label: MONTHS[Number(r.month.slice(5, 7)) - 1], value: Math.round(r.hours ?? 0), highlight: i === all.length - 1,
    })),
  );

  protected readonly byCategory = computed<ChartDatum[]>(() =>
    (this.store.metrics()?.cost_by_category ?? []).map((c, i) => ({ label: CATEGORY_META[c.category].label, value: Math.round(c.cost), highlight: i === 0 })),
  );
}
