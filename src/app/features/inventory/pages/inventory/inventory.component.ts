import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { InventoryStore } from '../../store/inventory.store';
import {
  CATEGORY_LABEL,
  Custody,
  Discrepancy,
  Item,
  ItemCategory,
  ItemDraft,
  MOVEMENT_LABEL,
  Movement,
  MovementType,
  RestockRequest,
  StockChange,
  unitOf,
  stockDelta,
} from '../../models/inventory.model';
import { StockFormComponent } from '../../components/stock-form/stock-form.component';
import { ItemFormComponent } from '../../components/item-form/item-form.component';
import { CATEGORY_META, ItemSort, ItemTableComponent } from '../../components/item-table/item-table.component';
import { ConfirmService } from '../../../../core/services/confirm.service';
import { PageHeaderComponent } from '../../../../shared/molecules/page-header/page-header.component';
import { DemoDataNoteComponent } from '../../../../shared/molecules/demo-data-note/demo-data-note.component';
import { TabsComponent } from '../../../../shared/molecules/tabs/tabs.component';
import { StatStripComponent } from '../../../../shared/molecules/stat-strip/stat-strip.component';
import { StatTileComponent } from '../../../../shared/molecules/stat-tile/stat-tile.component';
import { FilterChipsComponent } from '../../../../shared/molecules/filter-chips/filter-chips.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { CellDefDirective, DataTableComponent, TableColumn } from '../../../../shared/organisms/data-table/data-table.component';
import { DrawerComponent } from '../../../../shared/organisms/drawer/drawer.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { InputComponent } from '../../../../shared/atoms/input/input.component';
import { SelectComponent } from '../../../../shared/atoms/select/select.component';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { BadgeComponent, BadgeTone } from '../../../../shared/atoms/badge/badge.component';
import { WarehouseFormComponent } from '../../components/warehouse-form/warehouse-form.component';
import { ModuleStartComponent, StartStep } from '../../../../shared/molecules/module-start/module-start.component';
import { PHOTOS } from '../../../../shared/media/photos';
import { downloadCsv } from '../../../../shared/utils/csv';
import { plural } from '../../../../shared/utils/plural';
import { tr } from '../../../../core/i18n/i18n';

type Tab = 'articulos' | 'existencias' | 'movimientos' | 'custodias' | 'discrepancias' | 'reposicion';


/**
 * Screen · Inventario (W-F1 artículos, W-F2 existencias, W-F3 movimientos,
 * W-F4 custodias, W-F5 discrepancias, W-F6 reposición). Una pantalla con
 * pestañas; arriba, lo que pide atención (bajo mínimo, discrepancias,
 * solicitudes), como los paneles de suministros de Hospitable o Turno.
 */
@Component({
  selector: 'app-inventory-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    StockFormComponent,
    ItemFormComponent,
    WarehouseFormComponent,
    ModuleStartComponent,
    ItemTableComponent,
    PageHeaderComponent,
    DemoDataNoteComponent,
    TabsComponent,
    StatStripComponent,
    StatTileComponent,
    FilterChipsComponent,
    EmptyStateComponent,
    DataTableComponent,
    CellDefDirective,
    DrawerComponent,
    ButtonComponent,
    IconComponent,
    InputComponent,
    SelectComponent,
    AvatarComponent,
    BadgeComponent,
  ],
  providers: [InventoryStore],
  template: `
    <app-page-header
      [title]="tr('Inventario')"
      [eyebrow]="tr('Operación')"
      [subtitle]="store.loading() ? tr('Contando existencias…') : starting() ? null : tr('{0} artículos en {1}{2} · {3} unidades en manos del equipo', store.items().length, store.warehouses().length, (store.warehouses().length === 1 ? tr(' bodega') : tr(' bodegas')), store.custodyUnits())"
    >
      @if (!starting() && store.canManage() && store.data()) {
        <app-button variant="tertiary" (pressed)="openForm('articulo')"><app-icon name="plus" [size]="16" /> {{ tr('Nuevo artículo') }}</app-button>
        <app-button variant="primary" (pressed)="openStock('entry')"><app-icon name="inventory" [size]="17" /> {{ tr('Registrar entrada') }}</app-button>
      }
      <app-tabs headerTabs [class.hidden]="starting()" [options]="tabs()" [value]="tab()" (valueChange)="set('tab', $event === 'articulos' ? null : $event)" [ariaLabel]="tr('Secciones de inventario')" />
    </app-page-header>
    <app-demo-data-note module="inventory" [label]="tr('Inventario')" />

    @if (store.error(); as err) {
      <div class="rounded-card border border-border-card bg-surface shadow-e1">
        <app-empty-state kind="error" [title]="tr('No pudimos cargar el inventario')" [message]="err">
          <app-button variant="secondary" (pressed)="store.load()"><app-icon name="refresh" [size]="16" /> {{ tr('Reintentar') }}</app-button>
        </app-empty-state>
      </div>
    } @else if (starting()) {
      <app-module-start
        class="swap"
        [title]="store.warehouses().length ? tr('Ahora, tu primer artículo') : tr('Sabe qué hay y qué falta')"
        [hint]="store.warehouses().length ? tr('Ya tienes {0}. Agrega algo que guardes ahí: toallas, jabón, llaves.', store.warehouses()[0].name) : tr('Toallas, jabón y llaves contados. Empieza por decir dónde los guardas.')"
        [photo]="startPhoto"
        [steps]="startSteps"
        [ask]="store.canManage() ? null : tr('Todavía no se ha empezado. Quien administra el inventario puede hacerlo.')"
      >
        @if (store.warehouses().length) {
          <app-button variant="primary" size="lg" (pressed)="openForm('articulo')"><app-icon name="plus" [size]="18" /> {{ tr('Agregar artículo') }}</app-button>
        } @else {
          <app-button variant="primary" size="lg" (pressed)="openForm('bodega')"><app-icon name="plus" [size]="18" /> {{ tr('Crear la primera bodega') }}</app-button>
        }
      </app-module-start>
    } @else {
      <app-stat-strip class="grid-cols-2 lg:grid-cols-4">
        <app-stat-tile class="reveal" style="--i: 1" [label]="tr('Bajo mínimo')" [value]="store.low().length" ink="cone" tone="warning" [note]="lowNote()" />
        <app-stat-tile class="reveal" style="--i: 2" [label]="tr('Diferencias')" [value]="store.openDiscrepancies().length" ink="scale" tone="danger" [note]="tr('Devoluciones que no cuadraron')" />
        <app-stat-tile class="reveal" style="--i: 3" [label]="tr('Solicitudes')" [value]="store.pendingRequests().length" ink="box" tone="gold" [note]="tr('Reposiciones por aprobar o surtir')" />
        <app-stat-tile class="reveal" style="--i: 4" [label]="tr('En manos del equipo')" [value]="store.custodyUnits()" ink="people" tone="primary" [note]="plural(store.custody().length, tr('persona con artículos'), tr('personas con artículos'))" />
      </app-stat-strip>

      <div class="mt-6">
        @switch (tab()) {
          @case ('articulos') {
            <div class="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
              <app-input class="min-w-0 lg:w-[320px]" type="search" icon="search" [compact]="true" [placeholder]="tr('Buscar artículo o SKU')" [ariaLabel]="tr('Buscar artículos')" [(value)]="search" />
              <app-filter-chips [options]="categoryChips()" [value]="cat() ?? 'all'" (valueChange)="set('cat', $event === 'all' ? null : $event)" [ariaLabel]="tr('Categoría')" />
              <app-select class="lg:ml-auto lg:w-[200px]" [compact]="true" [options]="sortOptions" [value]="itemSort()" (changed)="itemSort.set($any($event))" [ariaLabel]="tr('Ordenar artículos')" />
            </div>
            <app-item-table [items]="filteredItems()" [loading]="store.loading()" [sort]="itemSort()" [clickable]="store.canManage()" (picked)="openStock('adjustment', $event.id)" />
          }
          @case ('existencias') {
            <div class="mb-4 flex flex-wrap items-center gap-3">
              <app-select class="w-full sm:w-[280px]" [compact]="true" [options]="whOptions()" [value]="warehouse()" (changed)="set('bodega', $event)" [ariaLabel]="tr('Bodega')" />
              @if (store.canManage()) {
                <button type="button" class="link-action is-quiet" (click)="openForm('nombre')">{{ tr('Cambiar nombre') }}</button>
                <button type="button" class="link-action is-quiet" [disabled]="store.busy() === warehouse()" (click)="removeWarehouse()">{{ tr('Quitar') }}</button>
                <app-button class="sm:ml-auto" variant="secondary" size="sm" (pressed)="openForm('bodega')"><app-icon name="plus" [size]="15" /> {{ tr('Nueva bodega') }}</app-button>
              }
            </div>
            <app-data-table [columns]="stockCols" [rows]="store.items()" [rowKey]="itemKey" [loading]="store.loading()" (rowClick)="openStock('adjustment', $event.id)">
              <ng-template appCell="name" let-i>
                <div class="text-[13px] font-bold text-primary">{{ i.name }}</div>
                <div class="font-mono text-[11px] text-text-secondary">{{ i.sku }}</div>
              </ng-template>
              <ng-template appCell="qty" let-i>
                <span class="tabular font-bold" [class]="isLowHere(i) ? 'text-warning' : 'text-primary'">{{ qtyHere(i) }}</span>
                <span class="text-text-secondary"> {{ unitOf(qtyHere(i), i.unit) }}</span>
              </ng-template>
              <ng-template appCell="actions" let-i>
                @if (store.canManage()) {
                  <span class="flex justify-end gap-1.5">
                    <app-button variant="ghost" size="sm" (pressed)="$event.stopPropagation(); openStock('transfer', i.id)">{{ tr('Trasladar') }}</app-button>
                    <app-button variant="ghost" size="sm" (pressed)="$event.stopPropagation(); openStock('adjustment', i.id)">{{ tr('Ajustar') }}</app-button>
                  </span>
                }
              </ng-template>
            </app-data-table>
          }
          @case ('movimientos') {
            <div class="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <app-filter-chips [options]="moveChips()" [value]="mtype() ?? 'all'" (valueChange)="set('tipo', $event === 'all' ? null : $event)" [ariaLabel]="tr('Tipo de movimiento')" />
              <app-button variant="tertiary" size="sm" (pressed)="exportMoves()"><app-icon name="arrow-up-right" [size]="15" /> {{ tr('Exportar CSV') }}</app-button>
            </div>
            @if (!store.loading() && !filteredMoves().length) {
              <div class="rounded-hero bg-surface"><app-empty-state ink="box" [title]="tr('Todavía no hay movimientos')" [message]="tr('Aquí queda cada entrada, traslado, ajuste y lo que saca el equipo.')" /></div>
            } @else {
            <app-data-table [columns]="moveCols" [rows]="filteredMoves()" [rowKey]="moveKey" [loading]="store.loading()">
              <ng-template appCell="at" let-m><span class="tabular whitespace-nowrap">{{ m.at | date: 'd MMM · HH:mm' }}</span></ng-template>
              <ng-template appCell="type" let-m><app-badge [tone]="moveTone(m)" size="sm">{{ moveLabel(m) }}</app-badge></ng-template>
              <ng-template appCell="item" let-m><span class="font-bold text-primary">{{ m.item_name }}</span></ng-template>
              <ng-template appCell="qty" let-m>@let d = delta(m); <span class="tabular font-bold" [class]="m.type === 'transfer' ? 'text-text-body' : d < 0 ? 'text-danger' : 'text-success'">{{ m.type === 'transfer' ? '' : d > 0 ? '+' : '−' }}{{ abs(d) }}</span></ng-template>
              <ng-template appCell="who" let-m>
                {{ m.person ?? '—' }}
                @if (m.task_number) {
                  <span class="text-text-secondary"> {{ tr('· tarea #{0}', m.task_number) }}</span>
                }
              </ng-template>
            </app-data-table>
            }
          }
          @case ('custodias') {
            @if (!store.custody().length && !store.loading()) {
              <div class="rounded-card border border-border-card bg-surface"><app-empty-state kind="done" [title]="tr('Todo está en bodega')" [message]="tr('Cuando alguien saque artículos en la app, aparecen aquí hasta que los devuelva.')" /></div>
            }
            <div class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              @for (g of store.custody(); track g.person_id; let i = $index) {
                <button type="button" class="pcard reveal rounded-card border border-border-card bg-surface p-5 text-left shadow-e1" [style.--i]="i" (click)="set('persona', g.person_id)">
                  <span class="flex items-center gap-3">
                    <app-avatar [initials]="g.person_name.slice(0, 1)" [name]="g.person_name" [size]="40" />
                    <span class="min-w-0">
                      <span class="block truncate text-[14px] font-bold text-primary">{{ g.person_name }}</span>
                      <span class="block text-[12px] text-text-secondary">{{ tr('{0} artículos · {1} unidades', g.lines.length, g.units) }}</span>
                    </span>
                    <app-icon name="chevron-right" [size]="18" class="ml-auto text-text-muted" />
                  </span>
                  <span class="mt-4 flex flex-wrap gap-1.5">
                    @for (l of g.lines; track l.item_id) {
                      <span class="rounded-xs bg-teal-washed px-2 py-1 text-[11.5px] text-teal-muted"><b class="tabular text-primary">{{ l.qty }}</b> {{ l.item_name }}</span>
                    }
                  </span>
                </button>
              }
            </div>
          }
          @case ('discrepancias') {
            <div class="space-y-3">
              @for (d of discrepancies(); track d.id; let i = $index) {
                <article class="reveal flex flex-col gap-4 rounded-card border border-border-card bg-surface p-5 shadow-e1 md:flex-row md:items-center" [style.--i]="i" [class.opacity-60]="d.status === 'closed'">
                  <div class="flex min-w-0 flex-1 items-center gap-3.5">
                    <app-avatar [initials]="d.person_name.slice(0, 1)" [name]="d.person_name" [size]="40" />
                    <div class="min-w-0">
                      <div class="flex flex-wrap items-center gap-2">
                        <span class="text-[14px] font-bold text-primary">{{ d.person_name }}</span>
                        <app-badge [tone]="discTone(d)" size="sm">{{ discLabel(d) }}</app-badge>
                      </div>
                      <p class="mt-0.5 text-[13px] text-text-body">{{ tr('Devolvió') }} <b class="tabular text-danger">{{ d.returned }}</b> {{ tr('de') }} <b class="tabular">{{ d.expected }}</b> · {{ d.item_name }}</p>
                      <p class="mt-0.5 text-[12px] text-text-secondary">{{ tr('Tarea #{0} en {1} · {2}', d.task_number, d.property_code, (d.at | date: 'd MMM, HH:mm')) }}</p>
                      @if (d.note) {
                        <p class="mt-2 rounded-field bg-surface-soft px-3 py-2 text-[12.5px] text-text-body">“{{ d.note }}”</p>
                      }
                    </div>
                  </div>
                  @if (store.canReconcile() && d.status !== 'closed') {
                    <div class="flex shrink-0 gap-2">
                      @if (d.status === 'open') {
                        <app-button variant="tertiary" size="sm" [disabled]="store.busy() === d.id" (pressed)="justify(d)">{{ tr('Justificar') }}</app-button>
                      }
                      <app-button variant="secondary" size="sm" [loading]="store.busy() === d.id" (pressed)="closeDisc(d)">{{ tr('Cerrar') }}</app-button>
                    </div>
                  }
                </article>
              } @empty {
                <div class="rounded-card border border-border-card bg-surface"><app-empty-state kind="done" [title]="tr('Todo cuadra')" [message]="tr('Todas las devoluciones cuadraron con lo que salió de bodega.')" /></div>
              }
            </div>
          }
          @default {
            <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
              @for (r of requests(); track r.id; let i = $index) {
                <article class="reveal flex flex-col rounded-card border border-border-card bg-surface p-5 shadow-e1" [style.--i]="i">
                  <header class="flex items-start gap-3">
                    <app-avatar [initials]="r.person_name.slice(0, 1)" [name]="r.person_name" [size]="36" />
                    <div class="min-w-0 flex-1">
                      <div class="text-[13.5px] font-bold text-primary">{{ r.person_name }}<span class="font-normal text-text-secondary"> {{ tr('para') }} </span><span class="font-mono text-[12.5px]">{{ r.property_code }}</span></div>
                      <div class="text-[12px] text-text-secondary">{{ r.at | date: 'EEEE d MMM, HH:mm' }}</div>
                    </div>
                    <app-badge [tone]="reqTone(r)" size="sm">{{ reqLabel(r) }}</app-badge>
                  </header>
                  <ul class="mt-4 divide-y divide-divider rounded-field border border-border-card">
                    @for (it of r.items; track it.item_id) {
                      <li class="flex items-center justify-between px-3.5 py-2.5 text-[13px]"><span class="text-text-body">{{ it.item_name }}</span><b class="tabular text-primary">{{ it.qty }}</b></li>
                    }
                  </ul>
                  @if (r.note) {
                    <p class="mt-3 text-[12.5px] text-text-secondary">“{{ r.note }}”</p>
                  }
                  <span class="min-h-4 flex-1"></span>
                  @if (store.canManage() && (r.status === 'pending' || r.status === 'approved')) {
                    <div class="mt-auto flex justify-end gap-2 border-t border-divider pt-4">
                      @if (r.status === 'pending') {
                        <app-button variant="ghost" size="sm" [disabled]="store.busy() === r.id" (pressed)="reject(r)">{{ tr('Rechazar') }}</app-button>
                        <app-button variant="secondary" size="sm" [loading]="store.busy() === r.id" (pressed)="store.setRequest(r.id, 'approved')">{{ tr('Aprobar') }}</app-button>
                      } @else {
                        <app-button variant="primary" size="sm" [loading]="store.busy() === r.id" (pressed)="store.setRequest(r.id, 'fulfilled')"><app-icon name="check" [size]="15" /> {{ tr('Marcar surtida') }}</app-button>
                      }
                    </div>
                  }
                </article>
              }
              @if (!requests().length) {
                <div class="rounded-hero bg-surface lg:col-span-2"><app-empty-state kind="done" [title]="tr('Nadie ha pedido reposición')" [message]="tr('Cuando alguien pida algo desde la app, lo apruebas aquí.')" /></div>
              }
            </div>
          }
        }
      </div>
    }

    <app-drawer [open]="!!person()" (openChange)="!$event && set('persona', null)" [label]="tr('Lo que tiene')" [width]="460">
      @if (person(); as g) {
        <div class="px-6 pb-6 pt-7">
          <div class="flex items-center gap-3.5 pr-10">
            <app-avatar [initials]="g.person_name.slice(0, 1)" [name]="g.person_name" [size]="52" />
            <div>
              <div class="text-[13px] font-medium text-text-secondary">{{ tr('Lo que tiene ahora') }}</div>
              <h2 class="font-display text-[24px] font-semibold leading-tight text-primary">{{ g.person_name }}</h2>
            </div>
          </div>
          <p class="mt-4 text-[13px] leading-relaxed text-text-body">{{ tr('Lo que sacó de bodega y todavía no devuelve. Al cerrar cada tarea, la app concilia lo que usó y lo que regresa.') }}</p>
          <ul class="mt-5 space-y-2.5">
            @for (l of g.lines; track l.item_id) {
              <li class="flex items-center gap-3 rounded-card border border-border-card bg-surface px-4 py-3">
                <div class="min-w-0 flex-1">
                  <div class="text-[13.5px] font-bold text-primary">{{ l.item_name }}</div>
                  <div class="text-[12px] text-text-secondary"><b class="tabular text-primary">{{ l.qty }}</b> {{ tr('{0} · desde {1}', unitOf(l.qty, l.unit), (l.since | date: 'd MMM')) }}</div>
                </div>
                @if (store.canReconcile()) {
                  <app-button variant="tertiary" size="sm" [loading]="store.busy() === l.person_id + '|' + l.item_id" (pressed)="returnLine(l)">{{ tr('Registrar devolución') }}</app-button>
                }
              </li>
            }
          </ul>
        </div>
      }
    </app-drawer>

    <app-drawer [open]="!!stockKind()" (openChange)="!$event && closeStock()" [label]="tr('Movimiento de existencias')" [width]="500">
      @if (stockKind(); as k) {
        <app-stock-form
          [items]="store.items()"
          [warehouses]="store.warehouses()"
          [stockOf]="stockOf"
          [initialKind]="k"
          [initialItem]="articulo() ?? null"
          [saving]="store.busy() === 'stock'"
          [serverError]="store.saveError()"
          (submitted)="saveStock($event)"
          (cancel)="closeStock()"
        />
      }
    </app-drawer>

    <app-drawer [open]="nuevo() === 'articulo'" (openChange)="!$event && set('nuevo', null)" [label]="tr('Nuevo artículo')" [width]="480">
      @if (nuevo() === 'articulo') {
        <app-item-form [taken]="skus()" [saving]="store.busy() === 'item'" [serverError]="store.saveError()" (submitted)="saveItem($event)" (cancel)="set('nuevo', null)" />
      }
    </app-drawer>

    <app-drawer [open]="nuevo() === 'bodega' || nuevo() === 'nombre'" (openChange)="!$event && set('nuevo', null)" [label]="tr('Bodega')" [width]="440">
      @if (nuevo() === 'bodega' || nuevo() === 'nombre') {
        <app-warehouse-form [warehouse]="nuevo() === 'nombre' ? currentWarehouse() : null" [first]="!store.warehouses().length" [saving]="store.busy() === 'warehouse'" [serverError]="store.saveError()" (submitted)="saveWarehouse($event)" (cancel)="set('nuevo', null)" />
      }
    </app-drawer>
  `,
  styles: `
    .pcard { transition: box-shadow var(--dur-fast), transform var(--spring-snappy-dur) var(--spring-snappy); }
    .pcard:hover { box-shadow: var(--shadow-e2); transform: translateY(-2px); }
  `,
})
export class InventoryComponent {
  protected readonly tr = tr;
  protected readonly plural = plural;
  protected readonly unitOf = unitOf;
  protected readonly store = inject(InventoryStore);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmService);

  readonly tab = input<Tab, string | undefined>('articulos', { transform: (v) => (v as Tab) || 'articulos' });
  readonly cat = input<string | undefined>();
  readonly tipo = input<string | undefined>();
  readonly bodega = input<string | undefined>();
  readonly persona = input<string | undefined>();
  readonly nuevo = input<string | undefined>();
  readonly mov = input<string | undefined>();
  readonly articulo = input<string | undefined>();

  protected readonly search = signal('');
  protected readonly mtype = computed(() => this.tipo());

  protected readonly tabs = computed(() => [
    { value: 'articulos', ink: 'towels' as const, label: tr('Artículos'), count: this.store.items().length },
    { value: 'existencias', ink: 'shelf' as const, label: tr('Existencias') },
    { value: 'movimientos', ink: 'box' as const, label: tr('Movimientos') },
    { value: 'custodias', ink: 'people' as const, label: tr('Quién tiene qué'), count: this.store.custody().length },
    { value: 'discrepancias', ink: 'scale' as const, label: tr('Diferencias'), count: this.store.openDiscrepancies().length, attention: true },
    { value: 'reposicion', ink: 'clipboard' as const, label: tr('Reposición'), count: this.store.pendingRequests().length, attention: true },
  ]);

  /** Sin bodega o sin artículos: va el arranque, paso a paso, en vez de ceros. */
  protected readonly starting = computed(() => !!this.store.data() && (!this.store.warehouses().length || !this.store.items().length));
  protected readonly startPhoto = PHOTOS.brightRoom;
  protected readonly startSteps: readonly StartStep[] = [
    { ink: 'shelf', title: tr('Dices dónde se guarda'), text: tr('Una bodega basta. Después agregas las que quieras.') },
    { ink: 'towels', title: tr('Anotas qué tienes'), text: tr('Toallas, jabón o llaves, con el mínimo que no debe faltar.') },
    { ink: 'bell', title: tr('Te avisa antes de que falte'), text: tr('El equipo saca y devuelve desde la app, y la cuenta se lleva sola.') },
  ];
  protected readonly skus = computed(() => this.store.items().map((i) => i.sku));
  protected readonly currentWarehouse = computed(() => this.store.warehouses().find((w) => w.id === this.warehouse()) ?? null);

  protected readonly lowNote = computed(() => {
    const l = this.store.low();
    return l.length ? l.slice(0, 2).map((i) => i.name).join(', ') + (l.length > 2 ? '…' : '') : tr('Todo por encima del mínimo');
  });

  protected readonly categoryChips = computed(() => [
    { value: 'all', label: tr('Todas'), count: this.store.items().length },
    ...(Object.keys(CATEGORY_LABEL) as ItemCategory[]).map((c) => ({ value: c, label: CATEGORY_LABEL[c], dot: CATEGORY_META[c].dot, count: this.store.items().filter((i) => i.category === c).length })),
  ]);
  protected readonly filteredItems = computed(() => {
    const q = this.search().trim().toLowerCase();
    const c = this.cat();
    return this.store.items().filter((i) => (!c || i.category === c) && (q.length < 2 || `${i.sku} ${i.name}`.toLowerCase().includes(q)));
  });

  protected readonly whOptions = computed(() => this.store.warehouses().map((w) => ({ value: w.id, label: w.name })));
  protected readonly warehouse = computed(() => this.bodega() ?? this.store.warehouses()[0]?.id ?? '');

  protected readonly moveChips = computed(() => {
    const all = this.store.data()?.movements ?? [];
    return [
      { value: 'all', label: tr('Todos'), count: all.length },
      ...(['entry', 'consumption', 'checkout', 'return', 'transfer', 'adjustment'] as MovementType[]).map((t) => ({ value: t, label: MOVEMENT_LABEL[t], count: all.filter((m) => m.type === t).length })),
    ];
  });
  protected readonly filteredMoves = computed(() => {
    const t = this.mtype();
    return (this.store.data()?.movements ?? []).filter((m) => !t || m.type === t);
  });

  protected readonly discrepancies = computed(() => {
    const order = { open: 0, justified: 1, closed: 2 };
    return [...(this.store.data()?.discrepancies ?? [])].sort((a, b) => order[a.status] - order[b.status]);
  });
  protected readonly requests = computed(() => {
    const order = { pending: 0, approved: 1, fulfilled: 2, rejected: 3 };
    return [...(this.store.data()?.requests ?? [])].sort((a, b) => order[a.status] - order[b.status]);
  });
  protected readonly person = computed(() => this.store.custody().find((g) => g.person_id === this.persona()) ?? null);
  protected readonly stockKind = computed(() => (this.mov() === 'entry' || this.mov() === 'transfer' || this.mov() === 'adjustment' ? this.mov() as StockChange['kind'] : null));

  protected readonly itemSort = signal<ItemSort>('urgency');
  protected readonly sortOptions = [
    { value: 'urgency', label: tr('Primero lo que falta') },
    { value: 'name', label: tr('Por nombre') },
    { value: 'stock', label: tr('Menor existencia') },
  ];
  protected readonly stockCols: TableColumn<Item>[] = [
    { key: 'name', label: tr('Artículo'), sortable: true, value: (i) => i.name },
    { key: 'qty', label: tr('En esta bodega'), align: 'right', value: (i) => this.qtyHere(i) },
    { key: 'min', label: tr('Mínimo total'), align: 'right', priority: 'md', value: (i) => i.min },
    { key: 'actions', label: '', align: 'right', priority: 'md' },
  ];
  protected readonly moveCols: TableColumn<Movement>[] = [
    { key: 'at', label: tr('Fecha'), sortable: true, value: (m) => m.at },
    { key: 'type', label: tr('Tipo'), priority: 'md' },
    { key: 'item', label: tr('Artículo'), sortable: true, value: (m) => m.item_name },
    { key: 'qty', label: tr('Cantidad'), align: 'right', sortable: true, value: (m) => stockDelta(m) },
    { key: 'warehouse', label: tr('Bodega'), priority: 'lg', value: (m) => m.warehouse },
    { key: 'who', label: tr('Quién'), priority: 'md' },
  ];
  protected readonly itemKey = (i: Item) => i.id;
  protected readonly moveKey = (m: Movement) => m.id;
  protected readonly stockOf = (item: string, wh: string) => this.store.qty(item, wh);

  constructor() {
    void this.store.load();
  }

  protected set(key: string, value: string | null): void {
    void this.router.navigate([], { queryParams: { [key]: value }, queryParamsHandling: 'merge', replaceUrl: key === 'tab' || key === 'cat' || key === 'tipo' || key === 'bodega' });
  }

  protected openStock(kind: StockChange['kind'], item?: string): void {
    if (!this.store.canManage()) return;
    this.store.clearSaveError();
    void this.router.navigate([], { queryParams: { mov: kind, articulo: item ?? null }, queryParamsHandling: 'merge' });
  }

  protected closeStock(): void {
    void this.router.navigate([], { queryParams: { mov: null, articulo: null }, queryParamsHandling: 'merge' });
  }

  protected async saveStock(c: StockChange): Promise<void> {
    if (await this.store.changeStock(c)) this.closeStock();
  }

  protected openForm(which: 'articulo' | 'bodega' | 'nombre'): void {
    this.store.clearSaveError();
    this.set('nuevo', which);
  }

  protected async saveWarehouse(name: string): Promise<void> {
    const w = this.nuevo() === 'nombre' ? this.currentWarehouse() : null;
    if (!(await (w ? this.store.renameWarehouse(w.id, name) : this.store.createWarehouse(name)))) return;
    const added = w ? null : this.store.warehouses().find((x) => x.name === name);
    void this.router.navigate([], { queryParams: { nuevo: null, ...(added ? { bodega: added.id } : {}) }, queryParamsHandling: 'merge' });
  }

  protected async removeWarehouse(): Promise<void> {
    const w = this.currentWarehouse();
    if (!w) return;
    const units = this.store.units(w.id);
    if (units) {
      const move = await this.confirm.ask({ title: tr('{0} todavía tiene cosas', w.name), message: tr('Hay {0} unidades adentro. Trasládalas a otra bodega y después la quitas.', units), confirmLabel: tr('Trasladar') });
      if (move) this.openStock('transfer');
      return;
    }
    const ok = await this.confirm.ask({ title: tr('Quitar {0}', w.name), message: tr('Ya no sale para guardar cosas. Sus movimientos se conservan.'), confirmLabel: tr('Quitar'), tone: 'danger' });
    if (ok && (await this.store.removeWarehouse(w))) this.set('bodega', null);
  }

  protected async saveItem(d: ItemDraft): Promise<void> {
    if (await this.store.createItem(d)) this.set('nuevo', null);
  }

  protected readonly delta = stockDelta;
  protected readonly abs = Math.abs;
  protected qtyHere(i: Item): number {
    return this.store.qty(i.id, this.warehouse());
  }
  protected isLowHere(i: Item): boolean {
    return i.min > 0 && i.total < i.min;
  }
  protected moveLabel(m: Movement): string {
    return MOVEMENT_LABEL[m.type];
  }
  protected moveTone(m: Movement): BadgeTone {
    return m.type === 'entry' || m.type === 'return' ? 'success' : m.type === 'adjustment' ? 'warning' : m.type === 'transfer' ? 'info' : 'neutral';
  }
  protected discLabel(d: Discrepancy): string {
    return { open: tr('Abierta'), justified: tr('Justificada'), closed: tr('Cerrada') }[d.status];
  }
  protected discTone(d: Discrepancy): BadgeTone {
    return d.status === 'open' ? 'danger' : d.status === 'justified' ? 'warning' : 'muted';
  }
  protected reqLabel(r: RestockRequest): string {
    return { pending: tr('Por aprobar'), approved: tr('Aprobada'), rejected: tr('Rechazada'), fulfilled: tr('Surtida') }[r.status];
  }
  protected reqTone(r: RestockRequest): BadgeTone {
    return r.status === 'pending' ? 'warning' : r.status === 'approved' ? 'info' : r.status === 'fulfilled' ? 'success' : 'muted';
  }

  protected async returnLine(l: Custody): Promise<void> {
    const ok = await this.confirm.ask({
      title: tr('Registrar devolución'),
      message: tr('{0} devuelve {1} {2} de {3} a la bodega principal.', l.person_name, l.qty, unitOf(l.qty, l.unit), l.item_name),
      confirmLabel: tr('Registrar devolución'),
    });
    if (ok) await this.store.returnCustody(l);
  }

  protected async justify(d: Discrepancy): Promise<void> {
    const reason = await this.confirm.askReason({
      title: tr('Explicar la diferencia'),
      message: tr('{0} devolvió {1} de {2} ({3}).', d.person_name, d.returned, d.expected, d.item_name),
      confirmLabel: tr('Guardar justificación'),
      reasons: [tr('Se quedó con el huésped'), tr('Artículo dañado'), tr('Se repuso en la propiedad')],
    });
    if (reason) await this.store.setDiscrepancy(d.id, 'justified', reason);
  }

  protected async closeDisc(d: Discrepancy): Promise<void> {
    const ok = await this.confirm.ask({
      title: tr('Cerrar la diferencia'),
      message: tr('Sale de la lista de pendientes. Si falta mercadería, registra antes un ajuste de existencias.'),
      confirmLabel: tr('Cerrar'),
    });
    if (ok) await this.store.setDiscrepancy(d.id, 'closed', null);
  }

  protected async reject(r: RestockRequest): Promise<void> {
    const reason = await this.confirm.askReason({
      title: tr('Rechazar solicitud'),
      message: tr('{0} verá el motivo en la app.', r.person_name),
      confirmLabel: tr('Rechazar'),
      tone: 'danger',
      reasons: [tr('Hay suficiente en la propiedad'), tr('Se surte en la próxima compra')],
    });
    if (reason) await this.store.setRequest(r.id, 'rejected', reason);
  }

  protected exportMoves(): void {
    downloadCsv(
      `movimientos-inventario.csv`,
      [tr('Fecha'), tr('Tipo'), tr('Artículo'), tr('Cantidad'), tr('Bodega'), tr('Persona'), tr('Tarea'), tr('Nota')],
      this.filteredMoves().map((m) => [m.at, MOVEMENT_LABEL[m.type], m.item_name, stockDelta(m), m.warehouse, m.person, m.task_number, m.note]),
    );
  }
}
