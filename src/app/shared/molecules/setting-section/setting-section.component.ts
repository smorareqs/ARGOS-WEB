import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Molécula · sección de ajustes: a la izquierda qué es y para qué sirve, a la
 * derecha los datos. Las secciones se separan con un filete, sin tarjeta por
 * cada una. Primero se lee; editar abre los campos ahí mismo con su Guardar y
 * Cancelar, así no hay un botón de guardar al final de la página.
 *
 * `[sectionAside]` pone algo bajo la explicación (un enlace, un botón).
 */
@Component({
  selector: 'app-setting-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="grid" [attr.aria-label]="title()">
      <header>
        <h2>{{ title() }}</h2>
        @if (hint()) { <p>{{ hint() }}</p> }
        <ng-content select="[sectionAside]" />
      </header>
      <div class="min-w-0"><ng-content /></div>
    </section>
  `,
  styles: `
    :host { display: block; border-top: 1px solid rgb(var(--primary-rgb) / 0.12); }
    :host(:first-of-type) { border-top: 0; }
    .grid { display: grid; gap: 16px; padding: 28px 0 32px; }
    h2 { font-family: var(--font-display); font-size: 17px; font-weight: 600; letter-spacing: -0.2px; color: var(--color-primary); }
    p { margin-top: 4px; max-width: 44ch; font-size: 13px; line-height: 1.5; color: var(--color-text-body); }
    @media (min-width: 1024px) { .grid { grid-template-columns: 264px minmax(0, 1fr); gap: 56px; padding: 34px 0 38px; } }
  `,
})
export class SettingSectionComponent {
  readonly title = input.required<string>();
  readonly hint = input<string | null>(null);
}
