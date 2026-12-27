import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { SegmentedComponent } from '../../../../shared/molecules/segmented/segmented.component';
import { LANDING_PLANS, TRIAL_DAYS } from '../../data/plans';
import { tr } from '../../../../core/i18n/i18n';

/** Hasta dónde llega el control de propiedades. */
const MAX = 60;

/**
 * Precios: tres planes sobre un bloque teal. Con el control de propiedades se ve
 * cuál alcanza: ese pasa al frente, en claro y más grande, con lo que sale cada
 * propiedad.
 */
@Component({
  selector: 'app-pricing',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, SegmentedComponent],
  template: `
    <div class="land-wrap">
      <div class="top">
        <div>
          <h2 class="land-h2">{{ tr('Un precio por empresa, no por propiedad.') }}</h2>
          <p class="land-text">{{ tr('La app, el panel y tu equipo van incluidos. Sin comisión por reserva.') }}</p>
        </div>
        <div class="cycle">
          <app-segmented class="w-full" [options]="cycles" [(value)]="cycle" [ariaLabel]="tr('Cada cuánto pagas')" />
          <p>{{ tr('Al año pagas 10 meses de 12') }}</p>
        </div>
      </div>

      <div class="block">
        <div class="ask">
          <label for="properties">{{ tr('¿Cuántas propiedades administras?') }}</label>
          <output for="properties">{{ count() }}{{ count() === max ? '+' : '' }}</output>
          <input id="properties" type="range" min="1" [max]="max" [value]="count()" [style.--at]="(count() - 1) / (max - 1)" (input)="count.set(+$any($event.target).value)" />
          <p aria-live="polite">{{ answer() }}</p>
        </div>

        <div class="plans">
          @for (p of plans; track p.key) {
            <article class="plan" [class.lead]="p === fit()" [attr.aria-label]="tr('Plan {0}', p.name)">
              <h3>{{ p.name }}</h3>
              <p class="soft">{{ p.text }}</p>
              <p class="price"><b>{{ '$' + (cycle() === 'year' ? p.yearly : p.monthly) }}</b><span class="soft">{{ cycle() === 'year' ? tr('USD al año') : tr('USD al mes') }}</span></p>
              <ul>
                @for (f of p.features; track f) {
                  <li><app-icon name="check" [size]="18" />{{ f }}</li>
                }
              </ul>
              <a routerLink="/registro" [queryParams]="{ plan: p.key }" class="cta" [attr.aria-label]="tr('Probar el plan {0}', p.name)">{{ tr('Probar {0} días', trialDays) }}</a>
            </article>
          }
        </div>
      </div>
      <p class="fine">{{ tr('Precios en dólares estadounidenses, sin impuestos. No pedimos tarjeta para la prueba y puedes cambiar de plan cuando lo necesites.') }}</p>
    </div>
  `,
  styleUrl: './pricing.component.css',
})
export class PricingComponent {
  protected readonly tr = tr;

  protected readonly plans = LANDING_PLANS;
  protected readonly trialDays = TRIAL_DAYS;
  protected readonly cycle = signal<string>('month');
  protected readonly cycles = [
    { value: 'month', label: tr('Mensual') },
    { value: 'year', label: tr('Anual') },
  ];

  protected readonly max = MAX;
  protected readonly count = signal(14);
  /** El plan más chico donde caben. */
  protected readonly fit = computed(() => this.plans.find((p) => p.properties === null || p.properties >= this.count())!);
  protected readonly answer = computed(() => {
    const p = this.fit();
    const n = this.count();
    if (n === MAX) return tr('Te alcanza el plan {0}, y cuesta lo mismo con {1} o con 300 propiedades.', p.name, MAX);
    const month = this.cycle() === 'year' ? p.yearly / 12 : p.monthly;
    return n === 1
      ? tr('Te alcanza el plan {0}, y te quedan {1} lugares para crecer.', p.name, p.properties! - 1)
      : tr('Te alcanza el plan {0}: sale en {1} al mes por propiedad.', p.name, `$${(month / n).toFixed(2)}`);
  });
}
