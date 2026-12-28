import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { ItineraryStore } from '../../store/itinerary.store';
import { QueueTask, STATUS_META, TYPE_META, TaskQueue, isLate, progress } from '../../models/task.model';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { BadgeComponent } from '../../../../shared/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { InkToolComponent } from '../../../../shared/atoms/ink-tool/ink-tool.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { SelectComponent } from '../../../../shared/atoms/select/select.component';
import { LOCALE, tr } from '../../../../core/i18n/i18n';

type Lane = 'waiting' | 'ready' | 'in_progress' | 'done';

const LANES: readonly { key: Lane; label: string; hint: string; color: string; empty: string }[] = [
  { key: 'waiting', label: tr('Por salir'), hint: tr('Por hora de salida'), color: 'var(--color-text-muted)', empty: tr('Ya salieron todos los de hoy.') },
  { key: 'ready', label: tr('Listas para limpiar'), hint: tr('En el orden en que salieron'), color: 'var(--color-action)', empty: tr('Nada esperando. Lo que vaya saliendo llega aquí.') },
  { key: 'in_progress', label: tr('En limpieza'), hint: tr('Ya empezaron'), color: 'var(--color-secondary)', empty: tr('Nadie limpiando ahora.') },
  { key: 'done', label: tr('Terminadas'), hint: tr('Por validar y validadas'), color: 'var(--color-success)', empty: tr('Aún no termina ninguna.') },
];

/**
 * Cola de hoy (fase07.md §4.5): no hay orden fijo de habitaciones; cada una
 * entra a "Listas para limpiar" cuando sale su huésped y se limpia en ese
 * orden. "Ya salió" adelanta la salida y la asignación se hace desde la cola.
 */
@Component({
  selector: 'app-queue-board',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, BadgeComponent, ButtonComponent, InkToolComponent, IconComponent, SelectComponent],
  template: `
    <div class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
      @for (lane of lanes; track lane.key) {
        @let list = lists()[lane.key];
        <section class="lane" [style.--c]="lane.color">
          <header class="mb-2.5 flex items-baseline gap-2 px-1">
            <span class="h-2 w-2 shrink-0 translate-y-[-1px] rounded-pill" [style.background]="lane.color"></span>
            <h2 class="text-[13px] font-bold text-primary">{{ lane.label }}</h2>
            <span class="tabular text-[12px] text-text-secondary">{{ list.length }}</span>
            <span class="ml-auto hidden text-[10.5px] text-text-muted 2xl:inline">{{ lane.hint }}</span>
          </header>
          <ol class="space-y-2">
            @for (t of list; track t.id; let i = $index) {
              @let late = isLate(t);
              <li class="qcard" [class.is-late]="late" [class.is-busy]="store.busy() === t.id">
                <button type="button" class="block w-full px-3.5 pb-2.5 pt-3 text-left" (click)="open.emit(t)">
                  <span class="flex items-center gap-2">
                    @if (lane.key === 'ready') { <span class="order tabular" [attr.aria-label]="tr('Turno {0}', (i + 1))">{{ i + 1 }}</span> }
                    <app-ink-tool [name]="type(t).drawing" [size]="22" />
                    <span class="min-w-0">
                      <span class="block truncate text-[13.5px] font-bold leading-tight text-primary">{{ t.property_code }} · {{ t.property_name }}</span>
                      <span class="block truncate text-[11.5px] text-text-secondary">{{ t.reservation ? t.reservation.guest_name : type(t).label }}</span>
                    </span>
                  </span>
                  <span class="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                    @switch (lane.key) {
                      @case ('waiting') {
                        @if (t.reservation; as r) {
                          <span class="tag" [class.is-warn]="overdueOut(r.check_out_time)"><app-icon name="door" [size]="12" />{{ overdueOut(r.check_out_time) ? tr('Debía salir a las ') : tr('Sale a las ') }}{{ r.check_out_time }}</span>
                        }
                      }
                      @case ('ready') { @if (t.reservation || !late) { <span class="tag is-go"><app-icon name="check" [size]="12" />{{ tr('{0} a las {1}', t.reservation ? tr('Salió') : tr('Lista'), time(t.ready_at)) }}</span> } }
                      @case ('in_progress') { <span class="tag"><app-icon name="play" [size]="11" />{{ tr('Desde las {0}', time(t.started_at)) }}</span> }
                      @default { <span class="tag"><app-icon name="check-double" [size]="12" />{{ tr('Terminó a las {0}', time(t.finished_at)) }}</span> }
                    }
                    @if (lane.key === 'ready' && late && !overdue(t)) { <span class="tag is-bad"><app-icon name="alert-triangle" [size]="12" />{{ tr('Debía empezar a las {0}', t.start) }}</span> }
                    @if (lane.key !== 'done' && t.due_at) {
                      <span class="tag" [class.is-bad]="overdue(t)"><app-icon name="clock" [size]="12" />{{ overdue(t) ? tr('Retrasada · ') : '' }}{{ t.next_arrival ? tr('Llega otro a las {0}', t.next_arrival.check_in_time) : tr('Antes de las {0}', time(t.due_at)) }}</span>
                    }
                  </span>
                  @if (lane.key === 'in_progress') {
                    <span class="mt-2.5 block h-[4px] overflow-hidden rounded-pill bg-track"><span class="block h-full rounded-pill bg-secondary" [style.width.%]="pct(t)"></span></span>
                  }
                </button>
                <div class="flex min-h-[44px] items-center gap-2 border-t border-divider px-3.5 py-2">
                  @if (t.assignee_name) {
                    <app-avatar [initials]="t.assignee_name.slice(0, 1)" [name]="t.assignee_name" [size]="22" />
                    <span class="min-w-0 flex-1 truncate text-[12px] text-text-body">{{ t.assignee_name }}</span>
                  } @else if (store.canAssign() && lane.key !== 'done') {
                    <app-select class="min-w-0 flex-1" [compact]="true" [options]="people()" value="" [placeholder]="tr('Asignar a…')" [disabled]="store.busy() === t.id" (changed)="$event && assign.emit({ task: t, person: $event })" [ariaLabel]="tr('Asignar {0}', t.property_code)" />
                  } @else {
                    <span class="flex-1 text-[12px] font-bold text-warning-text">{{ tr('Sin asignar') }}</span>
                  }
                  @switch (lane.key) {
                    @case ('waiting') {
                      @if (t.reservation && store.canDeparture()) {
                        <app-button variant="secondary" size="sm" [loading]="store.busy() === t.id" (pressed)="out.emit(t)"><app-icon name="door" [size]="14" /> {{ tr('Ya salió') }}</app-button>
                      } @else if (!t.reservation && store.canAssign()) {
                        <app-button variant="secondary" size="sm" [loading]="store.busy() === t.id" (pressed)="ready.emit(t)">{{ tr('Lista') }}</app-button>
                      }
                    }
                    @case ('done') { <app-badge [tone]="status(t).tone" size="sm">{{ t.status === 'done' ? tr('Por validar') : status(t).label }}</app-badge> }
                    @default {
                      @if (t.status === 'returned') { <app-badge tone="warning" size="sm">{{ tr('Devuelta') }}</app-badge> }
                    }
                  }
                </div>
              </li>
            } @empty {
              <li class="rounded-tile border border-dashed border-border-field px-4 py-6 text-center text-[12px] text-text-secondary">{{ lane.empty }}</li>
            }
          </ol>
        </section>
      }
    </div>
  `,
  styles: `
    .lane { min-width: 0; padding: 12px 10px; border-radius: 14px; background: color-mix(in srgb, var(--color-surface-soft) 70%, transparent); border-top: 3px solid var(--c); }
    .qcard { overflow: hidden; border-radius: 12px; background: var(--color-surface); border: 1px solid var(--color-border-card); box-shadow: var(--shadow-e1); transition: box-shadow 140ms, transform 140ms, opacity 140ms; }
    .qcard:hover { box-shadow: var(--shadow-e2); transform: translateY(-1px); }
    .qcard.is-late { border-color: color-mix(in srgb, var(--color-danger) 35%, white); }
    .qcard.is-busy { opacity: 0.6; }
    .order { display: inline-flex; width: 26px; height: 26px; flex-shrink: 0; align-items: center; justify-content: center; border-radius: 99px; font-size: 13px; font-weight: 800; color: #fff; background: var(--color-action); }
    .tag { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 8px; background: var(--color-surface-soft); color: var(--color-text-body); }
    .tag.is-go { background: color-mix(in srgb, var(--color-action) 12%, white); color: var(--color-action); font-weight: 700; }
    .tag.is-warn { background: var(--color-warning-soft); color: var(--color-warning-text); }
    .tag.is-bad { background: var(--color-danger-soft); color: var(--color-danger); font-weight: 700; }
  `,
})
export class QueueBoardComponent {
  protected readonly tr = tr;
  protected readonly store = inject(ItineraryStore);
  readonly queue = input.required<TaskQueue>();
  readonly open = output<QueueTask>();
  readonly out = output<QueueTask>();
  readonly ready = output<QueueTask>();
  readonly assign = output<{ task: QueueTask; person: string }>();

  protected readonly lanes = LANES;
  protected readonly lists = computed(() => {
    const q = this.queue();
    return { waiting: q.waiting, ready: q.ready, in_progress: q.in_progress, done: q.done };
  });
  protected readonly people = computed(() => this.store.people().map((p) => ({ value: p.id, label: p.name })));

  protected type(t: QueueTask) {
    return TYPE_META[t.type];
  }
  protected status(t: QueueTask) {
    return STATUS_META[t.status];
  }
  protected pct(t: QueueTask): number {
    return progress(t);
  }
  protected time(iso: string | null): string {
    return iso ? new Date(iso).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit', hour12: false }) : '—';
  }
  protected overdueOut(hhmm: string): boolean {
    const [h, m] = hhmm.split(':').map(Number);
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes() > h * 60 + m;
  }
  /** Va tarde si la API la marcó (lo mismo que cuenta Inicio) o si ya pasó su plazo. */
  protected isLate(t: QueueTask): boolean {
    return isLate(t) || this.overdue(t);
  }
  /** Plazo: la llegada siguiente o el fin del día. */
  protected overdue(t: QueueTask): boolean {
    return t.status !== 'done' && t.status !== 'validated' && !!t.due_at && new Date(t.due_at).getTime() < Date.now();
  }
}
