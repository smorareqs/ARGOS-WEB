import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { SharedAreasStore } from '../../store/shared-areas.store';
import { AreaBooking, AreaDraft, SharedArea } from '../../services/shared-areas-api.service';
import { AreaFormComponent } from '../../components/area-form/area-form.component';
import { ConfirmService } from '../../../../core/services/confirm.service';
import { PageHeaderComponent } from '../../../../shared/molecules/page-header/page-header.component';
import { DemoDataNoteComponent } from '../../../../shared/molecules/demo-data-note/demo-data-note.component';
import { FilterChipsComponent } from '../../../../shared/molecules/filter-chips/filter-chips.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { FormSheetComponent } from '../../../../shared/molecules/form-sheet/form-sheet.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { DrawerComponent } from '../../../../shared/organisms/drawer/drawer.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { ModuleStartComponent, StartStep } from '../../../../shared/molecules/module-start/module-start.component';
import { SelectComponent } from '../../../../shared/atoms/select/select.component';
import { PhotoComponent } from '../../../../shared/atoms/photo/photo.component';
import { AREA_PHOTO } from '../../models/area-photo';
import { addDays, dayKey, hhmm, minutes, toDayKey } from '../../../../shared/utils/time';
import { plural } from '../../../../shared/utils/plural';
import { tr } from '../../../../core/i18n/i18n';

const WD = [tr('dom'), tr('lun'), tr('mar'), tr('mié'), tr('jue'), tr('vie'), tr('sáb')];
/** Ancho mínimo de una hora en la agenda; si sobra pantalla, se estira. */
const HOUR_W = 64;

/**
 * Screen · Áreas comunes (W-I2): una foto por área con su horario y cuánto se
 * ha reservado, y la agenda del día por horas. Quien las administra las crea,
 * las edita y las cierra un tiempo desde aquí; sin ninguna, va el arranque.
 */
@Component({
  selector: 'app-shared-areas-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    PageHeaderComponent,
    DemoDataNoteComponent,
    FilterChipsComponent,
    EmptyStateComponent,
    FormSheetComponent,
    FormFieldComponent,
    DrawerComponent,
    ButtonComponent,
    IconComponent,
    AreaFormComponent,
    ModuleStartComponent,
    SelectComponent,
    PhotoComponent,
  ],
  providers: [SharedAreasStore],
  template: `
    <app-page-header [title]="tr('Áreas comunes')" [eyebrow]="tr('Operación')" [subtitle]="store.loading() ? tr('Cargando agenda…') : store.areas().length ? subtitle() : null">
      @if (store.areas().length && store.canManage()) {
        <app-button variant="tertiary" (pressed)="openForm('nueva')"><app-icon name="plus" [size]="17" /> {{ tr('Nueva área') }}</app-button>
      }
      @if (store.open().length && store.canBook()) {
        <app-button variant="primary" (pressed)="openBook(null, null)"><app-icon name="calendar-check" [size]="17" /> {{ tr('Reservar para un huésped') }}</app-button>
      }
    </app-page-header>
    <app-demo-data-note module="sharedAreas" [label]="tr('Áreas comunes')" />

    @if (store.error(); as err) {
      <div class="rounded-card border border-border-card bg-surface shadow-e1">
        <app-empty-state kind="error" [title]="tr('No pudimos cargar las áreas')" [message]="err">
          <app-button variant="secondary" (pressed)="store.load()"><app-icon name="refresh" [size]="16" /> {{ tr('Reintentar') }}</app-button>
        </app-empty-state>
      </div>
    } @else if (store.loading()) {
      <div class="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        @for (i of [0, 1, 2, 3]; track i) { <div class="skeleton h-[300px] !rounded-card"></div> }
      </div>
    } @else if (!store.areas().length) {
      <app-module-start
        [title]="tr('Tu piscina o tu salón, sin choques')"
        [hint]="tr('Los huéspedes reservan su hora desde la app y tú ves la agenda del día.')"
        [photo]="photos.beachPool"
        [steps]="startSteps"
        [ask]="store.canManage() ? null : tr('Todavía no hay ninguna. Quien administra la empresa puede agregarla.')"
      >
        <app-button variant="primary" size="lg" (pressed)="openForm('nueva')"><app-icon name="plus" [size]="18" /> {{ tr('Agregar un área') }}</app-button>
      </app-module-start>
    } @else {
      <div class="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        @for (a of store.areas(); track a.id; let i = $index) {
          @let u = usage()[a.id];
          <article class="area reveal flex flex-col overflow-hidden rounded-hero bg-surface" [class.is-shut]="!a.active" [style.--i]="i">
            <div class="relative overflow-hidden" style="aspect-ratio: 16 / 10">
              <app-photo class="absolute inset-0 block h-full w-full" [photo]="photos[a.photo]" sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw" />
              @if (!a.active) { <span class="absolute left-3 top-3 rounded-sm bg-primary px-2.5 py-1 text-[12.5px] font-bold text-white">{{ tr('Cerrada') }}</span> }
            </div>
            <div class="flex flex-1 flex-col p-4">
              <h3 class="font-display text-[18px] font-semibold leading-tight text-primary">{{ a.name }}</h3>
              <p class="mt-1 text-[13px] leading-relaxed text-text-secondary">{{ a.building }}<br />{{ tr('{0} a {1} · {2} personas', a.opens, a.closes, a.capacity) }}</p>
              @if (a.active) {
                <p class="mt-3 text-[13px] text-text-body">{{ u.used ? tr('{0} de {1} horarios reservados {2}', u.used, u.slots, dayLabel()) : tr('Todo libre {0}', dayLabel()) }}</p>
                <div class="mt-1.5 h-[6px] overflow-hidden rounded-pill bg-track"><div class="grow-x h-full rounded-pill bg-primary" [style.--i]="4 + i" [style.width.%]="u.pct"></div></div>
              } @else {
                <p class="mt-3 text-[13px] text-text-body">{{ tr('Nadie la puede reservar hasta que la abras.') }}</p>
              }
              @if (store.canManage()) {
                <div class="mt-auto flex items-center gap-1 pt-4">
                  <app-button variant="secondary" size="sm" (pressed)="openForm(a.id)">{{ tr('Editar') }}</app-button>
                  <app-button variant="ghost" size="sm" [loading]="store.busy() === a.id" (pressed)="store.setOpen(a, !a.active)">{{ a.active ? tr('Cerrar un tiempo') : tr('Abrir otra vez') }}</app-button>
                </div>
              }
            </div>
          </article>
        }
      </div>

      @if (store.open().length) {
      <section class="mt-10">
        <div class="mb-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <h2 class="font-display text-[22px] font-semibold text-primary">{{ tr('Agenda') }}</h2>
          <app-filter-chips [options]="dayChips()" [value]="day()" (valueChange)="go({ dia: $event === today ? null : $event })" [ariaLabel]="tr('Día')" />
        </div>
        <div class="overflow-x-auto rounded-hero bg-surface shadow-e1">
          <div [style.width.px]="200 + hours().length * hourW()">
            <div class="flex border-b border-divider">
              <div class="sticky left-0 z-[2] w-[200px] shrink-0 bg-surface px-4 py-2.5 text-[10.5px] uppercase tracking-[1px] text-text-secondary">{{ tr('Área##común') }}</div>
              @for (h of hours(); track h) {
                <div class="tabular shrink-0 border-l border-divider px-1.5 py-2.5 text-[11px] text-text-secondary" [style.width.px]="hourW()">{{ h }}:00</div>
              }
            </div>
            @for (a of store.open(); track a.id) {
              <div class="relative flex h-[62px] border-b border-divider last:border-0">
                <div class="sticky left-0 z-[2] flex w-[200px] shrink-0 flex-col justify-center bg-surface px-4">
                  <span class="truncate text-[13px] font-bold text-primary">{{ a.name }}</span>
                  <span class="text-[11.5px] text-text-secondary">{{ tr('Cupo {0}', a.capacity) }}</span>
                </div>
                @for (h of hours(); track h) {
                  <button type="button" class="slot shrink-0 border-l border-divider" [class.is-closed]="!isOpen(a, h)" [style.width.px]="hourW()" [disabled]="!isOpen(a, h) || !store.canBook()" [attr.aria-label]="tr('Reservar {0} a las {1}:00', a.name, h)" (click)="openBook(a.id, h)"></button>
                }
                @for (b of dayBookings()[a.id] ?? []; track b.id) {
                  <div class="bk grow-x absolute top-[8px] flex h-[46px] flex-col justify-center overflow-hidden rounded-[7px] px-2" [style.left.px]="200 + pos(b.start)" [style.width.px]="pos(b.end) - pos(b.start) - 3" [title]="tr('{0} · {1} · {2} personas', b.guest_name, b.property_code, b.people)">
                    <span class="truncate text-[11.5px] font-bold text-primary">{{ b.guest_name }}</span>
                    <span class="tabular truncate text-[10.5px] text-text-secondary">{{ tr('{0} · {1} pers. · {2}', b.start, b.people, b.property_code) }}</span>
                    @if (store.canManage()) {
                      <button type="button" class="x absolute right-1 top-1 rounded-xs p-0.5 text-text-secondary hover:bg-surface hover:text-danger" [attr.aria-label]="tr('Cancelar reserva de {0}', b.guest_name)" (click)="cancel(b)"><app-icon name="x" [size]="12" /></button>
                    }
                  </div>
                }
              </div>
            }
          </div>
        </div>
        <p class="mt-3 text-[12px] text-text-secondary">{{ tr('Toca una hora libre para reservar ese bloque. Los huéspedes también reservan desde la app y ven solo los cupos disponibles.') }}</p>
      </section>
      }
    }

    <app-drawer [open]="booking()" (openChange)="!$event && go({ reservar: null })" [label]="tr('Reservar área')" [width]="480">
      @if (booking()) {
        <app-form-sheet [eyebrow]="tr('Áreas comunes')" [title]="tr('Reservar para un huésped')" [subtitle]="tr('El huésped recibe el aviso y las reglas del área.')" ink="pool" [submitLabel]="tr('Reservar')" [saving]="store.busy() === 'book'" [error]="generalError()" (submitted)="book()" (cancel)="go({ reservar: null })">
          <app-form-field [label]="tr('Área##común')" [required]="true">
            <app-select [compact]="true" [options]="areaOptions()" [(value)]="fArea" [ariaLabel]="tr('Área##común')" />
          </app-form-field>
          <div class="grid grid-cols-2 gap-3">
            <app-form-field [label]="tr('Día')" [required]="true" [error]="fieldError('date')"><app-select [compact]="true" [options]="dayOptions()" [(value)]="fDay" [ariaLabel]="tr('Día')" /></app-form-field>
            <app-form-field [label]="tr('Hora')" [required]="true" [error]="fieldError('start')"><app-select [compact]="true" [options]="startOptions()" [(value)]="fStart" [ariaLabel]="tr('Hora')" /></app-form-field>
          </div>
          @if (!store.guests().length) {
            <p class="rounded-field bg-warning-soft px-4 py-3 text-[13.5px] leading-relaxed text-text-body">{{ tr('Hoy no hay huéspedes en casa. Cuando registres una llegada en Reservas, sale aquí.') }}</p>
          }
          <app-form-field [label]="tr('Huésped')" [required]="true" [hint]="tr('Huéspedes con estancia en curso.')" [error]="fieldError('guest') ?? (tried() && !fGuest() ? tr('Elige al huésped.') : null)">
            <app-select [compact]="true" [placeholder]="tr('Elige al huésped')" [options]="guestOptions()" [(value)]="fGuest" [ariaLabel]="tr('Huésped')" />
          </app-form-field>
          <app-form-field [label]="tr('Personas')" for="sa-people" [required]="true" [error]="fieldError('people')">
            <input id="sa-people" type="number" min="1" class="field-native tabular" [value]="fPeople()" (input)="fPeople.set($any($event.target).value)" />
          </app-form-field>
          @if (selectedArea(); as a) {
            <p class="rounded-field bg-surface px-4 py-3 text-[12.5px] leading-relaxed text-text-body"><b class="text-primary">{{ tr('Reglas:') }}</b> {{ a.rules }}</p>
          }
        </app-form-sheet>
      }
    </app-drawer>

    <app-drawer [open]="creating() || !!editing()" (openChange)="!$event && closeForm()" [label]="editing() ? tr('Editar área') : tr('Nueva área común')" [width]="520">
      @if (creating() || editing()) {
        <app-area-form [area]="editing()" [saving]="store.busy() === 'area'" [serverError]="store.saveError()" (submitted)="save($event)" (cancel)="closeForm()" />
      }
    </app-drawer>
  `,
  styles: `
    .area { box-shadow: 0 1px 2px rgb(var(--primary-rgb) / 0.05), 0 10px 30px -14px rgb(var(--primary-rgb) / 0.14); }
    .area app-photo { transition: filter var(--dur-slow), transform 700ms var(--ease-enter); }
    .area:hover app-photo { transform: scale(1.03); }
    .is-shut app-photo { filter: grayscale(1) brightness(1.05); }
    .slot { height: 100%; transition: background-color var(--dur-fast); }
    .slot:not(:disabled):hover { background: rgb(var(--secondary-rgb) / 0.1); }
    .slot.is-closed { background: repeating-linear-gradient(135deg, transparent 0 5px, var(--color-divider) 5px 6px); }
    .bk { background: color-mix(in srgb, var(--color-teal-muted) 12%, white); border: 1px solid color-mix(in srgb, var(--color-teal-muted) 30%, white); box-shadow: inset 3px 0 0 var(--color-teal-muted); }
    .bk .x { opacity: 0; }
    .bk:hover .x, .bk .x:focus-visible { opacity: 1; }
    @media (hover: none) { .bk .x { opacity: 1; } }
  `,
})
export class SharedAreasComponent {
  protected readonly tr = tr;
  protected readonly store = inject(SharedAreasStore);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmService);

  readonly dia = input<string | undefined>();
  readonly reservar = input<string | undefined>();
  readonly area = input<string | undefined>();

  protected readonly today = dayKey();
  protected readonly photos = AREA_PHOTO;
  protected readonly startSteps: readonly StartStep[] = [
    { ink: 'pool', title: tr('Dices qué es y dónde está'), text: tr('Piscina, salón, terraza o patio, con su horario y su cupo.') },
    { ink: 'phone', title: tr('El huésped reserva solo'), text: tr('Desde la app, y solo ve las horas que quedan libres.') },
    { ink: 'calendar', title: tr('Tú ves la agenda'), text: tr('Quién llega, a qué hora y cuántos son. También puedes reservar por ellos.') },
  ];
  protected readonly day = computed(() => this.dia() ?? this.today);
  protected readonly dayLabel = computed(() => (this.day() === this.today ? tr('hoy') : tr('ese día')));
  protected readonly subtitle = computed(() => {
    const today = this.store.bookings().filter((b) => b.date === this.today);
    return tr('Hoy: {0} en {1} · {2}', plural(today.length, 'reserva', 'reservas'), plural(this.store.open().length, 'área', 'áreas'), plural(today.reduce((a, b) => a + b.people, 0), 'persona', 'personas'));
  });
  protected readonly dayChips = computed(() =>
    Array.from({ length: 7 }, (_, i) => {
      const d = addDays(new Date(), i);
      const key = toDayKey(d);
      return { value: key, label: i === 0 ? tr('Hoy') : i === 1 ? tr('Mañana') : `${WD[d.getDay()]} ${d.getDate()}`, count: this.store.bookings().filter((b) => b.date === key).length };
    }),
  );
  private readonly room = signal(window.innerWidth);
  protected readonly hourW = computed(() => Math.max(HOUR_W, Math.floor((this.room() - (this.room() < 640 ? 32 : 64) - 200) / this.hours().length)));
  protected readonly hours = computed(() => {
    const areas = this.store.open();
    if (!areas.length) return [];
    const from = Math.floor(Math.min(...areas.map((a) => minutes(a.opens))) / 60);
    const to = Math.ceil(Math.max(...areas.map((a) => minutes(a.closes))) / 60);
    return Array.from({ length: to - from }, (_, i) => from + i);
  });
  protected readonly dayBookings = computed(() => {
    const out: Partial<Record<string, AreaBooking[]>> = {};
    for (const b of this.store.bookings()) if (b.date === this.day()) (out[b.area_id] ??= []).push(b);
    return out;
  });
  protected readonly usage = computed(() => {
    const out: Record<string, { used: number; slots: number; pct: number }> = {};
    for (const a of this.store.areas()) {
      const slots = Math.floor((minutes(a.closes) - minutes(a.opens)) / a.block);
      const used = (this.dayBookings()[a.id] ?? []).length;
      out[a.id] = { used, slots, pct: Math.round((used / Math.max(1, slots)) * 100) };
    }
    return out;
  });

  // Reservar
  protected readonly booking = computed(() => this.reservar() !== undefined);
  protected readonly fArea = signal('');
  protected readonly fDay = signal(dayKey());
  protected readonly fStart = signal('');
  protected readonly fGuest = signal('');
  protected readonly fPeople = signal('2');
  protected readonly tried = signal(false);
  protected readonly selectedArea = computed(() => this.store.open().find((a) => a.id === this.fArea()) ?? null);
  protected readonly areaOptions = computed(() => this.store.open().map((a) => ({ value: a.id, label: `${a.name} · ${a.building}` })));
  protected readonly dayOptions = computed(() => this.dayChips().map((c) => ({ value: c.value, label: c.label })));
  protected readonly startOptions = computed(() => {
    const a = this.selectedArea();
    if (!a) return [];
    const out = [];
    for (let m = minutes(a.opens); m + a.block <= minutes(a.closes); m += a.block) out.push({ value: hhmm(m), label: `${hhmm(m)} – ${hhmm(m + a.block)}` });
    return out;
  });
  protected readonly guestOptions = computed(() => this.store.guests().map((g) => ({ value: `${g.name}|${g.property_code}`, label: `${g.name} · ${g.property_code}` })));

  // Crear y editar
  protected readonly creating = computed(() => this.area() === 'nueva' && this.store.canManage());
  protected readonly editing = computed(() => (this.store.canManage() ? this.store.areas().find((a) => a.id === this.area()) : null) ?? null);
  protected readonly generalError = computed(() => {
    const e = this.store.saveError();
    return e?.rest('start', 'people', 'date', 'guest', 'closes') ?? null;
  });

  constructor() {
    void this.store.load();
    // Si la hora elegida no existe en el área nueva, toma la primera.
    effect(() => {
      const opts = this.startOptions();
      untracked(() => {
        if (opts.length && !opts.some((o) => o.value === this.fStart())) this.fStart.set(opts[0].value);
      });
    });
  }

  protected go(params: Record<string, string | null>): void {
    void this.router.navigate([], { queryParams: params, queryParamsHandling: 'merge', replaceUrl: 'dia' in params });
  }

  protected isOpen(a: SharedArea, h: number): boolean {
    return h * 60 >= minutes(a.opens) && (h + 1) * 60 <= minutes(a.closes) + 59 && h * 60 < minutes(a.closes);
  }

  protected pos(hm: string): number {
    const first = this.hours()[0] ?? 0;
    return ((minutes(hm) - first * 60) / 60) * this.hourW();
  }

  protected fieldError(field: string): string | null {
    return this.store.saveError()?.errors.find((e) => e.location === `body.${field}`)?.message ?? null;
  }

  protected openBook(areaId: string | null, hour: number | null): void {
    this.store.clearSaveError();
    this.tried.set(false);
    this.fArea.set(areaId ?? this.store.open()[0]?.id ?? '');
    this.fDay.set(this.day());
    if (hour !== null) {
      const a = this.store.areas().find((x) => x.id === areaId);
      if (a) {
        const open = minutes(a.opens);
        const slot = open + Math.max(0, Math.floor((hour * 60 - open) / a.block)) * a.block;
        this.fStart.set(hhmm(slot));
      }
    }
    this.go({ reservar: '1' });
  }

  protected async book(): Promise<void> {
    this.tried.set(true);
    if (!this.fGuest() || !this.fArea() || !this.fStart()) return;
    const ok = await this.store.book({ area_id: this.fArea(), date: this.fDay(), start: this.fStart(), guest: this.fGuest(), people: Math.max(1, Number(this.fPeople()) || 1) });
    if (ok) this.go({ reservar: null, dia: this.fDay() === this.today ? null : this.fDay() });
  }

  protected async cancel(b: AreaBooking): Promise<void> {
    const ok = await this.confirm.ask({ title: tr('Cancelar reserva del área'), message: tr('{0} ({1}), {2}–{3}. Le llega el aviso en la app.', b.guest_name, b.property_code, b.start, b.end), confirmLabel: tr('Cancelar reserva'), tone: 'danger' });
    if (ok) await this.store.cancel(b);
  }

  protected openForm(id: string): void {
    this.store.clearSaveError();
    this.go({ area: id });
  }

  protected closeForm(): void {
    this.go({ area: null });
  }

  protected async save(d: AreaDraft): Promise<void> {
    const a = this.editing();
    if (await (a ? this.store.saveArea(a, d) : this.store.createArea(d))) this.closeForm();
  }
}
