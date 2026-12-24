import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { EvaluationsStore } from '../../store/evaluations.store';
import { AnswerMap, CatalogTemplate, EvalDefinition, EvalTemplate, gradeOf, itemsOf, maxScore } from '../../models/evaluation.model';
import { FormatEditorComponent } from '../format-editor/format-editor.component';
import { EvaluationFieldsComponent } from '../evaluation-fields/evaluation-fields.component';
import { ConfirmService } from '../../../../core/services/confirm.service';
import { DrawerComponent } from '../../../../shared/organisms/drawer/drawer.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { plural } from '../../../../shared/utils/plural';
import { tr } from '../../../../core/i18n/i18n';

/** Prefijo de `formato` en la URL cuando es una plantilla de ARGOS. */
const ARGOS = 'argos:';

/**
 * Formatos de evaluación de la empresa y plantillas de ARGOS (fase07.md §4.8).
 * Una plantilla se prueba antes de copiarla; la copia es de la empresa y se
 * edita sin tocar la original.
 */
@Component({
  selector: 'app-formats-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormatEditorComponent, EvaluationFieldsComponent, DrawerComponent, ButtonComponent, IconComponent],
  template: `
    <app-button class="-ml-4" variant="ghost" size="sm" (pressed)="back.emit()"><app-icon name="arrow-left" [size]="15" /> {{ tr('Evaluaciones') }}</app-button>

    <section class="mt-4">
      <h2 class="font-display text-[20px] font-semibold text-primary">{{ tr('Formatos de tu empresa') }}</h2>
      @if (!store.templates()) {
        <div class="skeleton mt-4 h-[220px] !rounded-card"></div>
      } @else if (!store.templates()!.length) {
        <p class="mt-3 rounded-card border border-dashed border-border-field px-5 py-7 text-[13px] text-text-body">{{ tr('Todavía no tienes formatos. Copia una plantilla de abajo o arma el tuyo.') }}</p>
      } @else {
        <ul class="mt-4 overflow-hidden rounded-card border border-border-card bg-surface shadow-e1">
          @for (t of store.templates()!; track t.id) {
            <li class="row">
              <button type="button" class="open" (click)="picked.emit(t.id)">
                <span class="block text-[14.5px] font-bold text-primary">{{ t.name }}</span>
                @if (t.description) { <span class="mt-0.5 block text-[12.5px] text-text-body">{{ t.description }}</span> }
                <span class="mt-1 block text-[12px] text-text-secondary">{{ facts(t.definition) }} · {{ t.definition.share_with_employee ? tr('la ve la persona') : tr('interna') }} · {{ t.evaluations_count ? plural(t.evaluations_count, tr('evaluación'), 'evaluaciones') : tr('sin usar') }}</span>
              </button>
              <div class="flex items-center gap-1">
                <app-button variant="secondary" size="sm" (pressed)="evaluate.emit(t.id)">{{ tr('Evaluar') }}</app-button>
                <app-button variant="icon" size="sm" [ariaLabel]="tr('Editar {0}', t.name)" (pressed)="picked.emit(t.id)"><app-icon name="pencil" [size]="15" /></app-button>
                <app-button variant="icon" size="sm" [ariaLabel]="tr('Borrar {0}', t.name)" [loading]="store.busy() === 'template:' + t.id" (pressed)="remove(t)"><app-icon name="trash" [size]="15" /></app-button>
              </div>
            </li>
          }
        </ul>
      }
    </section>

    <section class="mt-10">
      <h2 class="text-[16px] font-bold text-primary">{{ tr('Plantillas de ARGOS') }}</h2>
      <p class="mt-1 text-[13px] text-text-body">{{ tr('Listas para usar. Al agregarla queda una copia tuya, que puedes cambiar.') }}</p>
      @if (store.catalog(); as list) {
        <div class="mt-4 grid gap-x-8 gap-y-6 sm:grid-cols-2">
          @for (c of list; track c.key) {
            <article class="tpl">
              <h3 class="text-[14.5px] font-bold text-primary">{{ c.name }}</h3>
              <p class="mt-0.5 text-[12.5px] leading-snug text-text-body">{{ c.description }}</p>
              <p class="mt-1 text-[12px] text-text-secondary">{{ facts(c.definition) }}</p>
              <div class="mt-3 flex items-center gap-2">
                <app-button variant="tertiary" size="sm" (pressed)="picked.emit('argos:' + c.key)">{{ tr('Verla') }}</app-button>
                @if (c.adopted) { <span class="flex items-center gap-1 px-2 text-[12.5px] font-semibold text-success"><app-icon name="check" [size]="14" /> {{ tr('Ya la tienes') }}</span> }
                @else { <app-button variant="secondary" size="sm" [loading]="store.busy() === 'adopt:' + c.key" (pressed)="store.adopt(c)"><app-icon name="plus" [size]="14" /> {{ tr('Agregar') }}</app-button> }
              </div>
            </article>
          }
        </div>
      } @else {
        <div class="skeleton mt-4 h-[180px] !rounded-card"></div>
      }
    </section>

    <app-drawer [open]="editing() !== undefined" (openChange)="!$event && picked.emit(null)" [label]="tr('Formato de evaluación')" [width]="1020">
      @if (editing() !== undefined) { <app-format-editor [initial]="editing() ?? null" (saved)="picked.emit(null)" (cancel)="picked.emit(null)" /> }
    </app-drawer>

    <app-drawer [open]="!!looking()" (openChange)="!$event && picked.emit(null)" [label]="tr('Plantilla de ARGOS')" [width]="640">
      @if (looking(); as c) {
        <div class="flex min-h-full flex-col">
          <header class="px-6 pr-16 pt-7">
            <p class="text-[12px] font-semibold text-text-secondary">{{ tr('Plantilla de ARGOS') }}</p>
            <h2 class="mt-0.5 font-display text-[26px] font-semibold leading-tight tracking-display text-primary">{{ c.name }}</h2>
            <p class="mt-1 text-[13px] text-text-body">{{ c.description }}</p>
          </header>
          <div class="flex-1 px-6 py-6"><app-evaluation-fields prefix="ar" [definition]="c.definition" [(answers)]="tryout" /></div>
          <footer class="material-glass sticky bottom-0 z-[3] flex items-center justify-between gap-3 border-t border-divider px-6 py-4">
            <span class="tabular text-[13px] text-text-body">{{ tr('Prueba:') }} <b class="text-primary">{{ trial(c).score }}/{{ total(c) }}</b>@if (trial(c).band; as b) { · {{ b.label }} }</span>
            <app-button [variant]="c.adopted ? 'secondary' : 'primary'" [loading]="store.busy() === 'adopt:' + c.key" (pressed)="adopt(c)">{{ c.adopted ? tr('Agregar otra copia') : tr('Agregar a mis formatos') }}</app-button>
          </footer>
        </div>
      }
    </app-drawer>
  `,
  styles: `
    :host { display: block; max-width: 920px; }
    .row { display: flex; align-items: center; gap: 12px; padding: 14px 14px 14px 18px; }
    .row + .row { border-top: 1px solid var(--color-divider); }
    .open { min-width: 0; flex: 1; text-align: left; border-radius: 6px; }
    .open:hover > :first-child { text-decoration: underline; text-underline-offset: 3px; }
    .open:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 4px; }
    .tpl { border-top: 2px solid var(--color-border-field); padding-top: 14px; }
    @media (max-width: 639px) { .row { flex-direction: column; align-items: stretch; } }
  `,
})
export class FormatsPanelComponent {
  protected readonly tr = tr;
  protected readonly store = inject(EvaluationsStore);
  private readonly confirm = inject(ConfirmService);
  /** `nuevo`, el id de un formato o `argos:<clave>`. */
  readonly selected = input<string | null>(null);
  readonly picked = output<string | null>();
  readonly evaluate = output<string>();
  readonly back = output<void>();

  protected readonly plural = plural;
  protected readonly tryout = signal<AnswerMap>({});
  /** undefined = cerrado; null = formato nuevo. */
  protected readonly editing = computed<EvalTemplate | null | undefined>(() => {
    const id = this.selected();
    if (!id || id.startsWith(ARGOS)) return undefined;
    return id === 'nuevo' ? null : this.store.templates()?.find((t) => t.id === id);
  });
  protected readonly looking = computed(() => {
    const id = this.selected();
    return id?.startsWith(ARGOS) ? (this.store.catalog()?.find((c) => c.key === id.slice(ARGOS.length)) ?? null) : null;
  });

  constructor() {
    void this.store.loadCatalog();
    effect(() => {
      this.selected();
      untracked(() => this.tryout.set({}));
    });
  }

  protected facts(d: EvalDefinition): string {
    return tr('{0} · hasta {1} puntos', plural(itemsOf(d).length, 'pregunta', 'preguntas'), maxScore(d));
  }
  protected total(c: CatalogTemplate): number {
    return maxScore(c.definition);
  }
  protected trial(c: CatalogTemplate) {
    return gradeOf(c.definition, this.tryout());
  }
  protected async adopt(c: CatalogTemplate): Promise<void> {
    if (await this.store.adopt(c)) this.picked.emit(null);
  }
  protected async remove(t: EvalTemplate): Promise<void> {
    const ok = await this.confirm.ask({
      title: tr('Borrar {0}', t.name),
      message: t.evaluations_count ? tr('Ya no se podrá usar. Sus {0} en el historial.', plural(t.evaluations_count, 'evaluación queda', 'evaluaciones quedan')) : tr('Todavía no se ha usado.'),
      confirmLabel: tr('Borrar formato'),
      tone: 'danger',
    });
    if (ok) await this.store.removeTemplate(t);
  }
}
