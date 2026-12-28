import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { PlanStore } from '../../store/plan.store';
import { AREA_LABEL, Area, DAY_STATUS, LEAVE_LABEL, RosterDay, RosterPerson, SHIFT_COLORS, Shift, shiftTag } from '../../models/plan.model';
import { RosterView } from '../../store/plan.store';
import { WeekBoardComponent } from '../week-board/week-board.component';
import { SegmentedComponent } from '../../../../shared/molecules/segmented/segmented.component';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { SelectComponent } from '../../../../shared/atoms/select/select.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { SessionStore } from '../../../../core/store/session.store';
import { DAY_LETTERS, tr } from '../../../../core/i18n/i18n';

const MONTHS = [tr('enero'), tr('febrero'), tr('marzo'), tr('abril'), tr('mayo'), tr('junio'), tr('julio'), tr('agosto'), tr('septiembre'), tr('octubre'), tr('noviembre'), tr('diciembre')];

/**
 * Cuadro de turnos (pestaña Turnos de RRHH, fase07.md §4.3 y §4.7). Dos
 * vistas: "Semana", como el cliente arma su hoja (y donde se pinta), y
 * "2 semanas", compacta con siglas. Personas en filas agrupadas por área; las
 * vacaciones y los permisos aprobados tapan el turno y los cambios de turno
 * llevan su marca.
 */
@Component({
  selector: 'app-roster-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, AvatarComponent, ButtonComponent, IconComponent, SelectComponent, EmptyStateComponent, SegmentedComponent, WeekBoardComponent],
  template: `
    @if (store.roster() && !store.roster()!.people.length && !store.area()) {
      <div class="rounded-card border border-border-card bg-surface">
        <app-empty-state ink="badge" [title]="tr('Primero, tu equipo')" [message]="tr('Aquí armas el horario de cada quien. Aparecen las personas que tienen ficha laboral: créala en Colaboradores.')">
          @if (canTeam) { <app-button variant="primary" (pressed)="toTeam()">{{ tr('Ir a Colaboradores') }}</app-button> }
        </app-empty-state>
      </div>
    } @else {
    <div class="mb-3 flex flex-wrap items-center gap-2">
      <div class="flex items-center gap-1">
        <app-button variant="ghost" size="sm" [ariaLabel]="week() ? tr('Semana anterior') : tr('Semanas anteriores')" (pressed)="store.step(-1)"><app-icon name="chevron-left" [size]="16" /></app-button>
        <app-button variant="ghost" size="sm" (pressed)="store.goToday()">{{ tr('Hoy') }}</app-button>
        <app-button variant="ghost" size="sm" [ariaLabel]="week() ? tr('Semana siguiente') : tr('Semanas siguientes')" (pressed)="store.step(1)"><app-icon name="chevron-right" [size]="16" /></app-button>
      </div>
      @if (week()) {
        <h2 class="mr-auto basis-full font-display text-[19px] font-semibold text-primary sm:basis-auto">{{ weekTitle() }}</h2>
      } @else {
        <h2 class="mr-auto basis-full font-display text-[19px] font-semibold text-primary sm:basis-auto">{{ asDate(store.from()) | date: 'd MMM' }} – {{ asDate(store.to()) | date: 'd MMM y' }}</h2>
      }
      @if (week() && canCopy()) {
        <app-button variant="secondary" size="sm" [loading]="store.busy() === 'copy'" (pressed)="store.copyPreviousWeek()"><app-icon name="copy" [size]="15" /><span class="sm:hidden">{{ tr('Copiar semana') }}</span><span class="hidden sm:inline">{{ tr('Copiar semana anterior') }}</span></app-button>
      }
      @if (store.areas().length > 1) {
        <app-select class="min-w-[150px] flex-1 sm:w-[190px] sm:flex-none" [compact]="true" [options]="areaOptions()" [value]="store.area()" (changed)="store.setArea($any($event))" [ariaLabel]="tr('Área')" />
      }
      <app-segmented [options]="views" [value]="store.view()" (valueChange)="store.setView($any($event))" [compact]="true" [ariaLabel]="tr('Vista del cuadro')" />
    </div>

    @if (week()) {
      <app-week-board (day)="day.emit($event)" (person)="person.emit($event)" (shift)="shift.emit($event)" />
    } @else {
    @if (store.shifts().length) {
      <div class="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11.5px] text-text-body">
        @for (s of legend(); track s.id) {
          @if (store.canSchedules()) {
            <button type="button" class="key flex items-center gap-1.5" [class.is-off]="!s.is_active" (click)="shift.emit(s.id)" [attr.aria-label]="tr('Editar turno {0}', s.name)">
              <span class="pill tabular" [style.background]="bg(s.color)" [style.color]="fg(s.color)">{{ s.code }}</span>{{ s.name }} · {{ s.starts_at }}–{{ s.ends_at }}@if (!s.is_active) { {{ tr('· apagado') }} }
            </button>
          } @else {
            <span class="flex items-center gap-1.5"><span class="pill tabular" [style.background]="bg(s.color)" [style.color]="fg(s.color)">{{ s.code }}</span>{{ s.name }} · {{ s.starts_at }}–{{ s.ends_at }}</span>
          }
        }
        @for (k of statusKeys; track k) {
          <span class="flex items-center gap-1.5"><span class="pill" [style.background]="status(k).bg" [style.color]="status(k).fg">{{ status(k).short }}</span>{{ status(k).label }}</span>
        }
        <span class="flex items-center gap-1.5"><span class="pill off">{{ tr('Vac') }}</span>{{ tr('Ausencia aprobada') }}</span>
        <span class="flex items-center gap-1.5"><span class="pill is-part">{{ tr('M') }}</span>{{ tr('Permiso por horas') }}</span>
        <span class="flex items-center gap-1.5"><app-icon name="swap" [size]="13" class="text-action" />{{ tr('Cambio de turno') }}</span>
      </div>
    }

    @if (!store.roster()) {
      <div class="skeleton h-[420px] w-full !rounded-card"></div>
    } @else if (!store.roster()!.people.length) {
      <div class="rounded-card border border-border-card bg-surface">
        <app-empty-state kind="team" [title]="tr('Nadie en el cuadro')" [message]="tr('Aquí aparecen los colaboradores con ficha laboral de tu área, con su turno de cada día.')" />
      </div>
    } @else {
      <div class="overflow-x-auto rounded-card border border-border-card bg-surface shadow-e1">
        <table class="roster w-full border-collapse text-[11.5px]">
          <thead>
            <tr class="border-b border-divider">
              <th class="sticky left-0 z-[2] min-w-[150px] bg-surface px-3 py-2 sm:min-w-[210px] sm:px-4 text-left text-[10.5px] font-normal uppercase tracking-[1px] text-text-secondary">{{ tr('Colaborador') }}</th>
              @for (d of days(); track d.key) {
                <th class="min-w-[46px] px-0.5 py-2 text-center font-normal" [class.is-today]="d.key === store.roster()!.today" [class.is-weekend]="d.weekend">
                  <div class="text-[9.5px] text-text-muted">{{ d.wd }}</div>
                  <div class="tabular text-[12px]" [class]="d.key === store.roster()!.today ? 'font-bold text-action' : 'text-primary'">{{ d.day }}</div>
                </th>
              }
            </tr>
          </thead>
          <tbody>
            @for (g of groups(); track g.area) {
              <tr class="area"><td [attr.colspan]="days().length + 1" class="sticky left-0 px-4 pb-1 pt-3 text-[10.5px] font-bold uppercase tracking-[1.2px] text-text-secondary">{{ areaLabel(g.area) }} · {{ g.people.length }}</td></tr>
              @for (p of g.people; track p.employee_id) {
                <tr class="border-b border-divider last:border-0">
                  <td class="sticky left-0 z-[1] max-w-[150px] bg-surface px-3 py-1.5 sm:max-w-none sm:px-4">
                    <button type="button" class="who flex w-full items-center gap-2 text-left" [disabled]="!store.canSchedules()" (click)="person.emit(p.employee_id)" [attr.aria-label]="store.canSchedules() ? tr('Rotación de {0}', p.full_name) : null">
                      <app-avatar [initials]="p.full_name.slice(0, 1)" [name]="p.full_name" [size]="26" />
                      <span class="min-w-0">
                        <span class="block truncate text-[12.5px] font-bold text-primary">{{ p.full_name }}</span>
                        <span class="block truncate text-[10.5px] text-text-secondary">{{ p.mode === 'rotating' ? tr('Rota turnos') : tr('Horario semanal') }}</span>
                      </span>
                    </button>
                  </td>
                  @for (d of p.days; track d.date) {
                    <td class="p-[3px] text-center" [class.is-today]="d.date === store.roster()!.today">
                      @if (d.absence && !d.absence.start_time) {
                        <span class="pill off" [attr.title]="absence(d)">{{ d.absence.type === 'vacation' ? tr('Vac') : tr('Perm') }}</span>
                      } @else if (d.shift) {
                        <span class="pill tabular" [class.is-part]="!!d.absence" [style.background]="bg(d.shift.color)" [style.color]="fg(d.shift.color)" [attr.title]="title(d.shift, d)">
                          {{ tag(d.shift) }}
                          @if (d.source === 'swap') { <app-icon name="swap" [size]="10" class="trade" /> }
                        </span>
                      } @else if (d.source === 'plan' && d.kind !== 'shift') {
                        <span class="pill" [style.background]="status(d.kind).bg" [style.color]="status(d.kind).fg" [attr.title]="status(d.kind).label + (d.note ? ' · ' + d.note : '')">{{ status(d.kind).short }}</span>
                      } @else {
                        <span class="rest" [attr.title]="tr('Descanso')">·</span>
                      }
                    </td>
                  }
                </tr>
              }
            }
          </tbody>
        </table>
      </div>
      <p class="mt-3 text-[12px] text-text-secondary">
        {{ tr('Las vacaciones y los permisos aprobados aparecen solos.') }}@if (store.canSchedules()) { {{ tr('Toca a una persona para ponerle o cambiarle su rotación, o un turno de la leyenda para editarlo.') }} }@if (store.canPlan()) { {{ tr('Para armar día por día, usa la vista Semana.') }} }
      </p>
    }
    }
    }
  `,
  styles: `
    .roster th.is-today, .roster td.is-today { background: color-mix(in srgb, var(--color-secondary) 9%, transparent); }
    .roster th.is-weekend { background: var(--color-surface-soft); }
    .area td { background: var(--color-surface-soft); }
    .pill { position: relative; display: inline-flex; align-items: center; justify-content: center; min-width: 36px; height: 26px; padding: 0 6px; border-radius: 8px; font-size: 11.5px; font-weight: 700; }
    .pill.is-part { box-shadow: inset 0 0 0 2px var(--color-action); }
    .pill.off { color: var(--color-text-body); background: repeating-linear-gradient(135deg, var(--color-neutral-soft) 0 5px, var(--color-border-field) 5px 7px); }
    .pill .trade { position: absolute; top: -5px; right: -5px; padding: 1px; border-radius: 999px; background: var(--color-surface); color: var(--color-action); box-shadow: var(--shadow-e1); }
    .rest { color: var(--color-text-muted); font-size: 14px; }
    .who:not(:disabled):hover .text-primary { color: var(--color-action); }
    .who:disabled { cursor: default; }
    .key { padding: 2px 8px 2px 2px; border-radius: 10px; }
    .key:hover { background: var(--color-surface-soft); color: var(--color-primary); }
    .key.is-off { opacity: 0.6; }
  `,
})
export class RosterPanelComponent {
  protected readonly tr = tr;
  protected readonly store = inject(PlanStore);
  private readonly router = inject(Router);
  protected readonly canTeam = inject(SessionStore).can('users.manage');
  readonly person = output<string>();
  /** Id del turno de la leyenda que se quiere editar. */
  readonly shift = output<string>();
  /** `empleado|fecha` del día que se quiere armar. */
  readonly day = output<string>();

  protected readonly views = [
    { value: 'week', label: tr('Semana') },
    { value: 'fortnight', label: tr('2 semanas') },
  ] as const satisfies readonly { value: RosterView; label: string }[];
  protected readonly statusKeys = ['rest', 'leave', 'holiday'] as const;
  protected readonly week = computed(() => this.store.view() === 'week');
  protected readonly canCopy = computed(() => !!this.store.roster()?.people.some((p) => p.can_plan));
  /** "Semana del 14 al 20 de diciembre", como el título de la hoja del cliente. */
  protected readonly weekTitle = computed(() => {
    const a = this.asDate(this.store.from());
    const b = this.asDate(this.store.to());
    if (a.getMonth() === b.getMonth()) return tr('Semana del {0} al {1} de {2}', a.getDate(), b.getDate(), MONTHS[b.getMonth()]);
    return tr('Semana del {0} de {1} al {2} de {3}', a.getDate(), MONTHS[a.getMonth()], b.getDate(), MONTHS[b.getMonth()]);
  });

  protected readonly areaOptions = computed(() => [{ value: '', label: tr('Todas las áreas') }, ...this.store.areas().map((a) => ({ value: a, label: AREA_LABEL[a] }))]);
  /** Quien arma turnos ve también los apagados, para poder volver a prenderlos. */
  protected readonly legend = computed(() => this.store.shifts().filter((s) => s.is_active || this.store.canSchedules()));
  protected readonly days = computed(() => {
    const r = this.store.roster();
    const first = r?.people[0]?.days ?? [];
    return first.map((d) => {
      const date = this.asDate(d.date);
      return { key: d.date, day: date.getDate(), wd: DAY_LETTERS[date.getDay()], weekend: date.getDay() === 0 || date.getDay() === 6 };
    });
  });
  protected readonly groups = computed(() => {
    const out = new Map<Area, RosterPerson[]>();
    for (const p of this.store.roster()?.people ?? []) out.set(p.area, [...(out.get(p.area) ?? []), p]);
    return [...out].map(([area, people]) => ({ area, people }));
  });

  protected toTeam(): void {
    void this.router.navigate(['/colaboradores']);
  }

  protected asDate(k: string): Date {
    return new Date(`${k}T12:00:00`);
  }
  protected areaLabel(a: Area): string {
    return AREA_LABEL[a];
  }
  protected bg(c: Shift['color']): string {
    return SHIFT_COLORS[c].bg;
  }
  protected fg(c: Shift['color']): string {
    return SHIFT_COLORS[c].fg;
  }
  protected tag(s: Shift): string {
    return shiftTag(s);
  }
  protected title(s: Shift, d: RosterDay): string {
    let t = `${s.label} · ${s.starts_at}–${s.ends_at}${s.crosses_midnight ? tr(' (termina al día siguiente)') : ''}`;
    if (d.source === 'swap') t += tr(' · por cambio de turno');
    if (d.absence?.start_time) t += tr(' · permiso de {0} a {1}', d.absence.start_time, d.absence.end_time);
    return t;
  }
  protected status(k: RosterDay['kind']) {
    return k === 'shift' ? { label: tr('Turno'), short: '', bg: SHIFT_COLORS.teal.bg, fg: SHIFT_COLORS.teal.fg } : DAY_STATUS[k];
  }
  protected absence(d: RosterDay): string {
    const a = d.absence!;
    return a.type === 'vacation' ? tr('Vacaciones') : tr('Permiso{0}', a.reason ? ' · ' + LEAVE_LABEL[a.reason] : '');
  }
}
