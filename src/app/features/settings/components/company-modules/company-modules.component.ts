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

/**
 * Módulos de la empresa, como los planes de la landing: los que usa van en
 * blanco sobre el bloque de color y los que le faltan se quedan en el color.
 */
@Component({
  selector: 'app-company-modules',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InkIconComponent],
  template: `
    <section class="on-dark" [attr.aria-label]="tr('Módulos')">
      <header>
        <h2>{{ tr('Módulos') }}</h2>
        <p>{{ tr('Los activa ARGOS según tu plan. Para sumar uno, escríbenos.') }}</p>
      </header>
      <ul>
        @for (m of items(); track m.key) {
          <li class="mod group" [class]="m.on ? 'is-on on-light' : ''">
            <app-ink-icon [name]="m.ink" [size]="40" />
            <b>{{ m.label }}</b>
            <span>{{ m.on ? m.hint : m.off }}</span>
          </li>
        }
      </ul>
    </section>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    section { padding: 28px 20px 20px; border-radius: var(--radius-hero); background: var(--color-primary); color: #fff; }
    header { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 6px 24px; margin-bottom: 24px; }
    h2 { font-family: var(--font-display); font-size: clamp(21px, 1.6vw, 30px); font-weight: 600; line-height: 1.2; letter-spacing: -0.024em; }
    p { font-size: 14px; color: rgb(255 255 255 / 0.86); }
    ul { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .mod { display: flex; flex-direction: column; padding: 18px 16px 20px; border-radius: 10px; background: rgb(255 255 255 / 0.09); }
    .mod b { margin-top: 26px; font-size: 15.5px; font-weight: 700; line-height: 1.3; }
    .mod span { margin-top: 4px; font-size: 13px; line-height: 1.45; color: rgb(255 255 255 / 0.82); }
    .is-on { background: #fff; color: var(--color-primary); }
    .is-on span { color: var(--color-text-body); }
    @media (min-width: 640px) { section { padding: clamp(28px, 2.6vw, 52px) clamp(28px, 2.8vw, 56px); } ul { gap: 12px; } .mod { padding: 20px 20px 22px; } }
    @media (min-width: 768px) { ul { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    @media (min-width: 1280px) { ul { grid-template-columns: repeat(6, minmax(0, 1fr)); } }
  `,
})
export class CompanyModulesComponent {
  protected readonly tr = tr;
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
