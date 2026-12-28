import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { ApiError } from '../../../../core/http/api-error';
import { PlaceSelectComponent, placeRef } from '../../../properties/components/place-select/place-select.component';
import { SpaceKind, SpacesDraft } from '../../services/parking-api.service';
import { FormSheetComponent } from '../../../../shared/molecules/form-sheet/form-sheet.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { PickTileComponent } from '../../../../shared/molecules/pick-tile/pick-tile.component';
import { InputComponent } from '../../../../shared/atoms/input/input.component';
import { isOne, tr } from '../../../../core/i18n/i18n';
import { KIND_LOOK, KINDS, LEVELS } from '../../models/space-look';

/**
 * Agregar parqueos de un solo: cuántos son y cómo se llaman. Los nombres que van
 * a quedar se ven dibujados antes de guardar.
 */
@Component({
  selector: 'app-spaces-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormSheetComponent, FormFieldComponent, PickTileComponent, InputComponent, PlaceSelectComponent],
  template: `
    <app-form-sheet
      [eyebrow]="tr('Parqueos')"
      [title]="tr('Agregar espacios')"
      ink="parking"
      [submitLabel]="isOne(codes().length) ? tr('Agregar 1 espacio') : tr('Agregar {0} espacios', codes().length)"
      [saving]="saving()"
      [error]="serverError()?.rest('codes', 'building_id') ?? null"
      (submitted)="submit()"
      (cancel)="cancel.emit()"
    >
      <app-place-select [(value)]="place" [error]="fieldError('building_id') ?? (tried() && !place() ? tr('Elige dónde están.') : null)" />

      <div class="grid grid-cols-[1fr_1fr_1fr] gap-3">
        <app-form-field [label]="tr('¿Cuántos son?')" for="sp-n"><input id="sp-n" type="number" min="1" max="100" class="field-native tabular" [value]="count()" (input)="count.set($any($event.target).value)" /></app-form-field>
        <app-form-field [label]="tr('Empiezan con')" for="sp-p"><app-input inputId="sp-p" [compact]="true" [uppercase]="true" [maxlength]="8" [(value)]="prefix" /></app-form-field>
        <app-form-field [label]="tr('Desde el')" for="sp-f"><input id="sp-f" type="number" min="0" class="field-native tabular" [value]="from()" (input)="from.set($any($event.target).value)" /></app-form-field>
      </div>

      <div>
        <ul class="lot" aria-hidden="true">
          @for (c of shown(); track $index) { <li>{{ c }}</li> }
          @if (codes().length > shown().length) { <li class="more">{{ tr('y {0} más', codes().length - shown().length) }}</li> }
        </ul>
        @if (fieldError('codes'); as e) { <p class="mt-2 text-[12.5px] text-danger" role="alert">{{ e }}</p> }
      </div>

      <app-form-field [label]="tr('Nivel')" for="sp-l" [optional]="true">
        <input id="sp-l" class="field-native" list="sp-levels" maxlength="64" [placeholder]="levels[0]" [value]="level()" (input)="level.set($any($event.target).value)" />
        <datalist id="sp-levels">@for (l of levels; track l) { <option [value]="l"></option> }</datalist>
      </app-form-field>

      <fieldset>
        <legend class="mb-2 text-[13.5px] font-semibold text-primary">{{ tr('¿Para quién son?') }}</legend>
        <div class="grid gap-2 sm:grid-cols-3">
          @for (k of kinds; track k) {
            <app-pick-tile [ink]="look[k].ink" [label]="look[k].label" [radio]="true" group="sp-kind" [checked]="kind() === k" (picked)="kind.set(k)" />
          }
        </div>
      </fieldset>

      <app-pick-tile ink="house" [label]="tr('Están bajo techo')" [row]="true" [checked]="covered()" (picked)="covered.set($event)" />
    </app-form-sheet>
  `,
  styles: `
    .lot { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 6px; }
    .lot li { display: grid; height: 40px; place-items: center; overflow: hidden; border: 1.5px dashed rgb(var(--primary-rgb) / 0.3); border-radius: 7px; font-family: var(--font-mono); font-size: 12px; font-weight: 700; color: var(--color-primary); animation: argos-rise var(--dur-base) var(--ease-enter) both; }
    .lot .more { grid-column: span 2; border: 0; font-family: inherit; font-size: 13px; font-weight: 500; color: var(--color-text-body); }
    @media (prefers-reduced-motion: reduce) { .lot li { animation: none; } }
  `,
})
export class SpacesFormComponent {
  protected readonly tr = tr;
  protected readonly isOne = isOne;
  protected readonly look = KIND_LOOK;
  protected readonly kinds = KINDS;
  protected readonly levels = LEVELS;

  readonly saving = input<boolean>(false);
  readonly serverError = input<ApiError | null>(null);
  readonly submitted = output<SpacesDraft>();
  readonly cancel = output<void>();

  protected readonly place = signal('');
  protected readonly count = signal('10');
  protected readonly prefix = signal('P-');
  protected readonly from = signal('1');
  protected readonly level = signal('');
  protected readonly kind = signal<SpaceKind>('guest');
  protected readonly covered = signal(true);
  protected readonly tried = signal(false);

  /** P-01, P-02… con ceros hasta emparejar el largo. */
  protected readonly codes = computed(() => {
    const n = Math.min(100, Math.max(1, Math.floor(Number(this.count())) || 1));
    const first = Math.max(0, Math.floor(Number(this.from())) || 0);
    const width = Math.max(2, String(first + n - 1).length);
    const prefix = this.prefix().trim().toUpperCase();
    return Array.from({ length: n }, (_, i) => prefix + String(first + i).padStart(width, '0'));
  });
  protected readonly shown = computed(() => (this.codes().length > 12 ? this.codes().slice(0, 10) : this.codes()));

  protected fieldError(field: string): string | null {
    return this.serverError()?.errors.find((e) => e.location === `body.${field}`)?.message ?? null;
  }

  protected submit(): void {
    this.tried.set(true);
    if (!this.place()) return;
    this.submitted.emit({ ...placeRef(this.place()), codes: this.codes(), level: this.level().trim(), kind: this.kind(), covered: this.covered() });
  }
}
