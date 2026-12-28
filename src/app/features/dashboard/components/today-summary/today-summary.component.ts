import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CountUpComponent } from '../../../../shared/atoms/count-up/count-up.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { InkIconComponent, InkIconName } from '../../../../shared/atoms/ink-icon/ink-icon.component';
import { Compliance, DashboardStats } from '../../models/dashboard.model';
import { isOne, tr } from '../../../../core/i18n/i18n';

interface Minor {
  readonly key: string;
  readonly icon: InkIconName;
  readonly value: number;
  readonly label: string;
  readonly link: string;
  /** Texto completo para lectores de pantalla cuando la etiqueta es corta. */
  readonly aria?: string;
}

/**
 * Resumen del día en Inicio (tercera vuelta, 2026-12-07: "le falta
 * jerarquía"). Una sola cifra manda: las tareas terminadas, grande, con
 * la barra del día partida en terminadas, en curso y por hacer, que suman el
 * total; las que van tarde se cuentan aparte porque ya están en esas. Al lado y
 * más chicas, las cifras de apoyo (incidencias, llegadas, equipos en
 * campo). Es la única tarjeta grande arriba: lo primero que se lee.
 */
@Component({
  selector: 'app-today-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, InkIconComponent, CountUpComponent],
  template: `
    <section class="box" [class.no-lead]="!show().tasks" [attr.aria-label]="tr('Hoy')">
      @if (show().tasks) {
      @if (!data().cleaningsTotal) {
      <a class="head group self-center" routerLink="/itinerario">
        <app-ink-icon class="ink-in" name="broom" [size]="56" />
        <span>
          <span class="none">{{ tr('Hoy no hay tareas') }}</span>
          <span class="cap">{{ tr('Abre el itinerario para ver la semana.') }}</span>
        </span>
      </a>
      } @else {
      <div class="lead">
        <a class="head group" routerLink="/itinerario" [attr.aria-label]="aria()">
          <app-ink-icon class="ink-in" name="broom" [size]="56" />
          <span>
            <span class="big tabular"><app-count-up [value]="data().cleaningsDone" /><small> {{ tr('de {0}', data().cleaningsTotal) }}</small></span>
            <span class="cap">{{ tr('tareas terminadas hoy') }}</span>
          </span>
        </a>
        <div class="bar grow-x" aria-hidden="true">
          <i class="s-done" [style.width.%]="pct(compliance().done)"></i>
          <i class="s-doing" [style.width.%]="pct(compliance().inProgress)"></i>
        </div>
        <ul class="key">
          @if (compliance().done) { <li><i class="sw s-done"></i><b class="tabular">{{ compliance().done }}</b> {{ isOne(compliance().done) ? tr('hecha') : tr('hechas') }}</li> }
          <li><i class="sw s-doing"></i><b class="tabular">{{ compliance().inProgress }}</b> {{ tr('en curso') }}</li>
          <li><i class="sw s-todo"></i><b class="tabular">{{ compliance().pending }}</b> {{ tr('por hacer') }}</li>
          @if (compliance().late) {
            <li class="is-late"><a routerLink="/itinerario" [queryParams]="{ vista: 'hoy' }">{{ isOne(compliance().late) ? tr('1 va con retraso') : tr('{0} van con retraso', compliance().late) }} <app-icon name="arrow-right" [size]="14" /></a></li>
          }
        </ul>
      </div>
      }
      }

      <ul class="minor">
        @for (m of minor(); track m.key; let i = $index) {
          <li>
            <a class="item group" [routerLink]="m.link" [attr.aria-label]="m.value + ' ' + (m.aria ?? m.label)">
              <app-ink-icon class="ink-in" [style.--ink-d]="200 + i * 140 + 'ms'" [name]="m.icon" [size]="32" />
              <b class="n tabular"><app-count-up [value]="m.value" /></b>
              <span class="l">{{ m.label }}</span>
            </a>
          </li>
        }
      </ul>
    </section>
  `,
  styles: `
    :host { display: block; }
    .box { display: grid; gap: 18px; padding: 18px 18px 16px; border-radius: var(--radius-hero); background: var(--color-surface);
      box-shadow: 0 1px 2px rgb(var(--primary-rgb) / 0.05), 0 10px 30px -14px rgb(var(--primary-rgb) / 0.14); }
    @media (min-width: 768px) { .box { grid-template-columns: minmax(0, 1fr) minmax(190px, 230px); gap: 28px; padding: 22px 26px; } }
    .box.no-lead { grid-template-columns: minmax(0, 1fr); }
    .no-lead .minor { padding: 0; border: 0; }
    .head { display: flex; align-items: center; gap: 16px; border-radius: 10px; }
    .big { display: block; font-family: var(--font-display); font-size: 40px; font-weight: 700; line-height: 1; letter-spacing: -1.2px; color: var(--color-primary); }
    @media (min-width: 768px) { .big { font-size: 48px; } }
    .big small { margin-left: 6px; font-size: 18px; font-weight: 600; letter-spacing: 0; color: var(--color-text-muted); }
    .none { display: block; font-family: var(--font-display); font-size: 24px; font-weight: 700; line-height: 1.15; letter-spacing: -0.4px; color: var(--color-primary); }
    .cap { display: block; margin-top: 6px; font-size: 14px; color: var(--color-text-body); }
    .bar { display: flex; height: 10px; margin-top: 18px; overflow: hidden; border-radius: 99px; background: var(--color-track); }
    .bar i { display: block; height: 100%; }
    .s-done { background: var(--color-primary); }
    .s-doing { background: var(--color-secondary-light); }
    .s-todo { background: var(--color-track); box-shadow: inset 0 0 0 1px var(--color-border-field); }
    .key { display: flex; flex-wrap: wrap; gap: 6px 18px; margin-top: 10px; font-size: 13px; color: var(--color-text-secondary); }
    .key li, .key a { display: flex; align-items: center; gap: 6px; }
    .key b { font-weight: 700; color: var(--color-primary); }
    .key .is-late { color: var(--color-attention); font-weight: 700; }
    @media (min-width: 640px) { .key .is-late { margin-left: auto; } }
    .key .is-late a:hover { text-decoration: underline; text-underline-offset: 3px; }
    .sw { width: 10px; height: 10px; border-radius: 3px; }
    .minor { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; padding-top: 14px; border-top: 1px solid rgb(var(--primary-rgb) / 0.08); }
    @media (min-width: 768px) { .minor { grid-template-columns: none; align-content: center; gap: 2px; padding: 0 0 0 24px; border-top: 0; border-left: 1px solid rgb(var(--primary-rgb) / 0.08); } }
    .item { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 6px 4px; border-radius: 10px; text-align: center;
      transition: background var(--dur-fast); }
    @media (min-width: 768px) { .item { flex-direction: row; gap: 12px; padding: 7px 10px; text-align: left; } }
    .item:hover { background: var(--color-surface-soft); }
    .n { font-family: var(--font-display); font-size: 20px; font-weight: 700; line-height: 1.1; color: var(--color-primary); }
    .l { font-size: 12.5px; color: var(--color-text-body); }
    .head:focus-visible, .item:focus-visible, .key a:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
  `,
})
export class TodaySummaryComponent {
  protected readonly tr = tr;
  /** Bloques que la persona puede ver. */
  readonly show = input<{ readonly tasks: boolean; readonly incidents: boolean; readonly arrivals: boolean }>({ tasks: true, incidents: true, arrivals: true });
  protected readonly isOne = isOne;
  readonly data = input.required<DashboardStats>();
  readonly compliance = input.required<Compliance>();
  readonly teams = input<number>(0);

  protected readonly aria = computed(
    () => tr('{0} de {1} tareas terminadas hoy. Abrir el itinerario', this.data().cleaningsDone, this.data().cleaningsTotal),
  );

  protected readonly minor = computed<Minor[]>(() => {
    const s = this.data();
    const one = (n: number, a: string, b: string) => (n === 1 ? a : b);
    const show = this.show();
    const all: (Minor | false)[] = [
      show.incidents && { key: 'incidents', icon: 'wrench', value: s.incidentsOpen, label: one(s.incidentsOpen, tr('incidencia'), tr('incidencias')), link: '/mantenimiento' },
      show.arrivals && { key: 'arrivals', icon: 'suitcase', value: s.arrivals, label: one(s.arrivals, tr('llegada'), tr('llegadas')), link: '/reservas' },
      show.tasks && { key: 'teams', icon: 'people', value: this.teams(), label: tr('en campo'), aria: this.teams() === 1 ? tr('equipo en campo') : tr('equipos en campo'), link: '/itinerario' },
    ];
    return all.filter((m) => !!m);
  });

  protected pct(n: number): number {
    const total = this.data().cleaningsTotal;
    return total ? Math.min(100, (n / total) * 100) : 0;
  }
}
