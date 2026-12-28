import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { ParkingStore } from '../../store/parking.store';
import { ParkingAssignment, ParkingSpace, SpacePatch, SpacesDraft } from '../../services/parking-api.service';
import { KIND_LOOK } from '../../models/space-look';
import { SpacesFormComponent } from '../../components/spaces-form/spaces-form.component';
import { SpaceEditComponent } from '../../components/space-edit/space-edit.component';
import { ConfirmService } from '../../../../core/services/confirm.service';
import { PageHeaderComponent } from '../../../../shared/molecules/page-header/page-header.component';
import { DemoDataNoteComponent } from '../../../../shared/molecules/demo-data-note/demo-data-note.component';
import { SegmentedComponent } from '../../../../shared/molecules/segmented/segmented.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { FormSheetComponent } from '../../../../shared/molecules/form-sheet/form-sheet.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { DrawerComponent } from '../../../../shared/organisms/drawer/drawer.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { InputComponent } from '../../../../shared/atoms/input/input.component';
import { SelectComponent } from '../../../../shared/atoms/select/select.component';
import { BadgeComponent } from '../../../../shared/atoms/badge/badge.component';
import { InkToolComponent } from '../../../../shared/atoms/ink-tool/ink-tool.component';
import { ModuleStartComponent, StartStep } from '../../../../shared/molecules/module-start/module-start.component';
import { PHOTOS } from '../../../../shared/media/photos';
import { addDays, dayKey, toDayKey } from '../../../../shared/utils/time';
import { plural } from '../../../../shared/utils/plural';
import { tr } from '../../../../core/i18n/i18n';

const WD = [tr('dom'), tr('lun'), tr('mar'), tr('mié'), tr('jue'), tr('vie'), tr('sáb')];

/**
 * Screen · Parqueos (W-I1): el plano de cada nivel con sus espacios y la placa
 * de hoy (como lo ve seguridad en la garita), la semana de los que tienen a
 * alguien y la asignación a una reserva. Los espacios se agregan de un solo, se
 * corrigen y se quitan desde aquí.
 */
@Component({
  selector: 'app-parking-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    PageHeaderComponent,
    DemoDataNoteComponent,
    SegmentedComponent,
    EmptyStateComponent,
    FormSheetComponent,
    FormFieldComponent,
    DrawerComponent,
    ButtonComponent,
    IconComponent,
    InputComponent,
    SelectComponent,
    BadgeComponent,
    InkToolComponent,
    ModuleStartComponent,
    SpacesFormComponent,
    SpaceEditComponent,
  ],
  providers: [ParkingStore],
  template: `
    <app-page-header [title]="tr('Parqueos')" [eyebrow]="tr('Operación')" [subtitle]="store.loading() ? tr('Cargando espacios…') : store.spaces().length ? subtitle() : null">
      @if (store.canManage() && store.spaces().length) {
        <app-button variant="tertiary" (pressed)="openAdd()"><app-icon name="plus" [size]="17" /> {{ tr('Agregar espacios') }}</app-button>
        <app-button variant="primary" (pressed)="openAssign(null)"><app-icon name="car" [size]="17" /> {{ tr('Asignar espacio') }}</app-button>
      }
    </app-page-header>
    <app-demo-data-note module="parking" [label]="tr('Parqueos')" />

    @if (store.error(); as err) {
      <div class="rounded-card border border-border-card bg-surface shadow-e1">
        <app-empty-state kind="error" [title]="tr('No pudimos cargar los parqueos')" [message]="err">
          <app-button variant="secondary" (pressed)="store.load()"><app-icon name="refresh" [size]="16" /> {{ tr('Reintentar') }}</app-button>
        </app-empty-state>
      </div>
    } @else if (store.loading()) {
      <div class="skeleton h-[420px] w-full !rounded-card"></div>
    } @else if (!store.spaces().length) {
      <app-module-start
        [title]="tr('Cada carro en su lugar')"
        [hint]="tr('Asignas el espacio a la reserva y en la garita ya saben qué placa esperar.')"
        [photo]="startPhoto"
        [steps]="startSteps"
        [ask]="store.canManage() ? null : tr('Todavía no hay espacios. Quien administra la empresa puede agregarlos.')"
      >
        <app-button variant="primary" size="lg" (pressed)="openAdd()"><app-icon name="plus" [size]="18" /> {{ tr('Agregar espacios') }}</app-button>
      </app-module-start>
    } @else {
      @if (buildings().length > 1) {
        <app-segmented class="mb-4 inline-block" [options]="buildingOptions()" [value]="building()" (valueChange)="go({ edificio: $event })" [ariaLabel]="tr('Edificio')" />
      }
      <div class="plan">
        <header class="mb-1 flex flex-wrap items-center gap-x-5 gap-y-2">
          <h2 class="mr-auto font-display text-[20px] font-semibold text-primary">{{ building() }}</h2>
          <div class="flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-text-body">
            <span class="flex items-center gap-1.5"><span class="lg-sw is-busy"></span>{{ tr('Ocupado hoy') }}</span>
            <span class="flex items-center gap-1.5"><span class="lg-sw is-free"></span>{{ tr('Libre') }}</span>
            <span class="flex items-center gap-1.5"><span class="lg-sw is-visitor"></span>{{ tr('Visitas') }}</span>
            <span class="flex items-center gap-1.5"><span class="lg-sw is-blocked"></span>{{ tr('Bloqueado') }}</span>
          </div>
        </header>
        @for (l of levels(); track l.name) {
          <section class="level">
            @if (l.name) { <h3 class="mb-2 text-[14px] font-semibold text-primary">{{ l.name }} <span class="font-normal text-text-secondary">· {{ l.free ? plural(l.free, 'libre', 'libres') : tr('lleno') }}</span></h3> }
            <div class="lot">
              <div class="rows" [style.--cols]="l.cols" [style.--few]="l.cols > 4 ? 3 : 2">
                @for (row of l.rows; track $index; let ri = $index) {
                  <div class="row">
                    @for (s of row; track s.id; let si = $index) {
                      @let a = store.today().get(s.id);
                      <button
                        type="button"
                        class="space reveal flex flex-col justify-between rounded-[8px] p-2.5 text-left"
                        [style.--i]="si + ri * 2"
                        [class.is-top]="ri % 2 === 0"
                        [class.is-busy]="!!a"
                        [class.is-visitor]="s.kind === 'visitor' && !a"
                        [class.is-blocked]="s.blocked"
                        [attr.aria-label]="s.code + (a ? tr(', ocupado por {0}', a.plate) : s.blocked ? tr(', bloqueado') : tr(', libre'))"
                        (click)="go({ espacio: s.id })"
                      >
                        <span class="flex items-center justify-between">
                          <span class="font-mono text-[12px] font-bold">{{ s.code }}</span>
                          @if (!s.covered) { <app-icon name="sun" [size]="12" class="opacity-60" /> }
                        </span>
                        @if (a) {
                          <span>
                            <span class="plate block font-mono text-[12px] font-bold tracking-wide">{{ a.plate }}</span>
                            <span class="mt-0.5 block text-[11px] leading-snug opacity-85 sm:truncate">{{ tr('{0} · sale {1}', a.property_code, (asDate(a.to) | date: 'EEE d')) }}</span>
                          </span>
                        } @else {
                          <span class="block max-w-full truncate text-[11.5px]">{{ s.blocked ? tr('Bloqueado') : s.kind === 'guest' ? tr('Libre') : look[s.kind].label }}</span>
                        }
                      </button>
                    }
                  </div>
                  @if (ri % 2 === 0 && l.rows.length > ri + 1) { <div class="lane my-3" aria-hidden="true"></div> }
                }
              </div>
            </div>
          </section>
        }
      </div>

      <section class="mt-10">
        <h2 class="mb-3 font-display text-[20px] font-semibold text-primary">{{ tr('Ocupación de la semana') }}</h2>
        @if (!weekSpaces().length) {
          <p class="text-[14px] text-text-body">{{ tr('Nadie tiene parqueo asignado esta semana.') }}</p>
        } @else {
        <div class="overflow-x-auto rounded-hero bg-surface shadow-e1">
          <div class="week">
            <div class="flex border-b border-divider">
              <div class="lab sticky left-0 z-[2] shrink-0 bg-surface px-4 py-2.5 text-[10.5px] uppercase tracking-[1px] text-text-secondary">{{ tr('Espacio') }}</div>
              @for (d of days(); track d.key) {
                <div class="min-w-0 flex-1 border-l border-divider px-2.5 py-2" [class.is-today]="d.today">
                  <div class="text-[10.5px] uppercase" [class]="d.today ? 'font-bold text-secondary' : 'text-text-secondary'">{{ d.wd }}</div>
                  <div class="tabular text-[14px] font-semibold text-primary">{{ d.day }}</div>
                </div>
              }
            </div>
            @for (s of weekSpaces(); track s.id) {
              <div class="relative flex h-[42px] border-b border-divider last:border-0">
                <div class="lab sticky left-0 z-[2] flex shrink-0 items-center gap-2 bg-surface px-4">
                  <span class="font-mono text-[12px] font-bold text-primary">{{ s.code }}</span>
                  @if (s.kind !== 'guest') { <span class="text-[10.5px] text-text-secondary">{{ s.kind === 'visitor' ? tr('visitas') : tr('personal') }}</span> }
                </div>
                <div class="relative flex min-w-0 flex-1">
                @for (d of days(); track d.key) {
                  <div class="min-w-0 flex-1 border-l border-divider" [class.is-today]="d.today" [class.is-blockcell]="s.blocked"></div>
                }
                @for (b of weekBars()[s.id] ?? []; track b.a.id) {
                  <button type="button" class="wbar grow-x absolute top-[7px] h-7 truncate rounded-[6px] px-2 text-left font-mono text-[11px] font-bold text-primary" [style.left.%]="b.left" [style.width.%]="b.width" [title]="b.a.guest_name + ' · ' + b.a.property_code" (click)="go({ espacio: s.id })">{{ b.a.plate }}</button>
                }
                </div>
              </div>
            }
          </div>
        </div>
        }
      </section>
    }

    <app-drawer [open]="!!space() && !editing()" (openChange)="!$event && !editing() && go({ espacio: null })" [label]="tr('Espacio')" [width]="440">
      @if (space(); as s) {
        <div class="px-6 pb-6 pt-7">
          <div class="flex items-center gap-4 pr-10">
            <app-ink-tool class="ink-in" name="parking" [size]="56" />
            <div>
              <div class="text-[13px] font-medium text-text-secondary">{{ s.building }}{{ s.level ? ' · ' + s.level : '' }}</div>
              <h2 class="font-display text-[28px] font-semibold leading-tight text-primary">{{ tr('Espacio {0}', s.code) }}</h2>
              <div class="mt-1 flex gap-1.5">
                <app-badge size="sm" tone="neutral">{{ look[s.kind].label }}</app-badge>
                <app-badge size="sm" tone="muted">{{ s.covered ? tr('Techado') : tr('Descubierto') }}</app-badge>
                @if (s.blocked) { <app-badge size="sm" tone="danger">{{ tr('Bloqueado') }}</app-badge> }
              </div>
            </div>
          </div>
          <h3 class="mb-2 mt-6 text-[14px] font-semibold text-primary">{{ tr('Asignaciones') }}</h3>
          <ul class="space-y-2.5">
            @for (a of spaceAssignments(); track a.id) {
              <li class="flex items-center gap-3 rounded-card border border-border-card bg-surface px-4 py-3">
                <div class="min-w-0 flex-1">
                  <div class="font-mono text-[14px] font-bold text-primary">{{ a.plate }}</div>
                  <div class="truncate text-[12px] text-text-body">{{ a.guest_name }} · {{ a.property_code }} · {{ a.reservation_code }}</div>
                  <div class="text-[11.5px] text-text-secondary">{{ asDate(a.from) | date: 'd MMM' }} → {{ asDate(a.to) | date: 'd MMM' }}</div>
                </div>
                @if (store.canManage()) {
                  <app-button variant="ghost" size="sm" [loading]="store.busy() === a.id" (pressed)="release(a)">{{ tr('Liberar') }}</app-button>
                }
              </li>
            } @empty {
              <li class="rounded-card border border-dashed border-border-field px-4 py-6 text-center text-[13px] text-text-secondary">{{ tr('Sin asignaciones esta semana.') }}</li>
            }
          </ul>
          @if (store.canManage()) {
            <ul class="mt-7 border-t border-divider">
              <li class="opt">
                <div><b>{{ s.blocked ? tr('Está bloqueado') : tr('Bloquear un tiempo') }}</b><p>{{ s.blocked ? tr('No se puede asignar hasta que lo abras.') : tr('Por una reparación o una bodega: nadie lo puede usar.') }}</p></div>
                <button type="button" class="link-action" [disabled]="store.busy() === s.id" (click)="store.toggleBlocked(s)">{{ s.blocked ? tr('Desbloquear') : tr('Bloquear') }}</button>
              </li>
              <li class="opt">
                <div><b>{{ tr('Nombre, nivel y uso') }}</b><p>{{ tr('Para quién es y si está bajo techo.') }}</p></div>
                <button type="button" class="link-action" (click)="openEdit()">{{ tr('Editar') }}</button>
              </li>
              <li class="opt">
                <div><b>{{ tr('Quitar del plano') }}</b><p>{{ spaceAssignments().length ? tr('Primero libera el vehículo que tiene asignado.') : tr('Su historial se conserva.') }}</p></div>
                <button type="button" class="link-action is-danger" [disabled]="!!spaceAssignments().length || store.busy() === s.id" (click)="remove(s)">{{ tr('Quitar') }}</button>
              </li>
            </ul>
          }
        </div>
        @if (store.canManage() && !s.blocked) {
          <div drawer-footer class="material-glass flex justify-end gap-2.5 border-t border-divider px-6 py-4">
            <app-button variant="primary" (pressed)="openAssign(s.id)">{{ tr('Asignar a reserva') }}</app-button>
          </div>
        }
      }
    </app-drawer>

    <app-drawer [open]="assigning()" (openChange)="!$event && go({ asignar: null })" [label]="tr('Asignar espacio')" [width]="460">
      @if (assigning()) {
        <app-form-sheet [eyebrow]="tr('Parqueos')" [title]="tr('Asignar espacio')" [subtitle]="tr('Seguridad ve la placa en la garita y recibe la alarma de salida.')" ink="parking" [submitLabel]="tr('Asignar')" [saving]="store.busy() === 'assign'" [error]="generalError()" (submitted)="assign()" (cancel)="go({ asignar: null })">
          @if (!store.stays().length) {
            <p class="rounded-field bg-warning-soft px-4 py-3 text-[13.5px] leading-relaxed text-text-body">{{ tr('No hay reservas sin parqueo. Cuando entre una nueva, sale aquí.') }}</p>
          }
          <app-form-field [label]="tr('Reserva')" [required]="true" [error]="fieldError('reservation_code') ?? (tried() && !fStay() ? tr('Elige una reserva.') : null)">
            <app-select [compact]="true" [placeholder]="tr('Elige una reserva')" [options]="stayOptions()" [(value)]="fStay" [ariaLabel]="tr('Reserva')" />
          </app-form-field>
          <app-form-field [label]="tr('Espacio')" [required]="true" [error]="fieldError('space_id')">
            <app-select [compact]="true" [options]="spaceOptions()" [(value)]="fSpace" [ariaLabel]="tr('Espacio')" />
          </app-form-field>
          <app-form-field [label]="tr('Placa')" for="pk-plate" [required]="true" [error]="fieldError('plate') ?? (tried() && !fPlate().trim() ? tr('Escribe la placa.') : null)">
            <app-input inputId="pk-plate" [compact]="true" [mono]="true" [uppercase]="true" placeholder="P123ABC" [maxlength]="9" [(value)]="fPlate" />
          </app-form-field>
        </app-form-sheet>
      }
    </app-drawer>

    <app-drawer [open]="adding()" (openChange)="!$event && go({ agregar: null })" [label]="tr('Agregar espacios')" [width]="500">
      @if (adding()) {
        <app-spaces-form [saving]="store.busy() === 'spaces'" [serverError]="store.saveError()" (submitted)="add($event)" (cancel)="go({ agregar: null })" />
      }
    </app-drawer>

    <app-drawer [open]="editing()" (openChange)="!$event && go({ editar: null })" [label]="tr('Editar espacio')" [width]="480">
      @if (editing() && space(); as s) {
        <app-space-edit [space]="s" [saving]="store.busy() === 'space'" [serverError]="store.saveError()" (submitted)="saveSpace(s, $event)" (cancel)="go({ editar: null })" />
      }
    </app-drawer>
  `,
  styles: `
    .plan { padding: 22px; border-radius: var(--radius-hero); background: var(--color-surface); box-shadow: 0 1px 2px rgb(var(--primary-rgb) / 0.05), 0 10px 30px -14px rgb(var(--primary-rgb) / 0.14); }
    .level { margin-top: 18px; }
    .opt { display: flex; align-items: center; gap: 16px; padding: 14px 0; border-bottom: 1px solid var(--color-divider); font-size: 14px; }
    .opt div { flex: 1; min-width: 0; }
    .opt b { font-weight: 600; color: var(--color-primary); }
    .opt p { margin-top: 1px; font-size: 13px; line-height: 1.45; color: var(--color-text-secondary); }
    .is-danger { color: var(--color-danger); }
    /* En teléfono cada fila se parte en dos o tres por línea, así la placa se lee entera sin deslizar. */
    .lot { padding: 14px; border-radius: 10px; background: #eceae3; overflow-x: auto; }
    .row { display: grid; gap: 8px; grid-template-columns: repeat(var(--few), minmax(0, 1fr)); }
    @media (min-width: 640px) { .rows { min-width: calc(var(--cols) * 76px); } .row { grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); } }
    .week { --lab: 92px; min-width: 620px; }
    @media (min-width: 640px) { .week { --lab: 140px; min-width: 760px; } }
    .lab { width: var(--lab); }
    .lane { height: 30px; border-top: 2px dashed #d6d2c6; border-bottom: 2px dashed #d6d2c6; }
    .space { min-height: 88px; background: #fff; border: 1.5px dashed #cfcabd; color: var(--color-text-body); transition: transform var(--spring-snappy-dur) var(--spring-snappy), box-shadow var(--dur-fast); }
    .space.is-top { border-bottom-width: 4px; border-bottom-style: solid; border-bottom-color: #d9d4c8; }
    .space:not(.is-top) { border-top-width: 4px; border-top-style: solid; border-top-color: #d9d4c8; }
    .space:hover { transform: translateY(-2px); box-shadow: var(--shadow-e2); }
    .space.is-busy { background: var(--color-primary); border-color: var(--color-primary); color: #fff; }
    .space.is-busy .plate { background: #fff; color: var(--color-primary); border-radius: 4px; padding: 1px 5px; display: inline-block; }
    .space.is-visitor { background: #f3e3cc; border-color: #e3cda9; }
    .space.is-blocked { background: repeating-linear-gradient(135deg, #fff 0 6px, #f1d9d5 6px 12px); border-color: var(--color-danger); color: var(--color-danger); }
    .lg-sw { display: inline-block; width: 14px; height: 10px; border-radius: 3px; }
    .lg-sw.is-busy { background: var(--color-primary); }
    .lg-sw.is-free { background: #fff; border: 1.5px dashed #cfcabd; }
    .lg-sw.is-visitor { background: #f3e3cc; }
    .lg-sw.is-blocked { background: repeating-linear-gradient(135deg, #fff 0 2px, var(--color-danger) 2px 3px); }
    .is-today { background: color-mix(in srgb, var(--color-teal-washed) 70%, white); }
    .is-blockcell { background: repeating-linear-gradient(135deg, transparent 0 5px, var(--color-divider) 5px 6px); }
    .wbar { background: color-mix(in srgb, var(--color-teal-muted) 14%, white); border: 1px solid color-mix(in srgb, var(--color-teal-muted) 32%, white); box-shadow: inset 3px 0 0 var(--color-teal-muted); }
  `,
})
export class ParkingComponent {
  protected readonly tr = tr;
  protected readonly store = inject(ParkingStore);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmService);

  readonly edificio = input<string | undefined>();
  readonly espacio = input<string | undefined>();
  readonly asignar = input<string | undefined>();
  readonly agregar = input<string | undefined>();
  readonly editar = input<string | undefined>();

  protected readonly plural = plural;
  protected readonly look = KIND_LOOK;
  protected readonly startPhoto = PHOTOS.whiteVilla;
  protected readonly startSteps: readonly StartStep[] = [
    { ink: 'parking', title: tr('Dices cuántos son'), text: tr('De un solo: escribes 20 y quedan del P-01 al P-20.') },
    { ink: 'suitcase', title: tr('Le das uno a la reserva'), text: tr('Con la placa del huésped y por las fechas de su estancia.') },
    { ink: 'shield', title: tr('La garita ya lo sabe'), text: tr('Seguridad ve qué placas llegan y cuáles salen hoy.') },
  ];

  protected readonly buildings = computed(() => [...new Set(this.store.spaces().map((s) => s.building))]);
  protected readonly building = computed(() => this.edificio() ?? this.buildings()[0] ?? '');
  protected readonly buildingOptions = computed(() => this.buildings().map((b) => ({ value: b, label: b })));
  protected readonly buildingSpaces = computed(() =>
    this.store.spaces().filter((s) => s.building === this.building()).sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true })),
  );
  /** Cada nivel, en filas a los dos lados del carril; diez espacios por fila como mucho. */
  protected readonly levels = computed(() => {
    const today = this.store.today();
    const names = [...new Set(this.buildingSpaces().map((s) => s.level))].sort();
    return names.map((name) => {
      const all = this.buildingSpaces().filter((s) => s.level === name);
      const cols = Math.min(10, Math.max(4, Math.ceil(all.length / 2)));
      const rows = Array.from({ length: Math.ceil(all.length / cols) }, (_, i) => all.slice(i * cols, (i + 1) * cols));
      return { name, cols, rows, free: all.filter((s) => !s.blocked && !today.has(s.id)).length };
    });
  });
  protected readonly weekSpaces = computed(() => this.buildingSpaces().filter((s) => this.weekBars()[s.id]?.length));
  protected readonly subtitle = computed(() => {
    const guest = this.store.spaces().filter((s) => !s.blocked);
    const busy = guest.filter((s) => this.store.today().has(s.id)).length;
    return tr('Hoy: {0} de {1} · {2}', busy, plural(guest.length, 'espacio ocupado', 'espacios ocupados'), plural(guest.length - busy, 'libre', 'libres'));
  });
  protected readonly days = computed(() => {
    const today = dayKey();
    return Array.from({ length: 8 }, (_, i) => {
      const d = addDays(new Date(), i - 1);
      return { key: toDayKey(d), wd: WD[d.getDay()], day: d.getDate(), today: toDayKey(d) === today };
    });
  });
  protected readonly weekBars = computed(() => {
    const days = this.days();
    const first = days[0].key;
    const idx = (k: string) => Math.round((new Date(`${k}T12:00:00`).getTime() - new Date(`${first}T12:00:00`).getTime()) / 86400000);
    const out: Partial<Record<string, { a: ParkingAssignment; left: number; width: number }[]>> = {};
    for (const a of this.store.assignments()) {
      const s = Math.max(0, idx(a.from) + 0.5);
      const e = Math.min(days.length, idx(a.to) + 0.5);
      if (e <= 0 || s >= days.length) continue;
      (out[a.space_id] ??= []).push({ a, left: (s / days.length) * 100, width: ((e - s) / days.length) * 100 });
    }
    return out;
  });
  protected readonly space = computed(() => this.store.spaces().find((s) => s.id === this.espacio()) ?? null);
  protected readonly spaceAssignments = computed(() => this.store.assignments().filter((a) => a.space_id === this.espacio() && a.to > dayKey()).sort((a, b) => a.from.localeCompare(b.from)));

  // Asignar
  protected readonly assigning = computed(() => this.asignar() !== undefined);
  protected readonly fStay = signal('');
  protected readonly fSpace = signal('');
  protected readonly fPlate = signal('');
  protected readonly tried = signal(false);
  protected readonly adding = computed(() => this.agregar() !== undefined && this.store.canManage());
  protected readonly editing = computed(() => this.editar() !== undefined && !!this.space() && this.store.canManage());
  protected readonly stayOptions = computed(() =>
    this.store.stays().map((s) => ({ value: s.reservation_code, label: `${s.guest_name} · ${s.property_code} · ${s.from.slice(8)}/${s.from.slice(5, 7)} → ${s.to.slice(8)}/${s.to.slice(5, 7)}` })),
  );
  protected readonly spaceOptions = computed(() => this.store.spaces().filter((s) => !s.blocked && s.kind === 'guest').map((s) => ({ value: s.id, label: `${s.code} · ${s.building}${this.store.today().has(s.id) ? tr(' (ocupado hoy)') : ''}` })));
  protected readonly generalError = computed(() => {
    const e = this.store.saveError();
    return e?.rest('reservation_code', 'space_id', 'plate') ?? null;
  });

  constructor() {
    void this.store.load();
  }

  protected go(params: Record<string, string | null>): void {
    void this.router.navigate([], { queryParams: params, queryParamsHandling: 'merge', replaceUrl: 'edificio' in params });
  }

  protected asDate(k: string): Date {
    return new Date(`${k}T12:00:00`);
  }

  protected fieldError(field: string): string | null {
    return this.store.saveError()?.errors.find((e) => e.location === `body.${field}`)?.message ?? null;
  }

  protected openAdd(): void {
    this.store.clearSaveError();
    this.go({ agregar: '1' });
  }

  protected openEdit(): void {
    this.store.clearSaveError();
    this.go({ editar: '1' });
  }

  protected async add(d: SpacesDraft): Promise<void> {
    const added = await this.store.createSpaces(d);
    if (added) this.go({ agregar: null, edificio: added[0].building });
  }

  protected async saveSpace(s: ParkingSpace, patch: SpacePatch): Promise<void> {
    if (await this.store.updateSpace(s, patch)) this.go({ editar: null });
  }

  protected async remove(s: ParkingSpace): Promise<void> {
    if (await this.store.removeSpace(s)) this.go({ espacio: null });
  }

  protected openAssign(spaceId: string | null): void {
    this.store.clearSaveError();
    this.tried.set(false);
    this.fPlate.set('');
    this.fStay.set('');
    const free = this.store.spaces().find((s) => !s.blocked && s.kind === 'guest' && !this.store.today().has(s.id));
    this.fSpace.set(spaceId ?? free?.id ?? '');
    void this.router.navigate([], { queryParams: { asignar: '1', espacio: null }, queryParamsHandling: 'merge' });
  }

  protected async assign(): Promise<void> {
    this.tried.set(true);
    if (!this.fStay() || !this.fPlate().trim() || !this.fSpace()) return;
    if (await this.store.assign({ space_id: this.fSpace(), reservation_code: this.fStay(), plate: this.fPlate() })) this.go({ asignar: null });
  }

  protected async release(a: ParkingAssignment): Promise<void> {
    const ok = await this.confirm.ask({ title: tr('Liberar espacio'), message: tr('{0} de {1} deja de tener lugar asignado.', a.plate, a.guest_name), confirmLabel: tr('Liberar'), tone: 'danger' });
    if (ok) await this.store.release(a);
  }
}
