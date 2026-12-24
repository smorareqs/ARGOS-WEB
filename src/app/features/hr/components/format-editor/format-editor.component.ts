import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { EvaluationsStore } from '../../store/evaluations.store';
import { AnswerMap, EvalDefinition, EvalItem, EvalItemType, EvalTemplate, EvalTemplateDraft, EvalTone, TONE_COLOR, bandFloor, gradeOf, maxScore } from '../../models/evaluation.model';
import { EvaluationFieldsComponent } from '../evaluation-fields/evaluation-fields.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { CheckboxComponent } from '../../../../shared/atoms/checkbox/checkbox.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { InputComponent } from '../../../../shared/atoms/input/input.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { tr } from '../../../../core/i18n/i18n';

interface EditLevel { readonly key: number; points: number; label: string; description: string }
interface EditItem {
  readonly key: number;
  readonly id: string;
  type: EvalItemType;
  label: string;
  help: string;
  required: boolean;
  note: boolean;
  /** Descripción de cada valor, en el orden de la escala. */
  rubric: string[];
  /** Opciones, una por línea. */
  options: string;
  min: number;
  max: number;
}
interface EditSection { readonly key: number; readonly id: string; title: string; items: EditItem[] }
interface EditBand { readonly key: number; min: number; label: string; detail: string; tone: EvalTone }

const TYPES: readonly { value: EvalItemType; label: string }[] = [
  { value: 'rating', label: tr('Calificación') },
  { value: 'choice', label: tr('Opciones') },
  { value: 'number', label: tr('Nota##puntaje') },
  { value: 'text', label: tr('Comentario') },
];
const TONES: readonly EvalTone[] = ['success', 'warning', 'danger'];
const TONE_NAME: Record<EvalTone, string> = { success: tr('Bien'), warning: tr('Atención'), danger: tr('Mal') };

let seq = 0;

/**
 * Editor de un formato de evaluación (fase07.md §4.8): la escala, las
 * secciones con sus puntos y los niveles del resultado; a la derecha, el
 * formulario tal como lo verá quien evalúa, que se puede probar con su puntaje.
 * Editar un formato no cambia las evaluaciones ya hechas.
 */
@Component({
  selector: 'app-format-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EvaluationFieldsComponent, ButtonComponent, CheckboxComponent, IconComponent, InputComponent, FormFieldComponent],
  template: `
    <form novalidate class="flex min-h-full flex-col" (submit)="submit($event)">
      <header class="px-6 pr-16 pt-7">
        <h2 class="font-display text-[26px] font-semibold leading-tight tracking-display text-primary">{{ initial() ? tr('Editar formato') : tr('Nuevo formato') }}</h2>
        @if (initial()?.evaluations_count) { <p class="mt-1 text-[13px] text-text-body">{{ tr('Las evaluaciones ya hechas conservan el formato que tenían.') }}</p> }
      </header>

      <div class="grid flex-1 gap-8 px-6 py-6 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div class="min-w-0 space-y-8">
          <div class="grid gap-4">
            <app-form-field [label]="tr('Nombre')" for="fe-name" [required]="true" [error]="nameError()">
              <app-input inputId="fe-name" [compact]="true" [placeholder]="tr('Calidad de limpieza')" [maxlength]="128" [invalid]="!!nameError()" [(value)]="name" />
            </app-form-field>
            <app-form-field [label]="tr('Descripción')" for="fe-desc" [optional]="true"><app-input inputId="fe-desc" [compact]="true" [maxlength]="500" [(value)]="description" /></app-form-field>
            <app-form-field [label]="tr('Instrucciones para quien evalúa')" for="fe-ins" [optional]="true">
              <textarea id="fe-ins" rows="2" class="field-native" maxlength="1000" [value]="instructions()" (input)="instructions.set($any($event.target).value)"></textarea>
            </app-form-field>
            <app-checkbox [(checked)]="share">{{ tr('La persona evaluada la ve en la app y da su acuse') }}</app-checkbox>
            <app-checkbox [(checked)]="asksUnit">{{ tr('Preguntar qué unidad se revisó') }}</app-checkbox>
          </div>

          <section>
            <h3 class="h">{{ tr('Escala') }}</h3>
            <p class="p">{{ tr('Lo que vale cada calificación. Es la misma para todo el formato.') }}</p>
            <div class="mt-3 space-y-2">
              @for (l of levels(); track l.key; let i = $index) {
                <div class="lv">
                  <input type="number" min="0" max="100" class="field-native tabular" [value]="l.points" [attr.aria-label]="tr('Puntos del valor {0}', (i + 1))" (input)="editLevel(i, { points: +$any($event.target).value })" />
                  <input class="field-native" maxlength="40" [placeholder]="tr('Nombre')" [value]="l.label" [attr.aria-label]="tr('Nombre del valor {0}', l.points)" (input)="editLevel(i, { label: $any($event.target).value })" />
                  <input class="field-native wide" maxlength="200" [placeholder]="tr('Qué significa (opcional)')" [value]="l.description" [attr.aria-label]="tr('Qué significa {0}', l.points)" (input)="editLevel(i, { description: $any($event.target).value })" />
                  <app-button variant="icon" size="sm" [ariaLabel]="tr('Quitar valor')" [disabled]="levels().length <= 2" (pressed)="removeLevel(i)"><app-icon name="x" [size]="14" /></app-button>
                </div>
              }
            </div>
            @if (levels().length < 10) { <button type="button" class="add" (click)="addLevel()"><app-icon name="plus" [size]="14" /> {{ tr('Agregar valor') }}</button> }
          </section>

          <section>
            <h3 class="h">{{ tr('Preguntas') }}</h3>
            <p class="p">{{ tr('Las calificaciones suman al puntaje. Opciones, notas y comentarios solo quedan anotados.') }}</p>
            <div class="mt-3 space-y-4">
              @for (sec of sections(); track sec.key; let s = $index; let firstS = $first; let lastS = $last) {
                <div class="rounded-tile border border-border-card bg-surface">
                  <div class="flex items-center gap-1 border-b border-divider px-2.5 py-2">
                    <input class="plain min-w-0 flex-1 text-[14px] font-bold" maxlength="80" [placeholder]="tr('Nombre de la sección')" [value]="sec.title" [attr.aria-label]="tr('Sección {0}', (s + 1))" (input)="edit(l => l[s].title = $any($event.target).value)" />
                    <app-button variant="icon" size="sm" [ariaLabel]="tr('Subir sección')" [disabled]="firstS" (pressed)="edit(l => move(l, s, -1))"><app-icon name="chevron-up" [size]="15" /></app-button>
                    <app-button variant="icon" size="sm" [ariaLabel]="tr('Bajar sección')" [disabled]="lastS" (pressed)="edit(l => move(l, s, 1))"><app-icon name="chevron-down" [size]="15" /></app-button>
                    <app-button variant="icon" size="sm" [ariaLabel]="tr('Quitar sección')" [disabled]="sections().length === 1" (pressed)="edit(l => l.splice(s, 1))"><app-icon name="trash" [size]="15" /></app-button>
                  </div>
                  @for (it of sec.items; track it.key; let i = $index; let firstI = $first; let lastI = $last) {
                    <div class="border-b border-divider px-2.5 py-2">
                      <div class="flex flex-wrap items-center gap-1">
                        <input class="plain min-w-[170px] flex-1" maxlength="160" [placeholder]="tr('Qué se evalúa')" [value]="it.label" [class.is-bad]="tried() && !it.label.trim()" [attr.aria-label]="tr('Pregunta {0} de {1}', (i + 1), (sec.title || tr('la sección')))" (input)="edit(l => l[s].items[i].label = $any($event.target).value)" />
                        <select class="kind" [value]="it.type" [attr.aria-label]="tr('Tipo de {0}', (it.label || tr('la pregunta')))" (change)="edit(l => l[s].items[i].type = $any($event.target).value)">
                          @for (t of types; track t.value) { <option [value]="t.value" [selected]="t.value === it.type">{{ t.label }}</option> }
                        </select>
                        <app-button variant="icon" size="sm" [ariaLabel]="tr('Subir pregunta')" [disabled]="firstI" (pressed)="edit(l => move(l[s].items, i, -1))"><app-icon name="chevron-up" [size]="14" /></app-button>
                        <app-button variant="icon" size="sm" [ariaLabel]="tr('Bajar pregunta')" [disabled]="lastI" (pressed)="edit(l => move(l[s].items, i, 1))"><app-icon name="chevron-down" [size]="14" /></app-button>
                        <app-button variant="icon" size="sm" [ariaLabel]="tr('Quitar pregunta')" (pressed)="edit(l => l[s].items.splice(i, 1))"><app-icon name="x" [size]="14" /></app-button>
                      </div>
                      <button type="button" class="more" [attr.aria-expanded]="opened() === it.key" (click)="opened.set(opened() === it.key ? null : it.key)">
                        <app-icon [name]="opened() === it.key ? 'chevron-up' : 'chevron-down'" [size]="13" /> {{ summary(it) }}
                      </button>
                      @if (opened() === it.key) {
                        <div class="reveal-soft mt-2 space-y-3 px-1.5 pb-2">
                          <input class="field-native" maxlength="500" [placeholder]="tr('Ayuda: qué revisar (opcional)')" [attr.aria-label]="tr('Ayuda')" [value]="it.help" (input)="edit(l => l[s].items[i].help = $any($event.target).value)" />
                          @switch (it.type) {
                            @case ('rating') {
                              <div class="space-y-1.5">
                                <p class="text-[12px] text-text-secondary">{{ tr('Qué significa cada valor en esta pregunta (opcional).') }}</p>
                                @for (lv of levels(); track lv.key; let r = $index) {
                                  <div class="flex items-start gap-2.5"><span class="tabular w-6 pt-2.5 text-right text-[14px] font-bold text-primary">{{ lv.points }}</span>
                                    <textarea rows="1" class="field-native grow-text" maxlength="400" [placeholder]="lv.label" [attr.aria-label]="tr('Qué significa {0}', lv.points)" [value]="it.rubric[r]" (input)="edit(l => l[s].items[i].rubric[r] = $any($event.target).value)"></textarea></div>
                                }
                              </div>
                            }
                            @case ('choice') {
                              <textarea rows="3" class="field-native" [placeholder]="tr('Una opción por línea')" [attr.aria-label]="tr('Opciones, una por línea')" [value]="it.options" (input)="edit(l => l[s].items[i].options = $any($event.target).value)"></textarea>
                            }
                            @case ('number') {
                              <div class="flex items-center gap-2 text-[13px] text-text-body">{{ tr('De') }}
                                <input type="number" min="0" max="99" class="field-native tabular !w-20" [attr.aria-label]="tr('Nota más baja')" [value]="it.min" (input)="edit(l => l[s].items[i].min = +$any($event.target).value)" /> {{ tr('a') }}
                                <input type="number" min="1" max="100" class="field-native tabular !w-20" [attr.aria-label]="tr('Nota más alta')" [value]="it.max" (input)="edit(l => l[s].items[i].max = +$any($event.target).value)" /></div>
                            }
                          }
                          <div class="flex flex-wrap gap-x-5 gap-y-2">
                            <app-checkbox [checked]="it.required" (checkedChange)="edit(l => l[s].items[i].required = $event)">{{ tr('Obligatoria') }}</app-checkbox>
                            @if (it.type !== 'text') { <app-checkbox [checked]="it.note" (checkedChange)="edit(l => l[s].items[i].note = $event)">{{ tr('Permitir una observación') }}</app-checkbox> }
                          </div>
                        </div>
                      }
                    </div>
                  }
                  <button type="button" class="add !mt-0 px-4 py-2.5" (click)="addItem(s)"><app-icon name="plus" [size]="14" /> {{ tr('Agregar pregunta') }}</button>
                </div>
              }
              <app-button variant="tertiary" size="sm" (pressed)="addSection()"><app-icon name="plus" [size]="15" /> {{ tr('Agregar sección') }}</app-button>
            </div>
          </section>

          <section>
            <h3 class="h">{{ tr('Resultado') }}</h3>
            <p class="p">{{ tr('El nivel según el puntaje. Va en porcentaje para que siga sirviendo si agregas o quitas preguntas.') }}</p>
            @if (bands().length) {
              <div class="mt-3 space-y-2">
                @for (b of bands(); track b.key; let i = $index; let last = $last) {
                  <div class="bd">
                    <button type="button" class="tone" [style.background]="color(b.tone)" [title]="toneName(b.tone)" [attr.aria-label]="tr('Color de {0}: {1}. Cambiar', b.label, toneName(b.tone))" (click)="cycleTone(i)"></button>
                    <input class="field-native" maxlength="64" [placeholder]="tr('Nombre')" [value]="b.label" [attr.aria-label]="tr('Nombre del nivel')" (input)="editBand(i, { label: $any($event.target).value })" />
                    <label class="pct"><span>{{ tr('desde') }}</span><input type="number" min="0" max="100" class="field-native tabular" [disabled]="last" [value]="last ? 0 : b.min" [attr.aria-label]="tr('Porcentaje desde el que es {0}', b.label)" (input)="editBand(i, { min: +$any($event.target).value })" /><span>%</span></label>
                    <span class="tabular text-[12px] text-text-secondary">{{ tr('{0} pts', floor(b, last)) }}</span>
                    <app-button variant="icon" size="sm" [ariaLabel]="tr('Quitar nivel')" (pressed)="removeBand(i)"><app-icon name="x" [size]="14" /></app-button>
                    <input class="field-native wide" maxlength="200" [placeholder]="tr('Qué hacer o qué quiere decir (opcional)')" [value]="b.detail" [attr.aria-label]="tr('Detalle del nivel')" (input)="editBand(i, { detail: $any($event.target).value })" />
                  </div>
                }
              </div>
            }
            @if (bands().length < 10) { <button type="button" class="add" (click)="addBand()"><app-icon name="plus" [size]="14" /> {{ bands().length ? tr('Agregar nivel') : tr('Agregar niveles') }}</button> }
          </section>
        </div>

        <aside class="lg:sticky lg:top-[60px] lg:self-start" [attr.aria-label]="tr('Vista previa')">
          <div class="mb-2 flex items-baseline justify-between text-[12.5px]"><b class="text-primary">{{ tr('Pruébalo') }}</b>
            <span class="tabular text-text-body">{{ trial().score }}/{{ total() }}@if (trial().band; as b) { · <b [style.color]="color(b.tone)">{{ b.label }}</b> }</span></div>
          <div class="preview rounded-card border border-border-card bg-surface p-4 shadow-e1">
            <app-evaluation-fields prefix="pv" [definition]="preview()" [(answers)]="tryout" />
          </div>
        </aside>
      </div>

      <footer class="material-glass sticky bottom-0 z-[3] flex flex-wrap items-center justify-end gap-2.5 border-t border-divider px-6 py-4">
        @if (generalError(); as err) { <p class="min-w-[200px] flex-1 text-[13px] font-semibold text-danger" role="alert">{{ err }}</p> }
        <app-button variant="tertiary" (pressed)="cancel.emit()">{{ tr('Cancelar') }}</app-button>
        <app-button variant="primary" type="submit" [loading]="store.busy() === 'template'">{{ initial() ? tr('Guardar cambios') : tr('Crear formato') }}</app-button>
      </footer>
    </form>
  `,
  styles: `
    :host { display: block; min-height: 100%; }
    .h { font-size: 16px; font-weight: 700; color: var(--color-primary); }
    .p { margin-top: 2px; font-size: 12.5px; color: var(--color-text-body); }
    .lv { display: grid; grid-template-columns: 68px 130px minmax(0, 1fr) 32px; gap: 8px; align-items: center; }
    .bd { display: grid; grid-template-columns: 26px minmax(0, 1fr) auto 48px 32px; gap: 8px; align-items: center; }
    .bd .wide { grid-column: 2 / 5; }
    .pct { display: flex; align-items: center; gap: 6px; font-size: 12.5px; color: var(--color-text-body); }
    .pct input { width: 66px; }
    .tone { width: 24px; height: 24px; border-radius: 50%; border: 3px solid var(--color-surface); box-shadow: 0 0 0 1px var(--color-border-field); }
    .plain { background: transparent; padding: 6px; border-radius: 6px; font-size: 13.5px; color: var(--color-primary); }
    .plain.is-bad { box-shadow: inset 0 0 0 1px var(--color-danger); }
    .plain:focus, .kind:focus-visible, .tone:focus-visible { outline: 2px solid var(--color-primary); }
    .kind { height: 32px; padding: 0 6px; border: 1px solid var(--color-border-field); border-radius: 6px; background: var(--color-surface); font-size: 12.5px; color: var(--color-text-body); }
    .more, .add { display: inline-flex; align-items: center; gap: 5px; font-size: 12.5px; font-weight: 600; color: var(--color-teal-muted); }
    .more { padding: 2px 6px; font-size: 12px; font-weight: 500; }
    .add { margin-top: 10px; font-weight: 700; }
    .more:hover, .add:hover { color: var(--color-primary); }
    .grow-text { field-sizing: content; }
    .preview { max-height: calc(100vh - 190px); overflow: auto; }
    @media (max-width: 639px) {
      .lv { grid-template-columns: 62px minmax(0, 1fr) 32px; }
      .lv .wide { grid-column: 1 / 4; order: 4; }
      .bd { grid-template-columns: 26px minmax(0, 1fr) auto 32px; }
      .bd > .tabular { display: none; }
      .bd .wide { grid-column: 2 / 5; }
    }
  `,
})
export class FormatEditorComponent {
  protected readonly tr = tr;
  protected readonly store = inject(EvaluationsStore);
  readonly initial = input<EvalTemplate | null>(null);
  readonly saved = output<void>();
  readonly cancel = output<void>();

  protected readonly types = TYPES;
  protected readonly name = signal('');
  protected readonly description = signal('');
  protected readonly instructions = signal('');
  protected readonly share = signal(false);
  protected readonly asksUnit = signal(false);
  protected readonly levels = signal<EditLevel[]>([]);
  protected readonly sections = signal<EditSection[]>([]);
  protected readonly bands = signal<EditBand[]>([]);
  protected readonly opened = signal<number | null>(null);
  protected readonly tried = signal(false);
  /** Respuestas de la vista previa (no se guardan). */
  protected readonly tryout = signal<AnswerMap>({});

  protected readonly preview = computed<EvalDefinition>(() => {
    const d = this.build();
    return { ...d, sections: d.sections.map((s) => ({ ...s, title: s.title || tr('Sección'), items: s.items.map((i) => ({ ...i, label: i.label || tr('Pregunta sin texto') })) })) };
  });
  protected readonly total = computed(() => maxScore(this.preview()));
  protected readonly trial = computed(() => gradeOf(this.preview(), this.tryout()));

  protected readonly nameError = computed(() => {
    const server = this.store.saveError()?.errors.find((e) => e.location === 'body.name')?.message;
    return server ?? (this.tried() && this.name().trim().length < 2 ? tr('Ponle un nombre (2 letras o más).') : null);
  });
  protected readonly generalError = computed(() => {
    if (this.tried()) {
      const local = this.problem();
      if (local) return local;
    }
    const e = this.store.saveError();
    if (!e || e.errors.some((x) => x.location === 'body.name')) return null;
    const first = e.errors[0];
    if (!first) return e.detail;
    const at = /sections\[(\d+)\](?:\.items\[(\d+)\])?/.exec(first.location);
    const sec = at ? this.sections()[+at[1]] : undefined;
    const where = at?.[2] !== undefined ? sec?.items[+at[2]]?.label : sec?.title;
    return where ? `“${where}”: ${first.message}` : first.message;
  });

  constructor() {
    this.store.saveError.set(null);
    effect(() => {
      const t = this.initial();
      untracked(() => this.fill(t));
    });
  }

  private fill(t: EvalTemplate | null): void {
    const d = t?.definition;
    this.name.set(t?.name ?? '');
    this.description.set(t?.description ?? '');
    this.instructions.set(d?.instructions ?? '');
    this.share.set(d?.share_with_employee ?? true);
    this.asksUnit.set(d?.asks_property ?? false);
    const scale = d?.scale ?? [
      { points: 4, label: tr('Excelente'), description: '' },
      { points: 3, label: tr('Bueno'), description: '' },
      { points: 2, label: tr('Regular'), description: '' },
      { points: 1, label: tr('Deficiente'), description: '' },
    ];
    this.levels.set(scale.map((l) => ({ ...l, key: ++seq })));
    this.sections.set(d ? d.sections.map((s) => ({ key: ++seq, id: s.id, title: s.title, items: s.items.map((it) => toEdit(it, scale.length)) })) : [{ key: ++seq, id: newId(), title: tr('General'), items: [newItem()] }]);
    this.bands.set(d ? d.bands.map((b) => ({ key: ++seq, min: b.min_percent, label: b.label, detail: b.detail, tone: b.tone })) : defaultBands());
  }

  // --- Escala ---

  protected editLevel(i: number, patch: Partial<EditLevel>): void {
    this.levels.update((l) => l.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  }
  protected addLevel(): void {
    const min = Math.min(...this.levels().map((l) => l.points));
    const max = Math.max(...this.levels().map((l) => l.points));
    // Por debajo si cabe (sin llegar a 0); si no, por encima.
    const below = min > 1;
    const level: EditLevel = { key: ++seq, points: below ? min - 1 : max + 1, label: '', description: '' };
    this.levels.update((l) => (below ? [...l, level] : [level, ...l]));
    this.edit((l) => l.forEach((s) => s.items.forEach((it) => (below ? it.rubric.push('') : it.rubric.unshift('')))));
  }
  protected removeLevel(i: number): void {
    this.levels.update((l) => l.filter((_, j) => j !== i));
    this.edit((l) => l.forEach((s) => s.items.forEach((it) => it.rubric.splice(i, 1))));
  }

  // --- Secciones y preguntas (cada cambio crea un arreglo nuevo para que la señal avise) ---

  protected edit(fn: (list: EditSection[]) => unknown): void {
    const copy = this.sections().map((s) => ({ ...s, items: s.items.map((i) => ({ ...i, rubric: [...i.rubric] })) }));
    fn(copy);
    this.sections.set(copy);
  }
  protected move<T>(list: T[], i: number, d: number): void {
    list.splice(i + d, 0, ...list.splice(i, 1));
  }
  protected addItem(s: number): void {
    const item = newItem();
    this.edit((l) => l[s].items.push({ ...item, rubric: this.levels().map(() => '') }));
  }
  protected addSection(): void {
    this.edit((l) => l.push({ key: ++seq, id: newId(), title: '', items: [{ ...newItem(), rubric: this.levels().map(() => '') }] }));
  }
  protected summary(it: EditItem): string {
    const parts: string[] = [];
    if (it.type === 'rating') parts.push(it.rubric.some((r) => r.trim()) ? tr('Con descripción por valor') : tr('Sin descripciones'));
    if (it.type === 'choice') parts.push(tr('{0} opciones', lines(it.options).length));
    if (it.type === 'number') parts.push(tr('De {0} a {1}', it.min, it.max));
    if (it.type === 'text') parts.push(tr('Texto libre'));
    parts.push(it.required ? tr('obligatoria') : tr('opcional'));
    if (it.note && it.type !== 'text') parts.push(tr('con observación'));
    return parts.join(' · ');
  }

  // --- Niveles: el último siempre empieza en 0 % ---

  protected editBand(i: number, patch: Partial<EditBand>): void {
    this.bands.update((l) => l.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  }
  protected cycleTone(i: number): void {
    this.editBand(i, { tone: TONES[(TONES.indexOf(this.bands()[i].tone) + 1) % TONES.length] });
  }
  protected addBand(): void {
    const list = this.bands();
    if (!list.length) return this.bands.set(defaultBands());
    const above = list.length > 1 ? list[list.length - 2].min : 100;
    this.bands.set([...list.slice(0, -1), { key: ++seq, min: Math.round(above / 2), label: '', detail: '', tone: 'warning' }, list[list.length - 1]]);
  }
  protected removeBand(i: number): void {
    this.bands.update((l) => l.filter((_, j) => j !== i));
  }
  protected floor(b: EditBand, last: boolean): number {
    return last ? 0 : bandFloor({ min_percent: b.min, label: '', detail: '', tone: b.tone }, this.total());
  }
  protected color(t: EvalTone): string {
    return TONE_COLOR[t];
  }
  protected toneName(t: EvalTone): string {
    return TONE_NAME[t];
  }

  // --- Guardar ---

  private build(): EvalDefinition {
    const bands = this.bands();
    return {
      instructions: this.instructions().trim(),
      share_with_employee: this.share(),
      asks_property: this.asksUnit(),
      scale: this.levels().map(({ points, label, description }) => ({ points, label: label.trim(), description: description.trim() })),
      sections: this.sections().map((s) => ({ id: s.id, title: s.title.trim(), items: s.items.map(toItem) })),
      bands: bands.map((b, i) => ({ min_percent: i === bands.length - 1 ? 0 : b.min, label: b.label.trim(), detail: b.detail.trim(), tone: b.tone })),
    };
  }

  /** Lo que falta, dicho en palabras (lo demás lo valida la API). */
  private problem(): string | null {
    const list = this.sections();
    if (list.some((s) => !s.title.trim())) return tr('Ponle nombre a cada sección.');
    if (list.some((s) => !s.items.length)) return tr('Hay una sección sin preguntas.');
    if (list.some((s) => s.items.some((i) => !i.label.trim()))) return tr('Hay una pregunta sin texto.');
    if (!list.some((s) => s.items.some((i) => i.type === 'rating'))) return tr('Agrega al menos una calificación: es lo que da el puntaje.');
    if (this.bands().some((b) => !b.label.trim())) return tr('Ponle nombre a cada nivel del resultado.');
    return null;
  }

  protected async submit(e: Event): Promise<void> {
    e.preventDefault();
    this.tried.set(true);
    if (this.name().trim().length < 2) return document.getElementById('fe-name')?.focus();
    if (this.problem()) return;
    const draft: EvalTemplateDraft = { name: this.name().trim(), description: this.description().trim() || null, definition: this.build() };
    if (await this.store.saveTemplate(this.initial()?.id ?? null, draft)) this.saved.emit();
  }
}

function newId(): string {
  return crypto.randomUUID();
}
function newItem(): EditItem {
  return { key: ++seq, id: newId(), type: 'rating', label: '', help: '', required: true, note: false, rubric: ['', '', '', ''], options: '', min: 1, max: 10 };
}
/** `n`: valores de la escala, para que cada uno tenga su casilla de descripción. */
function toEdit(it: EvalItem, n: number): EditItem {
  return {
    key: ++seq, id: it.id, type: it.type, label: it.label, help: it.help, required: it.required, note: it.allow_note,
    rubric: Array.from({ length: n }, (_, i) => it.rubric[i] ?? ''), options: it.options.join('\n'), min: it.min ?? 1, max: it.max ?? 10,
  };
}
function toItem(it: EditItem): EvalItem {
  const number = it.type === 'number';
  return {
    id: it.id, type: it.type, label: it.label.trim(), help: it.help.trim(), required: it.required, allow_note: it.note && it.type !== 'text',
    rubric: it.type === 'rating' && it.rubric.some((r) => r.trim()) ? it.rubric.map((r) => r.trim()) : [],
    options: it.type === 'choice' ? lines(it.options) : [], min: number ? it.min : null, max: number ? it.max : null,
  };
}
function lines(s: string): string[] {
  return s.split('\n').map((x) => x.trim()).filter(Boolean);
}
function defaultBands(): EditBand[] {
  return [
    { key: ++seq, min: 85, label: tr('Excelente'), detail: '', tone: 'success' },
    { key: ++seq, min: 65, label: tr('Bueno'), detail: '', tone: 'warning' },
    { key: ++seq, min: 0, label: tr('Por mejorar'), detail: '', tone: 'danger' },
  ];
}
