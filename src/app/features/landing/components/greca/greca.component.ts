import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ScrollProgressDirective } from '../../../../shared/directives/scroll-progress.directive';
import { tr } from '../../../../core/i18n/i18n';

/** Vuelta de la greca (45 × 36), apoyada en el piso y tan alta como la casa. */
const KEY = 'v-36h36v27h-18v-9h9v-9h-18v27h36';
/** Más vueltas de las que caben en la pantalla más ancha: el dibujo sale por la izquierda. */
const KEYS = 12;

/**
 * Por qué se llama ARGOS: una greca de borde a borde que se dibuja con el scroll
 * y cuya última vuelta tiene techo. Es el símbolo, explicado con el mismo trazo.
 */
@Component({
  selector: 'app-greca',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ScrollProgressDirective],
  template: `
    <div class="frieze" [appScrollProgress]="0.3">
      <svg [attr.viewBox]="'0 3 ' + width + ' 43.5'" aria-hidden="true"><path [attr.d]="path" pathLength="1" /></svg>
    </div>
    <div class="land-wrap">
      <h2 class="land-h2">{{ tr('El guardián que nunca descuida lo que se le confía.') }}</h2>
      <div class="text land-text">
        <p>{{ tr('En la mitología griega, Argos era el guardián de confianza de la diosa Hera: lo que quedaba a su cargo nunca quedaba desatendido. Eso queremos ser para cada propiedad que administras.') }}</p>
        <p>{{ tr('El símbolo es una casa trazada con la greca, el ornamento griego por excelencia, en una sola línea continua: de principio a fin, sin huecos.') }}</p>
      </div>
    </div>
  `,
  styles: `
    :host { display: block; overflow: hidden; }
    .frieze { display: flex; justify-content: flex-end; padding-right: max(clamp(20px, 5vw, 128px), (100vw - 1760px) / 2); }
    svg { display: block; flex: none; width: auto; height: clamp(84px, 13.5vw, 330px); }
    path { fill: none; stroke: #fff; stroke-width: 4.6; stroke-dasharray: 1; stroke-dashoffset: calc(1 - var(--p, 1)); }
    .land-wrap { display: grid; gap: 26px; padding-top: clamp(44px, 5vw, 110px); }
    .text { display: grid; gap: 1em; }
    @media (min-width: 1024px) {
      .land-wrap { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 60px; }
    }
  `,
})
export class GrecaComponent {
  protected readonly tr = tr;
  protected readonly width = KEYS * 45 + 41;
  /** La casa es la del logotipo, con el piso en 43. */
  protected readonly path = `M0 43${KEY.repeat(KEYS)}h4v-22.5l17-13.5 17 13.5v22.5h-25.5v-16.5h17v8.5h-9`;
}
