import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { ApiError } from '../../../../core/http/api-error';
import { FormSheetComponent } from '../../../../shared/molecules/form-sheet/form-sheet.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { InputComponent } from '../../../../shared/atoms/input/input.component';
import { PickTileComponent } from '../../../../shared/molecules/pick-tile/pick-tile.component';
import { CATEGORY_META } from '../item-table/item-table.component';
import { CATEGORY_LABEL, ItemCategory, ItemDraft, suggestSku } from '../../models/inventory.model';
import { tr } from '../../../../core/i18n/i18n';

/** Formulario "Nuevo artículo" (W-F1). */
@Component({
  selector: 'app-item-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormSheetComponent, FormFieldComponent, InputComponent, PickTileComponent],
  template: `
    <app-form-sheet [eyebrow]="tr('Inventario')" [title]="tr('Nuevo artículo')" ink="box" [submitLabel]="tr('Crear artículo')" [saving]="saving()" (submitted)="submit()" (cancel)="cancel.emit()">
      <app-form-field [label]="tr('Nombre')" for="if-name" [required]="true" [error]="tried() && !name().trim() ? tr('Escribe el nombre.') : null">
        <app-input inputId="if-name" [compact]="true" [placeholder]="tr('Acondicionador 30 ml')" [(value)]="name" />
      </app-form-field>
      <fieldset>
        <legend class="mb-2 text-[13.5px] font-semibold text-primary">{{ tr('Categoría') }}</legend>
        <div class="grid grid-cols-2 gap-2">
          @for (c of categories; track c.value) {
            <app-pick-tile [ink]="c.ink" [label]="c.label" [row]="true" [radio]="true" group="if-cat" [checked]="category() === c.value" (picked)="category.set(c.value)" />
          }
        </div>
      </fieldset>
      <div class="grid grid-cols-2 gap-3">
        <app-form-field [label]="tr('Unidad')" for="if-unit" [required]="true">
          <app-input inputId="if-unit" [compact]="true" [placeholder]="tr('unidades')" [(value)]="unit" />
        </app-form-field>
        <app-form-field [label]="tr('Avísame si baja de')" for="if-min" [hint]="tr('0 = sin alerta')">
          <input id="if-min" type="number" min="0" class="field-native tabular" [value]="min()" (input)="min.set($any($event.target).value)" />
        </app-form-field>
      </div>
      <app-form-field [label]="tr('Código')" for="if-sku" [required]="true" [hint]="tr('Lo pusimos por ti. Cámbialo si ya usas otro.')" [error]="skuError()">
        <app-input inputId="if-sku" [compact]="true" [mono]="true" [uppercase]="true" [maxlength]="12" [invalid]="!!skuError()" [value]="sku()" (valueChange)="typed.set($event)" />
      </app-form-field>
    </app-form-sheet>
  `,
})
export class ItemFormComponent {
  protected readonly tr = tr;
  /** Códigos que ya existen, para no sugerir uno repetido. */
  readonly taken = input<readonly string[]>([]);
  readonly saving = input<boolean>(false);
  readonly serverError = input<ApiError | null>(null);
  readonly submitted = output<ItemDraft>();
  readonly cancel = output<void>();

  protected readonly categories = (Object.keys(CATEGORY_LABEL) as ItemCategory[]).map((c) => ({ value: c, label: CATEGORY_LABEL[c], ink: CATEGORY_META[c].drawing }));
  protected readonly name = signal('');
  /** Lo que escribió la persona; mientras no escriba, el código sale del nombre. */
  protected readonly typed = signal<string | null>(null);
  protected readonly sku = computed(() => this.typed() ?? suggestSku(this.name(), this.taken()));
  protected readonly category = signal<ItemCategory>('amenities');
  protected readonly unit = signal(tr('unidades'));
  protected readonly min = signal('10');
  protected readonly tried = signal(false);
  private readonly sent = signal<string | null>(null);
  private readonly skuInvalid = computed(() => !/^[A-Z0-9-]{2,12}$/.test(this.sku().trim().toUpperCase()));
  protected readonly skuError = computed(() => {
    if (this.tried() && this.skuInvalid()) return tr('De 2 a 12 letras, números o guiones.');
    // El rechazo del servidor vale solo para el código que se envió.
    return this.sku() === this.sent() ? (this.serverError()?.errors.find((e) => e.location === 'body.sku')?.message ?? null) : null;
  });

  protected submit(): void {
    this.tried.set(true);
    if (this.skuInvalid() || !this.name().trim()) return;
    this.sent.set(this.sku());
    this.submitted.emit({ sku: this.sku(), name: this.name(), category: this.category(), unit: this.unit(), min: Math.max(0, Number(this.min()) || 0) });
  }
}
