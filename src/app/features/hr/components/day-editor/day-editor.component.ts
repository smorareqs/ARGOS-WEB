import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { PlanStore } from '../../store/plan.store';
import { DAY_STATUS, DayKind, PlanDay, RosterDay, RosterPerson, SHIFT_COLORS } from '../../models/plan.model';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { FormSheetComponent } from '../../../../shared/molecules/form-sheet/form-sheet.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { minutes } from '../../../../shared/utils/time';
import { tr } from '../../../../core/i18n/i18n';

const WD = [tr('domingo'), tr('lunes'), tr('martes'), tr('miércoles'), tr('jueves'), tr('viernes'), tr('sábado')];
const MONTHS = [tr('enero'), tr('febrero'), tr('marzo'), tr('abril'), tr('mayo'), tr('junio'), tr('julio'), tr('agosto'), tr('septiembre'), tr('octubre'), tr('noviembre'), tr('diciembre')];

/** Lo elegido en el día: un turno de la leyenda, solo horario, un día sin turno o su horario de siempre. */
type Pick = { kind: 'shift'; templateId: string | null } | { kind: 'rest' | 'leave' | 'holiday' | 'clear' };

/**
 * Un día de una persona en el cuadro (fase07.md §4.7): qué hace (un valor de
 * la nomenclatura), otro horario si ese día cambia ("A partir de las 11:30",
 * "08:00 a 17:00") y una nota corta ("repone 3 horas", "Breogán").
 */
@Component({
  selector: 'app-day-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormFieldComponent, FormSheetComponent, IconComponent],
  template: `
    <app-form-sheet [eyebrow]="tr('Cuadro de turnos')" [title]="person().full_name" [subtitle]="dateLabel()" spot="roles"
      [submitLabel]="tr('Guardar día')" [saving]="saving()" (submitted)="save()" (cancel)="closed.emit()">
      <fieldset>
        <legend class="mb-2 text-[12.5px] font-bold text-primary">{{ tr('Ese día') }}</legend>
        <div class="grid grid-cols-2 gap-1.5" role="radiogroup" [attr.aria-label]="tr('Qué hace ese día')">
          @for (s of legend(); track s.id) {
            <button type="button" role="radio" class="opt" [attr.aria-checked]="isPick({ kind: 'shift', templateId: s.id })" (click)="choose({ kind: 'shift', templateId: s.id })">
              <span class="sw" [style.background]="tone(s.color).bg" [style.color]="tone(s.color).fg">{{ s.code }}</span>
              <span class="min-w-0"><span class="block truncate">{{ s.name }}</span><span class="block text-[11px] font-normal text-text-secondary tabular">{{ s.starts_at }}–{{ s.ends_at }}</span></span>
            </button>
          }
          <button type="button" role="radio" class="opt" [attr.aria-checked]="isPick({ kind: 'shift', templateId: null })" (click)="choose({ kind: 'shift', templateId: null })">
            <span class="sw" [style.background]="tone('teal').bg" [style.color]="tone('teal').fg"><app-icon name="clock" [size]="12" /></span>
            <span class="min-w-0"><span class="block truncate">{{ tr('Otro horario') }}</span><span class="block text-[11px] font-normal text-text-secondary">{{ tr('Sin turno de la leyenda') }}</span></span>
          </button>
          @for (k of statuses; track k) {
            <button type="button" role="radio" class="opt" [attr.aria-checked]="isPick({ kind: k })" (click)="choose({ kind: k })">
              <span class="sw" [style.background]="status(k).bg" [style.color]="status(k).fg"></span>{{ status(k).label }}
            </button>
          }
          <button type="button" role="radio" class="opt col-span-2" [attr.aria-checked]="isPick({ kind: 'clear' })" (click)="choose({ kind: 'clear' })">
            <span class="sw sw-clear"><app-icon name="undo" [size]="12" /></span>
            <span class="min-w-0"><span class="block truncate">{{ tr('Su horario de siempre') }}</span><span class="block text-[11px] font-normal text-text-secondary">{{ tr('Quita lo armado: vale su rotación u horario semanal') }}</span></span>
          </button>
        </div>
      </fieldset>

      @if (pick().kind === 'shift') {
        <div class="grid grid-cols-2 gap-3">
          <app-form-field [label]="tr('Entra')" for="de-start" [required]="true" [error]="timeError()">
            <input id="de-start" type="time" class="field-native" [value]="start()" (input)="start.set($any($event.target).value)" />
          </app-form-field>
          <app-form-field [label]="tr('Sale')" for="de-end" [required]="true">
            <input id="de-end" type="time" class="field-native" [value]="end()" (input)="end.set($any($event.target).value)" />
          </app-form-field>
        </div>
        @if (halves().length) {
          <div class="-mt-1 flex flex-wrap items-center gap-1.5 text-[12px] text-text-secondary">
            <span>{{ tr('Atajos:') }}</span>
            @for (h of halves(); track h.label) {
              <button type="button" class="chip" (click)="start.set(h.start); end.set(h.end)">{{ h.label }}</button>
            }
          </div>
        }
        <p class="-mt-1 text-[12.5px] text-text-secondary">{{ length() }}</p>
      }

      @if (pick().kind !== 'clear') {
        <app-form-field [label]="tr('Nota')" for="de-note" [optional]="true" [hint]="tr('Se ve en la celda: «Repone 3 horas», «Breogán»…')">
          <input id="de-note" class="field-native" maxlength="120" [value]="note()" (input)="note.set($any($event.target).value)" />
        </app-form-field>
      }
    </app-form-sheet>
  `,
  styles: `
    .opt { display: flex; min-height: 46px; align-items: center; gap: 9px; padding: 6px 10px 6px 6px; border-radius: 9px; border: 1.5px solid var(--color-border-field); background: var(--color-surface); font-size: 13px; font-weight: 700; color: var(--color-primary); text-align: left; }
    .opt:hover { border-color: var(--color-secondary); }
    .opt[aria-checked='true'] { border-color: var(--color-primary); box-shadow: 0 0 0 1px var(--color-primary); background: color-mix(in srgb, var(--color-primary) 4%, var(--color-surface)); }
    .opt:focus-visible, .chip:focus-visible { outline: 2px solid var(--color-secondary); outline-offset: 2px; }
    .sw { display: inline-flex; flex-shrink: 0; align-items: center; justify-content: center; min-width: 30px; height: 28px; padding: 0 5px; border-radius: 7px; font-size: 11px; font-weight: 800; }
    .sw-clear { background: var(--color-surface-soft); color: var(--color-text-secondary); }
    .chip { height: 28px; padding: 0 10px; border-radius: 999px; border: 1px solid var(--color-border-field); background: var(--color-surface); color: var(--color-primary); font-weight: 600; }
    .chip:hover { border-color: var(--color-secondary); }
  `,
})
export class DayEditorComponent {
  protected readonly tr = tr;
  protected readonly store = inject(PlanStore);
  readonly person = input.required<RosterPerson>();
  readonly day = input.required<RosterDay>();
  readonly closed = output<void>();

  protected readonly statuses = ['rest', 'leave', 'holiday'] as const;
  protected readonly legend = computed(() => this.store.shifts().filter((s) => s.is_active));
  protected readonly pick = signal<Pick>({ kind: 'clear' });
  protected readonly start = signal('07:30');
  protected readonly end = signal('16:30');
  protected readonly note = signal('');
  protected readonly saving = signal(false);

  protected readonly dateLabel = computed(() => {
    const d = new Date(`${this.day().date}T12:00:00`);
    return tr('{0} {1} de {2}', WD[d.getDay()], d.getDate(), MONTHS[d.getMonth()]).replace(/^./, (c) => c.toUpperCase());
  });
  private readonly template = computed(() => {
    const p = this.pick();
    return p.kind === 'shift' && p.templateId ? (this.store.shifts().find((s) => s.id === p.templateId) ?? null) : null;
  });
  /**
   * Media jornada de mañana o de tarde: cuatro horas desde la entrada del día
   * completo, como en la hoja del cliente (7:30–11:30 y 11:30–16:30). Si el
   * turno elegido es corto (la media jornada), se parte el turno de día más
   * largo de la leyenda.
   */
  protected readonly halves = computed(() => {
    const t = this.template();
    if (!t || t.crosses_midnight) return [];
    const full = t.hours >= 6 ? t : [...this.legend()].filter((s) => !s.crosses_midnight && s.hours >= 6).sort((a, b) => b.hours - a.hours)[0];
    if (!full) return [];
    const cut = minutes(full.starts_at) + 240;
    const hm = `${String(Math.floor(cut / 60)).padStart(2, '0')}:${String(cut % 60).padStart(2, '0')}`;
    return [
      { label: tr('Mañana {0}–{1}', full.starts_at, hm), start: full.starts_at, end: hm },
      { label: tr('Tarde {0}–{1}', hm, full.ends_at), start: hm, end: full.ends_at },
    ];
  });
  protected readonly length = computed(() => {
    if (!this.start() || !this.end()) return '';
    let m = minutes(this.end()) - minutes(this.start());
    if (m <= 0) m += 24 * 60;
    const span = `${Math.floor(m / 60)} h${m % 60 ? tr(' {0} min', m % 60) : ''}`;
    return this.end() <= this.start() ? tr('{0}, termina al día siguiente.', span) : tr('{0} ese día.', span);
  });
  protected readonly timeError = computed(() => (!this.start() || !this.end() ? tr('Indica la entrada y la salida.') : null));

  constructor() {
    effect(() => {
      const d = this.day();
      untracked(() => {
        this.note.set(d.note ?? '');
        this.start.set(d.shift?.starts_at ?? '07:30');
        this.end.set(d.shift?.ends_at ?? '16:30');
        if (d.source !== 'plan') this.pick.set({ kind: 'clear' });
        else if (d.kind === 'shift') this.pick.set({ kind: 'shift', templateId: d.shift?.template_id ?? null });
        else this.pick.set({ kind: d.kind });
      });
    });
  }

  protected tone(c: keyof typeof SHIFT_COLORS) {
    return SHIFT_COLORS[c] ?? SHIFT_COLORS.teal;
  }
  protected status(k: Exclude<DayKind, 'shift'>) {
    return DAY_STATUS[k];
  }
  protected isPick(p: Pick): boolean {
    const cur = this.pick();
    if (cur.kind !== p.kind) return false;
    return cur.kind !== 'shift' || (p.kind === 'shift' && cur.templateId === p.templateId);
  }
  protected choose(p: Pick): void {
    this.pick.set(p);
    if (p.kind === 'shift' && p.templateId) {
      const t = this.store.shifts().find((s) => s.id === p.templateId);
      if (t) {
        this.start.set(t.starts_at);
        this.end.set(t.ends_at);
      }
    }
  }

  protected async save(): Promise<void> {
    const p = this.pick();
    const d = this.day();
    const base = { employee_id: this.person().employee_id, date: d.date };
    const note = this.note().trim();
    let cell: PlanDay;
    if (p.kind === 'shift') {
      if (this.timeError()) return;
      const t = this.template();
      const custom = !t || t.starts_at !== this.start() || t.ends_at !== this.end();
      cell = {
        ...base, kind: 'shift',
        ...(t ? { shift_template_id: t.id } : {}),
        ...(custom ? { starts_at: this.start(), ends_at: this.end() } : {}),
        ...(note ? { note } : {}),
      };
    } else if (p.kind === 'clear') {
      cell = { ...base, kind: 'clear' };
    } else {
      cell = { ...base, kind: p.kind, ...(note ? { note } : {}) };
    }
    this.saving.set(true);
    const ok = await this.store.plan([cell]);
    this.saving.set(false);
    if (ok) this.closed.emit();
  }
}
