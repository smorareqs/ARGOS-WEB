import { ChangeDetectionStrategy, Component, computed, inject, input, model, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SelectComponent } from '../../../../shared/atoms/select/select.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { PropertiesApi } from '../../services/properties-api.service';
import { toApiError } from '../../../../core/http/api-error';
import { tr } from '../../../../core/i18n/i18n';

/** El lugar de algo que comparten varias unidades: un edificio o una casa suelta. */
export interface PlaceRef {
  readonly building_id?: string;
  readonly property_id?: string;
}

/**
 * Campo "¿Dónde está?" para un área común o un parqueo: los edificios primero y
 * después las propiedades que no están en ninguno. Con un solo lugar ya viene
 * elegido; sin ninguno, dice qué falta y lleva a crearlo.
 */
@Component({
  selector: 'app-place-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, SelectComponent, FormFieldComponent],
  template: `
    @if (none()) {
      <p class="rounded-field bg-warning-soft px-4 py-3 text-[13.5px] leading-relaxed text-text-body">
        {{ tr('Primero hace falta un edificio o una propiedad.') }}
        <a class="font-bold text-primary underline underline-offset-4" routerLink="/propiedades" [queryParams]="{ crear: '1' }">{{ tr('Agregar propiedad') }}</a>
      </p>
    } @else {
      <app-form-field [label]="tr('¿Dónde está?')" [required]="true" [error]="error() ?? loadError()">
        <app-select [compact]="true" [placeholder]="options() ? tr('Elige el lugar') : tr('Cargando…')" [options]="options() ?? []" [disabled]="!options()" [value]="value()" (changed)="value.set($event)" [ariaLabel]="tr('¿Dónde está?')" />
      </app-form-field>
    }
  `,
  styles: `:host { display: block; }`,
})
export class PlaceSelectComponent {
  protected readonly tr = tr;
  private readonly api = inject(PropertiesApi);

  /** `b:<id>` de un edificio o `p:<id>` de una propiedad; ver `placeRef`. */
  readonly value = model<string>('');
  readonly error = input<string | null>(null);

  protected readonly options = signal<readonly { value: string; label: string }[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly none = computed(() => this.options()?.length === 0);

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const [buildings, properties] = await Promise.all([this.api.buildings(), this.api.list()]);
      const options = [
        ...buildings.filter((b) => b.is_active).map((b) => ({ value: `b:${b.id}`, label: b.name })),
        ...properties.filter((p) => !p.building_id).map((p) => ({ value: `p:${p.id}`, label: `${p.name} · ${p.code}` })),
      ];
      this.options.set(options);
      if (options.length === 1) this.value.set(options[0].value);
    } catch (err) {
      this.options.set([{ value: '', label: '—' }]);
      this.loadError.set(toApiError(err).detail);
    }
  }
}

export function placeRef(value: string): PlaceRef {
  const id = value.slice(2);
  return value.startsWith('b:') ? { building_id: id } : { property_id: id };
}
