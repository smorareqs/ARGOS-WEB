import { ChangeDetectionStrategy, Component, computed, input, model, signal } from '@angular/core';
import { AnswerMap, EvalAnswer, EvalDefinition, EvalItem, meaningOf } from '../../models/evaluation.model';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { tr } from '../../../../core/i18n/i18n';

const EMPTY = { value: null, text: null, note: null };

/**
 * Las preguntas de un formato, para responder (fase07.md §5). La usan el
 * formulario de evaluación y la vista previa del editor. Un punto con
 * descripciones muestra cada valor con lo que significa; sin ellas, la escala
 * va en una fila de números.
 */
@Component({
  selector: 'app-evaluation-fields',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    @let d = definition();
    @for (sec of d.sections; track sec.id) {
      <section class="sec">
        <h3 class="text-[15px] font-bold text-primary">{{ sec.title }}</h3>
        @for (it of sec.items; track it.id) {
          @let a = answers()[it.id];
          @let err = errors()[it.id];
          <div class="item" [id]="anchor(it.id)" [class.is-bad]="!!err" role="group" [attr.aria-label]="it.label">
            <div class="head">
              <div class="min-w-0">
                <p class="text-[13.5px] font-semibold leading-snug text-text-primary">{{ it.label }}@if (!it.required) { <span class="font-normal text-text-muted"> {{ tr('(opcional)') }}</span> }</p>
                @if (it.help) { <p class="mt-0.5 text-[12.5px] leading-snug text-text-body">{{ it.help }}</p> }
              </div>
              @if (it.type === 'rating' && !it.rubric.length) {
                <div class="nums" role="radiogroup" [attr.aria-label]="it.label">
                  @for (l of ascending(); track $index) {
                    <button type="button" role="radio" class="num tabular" [class.is-on]="a?.value === l.points" [attr.aria-checked]="a?.value === l.points" [attr.aria-label]="l.points + (l.label ? ': ' + l.label : '')" (click)="pick(it, l.points)">{{ l.points }}</button>
                  }
                </div>
              }
            </div>

            @switch (it.type) {
              @case ('rating') {
                @if (it.rubric.length) {
                  <div class="rub" role="radiogroup" [attr.aria-label]="it.label">
                    @for (l of d.scale; track $index; let i = $index) {
                      <button type="button" role="radio" class="opt" [class.is-on]="a?.value === l.points" [attr.aria-checked]="a?.value === l.points" (click)="pick(it, l.points)">
                        <span class="pt tabular">{{ l.points }}</span>
                        <span class="min-w-0"><b class="text-primary">{{ l.label }}</b>@if (it.rubric[i]) { <span class="block leading-snug">{{ it.rubric[i] }}</span> }</span>
                      </button>
                    }
                  </div>
                } @else if (hint(it, a); as h) {
                  <p class="reveal-soft mt-1.5 text-[12px] text-text-secondary sm:text-right">{{ h }}</p>
                }
              }
              @case ('choice') {
                <div class="mt-2 flex flex-wrap gap-2" role="radiogroup" [attr.aria-label]="it.label">
                  @for (o of it.options; track $index; let i = $index) {
                    <button type="button" role="radio" class="chip" [class.is-on]="a?.value === i" [attr.aria-checked]="a?.value === i" (click)="pick(it, i)">{{ o }}</button>
                  }
                </div>
              }
              @case ('number') {
                @if (steps(it); as list) {
                  <div class="nums mt-2" role="radiogroup" [attr.aria-label]="it.label">
                    @for (n of list; track n) {
                      <button type="button" role="radio" class="num tabular" [class.is-on]="a?.value === n" [attr.aria-checked]="a?.value === n" (click)="pick(it, n)">{{ n }}</button>
                    }
                  </div>
                } @else {
                  <input type="number" class="field-native tabular mt-2 !w-28" [min]="it.min" [max]="it.max" [value]="a?.value ?? ''" [attr.aria-label]="it.label" (input)="typed(it, $any($event.target).value)" />
                }
              }
              @case ('text') {
                <textarea rows="2" class="field-native mt-2" maxlength="4000" [value]="a?.text ?? ''" [attr.aria-label]="it.label" (input)="set(it, { text: $any($event.target).value })"></textarea>
              }
            }

            @if (it.allow_note) {
              @if (a?.note || notes().has(it.id)) {
                <input class="field-native mt-2" maxlength="1000" [placeholder]="tr('Observación')" [value]="a?.note ?? ''" [attr.aria-label]="tr('Observación de {0}', it.label)" (input)="set(it, { note: $any($event.target).value })" />
              } @else {
                <button type="button" class="note" (click)="openNote(it.id)"><app-icon name="plus" [size]="13" /> {{ tr('Observación') }}</button>
              }
            }
            @if (err) { <p class="mt-1.5 text-[12px] text-danger" role="alert">{{ err }}</p> }
          </div>
        }
      </section>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 26px; }
    .item { position: relative; padding: 13px 0; border-bottom: 1px solid var(--color-divider); scroll-margin-top: 16px; }
    .item:last-child { border-bottom: 0; padding-bottom: 0; }
    .item.is-bad::before { content: ''; position: absolute; inset: 13px auto 13px -13px; width: 3px; border-radius: 3px; background: var(--color-danger); }
    .head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 20px; }
    .head > :first-child { flex: 1 1 240px; }
    .nums { display: flex; flex-wrap: wrap; gap: 6px; }
    .num, .chip, .opt { border: 1px solid var(--color-border-field); background: var(--color-surface); color: var(--color-text-body); transition: background-color var(--dur-fast), border-color var(--dur-fast), color var(--dur-fast); }
    .num { width: 40px; height: 40px; border-radius: var(--radius-field); font-size: 14px; font-weight: 700; }
    .chip { min-height: 38px; padding: 6px 13px; border-radius: var(--radius-field); font-size: 13px; font-weight: 600; text-align: left; }
    .rub { margin-top: 9px; display: grid; }
    .opt { display: flex; gap: 12px; padding: 9px 13px; font-size: 12.5px; text-align: left; margin-top: -1px; }
    .opt:first-child { border-radius: var(--radius-field) var(--radius-field) 0 0; }
    .opt:last-child { border-radius: 0 0 var(--radius-field) var(--radius-field); }
    .pt { width: 18px; flex-shrink: 0; font-size: 16px; font-weight: 700; line-height: 1.2; color: var(--color-text-muted); }
    .num:hover, .chip:hover, .opt:hover { border-color: var(--color-teal-muted); color: var(--color-primary); z-index: 1; }
    .num.is-on, .chip.is-on { background: var(--color-primary); border-color: var(--color-primary); color: var(--color-on-primary); }
    .opt.is-on { position: relative; z-index: 1; background: var(--color-teal-washed); border-color: var(--color-primary); color: var(--color-text-primary); }
    .opt.is-on .pt { color: var(--color-primary); }
    button:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; z-index: 2; }
    .note { display: inline-flex; align-items: center; gap: 4px; margin-top: 8px; font-size: 12px; font-weight: 700; color: var(--color-teal-muted); }
    .note:hover { color: var(--color-primary); }
    @media (max-width: 639px) { .num { width: 44px; height: 44px; } }
  `,
})
export class EvaluationFieldsComponent {
  protected readonly tr = tr;
  readonly definition = input.required<EvalDefinition>();
  readonly answers = model<AnswerMap>({});
  /** Mensaje por id de punto. */
  readonly errors = input<Readonly<Record<string, string>>>({});
  /** Prefijo de los id, para poder llevar el foco a un punto. */
  readonly prefix = input('ev');

  /** De menor a mayor, como se lee una fila de números. */
  protected readonly ascending = computed(() => [...this.definition().scale].sort((a, b) => a.points - b.points));
  protected readonly notes = signal<ReadonlySet<string>>(new Set());

  protected anchor(id: string): string {
    return `${this.prefix()}-${id}`;
  }
  /** Volver a tocar el valor elegido lo quita si el punto es opcional. */
  protected pick(it: EvalItem, v: number): void {
    const same = this.answers()[it.id]?.value === v;
    this.set(it, { value: same && !it.required ? null : v });
  }
  protected typed(it: EvalItem, raw: string): void {
    const v = raw === '' ? null : Math.round(Number(raw));
    this.set(it, { value: v !== null && Number.isFinite(v) ? v : null });
  }
  protected set(it: EvalItem, patch: Partial<EvalAnswer>): void {
    const cur = this.answers()[it.id] ?? { item_id: it.id, ...EMPTY };
    this.answers.set({ ...this.answers(), [it.id]: { ...cur, ...patch } });
  }
  protected openNote(id: string): void {
    this.notes.set(new Set([...this.notes(), id]));
  }
  protected hint(it: EvalItem, a: EvalAnswer | undefined): string {
    if (a?.value === null || a?.value === undefined) return '';
    const label = this.definition().scale.find((l) => l.points === a.value)?.label ?? '';
    return [label, meaningOf(this.definition(), it, a.value)].filter(Boolean).join(': ');
  }
  /** Notas cortas van como botones; un rango largo, como campo numérico. */
  protected steps(it: EvalItem): number[] | null {
    const min = it.min ?? 0;
    const max = it.max ?? 10;
    return max - min > 10 ? null : Array.from({ length: max - min + 1 }, (_, i) => min + i);
  }
}
