import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { PlanStore } from '../../store/plan.store';
import { AREA_LABEL, RotationOwner, SHIFT_COLORS, ShiftTemplate } from '../../models/plan.model';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { SelectComponent } from '../../../../shared/atoms/select/select.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { FormSheetComponent } from '../../../../shared/molecules/form-sheet/form-sheet.component';
import { addDays, dayKey, toDayKey } from '../../../../shared/utils/time';
import { DAY_LETTERS, tr } from '../../../../core/i18n/i18n';

interface Preset {
  readonly label: string;
  readonly codes: readonly (string | null)[];
}

/** Ciclos frecuentes; solo se ofrecen si la empresa tiene esos turnos. */
const PRESETS: readonly Preset[] = [
  { label: tr('5 × 2 de mañana'), codes: ['M', 'M', 'M', 'M', 'M', null, null] },
  { label: tr('2 mañanas · 2 tardes · 2 libres'), codes: ['M', 'M', 'T', 'T', null, null] },
  { label: tr('4 noches · 4 libres'), codes: ['N', 'N', 'N', 'N', null, null, null, null] },
  { label: '24 × 48', codes: ['24', null, null] },
];

/**
 * Editor de la rotación de un colaborador (drawer de la pestaña Turnos): un
 * ciclo de días que se repite desde una fecha, con atajos de ciclos comunes y
 * la vista previa de las próximas dos semanas.
 */
@Component({
  selector: 'app-rotation-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonComponent, IconComponent, SelectComponent, FormFieldComponent, FormSheetComponent],
  template: `
    @let p = owner();
    <app-form-sheet [eyebrow]="tr('Rotación de turnos')" [title]="p.full_name" [subtitle]="p.position + ' · ' + area()" spot="roles" [submitLabel]="tr('Guardar rotación')" [saving]="store.busy() === 'rotation'" [error]="error()" (submitted)="save()" (cancel)="closed.emit()">
      <p class="text-[13px] leading-relaxed text-text-body">{{ tr('Arma el ciclo una vez y se repite solo. Mientras tenga rotación, su horario semanal no cuenta.') }}</p>

      @if (presets().length) {
        <div class="flex flex-wrap gap-2">
          @for (pr of presets(); track pr.label) {
            <button type="button" class="preset" (click)="apply(pr)">{{ pr.label }}</button>
          }
        </div>
      }

      <app-form-field [label]="tr('Día 1 del ciclo')" for="rot-start" [required]="true">
        <input id="rot-start" type="date" class="field-native" [value]="start()" (input)="start.set($any($event.target).value)" />
      </app-form-field>

      <div>
        <div class="mb-2 flex items-center justify-between">
          <span class="text-[12.5px] font-bold text-primary">{{ tr('Ciclo de {0} {1}', slots().length, slots().length === 1 ? tr('día') : tr('días')) }}</span>
          <div class="flex gap-1">
            <app-button variant="ghost" size="sm" [disabled]="slots().length <= 1" (pressed)="resize(-1)" [ariaLabel]="tr('Quitar un día')"><app-icon name="minus" [size]="15" /></app-button>
            <app-button variant="ghost" size="sm" [disabled]="slots().length >= 56" (pressed)="resize(1)" [ariaLabel]="tr('Agregar un día')"><app-icon name="plus" [size]="15" /></app-button>
          </div>
        </div>
        <ol class="grid grid-cols-2 gap-2 sm:grid-cols-3">
          @for (s of slots(); track $index; let i = $index) {
            <li class="slot" [style.--c]="color(s)">
              <span class="n">{{ tr('Día {0}', i + 1) }}</span>
              <app-select [compact]="true" [options]="options()" [value]="s ?? ''" (changed)="set(i, $event)" [ariaLabel]="tr('Turno del día {0}', (i + 1))" />
            </li>
          }
        </ol>
      </div>

      <div>
        <span class="text-[12.5px] font-bold text-primary">{{ tr('Así queda') }}</span>
        <div class="mt-2 grid grid-cols-7 gap-1.5">
          @for (d of preview(); track d.key) {
            <div class="pv" [class.is-today]="d.key === today">
              <span class="wd">{{ d.wd }} {{ d.day }}</span>
              <span class="cell" [style.background]="d.bg" [style.color]="d.fg">{{ d.code || '·' }}</span>
            </div>
          }
        </div>
      </div>

      @if (p.rotation) {
        <app-button variant="ghost" size="sm" [disabled]="store.busy() === 'rotation'" (pressed)="clear()"><app-icon name="undo" [size]="15" /> {{ tr('Volver a su horario semanal') }}</app-button>
      }
    </app-form-sheet>
  `,
  styles: `
    .preset { padding: 6px 12px; border-radius: 999px; font-size: 12px; font-weight: 600; color: var(--color-primary); background: var(--color-surface); border: 1px solid var(--color-border-field); }
    .preset:hover { border-color: var(--color-secondary); }
    .slot { padding: 8px; border-radius: 10px; background: var(--color-surface); border: 1px solid var(--color-border-card); border-left: 4px solid var(--c); }
    .slot .n { display: block; margin-bottom: 4px; font-size: 10.5px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase; color: var(--color-text-secondary); }
    .pv { display: flex; flex-direction: column; align-items: center; gap: 3px; }
    .pv .wd { font-size: 10px; color: var(--color-text-secondary); white-space: nowrap; }
    .pv.is-today .wd { color: var(--color-action); font-weight: 700; }
    .pv .cell { display: flex; align-items: center; justify-content: center; width: 100%; height: 28px; border-radius: 8px; font-size: 11.5px; font-weight: 700; }
  `,
})
export class RotationEditorComponent {
  protected readonly tr = tr;
  protected readonly store = inject(PlanStore);
  readonly owner = input.required<RotationOwner>();
  readonly shifts = input.required<readonly ShiftTemplate[]>();
  readonly closed = output<void>();

  protected readonly today = dayKey();
  protected readonly start = signal(dayKey());
  protected readonly slots = signal<(string | null)[]>([]);
  protected readonly area = computed(() => AREA_LABEL[this.owner().area]);
  protected readonly error = computed(() => {
    const e = this.store.saveError();
    return e ? (e.errors[0]?.message ?? e.detail) : null;
  });
  private readonly byId = computed(() => new Map(this.shifts().map((s) => [s.id, s])));
  protected readonly options = computed(() => [
    { value: '', label: tr('Descanso') },
    ...this.shifts()
      .filter((s) => s.is_active || this.slots().includes(s.id))
      .map((s) => ({ value: s.id, label: `${s.code} · ${s.name}` })),
  ]);
  protected readonly presets = computed(() => {
    const codes = new Set(this.shifts().filter((s) => s.is_active).map((s) => s.code));
    return PRESETS.filter((p) => p.codes.every((c) => c === null || codes.has(c)));
  });
  protected readonly preview = computed(() => {
    const n = this.slots().length;
    const start = new Date(`${this.start() || this.today}T12:00:00`);
    const from = new Date(`${this.today}T12:00:00`);
    const out = [];
    for (let i = 0; i < 14; i++) {
      const d = addDays(from, i);
      const k = n ? Math.round((d.getTime() - start.getTime()) / 864e5) : 0;
      const id = n ? this.slots()[((k % n) + n) % n] : null;
      const s = id ? this.byId().get(id) : undefined;
      const c = s ? SHIFT_COLORS[s.color] : null;
      out.push({ key: toDayKey(d), day: d.getDate(), wd: DAY_LETTERS[d.getDay()], code: s?.code ?? '', bg: c?.bg ?? 'var(--color-surface-soft)', fg: c?.fg ?? 'var(--color-text-muted)' });
    }
    return out;
  });

  constructor() {
    effect(() => {
      const p = this.owner();
      untracked(() => {
        this.store.clearSaveError();
        this.start.set(p.rotation?.starts_on ?? this.today);
        this.slots.set(p.rotation ? [...p.rotation.slots] : [null, null, null, null, null, null, null]);
      });
    });
  }

  protected color(id: string | null): string {
    const s = id ? this.byId().get(id) : undefined;
    return s ? SHIFT_COLORS[s.color].fg : 'var(--color-border-field)';
  }
  protected set(i: number, value: string): void {
    this.slots.update((list) => list.map((x, j) => (j === i ? value || null : x)));
  }
  protected resize(delta: number): void {
    this.slots.update((list) => (delta > 0 ? [...list, null] : list.slice(0, -1)));
  }
  protected apply(p: Preset): void {
    const byCode = new Map(this.shifts().map((s) => [s.code, s.id]));
    this.slots.set(p.codes.map((c) => (c ? (byCode.get(c) ?? null) : null)));
  }
  protected async save(): Promise<void> {
    if (await this.store.saveRotation(this.owner().id, this.start(), this.slots())) this.closed.emit();
  }
  protected async clear(): Promise<void> {
    if (await this.store.saveRotation(this.owner().id, this.start(), null)) this.closed.emit();
  }
}
