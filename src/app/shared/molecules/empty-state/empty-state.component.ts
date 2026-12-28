import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { InkToolComponent, InkToolName } from '../../atoms/ink-tool/ink-tool.component';

export type EmptyKind = 'properties' | 'search' | 'team' | 'error' | 'soon' | 'done';

const DRAWING: Record<EmptyKind, InkToolName> = {
  properties: 'house',
  search: 'search',
  team: 'people',
  error: 'cone',
  soon: 'calendar',
  done: 'done',
};

/**
 * Molécula · estado vacío (ux-ui.md §2.4 y §3.1): un dibujo a tinta que se
 * traza al llegar, título, una frase y el botón que lo resuelve.
 *
 * `done` es solo para "no hay nada pendiente". Si todavía no se ha creado nada,
 * va el objeto del caso en `ink` y siempre un botón (o a quién pedírselo). Para
 * un módulo entero sin empezar está `app-module-start`.
 */
@Component({
  selector: 'app-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InkToolComponent],
  template: `
    <div class="mx-auto flex max-w-[420px] flex-col items-center px-6 py-11 text-center">
      <app-ink-tool class="ink-in" [name]="drawing()" [size]="76" />
      <h3 class="reveal mt-4 font-display text-[21px] font-semibold leading-tight tracking-[-0.3px] text-primary [text-wrap:balance]" style="--i: 3">{{ title() }}</h3>
      <p class="reveal mt-1.5 text-[13.5px] leading-relaxed text-text-body [text-wrap:pretty]" style="--i: 4">{{ message() }}</p>
      <div class="actions reveal mt-5 flex flex-wrap justify-center gap-2.5" style="--i: 6"><ng-content /></div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .actions:empty { display: none; }
  `,
})
export class EmptyStateComponent {
  readonly kind = input<EmptyKind>('soon');
  /** Dibujo propio del caso; si no, el de `kind`. */
  readonly ink = input<InkToolName | null>(null);
  readonly title = input.required<string>();
  readonly message = input.required<string>();

  protected readonly drawing = computed(() => this.ink() ?? DRAWING[this.kind()]);
}
