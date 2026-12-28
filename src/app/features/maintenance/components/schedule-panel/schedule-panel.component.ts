import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { MaintenanceStore, ScheduleMode } from '../../store/maintenance.store';
import { CATEGORY_META, ScheduleItem, Ticket, URGENCY_META, frequencyLabel, placeOf } from '../../models/maintenance.model';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { InkToolComponent } from '../../../../shared/atoms/ink-tool/ink-tool.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { SegmentedComponent } from '../../../../shared/molecules/segmented/segmented.component';
import { RelativeDatePipe } from '../../../../shared/pipes/relative-date.pipe';
import { addDays, toDayKey } from '../../../../shared/utils/time';
import { LOCALE, tr } from '../../../../core/i18n/i18n';

/** Pedido de programar una incidencia; `date` null = que la persona elija el día. */
export interface ScheduleRequest {
  readonly id: string;
  readonly date: string | null;
}

const WD = [tr('dom'), tr('lun'), tr('mar'), tr('mié'), tr('jue'), tr('vie'), tr('sáb')];

/**
 * Cronograma de mantenimiento (fase07.md §4.2): preventivos proyectados y
 * órdenes con día, en semana o mes, con la bandeja "Sin programar" al lado.
 * Como en el Workload de MaintainX, una incidencia se programa arrastrándola
 * a un día (o con "Programar") y se reprograma moviéndola.
 */
@Component({
  selector: 'app-schedule-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, ButtonComponent, InkToolComponent, IconComponent, EmptyStateComponent, SegmentedComponent, RelativeDatePipe],
  template: `
    @let s = store.schedule();
    <div class="mb-4 flex flex-wrap items-center gap-2">
      <div class="flex items-center gap-1">
        <app-button variant="icon" size="sm" [ariaLabel]="mode() === 'week' ? tr('Semana anterior') : tr('Mes anterior')" (pressed)="store.stepSchedule(-1)"><app-icon name="chevron-left" [size]="17" /></app-button>
        <app-button variant="tertiary" size="sm" (pressed)="store.stepSchedule(0)">{{ tr('Hoy') }}</app-button>
        <app-button variant="icon" size="sm" [ariaLabel]="mode() === 'week' ? tr('Semana siguiente') : tr('Mes siguiente')" (pressed)="store.stepSchedule(1)"><app-icon name="chevron-right" [size]="17" /></app-button>
      </div>
      <h2 class="mr-auto font-display text-[19px] font-semibold first-letter:uppercase text-primary">{{ title() }}</h2>
      <app-segmented [options]="modes" [value]="mode()" (valueChange)="store.setScheduleMode($any($event))" [compact]="true" [ariaLabel]="tr('Vista del cronograma')" />
    </div>

    <div class="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
      <section class="min-w-0">
        @if (!s) {
          <div class="skeleton h-[420px] w-full !rounded-card"></div>
        } @else if (mode() === 'week') {
          <div class="grid grid-cols-1 gap-2 md:grid-cols-7">
            @for (d of days(); track d.key) {
              <div class="wcol" [class.is-today]="d.key === s.today" [class.is-over]="over() === d.key" [class.is-past]="d.key < s.today"
                (dragover)="allow($event, d.key)" (dragleave)="over.set(null)" (drop)="drop($event, d.key)">
                <div class="mb-2 flex items-baseline justify-between px-1">
                  <span class="text-[11px] font-bold uppercase tracking-[1px]" [class]="d.key === s.today ? 'text-action' : 'text-text-secondary'">{{ d.wd }} <span class="tabular text-[15px] normal-case tracking-normal" [class]="d.key === s.today ? 'text-action' : 'text-primary'">{{ d.day }}</span></span>
                  @if (byDay().get(d.key)?.length; as n) { <span class="text-[10.5px] text-text-muted">{{ n }}</span> }
                </div>
                <div class="space-y-1.5">
                  @for (it of byDay().get(d.key) ?? []; track it.kind + it.id + it.date) {
                    <button type="button" class="item" [class.is-plan]="it.kind === 'plan'" [class.is-late]="it.overdue" [class.is-done]="done(it)"
                      [attr.draggable]="draggable(it)" (dragstart)="drag($event, it)" (dragend)="over.set(null); moving.set(false)" (click)="open(it)">
                      <span class="flex items-center gap-1.5">
                        @if (it.asset) { <app-ink-tool [name]="cat(it).drawing" [size]="18" /> }
                        @if (it.kind === 'ticket') {
                          <span class="dot" [style.background]="urgency(it)"></span><span class="tabular text-[10.5px] font-bold text-text-secondary">#{{ it.ticket_number }}</span>
                        } @else {
                          <span class="text-[10px] font-bold uppercase tracking-[0.8px] text-secondary">{{ tr('Preventivo') }}</span>
                        }
                      </span>
                      <span class="t">{{ it.title }}</span>
                      <span class="meta">{{ where(it) }}</span>
                      <span class="who">
                        @if (it.assignee; as a) {
                          <app-avatar [initials]="a.name.slice(0, 1)" [name]="a.name" [size]="16" /><span class="truncate">{{ first(a.name) }}</span>
                        } @else if (it.vendor; as v) {
                          <app-icon name="building" [size]="13" /><span class="truncate">{{ v.name }}</span>
                        } @else {
                          <span class="text-warning-text">{{ tr('Sin responsable') }}</span>
                        }
                      </span>
                    </button>
                  } @empty {
                    <div class="empty" [class.is-ready]="moving() && d.key >= s.today">{{ moving() && d.key >= s.today ? tr('Suelta aquí') : tr('Libre') }}</div>
                  }
                </div>
              </div>
            }
          </div>
        } @else {
          <div class="grid grid-cols-7 gap-1 pb-1.5 text-center text-[10.5px] uppercase tracking-[1px] text-text-secondary">
            @for (w of monthHead; track w) { <div>{{ w }}</div> }
          </div>
          <div class="grid grid-cols-7 gap-1">
            @for (d of days(); track d.key) {
              @let list = byDay().get(d.key) ?? [];
              <div class="mcell" [class.is-out]="!d.inMonth" [class.is-today]="d.key === s.today" [class.is-over]="over() === d.key"
                (dragover)="allow($event, d.key)" (dragleave)="over.set(null)" (drop)="drop($event, d.key)">
                <button type="button" class="tabular mb-0.5 block text-left text-[11.5px]" [class]="d.key === s.today ? 'font-bold text-action' : 'text-text-secondary'" (click)="week(d.key)" [attr.aria-label]="tr('Ver la semana del {0}', d.day)">{{ d.day }}</button>
                @for (it of list.slice(0, 3); track it.kind + it.id + it.date) {
                  <button type="button" class="chip" [class.is-plan]="it.kind === 'plan'" [class.is-late]="it.overdue" [class.is-done]="done(it)" [title]="it.title + ' · ' + where(it)"
                    [attr.draggable]="draggable(it)" (dragstart)="drag($event, it)" (dragend)="over.set(null); moving.set(false)" (click)="open(it)">
                    @if (it.kind === 'ticket') { <span class="dot" [style.background]="urgency(it)"></span> }
                    <span class="hidden truncate sm:inline">{{ it.kind === 'ticket' ? '#' + it.ticket_number + ' ' : '' }}{{ it.asset?.name ?? it.title }}</span>
                  </button>
                }
                @if (list.length > 3) { <button type="button" class="mt-0.5 text-[10px] font-bold text-text-secondary hover:text-action" (click)="week(d.key)">{{ tr('+{0} más', list.length - 3) }}</button> }
              </div>
            }
          </div>
        }
        @if (s?.items?.length) {
        <div class="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12px] text-text-secondary">
          <span class="flex items-center gap-1.5"><span class="key"></span>{{ tr('Incidencia con día') }}</span>
          <span class="flex items-center gap-1.5"><span class="key is-plan"></span>{{ tr('Preventivo (se repite)') }}</span>
          <span class="flex items-center gap-1.5"><span class="key is-late"></span>{{ tr('Vencido') }}</span>
          @if (canDrop()) { <span class="hidden md:inline">{{ tr('Arrastra una incidencia a otro día para moverla.') }}</span> }
        </div>
        }
      </section>

      <aside class="tray self-start rounded-card border border-border-card bg-surface shadow-e1" (dragover)="allow($event, 'tray')" (dragleave)="over.set(null)" (drop)="drop($event, null)" [class.is-over]="over() === 'tray'">
        <header class="flex items-center justify-between border-b border-divider px-4 py-3">
          <h3 class="text-[13px] font-bold text-primary">{{ tr('Sin programar') }}</h3>
          @if (s?.unscheduled?.length) { <span class="rounded-pill bg-warning-soft px-2 py-0.5 text-[11px] font-bold text-warning-text">{{ s!.unscheduled.length }}</span> }
        </header>
        @if (!s) {
          <div class="space-y-2 p-4">@for (i of [0, 1, 2]; track i) { <div class="skeleton h-[74px] w-full"></div> }</div>
        } @else {
          <ul class="max-h-[640px] divide-y divide-divider overflow-y-auto">
            @for (t of s.unscheduled; track t.id) {
              <li class="tcard" [attr.draggable]="store.canAssign()" (dragstart)="dragTicket($event, t.id)" (dragend)="over.set(null); moving.set(false)">
                <button type="button" class="block w-full text-left" (click)="opened.emit(t.id)">
                  <span class="flex items-center gap-1.5 text-[11px]">
                    <span class="dot" [style.background]="urgencyOf(t)"></span>
                    <b class="text-text-body">{{ urgencyLabel(t) }}</b>
                    <span class="tabular text-text-muted">· #{{ t.number }} · {{ t.created_at | relativeDate: 'day' }}</span>
                  </span>
                  <span class="mt-0.5 block text-[13px] font-bold leading-snug text-primary">{{ t.title }}</span>
                  <span class="block text-[11.5px] text-text-secondary">{{ place(t) }}@if (t.asset_name) { · {{ t.asset_name }} }</span>
                </button>
                <div class="mt-2 flex items-center justify-between gap-2">
                  <span class="min-w-0 truncate text-[11.5px]" [class]="t.assignee_name || t.vendor_name ? 'text-text-body' : 'font-bold text-warning-text'">{{ t.assignee_name ?? t.vendor_name ?? tr('Sin responsable') }}</span>
                  @if (store.canAssign()) {
                    <app-button variant="secondary" size="sm" (pressed)="program.emit({ id: t.id, date: null })"><app-icon name="calendar-check" [size]="14" /> {{ tr('Programar') }}</app-button>
                  }
                </div>
              </li>
            } @empty {
              <li><app-empty-state kind="done" [title]="tr('Todo tiene día')" [message]="tr('Las incidencias nuevas llegan aquí hasta que alguien les pone fecha.')" /></li>
            }
          </ul>
        }
      </aside>
    </div>
  `,
  styles: `
    .wcol { padding: 8px 6px; border-radius: 12px; background: var(--color-surface); border: 1px solid var(--color-border-card); transition: background 120ms, border-color 120ms; }
    .wcol.is-today { border-color: color-mix(in srgb, var(--color-action) 45%, transparent); box-shadow: inset 0 3px 0 var(--color-action); }
    .wcol.is-past { background: var(--color-surface-soft); }
    @media (min-width: 768px) { .wcol { min-height: 120px; } .empty { padding: 14px 4px; } }
    .is-over { background: var(--color-teal-washed) !important; border-color: var(--color-secondary) !important; }
    .item { display: flex; width: 100%; flex-direction: column; gap: 2px; padding: 7px 8px; text-align: left; border-radius: 9px; background: var(--color-surface); border: 1px solid var(--color-border-field); border-left: 3px solid var(--color-primary); transition: box-shadow 140ms, transform 140ms; }
    .item:hover { box-shadow: var(--shadow-e2); transform: translateY(-1px); }
    .item[draggable='true'] { cursor: grab; }
    .item.is-plan { border-style: dashed; border-left: 3px solid var(--color-secondary); background: var(--color-surface-soft); }
    .item.is-late { border-left-color: var(--color-danger); }
    .item.is-done { opacity: 0.55; }
    .item .t { font-size: 12px; font-weight: 700; line-height: 1.25; color: var(--color-primary); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .item .meta { font-size: 10.5px; color: var(--color-text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .item .who { display: flex; min-width: 0; align-items: center; gap: 4px; font-size: 10.5px; color: var(--color-text-body); }
    .dot { width: 7px; height: 7px; flex-shrink: 0; border-radius: 99px; }
    .empty { padding: 6px 4px; text-align: center; font-size: 11px; color: var(--color-text-secondary); border: 1px dashed transparent; border-radius: 9px; transition: background-color var(--dur-fast), border-color var(--dur-fast); }
    .empty.is-ready { border-color: var(--color-teal-muted); background: var(--color-teal-washed); color: var(--color-primary); font-weight: 700; }
    .mcell { min-height: 92px; padding: 5px; border-radius: 8px; background: var(--color-surface); border: 1px solid var(--color-border-card); }
    .mcell.is-out { background: transparent; border-color: transparent; }
    .mcell.is-today { box-shadow: inset 0 0 0 1.5px var(--color-action); }
    .chip { display: flex; width: 100%; align-items: center; gap: 4px; margin-top: 3px; padding: 2px 5px; border-radius: 5px; font-size: 10.5px; font-weight: 700; color: var(--color-primary); background: var(--color-teal-washed); text-align: left; }
    .chip.is-plan { background: transparent; border: 1px dashed var(--color-secondary); color: var(--color-text-body); }
    .chip.is-late { background: var(--color-danger-soft); color: var(--color-danger); border-color: transparent; }
    .chip.is-done { opacity: 0.55; }
    .key { width: 14px; height: 10px; border-radius: 3px; background: var(--color-surface); border: 1px solid var(--color-border-field); border-left: 3px solid var(--color-primary); }
    .key.is-plan { border-style: dashed; border-left: 3px solid var(--color-secondary); }
    .key.is-late { border-left-color: var(--color-danger); }
    .tray.is-over { outline: 2px dashed var(--color-secondary); outline-offset: 2px; }
    .tcard { padding: 12px 16px; }
    .tcard[draggable='true'] { cursor: grab; }
    .tcard:hover { background: var(--color-surface-soft); }
  `,
})
export class SchedulePanelComponent {
  protected readonly tr = tr;
  protected readonly store = inject(MaintenanceStore);
  /** Id de la incidencia a abrir. */
  readonly opened = output<string>();
  /** Id del preventivo a abrir. */
  readonly planOpened = output<string>();
  readonly program = output<ScheduleRequest>();

  protected readonly modes = [{ value: 'week', label: tr('Semana') }, { value: 'month', label: tr('Mes') }];
  protected readonly monthHead = [tr('lun'), tr('mar'), tr('mié'), tr('jue'), tr('vie'), tr('sáb'), tr('dom')];
  protected readonly over = signal<string | null>(null);
  protected readonly mode = computed<ScheduleMode>(() => this.store.scheduleMode());

  protected readonly days = computed(() => {
    const { from, to } = this.store.scheduleRange();
    const month = new Date(`${this.store.scheduleAnchor()}T12:00:00`).getMonth();
    const out = [];
    for (let d = new Date(`${from}T12:00:00`); toDayKey(d) <= to; d = addDays(d, 1)) {
      out.push({ key: toDayKey(d), day: d.getDate(), wd: WD[d.getDay()], inMonth: d.getMonth() === month });
    }
    return out;
  });
  protected readonly byDay = computed(() => {
    const m = new Map<string, ScheduleItem[]>();
    for (const it of this.store.schedule()?.items ?? []) m.set(it.date, [...(m.get(it.date) ?? []), it]);
    return m;
  });
  /** Mientras se arrastra, los días libres dicen dónde soltar. */
  protected readonly moving = signal(false);
  /** La ayuda de arrastrar solo sale si hay algo que se pueda mover. */
  protected readonly canDrop = computed(() => {
    const s = this.store.schedule();
    return !!s && this.store.canAssign() && (s.unscheduled.length > 0 || s.items.some((it) => this.draggable(it)));
  });
  protected readonly title = computed(() => {
    const { from, to } = this.store.scheduleRange();
    const f = new Date(`${from}T12:00:00`);
    const t = new Date(`${to}T12:00:00`);
    if (this.mode() === 'month') return new Date(`${this.store.scheduleAnchor()}T12:00:00`).toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' });
    const sameMonth = f.getMonth() === t.getMonth();
    return `${f.getDate()}${sameMonth ? '' : ' ' + f.toLocaleDateString(LOCALE, { month: 'short' })} – ${t.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  });

  protected cat(it: ScheduleItem) {
    return CATEGORY_META[it.asset?.category ?? 'none'];
  }
  protected urgency(it: ScheduleItem): string {
    return it.urgency ? URGENCY_META[it.urgency].dot : 'var(--color-text-muted)';
  }
  protected urgencyOf(t: Ticket): string {
    return URGENCY_META[t.urgency].dot;
  }
  protected urgencyLabel(t: Ticket): string {
    return URGENCY_META[t.urgency].label;
  }
  protected where(it: ScheduleItem): string {
    const place = placeOf(it);
    if (it.kind === 'plan') return `${it.asset?.name ?? ''} · ${frequencyLabel(it.frequency_days ?? 30).toLowerCase()}`;
    return it.asset ? `${place} · ${it.asset.name}` : place;
  }
  protected place(t: Ticket): string {
    return placeOf(t);
  }
  protected first(name: string): string {
    return name.split(' ')[0];
  }
  protected done(it: ScheduleItem): boolean {
    return it.kind === 'ticket' && (it.status === 'resolved' || it.status === 'closed');
  }
  protected draggable(it: ScheduleItem): boolean {
    return this.store.canAssign() && it.kind === 'ticket' && !this.done(it);
  }

  protected open(it: ScheduleItem): void {
    if (it.kind === 'ticket') this.opened.emit(it.id);
    else this.planOpened.emit(it.id);
  }
  protected week(key: string): void {
    this.store.scheduleAnchor.set(key);
    this.store.setScheduleMode('week');
  }

  protected drag(e: DragEvent, it: ScheduleItem): void {
    if (!this.draggable(it)) return;
    this.dragTicket(e, it.id);
  }
  protected dragTicket(e: DragEvent, id: string): void {
    if (!this.store.canAssign()) return;
    e.dataTransfer?.setData('text/argos-ticket', id);
    // En el siguiente turno: si el DOM cambia al empezar, Chrome cancela el arrastre.
    setTimeout(() => this.moving.set(true));
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
  }
  protected allow(e: DragEvent, key: string): void {
    if (!this.store.canAssign() || !e.dataTransfer?.types.includes('text/argos-ticket')) return;
    const today = this.store.schedule()?.today ?? '';
    if (key !== 'tray' && key < today) return;
    e.preventDefault();
    this.over.set(key);
  }
  /** Soltar en un día abre el formulario con ese día; soltar en la bandeja la saca del cronograma. */
  protected drop(e: DragEvent, key: string | null): void {
    e.preventDefault();
    this.over.set(null);
    const id = e.dataTransfer?.getData('text/argos-ticket');
    if (!id) return;
    if (key) this.program.emit({ id, date: key });
    else if (this.store.schedule()?.items.some((x) => x.kind === 'ticket' && x.id === id)) void this.store.scheduleTicket(id, { date: null });
  }
}
