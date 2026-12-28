import { ChangeDetectionStrategy, Component, computed, effect, inject, input, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { ItineraryStore } from '../../store/itinerary.store';
import { QueueTask, STATUS_META, TYPE_META, Task, TaskDraft, TaskMove, TaskQueue, TaskType, isLate } from '../../models/task.model';
import { WeekBoardComponent, WeekDay, WeekDrop, WeekRow } from '../../components/week-board/week-board.component';
import { TaskDetailComponent } from '../../components/task-detail/task-detail.component';
import { TaskFormComponent } from '../../components/task-form/task-form.component';
import { QueueBoardComponent } from '../../components/queue-board/queue-board.component';
import { ConfirmService } from '../../../../core/services/confirm.service';
import { PageHeaderComponent } from '../../../../shared/molecules/page-header/page-header.component';
import { DemoDataNoteComponent } from '../../../../shared/molecules/demo-data-note/demo-data-note.component';
import { SegmentedComponent } from '../../../../shared/molecules/segmented/segmented.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { DrawerComponent } from '../../../../shared/organisms/drawer/drawer.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { SelectComponent } from '../../../../shared/atoms/select/select.component';
import { addDays, mondayOf, toDayKey } from '../../../../shared/utils/time';
import { isOne, tr } from '../../../../core/i18n/i18n';
import { SessionStore } from '../../../../core/store/session.store';
import { PHOTOS } from '../../../../shared/media/photos';
import { NudgeComponent } from '../../../../shared/molecules/nudge/nudge.component';
import { ModuleStartComponent, StartStep } from '../../../../shared/molecules/module-start/module-start.component';

const WEEKDAYS = [tr('lun'), tr('mar'), tr('mié'), tr('jue'), tr('vie'), tr('sáb'), tr('dom')];
const MOVE_REASONS = [tr('Cambio de turno'), tr('Huésped salió tarde'), tr('Llegada adelantada'), tr('Balancear carga')];

/**
 * Screen · Itinerario (W-E1 calendario semanal, W-E2 cola de hoy por orden
 * de salida (fase 7), W-E3 ficha de tarea, W-E4 nueva tarea). Todo el estado de vista vive en la URL:
 * `?vista=hoy&por=propiedad&semana=AAAA-MM-DD&tarea=ID`.
 */
@Component({
  selector: 'app-itinerary-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    WeekBoardComponent,
    TaskDetailComponent,
    TaskFormComponent,
    PageHeaderComponent,
    DemoDataNoteComponent,
    SegmentedComponent,
    EmptyStateComponent,
    QueueBoardComponent,
    DrawerComponent,
    ButtonComponent,
    IconComponent,
    SelectComponent,
    ModuleStartComponent,
    NudgeComponent,
  ],
  providers: [ItineraryStore],
  template: `
    @let s = store.today();
    <app-page-header
      [title]="tr('Itinerario')"
      [eyebrow]="tr('Operación')"
      [subtitle]="store.loading() ? tr('Cargando el plan de la semana…') : starting() ? null : tr('Hoy: {0} de {1} tareas hechas · {2}{3} · {4} por validar', s.done, s.total, s.late, (isOne(s.late) ? tr(' retrasada') : tr(' retrasadas')), s.toValidate)"
    >
      @if (store.canManage() && !starting()) {
        <app-button variant="tertiary" [loading]="store.busy() === 'generate'" (pressed)="store.generate(monday())">
          <app-icon name="refresh" [size]="16" /> {{ tr('Generar desde reservas') }}
        </app-button>
        <app-button variant="primary" (pressed)="openCreate()"><app-icon name="plus" [size]="17" /> {{ tr('Nueva tarea') }}</app-button>
      }
    </app-page-header>
    <app-demo-data-note module="itinerary" [label]="tr('Itinerario')" />

    @if (starting()) {
      <app-module-start
        [title]="tr('Cada quien sabe qué le toca')"
        [hint]="tr('Las limpiezas de la semana, por persona y por día. Antes hace falta una propiedad.')"
        [photo]="startPhoto"
        [steps]="startSteps"
        [ask]="canProperties ? null : tr('Todavía no hay propiedades. Pídele a quien administra la empresa que agregue la primera.')"
      >
        <app-button variant="primary" size="lg" (pressed)="addProperty()"><app-icon name="plus" [size]="18" /> {{ tr('Agregar propiedad') }}</app-button>
      </app-module-start>
    } @else {
    <div class="toolbar reveal sticky top-16 z-20 -mx-2 mt-2 flex flex-wrap items-center gap-3 rounded-card px-2 py-2.5" style="--i: 1">
      <app-segmented [options]="viewOptions" [value]="view()" (valueChange)="setView($event)" [ariaLabel]="tr('Vista')" />
      @if (view() === 'semana') {
        <div class="flex items-center gap-1 rounded-field border border-border-card bg-surface p-1">
          <button type="button" class="nav-btn" [attr.aria-label]="tr('Semana anterior')" (click)="shiftWeek(-1)"><app-icon name="chevron-left" [size]="17" /></button>
          <span class="tabular min-w-[150px] px-1 text-center text-[13px] font-bold text-primary">{{ monday() | date: 'd MMM' }} – {{ sunday() | date: 'd MMM' }}</span>
          <button type="button" class="nav-btn" [attr.aria-label]="tr('Semana siguiente')" (click)="shiftWeek(1)"><app-icon name="chevron-right" [size]="17" /></button>
        </div>
        @if (!isThisWeek()) {
          <app-button variant="ghost" size="sm" (pressed)="set('semana', null)">{{ tr('Esta semana') }}</app-button>
        }
        <app-segmented [options]="byOptions" [value]="by()" (valueChange)="set('por', $event === 'property' ? 'propiedad' : null)" [compact]="true" [ariaLabel]="tr('Agrupar por')" />
      }
      <div class="ml-auto flex w-full gap-2.5 sm:w-auto">
        <app-select class="flex-1 sm:w-[190px]" [compact]="true" [options]="typeOptions()" [value]="tipo() ?? 'all'" (changed)="set('tipo', $event === 'all' ? null : $event)" [ariaLabel]="tr('Tipo')" />
        @if (buildingOptions().length > 2) {
          <app-select class="flex-1 sm:w-[200px]" [compact]="true" [options]="buildingOptions()" [value]="edificio() ?? 'all'" (changed)="set('edificio', $event === 'all' ? null : $event)" [ariaLabel]="tr('Edificio')" />
        }
      </div>
    </div>

    <div class="mt-4">
      @if (store.error(); as err) {
        <div class="rounded-card border border-border-card bg-surface shadow-e1">
          <app-empty-state kind="error" [title]="tr('No pudimos cargar el itinerario')" [message]="err">
            <app-button variant="secondary" (pressed)="store.load(monday())"><app-icon name="refresh" [size]="16" /> {{ tr('Reintentar') }}</app-button>
          </app-empty-state>
        </div>
      } @else if (store.loading()) {
        <div class="skeleton h-[520px] w-full !rounded-card"></div>
      } @else if (view() === 'semana') {
        @if (!weekTasks().length && store.canManage()) {
          <app-nudge class="mb-4" ink="broom" [title]="tr('No hay tareas esta semana')" [text]="tr('Programa una, o deja que ARGOS cree la limpieza de cada salida.')">
            <app-button variant="primary" (pressed)="openCreate()">{{ tr('Programar una tarea') }}</app-button>
            <app-button variant="tertiary" [loading]="store.busy() === 'generate'" (pressed)="store.generate(monday())">{{ tr('Generar desde reservas') }}</app-button>
          </app-nudge>
        }
        <app-week-board
          class="reveal"
          style="--i: 2"
          [days]="days()"
          [rows]="rows()"
          [tasks]="weekTasks()"
          [by]="by()"
          [legendTypes]="store.types()"
          [canDrag]="store.canAssign()"
          [flash]="store.flash()"
          (open)="openTask($event)"
          (dropped)="onDrop($event)"
        />
        @if (weekTasks().length) {
        <div class="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-text-secondary">
          @for (k of legend; track k) {
            <span class="flex items-center gap-1.5"><span class="h-2.5 w-2.5 rounded-[3px]" [style.background]="status[k].color"></span>{{ status[k].label }}</span>
          }
          <span class="flex items-center gap-1.5"><span class="late-swatch h-2.5 w-4 rounded-[3px]"></span>{{ tr('Retrasada') }}</span>
          @if (store.canAssign()) {
            <span class="ml-auto hidden items-center gap-1.5 lg:flex"><app-icon name="swap" [size]="14" /> {{ tr('Arrastra un bloque pendiente a otra fila o día para reasignar o reprogramar.') }}</span>
          }
        </div>
        }
      } @else {
        @if (queueView(); as q) {
          <app-queue-board class="reveal" style="--i: 2" [queue]="q" (open)="openTask($event)" (out)="store.checkOut($event)" (ready)="store.markReady($event)" (assign)="store.quickAssign($event.task, $event.person)" />
          <p class="mt-3 text-[12px] text-text-secondary">{{ tr('No hay orden fijo: cada habitación entra a "Listas para limpiar" cuando sale su huésped y se limpia en ese orden. "Ya salió" la adelanta si el huésped se fue antes de su hora.') }}</p>
        } @else {
          <div class="skeleton h-[420px] w-full !rounded-card"></div>
        }
      }
    </div>
    }

    <app-drawer [open]="!!selected()" (openChange)="!$event && set('tarea', null)" [label]="tr('Ficha de tarea')" [width]="520">
      @if (selected(); as t) {
        <app-task-detail [task]="t" [evidence]="evidenceOf(t.id)" (evidenceNeeded)="store.loadEvidence(t.id)" [people]="store.people()" [canAssign]="store.canAssign()" [busy]="store.busy() === t.id" (move)="moveFromDetail(t, $event)" />
      }
      @if (selected(); as t) {
        @if (t.status === 'done' || t.status === 'pending' || t.status === 'in_progress' || t.status === 'returned') {
          <div drawer-footer class="material-glass flex flex-wrap justify-end gap-2.5 border-t border-divider px-6 py-4">
            @if (store.canManage() && t.status !== 'done') {
              <app-button variant="ghost" (pressed)="cancelTask(t)">{{ tr('Cancelar tarea') }}</app-button>
            }
            @if (t.status === 'done' && store.canValidate()) {
              <app-button variant="tertiary" [disabled]="store.busy() === t.id" (pressed)="returnTask(t)"><app-icon name="undo" [size]="16" /> {{ tr('Devolver') }}</app-button>
              <app-button variant="primary" [loading]="store.busy() === t.id" (pressed)="store.setStatus(t, 'validated')"><app-icon name="check-double" [size]="16" /> {{ tr('Validar') }}</app-button>
            }
          </div>
        }
      }
    </app-drawer>

    <app-drawer [open]="creating()" (openChange)="!$event && set('nueva', null)" [label]="tr('Nueva tarea')" [width]="520">
      @if (creating()) {
        <app-task-form
          [properties]="store.properties()"
          [people]="store.people()"
          [tasks]="store.tasks()"
          [saving]="store.saving()"
          [serverError]="store.saveError()"
          [preset]="preset()"
          (submitted)="create($event)"
          (cancel)="set('nueva', null)"
        />
      }
    </app-drawer>
  `,
  styles: `
    .toolbar { background: var(--glass-bg); -webkit-backdrop-filter: var(--glass-filter); backdrop-filter: var(--glass-filter); }
    .nav-btn { display: flex; height: 30px; width: 30px; align-items: center; justify-content: center; border-radius: 6px; color: var(--color-primary); }
    .nav-btn:hover { background: var(--color-teal-washed); }
    .late-swatch { background: repeating-linear-gradient(135deg, var(--color-warning-soft) 0 3px, var(--color-warning) 3px 4px); }
    .tcard { transition: box-shadow var(--dur-fast), transform var(--spring-snappy-dur) var(--spring-snappy); }
    .tcard:hover { box-shadow: var(--shadow-e2); transform: translateY(-1px); }
    .tcard.is-late { border-color: color-mix(in srgb, var(--color-warning) 35%, white); }
  `,
})
export class ItineraryComponent {
  protected readonly tr = tr;
  protected readonly isOne = isOne;
  protected readonly store = inject(ItineraryStore);
  /** Sin propiedades no hay nada que limpiar: va el arranque. */
  protected readonly starting = computed(() => !this.store.loading() && !this.store.error() && !this.store.properties().length && !this.store.tasks().length);
  protected readonly canProperties = inject(SessionStore).can('properties.manage');
  protected readonly startPhoto = PHOTOS.cleaning;
  protected readonly startSteps: readonly StartStep[] = [
    { ink: 'house', title: tr('Agregas tu propiedad'), text: tr('Con un código y un nombre basta para empezar.') },
    { ink: 'broom', title: tr('Programas la limpieza'), text: tr('Eliges a la persona, el día y la hora. Le llega a su teléfono.') },
    { ink: 'stamp', title: tr('La revisas y la apruebas'), text: tr('Con sus fotos y su lista. Si algo falta, la devuelves.') },
  ];
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmService);

  readonly vista = input<string | undefined>();
  readonly por = input<string | undefined>();
  readonly semana = input<string | undefined>();
  readonly tarea = input<string | undefined>();
  readonly nueva = input<string | undefined>();
  readonly tipo = input<string | undefined>();
  readonly edificio = input<string | undefined>();

  protected readonly status = STATUS_META;
  protected readonly types = TYPE_META;
  protected readonly isLate = isLate;
  protected readonly typeLabel = (t: Task) => TYPE_META[t.type].label;
  protected readonly legend = ['pending', 'in_progress', 'done', 'validated'] as const;
  protected readonly viewOptions = [
    { value: 'semana', label: tr('Semana'), icon: 'itinerary' as const },
    { value: 'hoy', label: tr('Hoy'), icon: 'grid' as const },
  ];
  protected readonly byOptions = [
    { value: 'person', label: tr('Personas') },
    { value: 'property', label: tr('Propiedades') },
  ];
  /** Solo los tipos de las áreas del rol (fase 7). */
  protected readonly typeOptions = computed(() => [
    { value: 'all', label: tr('Todos los tipos') },
    ...this.store.types().map((t: TaskType) => ({ value: t, label: TYPE_META[t].label })),
  ]);

  /** En un teléfono la semana no cabe: abre en Hoy, y la semana queda a un toque. */
  private readonly home = window.innerWidth < 640 ? 'hoy' : 'semana';
  protected readonly view = computed(() => (this.vista() === 'hoy' || this.vista() === 'semana' ? this.vista()! : this.home));
  protected readonly by = computed<'person' | 'property'>(() => (this.por() === 'propiedad' ? 'property' : 'person'));
  protected readonly monday = computed(() => {
    const raw = this.semana();
    const base = raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T12:00:00`) : new Date();
    return mondayOf(base);
  });
  protected readonly sunday = computed(() => addDays(this.monday(), 6));
  protected readonly isThisWeek = computed(() => toDayKey(this.monday()) === toDayKey(mondayOf(new Date())));
  protected readonly days = computed<WeekDay[]>(() => {
    const today = toDayKey(new Date());
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(this.monday(), i);
      return { key: toDayKey(d), weekday: WEEKDAYS[i], day: d.getDate(), today: toDayKey(d) === today };
    });
  });

  private readonly keep = computed(() => {
    const type = this.tipo();
    const b = this.edificio();
    const allowed = new Set(this.store.types());
    return (t: Task) => allowed.has(t.type) && (!type || t.type === type) && (!b || t.building_id === b);
  });
  private readonly filtered = computed(() => this.store.tasks().filter(this.keep()));
  protected readonly queueView = computed<TaskQueue | null>(() => {
    const q = this.store.queue();
    if (!q) return null;
    const keep = this.keep();
    const f = (list: readonly QueueTask[]) => list.filter(keep);
    return { date: q.date, waiting: f(q.waiting), ready: f(q.ready), in_progress: f(q.in_progress), done: f(q.done) };
  });
  protected readonly weekTasks = computed(() => {
    const from = toDayKey(this.monday());
    const to = toDayKey(this.sunday());
    return this.filtered().filter((t) => t.date >= from && t.date <= to);
  });

  protected readonly rows = computed<WeekRow[]>(() => {
    const tasks = this.weekTasks();
    if (this.by() === 'property') {
      const ids = new Set(tasks.map((t) => t.property_id));
      return this.store
        .properties()
        .filter((p) => ids.has(p.id) || !this.edificio() || p.building_id === this.edificio())
        .filter((p) => !this.edificio() || p.building_id === this.edificio())
        .map((p) => ({ id: p.id, title: p.code, subtitle: p.name, kind: 'property' as const }));
    }
    const count = (id: string | null) => tasks.filter((t) => t.assignee_id === id && t.status !== 'cancelled').length;
    const unassigned = count(null);
    // Quien no asigna no recibe la lista de personas: las filas salen de las tareas que ve.
    const people = this.store.people();
    const listed = new Set(people.map((p) => p.id));
    const others = new Map<string, string>();
    for (const t of tasks) if (t.assignee_id && !listed.has(t.assignee_id)) others.set(t.assignee_id, t.assignee_name ?? tr('Sin nombre'));
    const label = (id: string) => `${count(id)} ${isOne(count(id)) ? tr('tarea') : tr('tareas')}`;
    return [
      { id: null, title: tr('Sin asignar'), subtitle: unassigned ? tr('{0} por asignar', unassigned) : tr('Todo asignado'), kind: 'unassigned' as const },
      ...people.map((p) => ({ id: p.id, title: p.name, subtitle: `${label(p.id)} · ${p.role}`, initials: p.initials, kind: 'person' as const })),
      ...[...others].map(([id, name]) => ({ id, title: name, subtitle: label(id), initials: name.slice(0, 1), kind: 'person' as const })),
    ];
  });

  protected readonly buildingOptions = computed(() => {
    const seen = new Map<string, string>();
    for (const p of this.store.properties()) if (p.building_id && p.building_name) seen.set(p.building_id, p.building_name);
    return [{ value: 'all', label: tr('Todos los edificios') }, ...[...seen].map(([value, label]) => ({ value, label }))];
  });

  protected readonly selected = computed(() => {
    const id = this.tarea();
    return id ? (this.store.tasks().find((t) => t.id === id) ?? null) : null;
  });
  protected readonly creating = computed(() => this.nueva() !== undefined && this.store.canManage());
  protected evidenceOf(task: string) {
    const e = this.store.evidence();
    return e?.task === task ? e : null;
  }
  protected readonly preset = computed<Partial<TaskDraft> | null>(() => {
    const n = this.nueva();
    if (!n || n === '1') return null;
    const p = this.store.properties().find((x) => x.code === n || x.id === n);
    return p ? { property_id: p.id } : null;
  });

  constructor() {
    let lastWeek = '';
    effect(() => {
      const key = toDayKey(this.monday());
      if (key === lastWeek) return;
      lastWeek = key;
      untracked(() => void this.store.load(this.monday()));
    });
    effect(() => {
      if (this.view() === 'hoy') untracked(() => void this.store.loadQueue());
    });
    // Enlace a una tarea de otra semana (notificaciones): se trae y se abre su semana.
    effect(() => {
      const id = this.tarea();
      if (!id || this.store.loading() || this.store.error()) return;
      untracked(() => {
        if (!this.store.tasks().some((t) => t.id === id)) void this.follow(id);
      });
    });
  }

  private async follow(id: string): Promise<void> {
    const t = await this.store.find(id);
    if (this.tarea() !== id) return;
    if (!t) this.set('tarea', null);
    else if (t.date < toDayKey(this.monday()) || t.date > toDayKey(this.sunday())) this.set('semana', t.date);
  }

  protected setView(v: string): void {
    this.set('vista', v === this.home ? null : v);
  }

  protected set(key: string, value: string | null): void {
    void this.router.navigate([], { queryParams: { [key]: value }, queryParamsHandling: 'merge', replaceUrl: key !== 'tarea' && key !== 'nueva' });
  }

  protected shiftWeek(n: number): void {
    const next = addDays(this.monday(), n * 7);
    this.set('semana', toDayKey(next) === toDayKey(mondayOf(new Date())) ? null : toDayKey(next));
  }

  protected openTask(t: Task): void {
    this.set('tarea', t.id);
  }

  protected addProperty(): void {
    void this.router.navigate(['/propiedades'], { queryParams: { crear: '1' } });
  }

  protected openCreate(): void {
    this.store.clearSaveError();
    this.set('nueva', '1');
  }

  protected async create(d: TaskDraft): Promise<void> {
    const t = await this.store.create(d);
    if (t) this.set('nueva', null);
  }

  protected async onDrop(d: WeekDrop): Promise<void> {
    const t = d.task;
    const person = d.rowId ? (this.store.people().find((p) => p.id === d.rowId)?.name ?? tr('otra persona')) : null;
    const changes: string[] = [];
    if (d.date !== t.date) changes.push(tr('pasa al {0}', d.date.split('-').reverse().slice(0, 2).join('/')));
    if (d.rowId !== t.assignee_id) changes.push(person ? tr('queda con {0}', person) : tr('queda sin asignar'));
    const reason = await this.confirm.askReason({
      title: tr('Mover la tarea #{0}', t.number),
      message: tr('{0} en {1} {2}. La persona recibe el aviso en la app.', TYPE_META[t.type].label, t.property_name, changes.join(tr(' y '))),
      confirmLabel: tr('Mover tarea'),
      reasons: MOVE_REASONS,
    });
    if (!reason) return;
    await this.store.move(t, { date: d.date !== t.date ? d.date : undefined, assignee_id: d.rowId !== t.assignee_id ? d.rowId : undefined, reason });
  }

  protected async moveFromDetail(t: Task, m: TaskMove): Promise<void> {
    const reason = await this.confirm.askReason({
      title: tr('Cambiar la tarea #{0}', t.number),
      message: tr('La persona asignada recibe el aviso en la app.'),
      confirmLabel: tr('Guardar cambio'),
      reasons: MOVE_REASONS,
    });
    if (reason) await this.store.move(t, { ...m, reason });
  }

  protected async returnTask(t: Task): Promise<void> {
    const reason = await this.confirm.askReason({
      title: tr('Devolver la tarea #{0}', t.number),
      message: tr('{0} la verá otra vez como pendiente, con tu motivo.', t.assignee_name ?? tr('El colaborador')),
      confirmLabel: tr('Devolver'),
      reasons: [tr('Faltan fotos'), tr('Baño sin terminar'), tr('Falta reponer amenidades')],
    });
    if (reason) await this.store.setStatus(t, 'returned', reason);
  }

  protected async cancelTask(t: Task): Promise<void> {
    const reason = await this.confirm.askReason({
      title: tr('Cancelar la tarea #{0}', t.number),
      message: tr('Desaparece de la app del colaborador. No se puede deshacer.'),
      confirmLabel: tr('Cancelar tarea'),
      tone: 'danger',
      reasons: [tr('Reserva cancelada'), tr('Duplicada'), tr('Ya no hace falta')],
    });
    if (reason && (await this.store.setStatus(t, 'cancelled', reason))) this.set('tarea', null);
  }
}
