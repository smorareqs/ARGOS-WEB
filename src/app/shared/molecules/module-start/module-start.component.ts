import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { InkToolComponent, InkToolName } from '../../atoms/ink-tool/ink-tool.component';
import { Photo } from '../../media/photos';
import { LeadPanelComponent } from '../lead-panel/lead-panel.component';

export interface StartStep {
  readonly ink: InkToolName;
  readonly title: string;
  readonly text: string;
}

/**
 * Molécula · un módulo que la empresa todavía no empieza a usar. Sustituye a la
 * pantalla llena de ceros: qué se gana, el botón que lo echa a andar y, en tres
 * pasos dibujados, qué pasa después. Desaparece con el primer dato.
 *
 * El contenido son los botones. Si la persona no puede crear nada, `ask` dice a
 * quién pedírselo y no se pone botón.
 */
@Component({
  selector: 'app-module-start',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LeadPanelComponent, InkToolComponent],
  template: `
    <app-lead-panel class="reveal" [title]="title()" [hint]="hint()" [photo]="photo()">
      <div leadIntro class="acts">
        @if (ask(); as a) { <p class="ask">{{ a }}</p> } @else { <ng-content /> }
      </div>
    </app-lead-panel>
    <ol class="steps">
      @for (s of steps(); track s.title; let i = $index) {
        <li class="reveal" [style.--i]="4 + i * 3" [style.--ink-d]="260 + i * 200 + 'ms'">
          <app-ink-tool class="ink-in" [name]="s.ink" [size]="52" />
          <div><h3>{{ s.title }}</h3><p>{{ s.text }}</p></div>
        </li>
      }
    </ol>
  `,
  styles: `
    :host { display: block; }
    .acts { display: flex; flex-wrap: wrap; gap: 10px; margin-top: clamp(20px, 2vw, 36px); }
    .ask { padding: 10px 14px; border-radius: var(--radius-field); background: rgb(255 255 255 / 0.14); font-size: 13.5px; line-height: 1.5; }
    .steps { display: grid; margin-top: 12px; }
    li { display: flex; align-items: center; gap: 16px; padding: 18px 4px; }
    li + li { border-top: 1px solid rgb(var(--primary-rgb) / 0.12); }
    h3 { font-size: 15.5px; font-weight: 700; line-height: 1.3; color: var(--color-primary); }
    p { margin-top: 3px; font-size: 13.5px; line-height: 1.5; color: var(--color-text-body); }
    .ask { margin: 0; color: #fff; }
    @media (min-width: 900px) {
      .steps { grid-template-columns: repeat(3, minmax(0, 1fr)); margin-top: 28px; }
      li { align-items: flex-start; padding: 4px 28px; }
      li:first-child { padding-left: 4px; }
      li + li { border-top: 0; border-left: 1px solid rgb(var(--primary-rgb) / 0.12); }
    }
  `,
})
export class ModuleStartComponent {
  readonly title = input.required<string>();
  readonly hint = input.required<string>();
  readonly photo = input.required<Photo>();
  readonly steps = input.required<readonly StartStep[]>();
  /** A quién pedírselo cuando esta persona no puede crear nada. */
  readonly ask = input<string | null>(null);
}
