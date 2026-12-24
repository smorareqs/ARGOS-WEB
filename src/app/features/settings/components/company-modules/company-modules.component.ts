import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { InkIconComponent, InkIconName } from '../../../../shared/atoms/ink-icon/ink-icon.component';
import { CompanySettings } from '../../services/settings-api.service';
import { tr } from '../../../../core/i18n/i18n';

export const MODULES: readonly { readonly key: keyof CompanySettings['features']; readonly ink: InkIconName; readonly label: string; readonly hint: string }[] = [
  { key: 'reservations', ink: 'suitcase', label: tr('Reservas'), hint: tr('Calendario, huéspedes y depósitos') },
  { key: 'shared_areas', ink: 'umbrella', label: tr('Áreas comunes'), hint: tr('Piscinas y salones por horario') },
  { key: 'parking', ink: 'car', label: tr('Parqueos'), hint: tr('Espacios, placas y avisos') },
  { key: 'payroll', ink: 'card', label: tr('Nómina'), hint: tr('IGSS, Bono 14 y aguinaldo') },
  { key: 'guest_chat', ink: 'chat', label: tr('Chat con huéspedes'), hint: tr('Mensajes por reserva') },
  { key: 'smart_locks', ink: 'key', label: tr('Cerraduras'), hint: tr('Un código por estancia') },
];

/** Módulos de la empresa: los que usa y, atenuados, los que le faltan. */
@Component({
  selector: 'app-company-modules',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InkIconComponent],
  template: `
    <ul class="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">
      @for (m of items(); track m.key) {
        <li class="group flex items-center gap-3.5" [class.is-off]="!m.on">
          <app-ink-icon [name]="m.ink" [size]="40" />
          <span class="min-w-0">
            <b class="block text-[14px] font-bold text-primary">{{ m.label }}</b>
            <span class="block text-[12.5px] text-text-body">{{ m.on ? m.hint : m.off }}</span>
          </span>
        </li>
      }
    </ul>
  `,
  styles: `
    :host { display: block; }
    .is-off app-ink-icon { opacity: 0.45; filter: grayscale(1); }
    .is-off b { color: var(--color-text-secondary); }
  `,
})
export class CompanyModulesComponent {
  readonly features = input.required<CompanySettings['features']>();
  /** Lo que incluye el plan; null = quien mira no ve la facturación. */
  readonly plan = input<readonly string[] | null>(null);

  protected readonly items = computed(() => {
    const plan = this.plan();
    return MODULES.map((m) => ({
      ...m,
      on: !!this.features()[m.key],
      off: !plan ? tr('Sin activar') : plan.includes(m.key) ? tr('Incluido, falta activarlo') : tr('No está en tu plan'),
    })).sort((a, b) => Number(b.on) - Number(a.on));
  });
}
