import { ChangeDetectionStrategy, Component, input, linkedSignal, output } from '@angular/core';
import { ApiError } from '../../../../core/http/api-error';
import { ParkingSpace, SpaceKind, SpacePatch } from '../../services/parking-api.service';
import { FormSheetComponent } from '../../../../shared/molecules/form-sheet/form-sheet.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { PickTileComponent } from '../../../../shared/molecules/pick-tile/pick-tile.component';
import { InputComponent } from '../../../../shared/atoms/input/input.component';
import { KIND_LOOK, KINDS, LEVELS } from '../../models/space-look';
import { tr } from '../../../../core/i18n/i18n';

/** Corrige un espacio: nombre, nivel, para quién es y si tiene techo. */
@Component({
  selector: 'app-space-edit',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormSheetComponent, FormFieldComponent, PickTileComponent, InputComponent],
  template: `
    <app-form-sheet [eyebrow]="space().building" [title]="tr('Editar {0}', space().code)" ink="parking" [submitLabel]="tr('Guardar cambios')" [saving]="saving()" [error]="serverError()?.rest('code') ?? null" (submitted)="submit()" (cancel)="cancel.emit()">
      <div class="grid grid-cols-2 gap-3">
        <app-form-field [label]="tr('Nombre')" for="se-c" [required]="true" [error]="codeError()">
          <app-input inputId="se-c" [compact]="true" [uppercase]="true" [maxlength]="16" [(value)]="code" />
        </app-form-field>
        <app-form-field [label]="tr('Nivel')" for="se-l" [optional]="true">
          <input id="se-l" class="field-native" list="se-levels" maxlength="64" [value]="level()" (input)="level.set($any($event.target).value)" />
          <datalist id="se-levels">@for (l of levels; track l) { <option [value]="l"></option> }</datalist>
        </app-form-field>
      </div>
      <fieldset>
        <legend class="mb-2 text-[13.5px] font-semibold text-primary">{{ tr('¿Para quién es?') }}</legend>
        <div class="grid gap-2 sm:grid-cols-3">
          @for (k of kinds; track k) {
            <app-pick-tile [ink]="look[k].ink" [label]="look[k].label" [radio]="true" group="se-kind" [checked]="kind() === k" (picked)="kind.set(k)" />
          }
        </div>
      </fieldset>
      <app-pick-tile ink="house" [label]="tr('Está bajo techo')" [row]="true" [checked]="covered()" (picked)="covered.set($event)" />
    </app-form-sheet>
  `,
})
export class SpaceEditComponent {
  protected readonly tr = tr;
  protected readonly look = KIND_LOOK;
  protected readonly kinds = KINDS;
  protected readonly levels = LEVELS;

  readonly space = input.required<ParkingSpace>();
  readonly saving = input<boolean>(false);
  readonly serverError = input<ApiError | null>(null);
  readonly submitted = output<SpacePatch>();
  readonly cancel = output<void>();

  protected readonly code = linkedSignal(() => this.space().code);
  protected readonly level = linkedSignal(() => this.space().level);
  protected readonly kind = linkedSignal<SpaceKind>(() => this.space().kind);
  protected readonly covered = linkedSignal(() => this.space().covered);

  protected codeError(): string | null {
    if (!this.code().trim()) return tr('Escribe un nombre.');
    return this.serverError()?.errors.find((e) => e.location === 'body.code')?.message ?? null;
  }

  protected submit(): void {
    if (!this.code().trim()) return;
    this.submitted.emit({ code: this.code().trim(), level: this.level().trim(), kind: this.kind(), covered: this.covered() });
  }
}
