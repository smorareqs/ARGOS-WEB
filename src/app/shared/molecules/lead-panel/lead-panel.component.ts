import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';
import { PhotoComponent } from '../../atoms/photo/photo.component';
import { Photo } from '../../media/photos';

/**
 * Molécula · bloque que manda en una pantalla del panel, con el lenguaje de la
 * landing: una foto real bajo un velo del color principal (o solo el color, sin
 * `photo`), título grande en blanco y una acción. Uno por pantalla; lo demás va
 * en filetes sobre el fondo. Con la marca de una empresa, el velo es el suyo.
 *
 * Usa fotos de Unsplash: las de Commons exigen crédito visible.
 *
 * `--lead-min` baja el alto mínimo de la anidada (240 px) cuando lo que manda es
 * lo de abajo, como al editar.
 *
 * `[leadIntro]` va bajo la explicación; `[leadAction]`, arriba a la derecha
 * (clase `.lead-action`).
 */
@Component({
  selector: 'app-lead-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PhotoComponent],
  template: `
    <section class="on-dark" [class.is-nested]="nested()" [attr.aria-label]="nested() ? null : title()">
      @if (photo(); as p) {
        <app-photo class="bg" [photo]="p" [decorative]="true" [eager]="true" />
        <i class="veil"></i>
      }
      <header>
        <div class="min-w-0">
          <h2>{{ title() }}</h2>
          @if (hint()) { <p>{{ hint() }}</p> }
          <ng-content select="[leadIntro]" />
        </div>
        <ng-content select="[leadAction]" />
      </header>
      <ng-content />
    </section>
  `,
  styles: `
    :host { display: grid; min-width: 0; }
    section { position: relative; isolation: isolate; display: flex; min-width: 0; flex-direction: column; overflow: hidden; padding: 24px 20px; border-radius: var(--radius-hero); background: var(--color-primary); color: #fff; }
    .bg, .veil { position: absolute; inset: 0; z-index: -1; }
    .bg { background: var(--color-primary); }
    /* Velo medido: el texto queda en 4.5:1 o más aun sobre la ventana de la foto. */
    .veil { background: linear-gradient(0deg, rgb(var(--primary-rgb) / 0.86), rgb(var(--primary-rgb) / 0.78)); }
    header { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 16px 24px; }
    h2 { font-family: var(--font-display); font-size: clamp(27px, 2.5vw, 46px); font-weight: 600; line-height: 1.1; letter-spacing: -0.034em; text-wrap: balance; }
    p { margin-top: 10px; max-width: 46ch; font-size: clamp(14px, 1.05vw, 18px); line-height: 1.55; color: rgb(255 255 255 / 0.88); }
    @media (min-width: 640px) {
      section { padding: clamp(28px, 2.6vw, 52px) clamp(28px, 2.8vw, 56px); }
      .veil { background: linear-gradient(90deg, rgb(var(--primary-rgb) / 0.92) 0%, rgb(var(--primary-rgb) / 0.76) 42%, rgb(var(--primary-rgb) / 0.2) 100%), linear-gradient(0deg, rgb(var(--primary-rgb) / 0.74) 20%, transparent 84%); }
    }
    @media (min-width: 1024px) {
      .is-nested { min-height: var(--lead-min, 240px); }
      .is-nested .bg { left: 40%; }
      .is-nested .veil { left: 40%; background: linear-gradient(90deg, var(--color-primary) 0%, rgb(var(--primary-rgb) / 0.5) 36%, rgb(var(--primary-rgb) / 0.08) 100%); }
    }
  `,
})
export class LeadPanelComponent {
  readonly title = input.required<string>();
  readonly hint = input<string | null>(null);
  readonly photo = input<Photo | null>(null);
  /** Va dentro de una sección que ya lleva este nombre; es más bajo, así que la foto se queda a la derecha y se ve entera. */
  readonly nested = input(false, { transform: booleanAttribute });
}
