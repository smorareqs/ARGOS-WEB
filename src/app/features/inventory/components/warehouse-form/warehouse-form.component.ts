import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { ApiError } from '../../../../core/http/api-error';
import { FormSheetComponent } from '../../../../shared/molecules/form-sheet/form-sheet.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { InputComponent } from '../../../../shared/atoms/input/input.component';
import { Warehouse } from '../../models/inventory.model';
import { tr } from '../../../../core/i18n/i18n';

/** Crear una bodega o cambiarle el nombre: es lo único que lleva. */
@Component({
  selector: 'app-warehouse-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormSheetComponent, FormFieldComponent, InputComponent],
  template: `
    <app-form-sheet [eyebrow]="tr('Inventario')" [title]="warehouse() ? tr('Cambiar nombre') : tr('Nueva bodega')" [subtitle]="tr('Un cuarto, un clóset o el carro de limpieza: donde guardas las cosas.')" ink="shelf" [submitLabel]="warehouse() ? tr('Guardar cambios') : tr('Crear bodega')" [saving]="saving()" [error]="serverError()?.rest('name') ?? null" (submitted)="submit()" (cancel)="cancel.emit()">
      <app-form-field [label]="tr('Nombre')" for="wf-name" [required]="true" [error]="nameError()">
        <app-input inputId="wf-name" [compact]="true" [maxlength]="128" [placeholder]="tr('Bodega central')" [invalid]="!!nameError()" [(value)]="name" />
      </app-form-field>
    </app-form-sheet>
  `,
})
export class WarehouseFormComponent {
  protected readonly tr = tr;
  readonly warehouse = input<Warehouse | null>(null);
  /** Es la primera de la empresa: el nombre ya viene escrito. */
  readonly first = input<boolean>(false);
  readonly saving = input<boolean>(false);
  readonly serverError = input<ApiError | null>(null);
  readonly submitted = output<string>();
  readonly cancel = output<void>();

  protected readonly name = linkedSignal(() => this.warehouse()?.name ?? (this.first() ? tr('Bodega central') : ''));
  private readonly tried = signal(false);
  private readonly sent = signal<string | null>(null);
  protected readonly nameError = computed(() => {
    if (this.tried() && !this.name().trim()) return tr('Escribe el nombre.');
    const e = this.serverError();
    return this.name() === this.sent() && e ? (e.errors.find((x) => x.location === 'body.name')?.message ?? null) : null;
  });

  protected submit(): void {
    this.tried.set(true);
    if (!this.name().trim()) return;
    this.sent.set(this.name());
    this.submitted.emit(this.name().trim());
  }
}
