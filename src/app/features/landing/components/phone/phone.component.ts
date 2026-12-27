import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Teléfono para mostrar pantallas reales de la app. Las capturas traen vacía la
 * franja de arriba; aquí se dibuja la barra de estado, con la hora que pida la
 * escena. Todo se mide con el ancho del teléfono, así que escala entero.
 */
@Component({
  selector: 'app-phone',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="body">
      <div class="screen">
        <ng-content />
        <div class="status" [class.light]="light()" aria-hidden="true">
          <span class="tabular">{{ clock() }}</span>
          <i class="cam"></i>
          <svg viewBox="0 0 62 14" fill="currentColor">
            <path d="M0 9.5h3v4H0zM5 6.5h3v7H5zM10 3.5h3v10h-3zM15 .5h3v13h-3z" />
            <path d="M31 13.4l2.6-3.3a4.2 4.2 0 0 0-5.2 0zM24 4.7l1.7 2.1a8.5 8.5 0 0 1 10.6 0L38 4.7a11.2 11.2 0 0 0-14 0z" />
            <path d="M43.5 2h14.5a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H43.5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" stroke-width="1.2" />
            <path d="M43.5 4h10.5v6H43.5z" />
          </svg>
        </div>
      </div>
    </div>
  `,
  styles: `
    :host { display: block; container-type: inline-size; }
    .body { position: relative; padding: 2.6cqw; border-radius: 14.5cqw; background: #0d1a1e;
      box-shadow: inset 0 0 0 0.45cqw #37484d, inset 0 0 0 0.9cqw #0a1417, var(--phone-shadow, 0 40px 70px -28px rgb(0 20 24 / 0.6)); }
    .body::before, .body::after { content: ''; position: absolute; right: -0.8cqw; width: 0.9cqw; border-radius: 0 0.6cqw 0.6cqw 0; background: #22343a; }
    .body::before { top: 26%; height: 13%; }
    .body::after { top: 43%; height: 7%; }
    .screen { position: relative; overflow: hidden; aspect-ratio: 420 / 909; border-radius: 12cqw; background: var(--color-background); }
    .status { position: absolute; inset: 0 0 auto; display: flex; align-items: center; justify-content: space-between; height: 6%; padding: 0.8cqw 7.4cqw 0;
      font-size: 3.7cqw; font-weight: 700; line-height: 1; color: var(--color-primary); transition: color 300ms; }
    .status.light { color: #fff; }
    .cam { position: absolute; left: 50%; top: 50%; width: 3.4cqw; height: 3.4cqw; margin: -1.4cqw 0 0 -1.7cqw; border-radius: 50%; background: #05090b; }
    svg { width: 15cqw; }
  `,
})
export class PhoneComponent {
  /** Hora de la barra de estado. */
  readonly clock = input.required<string>();
  /** Letra blanca, para pantallas con cabecera oscura. */
  readonly light = input<boolean>(false);
}
