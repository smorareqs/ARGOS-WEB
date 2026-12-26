import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { PlanStore } from '../../store/plan.store';
import { SHIFT_COLORS, ShiftColor, ShiftTemplate } from '../../models/plan.model';
import { CheckboxComponent } from '../../../../shared/atoms/checkbox/checkbox.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { FormSheetComponent } from '../../../../shared/molecules/form-sheet/form-sheet.component';
import { minutes } from '../../../../shared/utils/time';
import { tr } from '../../../../core/i18n/i18n';

const COLORS = Object.keys(SHIFT_COLORS) as ShiftColor[];

/**
 * Alta o edición de un turno de la empresa (Mañana, Tarde, Noche, 24 h). La
 * sigla es lo que se lee en cada celda del cuadro, así que va corta.
 */
@Component({
  selector: 'app-shift-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CheckboxComponent, FormFieldComponent, FormSheetComponent],
  template: `
    <app-form-sheet [eyebrow]="tr('Turnos')" [title]="shift() ? shift()!.name : tr('Nuevo turno')" [subtitle]="subtitle()" spot="roles"
      [submitLabel]="shift() ? tr('Guardar cambios') : tr('Crear turno')" [saving]="store.busy() === 'shift'" [error]="generalError()" (submitted)="save()" (cancel)="closed.emit()">
      <div class="grid grid-cols-[1fr_96px] gap-3">
        <app-form-field [label]="tr('Nombre')" for="sf-name" [required]="true" [error]="fieldError('body.name')">
          <input id="sf-name" class="field-native" maxlength="40" [placeholder]="tr('Mañana##turno')" [value]="name()" (input)="name.set($any($event.target).value)" />
        </app-form-field>
        <app-form-field [label]="tr('Sigla')" for="sf-code" [required]="true" [error]="fieldError('body.code')">
          <input id="sf-code" class="field-native uppercase" maxlength="3" placeholder="M" [value]="code()" (input)="code.set($any($event.target).value.toUpperCase())" />
        </app-form-field>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <app-form-field [label]="tr('Entra')" for="sf-start" [required]="true" [error]="fieldError('body.starts_at')">
          <input id="sf-start" type="time" class="field-native" [value]="start()" (input)="start.set($any($event.target).value)" />
        </app-form-field>
        <app-form-field [label]="tr('Sale')" for="sf-end" [required]="true" [error]="fieldError('body.ends_at')">
          <input id="sf-end" type="time" class="field-native" [value]="end()" (input)="end.set($any($event.target).value)" />
        </app-form-field>
      </div>
      <p class="-mt-1 text-[12.5px] text-text-secondary">{{ length() }}</p>

      <fieldset>
        <legend class="mb-2 text-[12.5px] font-bold text-primary">{{ tr('Color en el cuadro') }}</legend>
        <div class="flex flex-wrap gap-2" role="radiogroup" [attr.aria-label]="tr('Color del turno')">
          @for (c of colors; track c) {
            <button type="button" role="radio" class="sw" [attr.aria-checked]="color() === c" [style.background]="tone[c].bg" [style.color]="tone[c].fg" (click)="color.set(c)">
              {{ code() || 'M' }}<span class="sr-only"> {{ tone[c].label }}</span>
            </button>
          }
        </div>
      </fieldset>

      @if (shift()) {
        <label class="flex items-start gap-2.5 text-[13px] text-text-body">
          <app-checkbox [(checked)]="active" />
          <span><b class="text-primary">{{ tr('Disponible') }}</b><br />{{ tr('Si lo apagas, deja de salir en la nomenclatura y al armar rotaciones. Lo ya armado lo conserva.') }}</span>
        </label>
      }
    </app-form-sheet>
  `,
  styles: `
    .sw { width: 44px; height: 34px; border-radius: 9px; font-size: 12.5px; font-weight: 800; border: 2px solid transparent; }
    .sw[aria-checked='true'] { border-color: var(--color-primary); box-shadow: 0 0 0 2px var(--color-surface); }
    .sw:focus-visible { outline: 2px solid var(--color-secondary); outline-offset: 2px; }
  `,
})
export class ShiftFormComponent {
  protected readonly tr = tr;
  protected readonly store = inject(PlanStore);
  /** null = turno nuevo. */
  readonly shift = input<ShiftTemplate | null>(null);
  readonly closed = output<void>();

  protected readonly colors = COLORS;
  protected readonly tone = SHIFT_COLORS;
  protected readonly name = signal('');
  protected readonly code = signal('');
  protected readonly start = signal('06:00');
  protected readonly end = signal('14:00');
  protected readonly color = signal<ShiftColor>('sun');
  protected readonly active = signal(true);

  protected readonly subtitle = computed(() => {
    const s = this.shift();
    if (!s) return tr('Es un valor de la nomenclatura: se usa al armar el cuadro y las rotaciones.');
    return s.people_count === 1 ? tr('1 persona lo tiene en su rotación.') : tr('{0} personas lo tienen en su rotación.', s.people_count);
  });
  protected readonly length = computed(() => {
    if (!this.start() || !this.end()) return '';
    let m = minutes(this.end()) - minutes(this.start());
    if (m <= 0) m += 24 * 60;
    const h = Math.floor(m / 60);
    const rest = m % 60;
    const span = `${h} h${rest ? tr(' {0} min', rest) : ''}`;
    return this.end() <= this.start() ? tr('{0}, termina al día siguiente.', span) : tr('{0} de turno.', span);
  });
  protected readonly generalError = computed(() => {
    const e = this.store.saveError();
    return e?.rest('name', 'code', 'starts_at', 'ends_at') ?? null;
  });

  constructor() {
    effect(() => {
      const s = this.shift();
      untracked(() => {
        this.store.clearSaveError();
        this.name.set(s?.name ?? '');
        this.code.set(s?.code ?? '');
        this.start.set(s?.starts_at ?? '06:00');
        this.end.set(s?.ends_at ?? '14:00');
        this.color.set(s?.color ?? this.freeColor());
        this.active.set(s?.is_active ?? true);
      });
    });
  }

  protected fieldError(loc: string): string | null {
    return this.store.saveError()?.errors.find((e) => e.location === loc)?.message ?? null;
  }

  protected async save(): Promise<void> {
    if (!this.name().trim() || !this.code().trim() || !this.start() || !this.end()) return;
    const draft = { name: this.name().trim(), code: this.code().trim(), starts_at: this.start(), ends_at: this.end(), color: this.color(), ...(this.shift() ? { is_active: this.active() } : {}) };
    if (await this.store.saveShift(this.shift()?.id ?? null, draft)) this.closed.emit();
  }

  /** Para un turno nuevo, el primer color que la empresa aún no usa. */
  private freeColor(): ShiftColor {
    const used = new Set(this.store.shifts().map((s) => s.color));
    return COLORS.find((c) => !used.has(c)) ?? 'sun';
  }
}
