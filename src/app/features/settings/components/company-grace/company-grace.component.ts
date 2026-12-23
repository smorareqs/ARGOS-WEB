import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { SelectComponent } from '../../../../shared/atoms/select/select.component';
import { CompanySettings } from '../../services/settings-api.service';
import { SettingsStore } from '../../store/settings.store';

const OPTIONS = [0, 5, 10, 15, 20, 30, 60];
const label = (m: number) => (m ? `${m} minutos` : 'Ninguno: un minuto ya es tarde');

/** Tolerancia de las llegadas tarde. Se guarda al elegirla. */
@Component({
  selector: 'app-company-grace',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SelectComponent],
  template: `
    @if (canEdit()) {
      <div class="max-w-[320px]">
        <app-select [compact]="true" [options]="options()" [value]="value()" (valueChange)="save($event)" ariaLabel="Tolerancia para llegadas tarde" />
      </div>
    } @else {
      <p class="text-[14px] text-text-body">{{ text() }}</p>
    }
  `,
})
export class CompanyGraceComponent {
  private readonly store = inject(SettingsStore);

  readonly company = input.required<CompanySettings>();
  readonly canEdit = input<boolean>(false);

  protected readonly value = computed(() => String(this.company().late_grace_minutes));
  protected readonly text = computed(() => label(this.company().late_grace_minutes));
  protected readonly options = computed(() =>
    [...new Set([...OPTIONS, this.company().late_grace_minutes])].sort((a, b) => a - b).map((m) => ({ value: String(m), label: label(m) })),
  );

  protected save(value: string): void {
    const minutes = Number(value);
    if (minutes !== this.company().late_grace_minutes) void this.store.saveCompany({ late_grace_minutes: minutes });
  }
}
