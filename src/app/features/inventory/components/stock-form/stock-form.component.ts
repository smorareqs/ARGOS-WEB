import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal, untracked } from '@angular/core';
import { ApiError } from '../../../../core/http/api-error';
import { FormSheetComponent } from '../../../../shared/molecules/form-sheet/form-sheet.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { SegmentedComponent } from '../../../../shared/molecules/segmented/segmented.component';
import { SelectComponent, SelectOption } from '../../../../shared/atoms/select/select.component';
import { Item, StockChange, Warehouse } from '../../models/inventory.model';
import { tr } from '../../../../core/i18n/i18n';

type Kind = StockChange['kind'];

/** Formulario de entrada, traslado o ajuste de existencias (W-F2). El ajuste exige motivo. */
@Component({
  selector: 'app-stock-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormSheetComponent, FormFieldComponent, SegmentedComponent, SelectComponent],
  template: `
    <app-form-sheet
      [eyebrow]="tr('Existencias')"
      [title]="titles[kind()]"
      [subtitle]="subtitles[kind()]"
      ink="box"
      [submitLabel]="titles[kind()]"
      [saving]="saving()"
      [error]="generalError()"
      (submitted)="submit()"
      (cancel)="cancel.emit()"
    >
      <app-segmented [options]="kinds" [value]="kind()" (valueChange)="kind.set($any($event))" [ariaLabel]="tr('Tipo de movimiento')" />
      <app-form-field [label]="tr('Artículo')" for="sf-item" [required]="true" [error]="tried() && !item() ? tr('Elige un artículo.') : null">
        <app-select selectId="sf-item" [compact]="true" [placeholder]="tr('Elige un artículo')" [options]="itemOptions()" [(value)]="item" />
      </app-form-field>
      <div class="grid grid-cols-1 gap-3" [class.sm:grid-cols-2]="kind() === 'transfer'">
        <app-form-field [label]="kind() === 'transfer' ? tr('Desde##bodega') : tr('Bodega')" [required]="true" [hint]="item() ? tr('Hay {0} {1} aquí.', have(), unit()) : null">
          <app-select [compact]="true" [options]="whOptions()" [(value)]="from" [ariaLabel]="tr('Bodega')" />
        </app-form-field>
        @if (kind() === 'transfer') {
          <app-form-field [label]="tr('Hacia')" [required]="true" [error]="tried() && to() === from() ? tr('Elige otra bodega.') : null">
            <app-select [compact]="true" [options]="whOptions()" [(value)]="to" [ariaLabel]="tr('Bodega destino')" />
          </app-form-field>
        }
      </div>
      <app-form-field [label]="kind() === 'adjustment' ? tr('¿Cuántos contaste?') : tr('Cantidad')" for="sf-qty" [required]="true" [hint]="change()" [error]="qtyError()">
        <input id="sf-qty" type="number" min="0" inputmode="numeric" class="field-native tabular" [attr.aria-invalid]="!!qtyError()" [value]="qty()" (input)="qty.set($any($event.target).value)" />
      </app-form-field>
      <app-form-field [label]="kind() === 'adjustment' ? tr('Motivo') : tr('Nota')" for="sf-note" [required]="kind() === 'adjustment'" [optional]="kind() !== 'adjustment'" [error]="tried() && kind() === 'adjustment' && !note().trim() ? tr('El ajuste necesita un motivo.') : null">
        <textarea id="sf-note" rows="2" class="field-native" [placeholder]="kind() === 'entry' ? tr('Proveedor o número de factura') : tr('Ej.: conteo físico del viernes')" [value]="note()" (input)="note.set($any($event.target).value)"></textarea>
      </app-form-field>
    </app-form-sheet>
  `,
})
export class StockFormComponent {
  protected readonly tr = tr;
  readonly items = input.required<readonly Item[]>();
  readonly warehouses = input.required<readonly Warehouse[]>();
  readonly stockOf = input.required<(item: string, wh: string) => number>();
  readonly initialKind = input<Kind>('entry');
  readonly initialItem = input<string | null>(null);
  readonly saving = input<boolean>(false);
  readonly serverError = input<ApiError | null>(null);
  readonly submitted = output<StockChange>();
  readonly cancel = output<void>();

  protected readonly titles: Record<Kind, string> = { entry: tr('Registrar entrada'), transfer: tr('Trasladar'), adjustment: tr('Ajustar existencia') };
  protected readonly subtitles: Record<Kind, string> = {
    entry: tr('Mercadería que llega a bodega por compra o donación.'),
    transfer: tr('Mueve existencias entre bodegas sin cambiar el total.'),
    adjustment: tr('Corrige la existencia después de un conteo. Queda en la bitácora.'),
  };
  protected readonly kinds = [
    { value: 'entry', label: tr('Entrada##bodega') },
    { value: 'transfer', label: tr('Traslado') },
    { value: 'adjustment', label: tr('Ajuste') },
  ];
  protected readonly kind = signal<Kind>('entry');
  protected readonly item = signal('');
  protected readonly from = signal('');
  protected readonly to = signal('');
  protected readonly qty = signal('');
  protected readonly note = signal('');
  protected readonly tried = signal(false);

  protected readonly itemOptions = computed<SelectOption[]>(() => this.items().map((i) => ({ value: i.id, label: `${i.sku} · ${i.name}` })));
  protected readonly whOptions = computed<SelectOption[]>(() => this.warehouses().map((w) => ({ value: w.id, label: w.name })));
  protected readonly unit = computed(() => this.items().find((i) => i.id === this.item())?.unit ?? tr('unidades'));
  protected readonly have = computed(() => (this.item() && this.from() ? this.stockOf()(this.item(), this.from()) : 0));
  private readonly sent = signal<string | null>(null);
  private readonly movement = computed(() => [this.kind(), this.item(), this.from(), this.qty()].join('|'));
  /** En un ajuste se escribe lo que hay de verdad; la diferencia la saca la pantalla. */
  private readonly delta = computed(() => (this.kind() === 'adjustment' ? Number(this.qty()) - this.have() : Number(this.qty())));
  private readonly qtyInvalid = computed(() => {
    const n = Number(this.qty());
    if (!String(this.qty()).trim() || !Number.isInteger(n) || n < 0) return tr('Escribe un número entero.');
    if (this.kind() === 'adjustment') return this.delta() ? null : tr('Es lo mismo que ya está registrado.');
    return n ? null : tr('Escribe cuántos son.');
  });
  protected readonly change = computed(() => {
    if (this.kind() !== 'adjustment' || !this.item() || this.qtyInvalid()) return null;
    const d = this.delta();
    return d > 0 ? tr('Se suman {0} a lo registrado.', d) : tr('Se restan {0} de lo registrado.', -d);
  });
  protected readonly qtyError = computed(() => {
    const invalid = this.tried() ? this.qtyInvalid() : null;
    if (invalid) return invalid;
    // El rechazo del servidor vale solo para el movimiento que se envió.
    return this.movement() === this.sent() ? (this.serverError()?.errors.find((e) => e.location === 'body.qty')?.message ?? null) : null;
  });
  protected readonly generalError = computed(() => {
    const e = this.serverError();
    return e?.rest('qty') ?? null;
  });

  constructor() {
    effect(() => {
      const k = this.initialKind();
      const it = this.initialItem();
      const ws = this.warehouses();
      untracked(() => {
        this.kind.set(k);
        if (it) this.item.set(it);
        this.from.set(ws[0]?.id ?? '');
        this.to.set(ws[1]?.id ?? ws[0]?.id ?? '');
      });
    });
  }

  protected submit(): void {
    this.tried.set(true);
    if (!this.item() || this.qtyInvalid() || (this.kind() === 'adjustment' && !this.note().trim()) || (this.kind() === 'transfer' && this.to() === this.from())) return;
    this.sent.set(this.movement());
    this.submitted.emit({
      kind: this.kind(),
      item_id: this.item(),
      warehouse_id: this.from(),
      to_warehouse_id: this.kind() === 'transfer' ? this.to() : undefined,
      qty: this.delta(),
      note: this.note().trim() || null,
    });
  }
}
