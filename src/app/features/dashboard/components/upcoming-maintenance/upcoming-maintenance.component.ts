import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { UpcomingMaintenance } from '../../models/dashboard.model';
import { LOCALE } from '../../../../core/i18n/i18n';

/**
 * Próximos mantenimientos en Inicio (W-B1). Una hoja de calendario con el
 * día, la propiedad y qué se revisa. Solo lo vencido o lo que toca pronto
 * lleva una palabra de color; lo programado no dice nada más.
 */
@Component({
  selector: 'app-upcoming-maintenance',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="flex flex-col">
      @for (m of shown(); track m.id) {
        <li class="row">
          <span class="date" [class.is-late]="m.tone === 'danger'">
            <span class="day tabular">{{ day(m.date) }}</span>
            <span class="month">{{ month(m.date) }}</span>
          </span>
          <div class="min-w-0 flex-1">
            <div class="head">
              <span class="prop">{{ m.property }}</span>
              @if (m.tone === 'danger' || m.tone === 'warning') {
                <span class="flag" [class.is-late]="m.tone === 'danger'">{{ m.label }}</span>
              }
            </div>
            <div class="sys">{{ m.system }}</div>
          </div>
        </li>
      }
    </ul>
  `,
  styles: `
    :host { display: block; }
    .row { display: flex; align-items: center; gap: 14px; padding: 8px 0; }
    .date { display: flex; flex-direction: column; align-items: center; justify-content: center; flex-shrink: 0; width: 46px; height: 48px;
      border-radius: 12px; background: var(--color-surface); box-shadow: 0 1px 2px rgb(var(--primary-rgb) / 0.06); }
    .date.is-late { background: var(--color-danger-soft); }
    .day { font-family: var(--font-display); font-size: 18px; font-weight: 700; line-height: 1; color: var(--color-primary); }
    .month { margin-top: 3px; font-size: 11px; color: var(--color-text-secondary); }
    .is-late .day, .is-late .month { color: var(--color-danger); }
    .head { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
    .prop { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 13.5px; font-weight: 700; color: var(--color-primary); }
    .sys { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 12.5px; color: var(--color-text-body); }
    .flag { flex-shrink: 0; font-size: 12px; font-weight: 700; color: var(--color-warning-text); }
    .flag.is-late { color: var(--color-danger); }
  `,
})
export class UpcomingMaintenanceComponent {
  readonly items = input.required<readonly UpcomingMaintenance[]>();
  protected readonly shown = computed(() => this.items().slice(0, 4));

  protected day(iso: string): string {
    return String(Number(iso.slice(8, 10)));
  }

  protected month(iso: string): string {
    return new Intl.DateTimeFormat(LOCALE, { month: 'short', timeZone: 'UTC' })
      .format(new Date(`${iso}T12:00:00Z`))
      .replace('.', '');
  }
}
