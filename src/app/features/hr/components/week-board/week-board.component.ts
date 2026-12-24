import { ChangeDetectionStrategy, Component, HostListener, computed, inject, output, signal } from '@angular/core';
import { PlanStore } from '../../store/plan.store';
import { AREA_LABEL, Area, Brush, DAY_STATUS, DayKind, LEAVE_LABEL, PlanDay, RosterDay, RosterPerson, SHIFT_COLORS, ShiftTemplate } from '../../models/plan.model';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { minutes } from '../../../../shared/utils/time';
import { LANG, tr } from '../../../../core/i18n/i18n';

const WD = [tr('Dom'), tr('Lun'), tr('Mar'), tr('Mié'), tr('Jue'), tr('Vie'), tr('Sáb')];
const STATUSES = ['rest', 'leave', 'holiday'] as const;

interface Tone {
  readonly bg: string;
  readonly fg: string;
}

/**
 * Cuadro de la semana como lo arma el cliente (fase07.md §4.7): una fila por
 * colaborador, una columna por día y en cada celda un valor de su
 * nomenclatura con su color (día completo, media jornada, oficina, garita,
 * descanso, permiso, asueto…). Quien arma elige un valor de la nomenclatura y
 * pinta las celdas tocando o arrastrando (o un día entero desde la cabecera);
 * sin pincel, tocar una celda abre el día para cambiarle el horario o dejar
 * una nota. Lo que viene de la rotación o del horario semanal se ve más
 * tenue hasta que se arma.
 */
@Component({
  selector: 'app-week-board',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, IconComponent, EmptyStateComponent],
  template: `
    @if (store.shifts().length || canPaint()) {
      <div class="legend -mx-1 mb-3 flex items-center gap-1.5 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0" role="toolbar" [attr.aria-label]="tr('Nomenclatura del cuadro')">
        <span class="mr-1 shrink-0 text-[10.5px] font-bold uppercase tracking-[1.2px] text-text-secondary">{{ tr('Nomenclatura') }}</span>
        @for (s of legend(); track s.id) {
          <span class="key-wrap inline-flex shrink-0 items-center">
            <button type="button" class="key" [class.is-on]="isBrush({ kind: 'shift', templateId: s.id })" [disabled]="!canPaint()"
              [attr.aria-pressed]="canPaint() ? isBrush({ kind: 'shift', templateId: s.id }) : null" [attr.title]="s.name + ' · ' + s.starts_at + '–' + s.ends_at" (click)="pick({ kind: 'shift', templateId: s.id })">
              <span class="sw" [style.background]="shiftTone(s).bg" [style.color]="shiftTone(s).fg">{{ s.code }}</span>{{ s.name }}
            </button>
            @if (store.canSchedules()) {
              <button type="button" class="edit" [attr.aria-label]="tr('Editar {0}', s.name)" (click)="shift.emit(s.id)"><app-icon name="pencil" [size]="12" /></button>
            }
          </span>
        }
        <span class="mx-1 h-5 w-px shrink-0 bg-divider" aria-hidden="true"></span>
        @for (k of statuses; track k) {
          <button type="button" class="key" [class.is-on]="isBrush({ kind: k })" [disabled]="!canPaint()" [attr.aria-pressed]="canPaint() ? isBrush({ kind: k }) : null" (click)="pick({ kind: k })">
            <span class="sw" [style.background]="status(k).bg" [style.color]="status(k).fg"></span>{{ status(k).label }}
          </button>
        }
        @if (canPaint()) {
          <span class="mx-1 h-5 w-px shrink-0 bg-divider" aria-hidden="true"></span>
          <button type="button" class="key" [class.is-on]="isBrush({ kind: 'clear' })" [attr.aria-pressed]="isBrush({ kind: 'clear' })" (click)="pick({ kind: 'clear' })" [title]="tr('Quita lo armado: vuelve a su rotación u horario semanal')">
            <span class="sw sw-clear"><app-icon name="undo" [size]="12" /></span>{{ tr('Su horario') }}
          </button>
        }
      </div>
    }

    @if (store.brush(); as b) {
      <div class="hint mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-field px-3 py-2 text-[12.5px] text-text-body" role="status">
        <app-icon name="brush" [size]="15" class="text-action" />
        <span class="mr-auto">{{ tr('Pintando con') }} <b class="text-primary">{{ brushLabel(b) }}</b>{{ tr('. Toca o arrastra sobre los días; toca un día de la cabecera para todo el equipo.') }}</span>
        <button type="button" class="font-bold text-action underline-offset-2 hover:underline" (click)="store.brush.set(null)">{{ tr('Listo') }}</button>
      </div>
    }

    @if (!store.roster()) {
      <div class="skeleton h-[440px] w-full !rounded-card"></div>
    } @else if (!store.roster()!.people.length) {
      <div class="rounded-card border border-border-card bg-surface">
        <app-empty-state kind="team" [title]="tr('Nadie en el cuadro')" [message]="tr('Aquí aparecen los colaboradores con ficha laboral de tu área, con lo que hace cada día.')" />
      </div>
    } @else {
      <div class="overflow-x-auto rounded-card border border-border-card bg-surface shadow-e1">
        <table class="board w-full border-collapse" [class.is-painting]="!!store.brush()">
          <colgroup>
            <col class="w-[150px] sm:w-[208px]" />
            @for (d of days(); track d.key) { <col /> }
          </colgroup>
          <thead>
            <tr>
              <th scope="col" class="head sticky left-0 z-[3] px-3 text-left sm:px-4">{{ tr('Colaborador') }}</th>
              @for (d of days(); track d.key) {
                <th scope="col" class="head px-1" [class.is-today]="d.today">
                  <button type="button" class="dayhead" [disabled]="!store.brush()" (click)="paintColumn(d.key)"
                    [attr.aria-label]="store.brush() ? tr('Pintar el {0} {1} de todo el equipo', d.wd, d.day) : null">
                    <span class="text-[10.5px] opacity-80">{{ d.wd }}</span>
                    <span class="tabular text-[17px] font-bold normal-case tracking-normal">{{ d.day }}</span>
                  </button>
                </th>
              }
            </tr>
          </thead>
          <tbody>
            @for (g of groups(); track g.area) {
              @if (groups().length > 1) {
                <tr class="area"><td [attr.colspan]="days().length + 1" class="px-3 pb-1 pt-3 text-[10.5px] font-bold uppercase tracking-[1.2px] text-text-secondary sm:px-4"><span class="sticky left-3 sm:left-4">{{ areaLabel(g.area) }} · {{ g.people.length }}</span></td></tr>
              }
              @for (p of g.people; track p.employee_id) {
                <tr class="border-b border-divider">
                  <th scope="row" class="sticky left-0 z-[1] bg-surface px-3 py-1.5 text-left font-normal sm:px-4">
                    <button type="button" class="who flex w-full items-center gap-2.5 text-left" [disabled]="!store.canSchedules()" (click)="person.emit(p.employee_id)"
                      [attr.aria-label]="store.canSchedules() ? tr('Rotación de {0}', p.full_name) : null">
                      <app-avatar [initials]="p.full_name.slice(0, 1)" [name]="p.full_name" [size]="30" />
                      <span class="min-w-0">
                        <span class="block truncate text-[13px] font-bold text-primary">{{ p.full_name }}</span>
                        <span class="block truncate text-[11px] text-text-secondary tabular">{{ load(p) }}</span>
                      </span>
                    </button>
                  </th>
                  @for (d of p.days; track d.date) {
                    <td class="c" [class.is-today]="d.date === store.roster()!.today">
                      <button type="button" class="cell" [class.is-base]="isBase(d)" [class.is-empty]="isBase(d) && !d.shift" [class.is-away]="isAway(d)"
                        [class.is-locked]="!p.can_plan" [class.is-saving]="store.saving().has(p.employee_id + '|' + d.date)" [class.is-stroke]="stroke().has(p.employee_id + '|' + d.date)"
                        [style.--bg]="tone(d).bg" [style.--fg]="tone(d).fg" [attr.aria-label]="describe(p, d)" [attr.title]="describe(p, d)"
                        (pointerdown)="down(p, d, $event)" (pointerenter)="enter(p, d)" (click)="tap(p, d, $event)">
                        @if (isAway(d)) {
                          <span class="main">{{ d.absence!.type === 'vacation' ? tr('Vacaciones') : tr('Permiso') }}</span>
                        } @else if (d.shift) {
                          @if (d.shift.code) { <span class="code">{{ d.shift.code }}</span> }
                          <span class="main tabular">{{ t(d.shift.starts_at) }}–{{ t(d.shift.ends_at) }}</span>
                        } @else if (isBase(d)) {
                          <span class="main">·</span>
                        } @else {
                          <span class="main">{{ status(d.kind).label }}</span>
                        }
                        @if (d.note) { <span class="note">{{ d.note }}</span> }
                        @else if (d.absence?.start_time) { <span class="note">{{ tr('Permiso {0}–{1}', t(d.absence!.start_time!), t(d.absence!.end_time!)) }}</span> }
                        @if (d.source === 'swap') { <span class="swap" aria-hidden="true"><app-icon name="swap" [size]="10" /></span> }
                      </button>
                    </td>
                  }
                </tr>
              }
            }
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" class="sticky left-0 z-[1] bg-surface-soft px-3 py-2 text-left text-[11px] font-bold uppercase tracking-[1px] text-text-secondary sm:px-4">{{ tr('Trabajan') }}</th>
              @for (n of coverage(); track $index) {
                <td class="bg-surface-soft py-2 text-center text-[13px] font-bold text-primary tabular">{{ n }}</td>
              }
            </tr>
          </tfoot>
        </table>
      </div>
      <p class="mt-3 text-[12px] text-text-secondary">
        @if (canPaint()) {
          {{ tr('Elige un valor de la nomenclatura y pinta los días, o toca un día para cambiarle el horario o dejarle una nota. Lo tenue sale de su rotación u horario semanal.') }}
        } @else {
          {{ tr('Las vacaciones y los permisos aprobados aparecen solos. Lo tenue sale de su rotación u horario semanal.') }}
        }
      </p>
    }
  `,
  styles: `
    .legend::-webkit-scrollbar { display: none; }
    .key { display: inline-flex; flex-shrink: 0; align-items: center; gap: 7px; height: 32px; padding: 0 10px 0 4px; border-radius: 9px; border: 1px solid transparent; font-size: 12.5px; color: var(--color-text-body); transition: background var(--dur-fast), border-color var(--dur-fast); }
    .key:not(:disabled):hover { background: var(--color-surface-soft); color: var(--color-primary); }
    .key:disabled { cursor: default; }
    .key.is-on { background: var(--color-surface); border-color: var(--color-primary); color: var(--color-primary); font-weight: 700; box-shadow: var(--shadow-e1); }
    .key:focus-visible, .edit:focus-visible, .cell:focus-visible, .dayhead:focus-visible { outline: 2px solid var(--color-secondary); outline-offset: 2px; }
    .sw { display: inline-flex; align-items: center; justify-content: center; min-width: 26px; height: 24px; padding: 0 5px; border-radius: 6px; font-size: 10.5px; font-weight: 800; letter-spacing: 0.3px; }
    .sw-clear { background: var(--color-surface); color: var(--color-text-secondary); box-shadow: inset 0 0 0 1.5px var(--color-border-field); }
    .edit { display: inline-flex; width: 22px; height: 22px; margin: 0 2px 0 -6px; align-items: center; justify-content: center; border-radius: 6px; color: var(--color-text-muted); opacity: 0; }
    .key-wrap:hover .edit, .edit:focus-visible { opacity: 1; }
    .edit:hover { background: var(--color-surface-soft); color: var(--color-primary); }
    @media (hover: none) { .edit { display: none; } }
    .hint { background: color-mix(in srgb, var(--color-action) 8%, var(--color-surface)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--color-action) 25%, transparent); }

    .board { table-layout: fixed; min-width: 760px; }
    .head { height: 52px; background: var(--color-primary); color: #fff; font-size: 10.5px; font-weight: 600; letter-spacing: 1px; text-transform: uppercase; }
    .head.is-today { background: color-mix(in srgb, var(--color-action) 82%, var(--color-primary)); }
    .dayhead { display: flex; width: 100%; flex-direction: column; align-items: center; padding: 6px 0; border-radius: 8px; }
    .dayhead:not(:disabled) { cursor: copy; }
    .dayhead:not(:disabled):hover { background: rgba(255, 255, 255, 0.14); }
    .dayhead:disabled { cursor: default; }
    .area td { background: var(--color-surface-soft); }
    .who:not(:disabled):hover .text-primary { color: var(--color-action); }
    .who:disabled { cursor: default; }
    td.c { padding: 3px; }
    td.c.is-today { background: color-mix(in srgb, var(--color-action) 7%, transparent); }

    .cell { position: relative; display: flex; width: 100%; height: 54px; flex-direction: column; align-items: center; justify-content: center; gap: 1px; padding: 4px 6px;
      border-radius: 8px; background: var(--bg); color: var(--fg); transition: transform var(--dur-fast), box-shadow var(--dur-fast), opacity var(--dur-fast); }
    .cell:not(.is-locked):hover { box-shadow: 0 0 0 2px var(--color-primary); }
    .cell.is-locked { cursor: default; }
    .cell .main { font-size: 12.5px; font-weight: 700; line-height: 1.15; white-space: nowrap; }
    .cell .code { position: absolute; top: 4px; left: 6px; font-size: 9px; font-weight: 800; letter-spacing: 0.4px; opacity: 0.62; }
    .cell .note { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 10.5px; font-weight: 600; font-style: italic; opacity: 0.85; }
    .cell .swap { position: absolute; top: -4px; right: -4px; display: inline-flex; padding: 2px; border-radius: 999px; background: var(--color-surface); color: var(--color-action); box-shadow: var(--shadow-e1); }
    .cell.is-base { background: color-mix(in srgb, var(--bg) 55%, var(--color-surface)); box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--fg) 22%, transparent); }
    .cell.is-base .main { font-weight: 600; opacity: 0.8; }
    .cell.is-empty { background: var(--color-surface); color: var(--color-text-muted); box-shadow: inset 0 0 0 1.5px var(--color-divider); }
    .cell.is-away { color: var(--color-text-body); background: repeating-linear-gradient(135deg, var(--color-neutral-soft) 0 6px, var(--color-border-field) 6px 8px); }
    .cell.is-saving { opacity: 0.6; }
    .cell.is-stroke { box-shadow: 0 0 0 2.5px var(--color-action); transform: scale(0.96); }
    .board.is-painting .cell:not(.is-locked) { cursor: crosshair; touch-action: none; }
    @media (prefers-reduced-motion: reduce) { .cell { transition: none; } .cell.is-stroke { transform: none; } }
  `,
})
export class WeekBoardComponent {
  protected readonly tr = tr;
  protected readonly store = inject(PlanStore);
  /** `empleado|fecha` del día que se quiere abrir. */
  readonly day = output<string>();
  readonly person = output<string>();
  /** Id del turno de la leyenda que se quiere editar. */
  readonly shift = output<string>();

  protected readonly statuses = STATUSES;
  protected readonly legend = computed(() => this.store.shifts().filter((s) => s.is_active));
  protected readonly canPaint = computed(() => this.store.canPlan() && !!this.store.roster()?.people.some((p) => p.can_plan));
  protected readonly stroke = signal<ReadonlySet<string>>(new Set());

  protected readonly days = computed(() => {
    const r = this.store.roster();
    return (r?.people[0]?.days ?? []).map((d) => {
      const date = new Date(`${d.date}T12:00:00`);
      return { key: d.date, day: date.getDate(), wd: WD[date.getDay()], today: d.date === r!.today };
    });
  });
  protected readonly groups = computed(() => {
    const out = new Map<Area, RosterPerson[]>();
    for (const p of this.store.roster()?.people ?? []) out.set(p.area, [...(out.get(p.area) ?? []), p]);
    return [...out].map(([area, people]) => ({ area, people }));
  });
  /** Personas que trabajan cada día (con turno y sin ausencia de todo el día). */
  protected readonly coverage = computed(() =>
    this.days().map((_, i) => (this.store.roster()?.people ?? []).filter((p) => p.days[i]?.shift && !this.isAway(p.days[i])).length),
  );

  private painting = false;
  private pending = new Map<string, PlanDay>();

  protected areaLabel(a: Area): string {
    return AREA_LABEL[a];
  }
  protected status(k: DayKind): Tone & { label: string } {
    return k === 'shift' ? { label: tr('Turno'), bg: SHIFT_COLORS.teal.bg, fg: SHIFT_COLORS.teal.fg } : DAY_STATUS[k];
  }
  protected shiftTone(s: ShiftTemplate): Tone {
    return SHIFT_COLORS[s.color] ?? SHIFT_COLORS.teal;
  }
  protected tone(d: RosterDay): Tone {
    if (d.shift) return SHIFT_COLORS[d.shift.color] ?? SHIFT_COLORS.teal;
    return d.kind === 'shift' ? SHIFT_COLORS.teal : DAY_STATUS[d.kind];
  }
  /** Sale de su rotación u horario semanal (no se armó a mano). */
  protected isBase(d: RosterDay): boolean {
    return d.source === 'weekly' || d.source === 'rotation';
  }
  /** Ausencia aprobada de todo el día (vacaciones o permiso pedido en la app). */
  protected isAway(d: RosterDay): boolean {
    return !!d.absence && !d.absence.start_time;
  }
  /** 07:30 → 7:30, como en la hoja del cliente. */
  protected t(hhmm: string): string {
    return hhmm.startsWith('0') ? hhmm.slice(1) : hhmm;
  }

  protected load(p: RosterPerson): string {
    let mins = 0;
    let n = 0;
    for (const d of p.days) {
      if (!d.shift || this.isAway(d)) continue;
      n++;
      let m = minutes(d.shift.ends_at) - minutes(d.shift.starts_at);
      if (m <= 0) m += 1440;
      mins += m;
    }
    if (!n) return tr('Sin turnos esta semana');
    const h = Math.round(mins / 6) / 10;
    return `${n} ${n === 1 ? tr('día') : tr('días')} · ${LANG === 'en' ? h : String(h).replace('.', ',')} h`;
  }

  protected describe(p: RosterPerson, d: RosterDay): string {
    const date = new Date(`${d.date}T12:00:00`);
    let what: string;
    if (this.isAway(d)) {
      const a = d.absence!;
      what = a.type === 'vacation' ? tr('Vacaciones aprobadas') : tr('Permiso aprobado{0}', a.reason ? ' · ' + LEAVE_LABEL[a.reason] : '');
    } else if (d.shift) {
      what = tr('{0} de {1} a {2}{3}', d.shift.label, d.shift.starts_at, d.shift.ends_at, d.shift.crosses_midnight ? tr(' (termina al día siguiente)') : '');
    } else if (this.isBase(d)) {
      what = tr('Sin turno');
    } else {
      what = DAY_STATUS[d.kind as Exclude<DayKind, 'shift'>].label;
    }
    const extra = [
      d.note,
      d.absence?.start_time ? tr('permiso de {0} a {1}', d.absence.start_time, d.absence.end_time) : null,
      d.source === 'swap' ? tr('por cambio de turno') : null,
      this.isBase(d) ? (d.source === 'rotation' ? tr('de su rotación') : tr('de su horario semanal')) : null,
    ].filter(Boolean);
    return `${p.full_name}, ${WD[date.getDay()]} ${date.getDate()}: ${what}${extra.length ? ' · ' + extra.join(' · ') : ''}`;
  }

  // --- Pincel ------------------------------------------------------------------------

  protected isBrush(b: Brush): boolean {
    const cur = this.store.brush();
    if (!cur || cur.kind !== b.kind) return false;
    return cur.kind !== 'shift' || (b.kind === 'shift' && cur.templateId === b.templateId);
  }
  protected pick(b: Brush): void {
    this.store.brush.set(this.isBrush(b) ? null : b);
  }
  protected brushLabel(b: Brush): string {
    if (b.kind === 'shift') return this.store.shifts().find((s) => s.id === b.templateId)?.name ?? tr('el turno');
    if (b.kind === 'clear') return tr('su horario de siempre');
    return DAY_STATUS[b.kind].label;
  }

  private cellFor(employee: string, date: string): PlanDay {
    const b = this.store.brush()!;
    return b.kind === 'shift' ? { employee_id: employee, date, kind: 'shift', shift_template_id: b.templateId } : { employee_id: employee, date, kind: b.kind };
  }
  private add(p: RosterPerson, d: RosterDay): void {
    const key = `${p.employee_id}|${d.date}`;
    if (this.pending.has(key)) return;
    this.pending.set(key, this.cellFor(p.employee_id, d.date));
    this.stroke.set(new Set(this.pending.keys()));
  }

  protected down(p: RosterPerson, d: RosterDay, ev: PointerEvent): void {
    if (!this.store.brush() || !p.can_plan || ev.button !== 0) return;
    ev.preventDefault();
    // En pantallas táctiles el dedo queda "capturado" por la primera celda: se
    // suelta para que las demás reciban pointerenter al arrastrar.
    (ev.target as Element).releasePointerCapture?.(ev.pointerId);
    this.painting = true;
    this.pending.clear();
    this.add(p, d);
  }
  protected enter(p: RosterPerson, d: RosterDay): void {
    if (this.painting && p.can_plan) this.add(p, d);
  }
  @HostListener('document:pointerup')
  @HostListener('document:pointercancel')
  protected up(): void {
    if (!this.painting) return;
    this.painting = false;
    const cells = [...this.pending.values()];
    this.pending.clear();
    this.stroke.set(new Set());
    void this.store.plan(cells);
  }
  @HostListener('document:keydown.escape')
  protected drop(): void {
    if (this.store.brush()) this.store.brush.set(null);
  }

  /** Clic: con pincel y teclado pinta una celda; sin pincel abre el día. */
  protected tap(p: RosterPerson, d: RosterDay, ev: MouseEvent): void {
    if (!p.can_plan) return;
    if (this.store.brush()) {
      if (ev.detail === 0) void this.store.plan([this.cellFor(p.employee_id, d.date)]);
      return;
    }
    this.day.emit(`${p.employee_id}|${d.date}`);
  }

  protected paintColumn(date: string): void {
    if (!this.store.brush()) return;
    const cells = (this.store.roster()?.people ?? []).filter((p) => p.can_plan).map((p) => this.cellFor(p.employee_id, date));
    void this.store.plan(cells);
  }
}
