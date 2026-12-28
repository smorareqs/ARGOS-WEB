import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { InkToolComponent, InkToolName } from '../../atoms/ink-tool/ink-tool.component';

/**
 * Molécula · una línea que dice qué hacer cuando la pantalla sirve pero todavía
 * no tiene nada (un calendario sin reservas, una semana sin tareas). Va arriba de
 * lo que ayuda a llenar y desaparece con el primer dato. El contenido son los
 * botones, el principal primero.
 */
@Component({
  selector: 'app-nudge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InkToolComponent],
  host: { class: 'reveal' },
  template: `
    <app-ink-tool class="ink-in" [name]="ink()" [size]="54" />
    <div class="t">
      <h2>{{ title() }}</h2>
      <p>{{ text() }}</p>
    </div>
    <div class="acts"><ng-content /></div>
  `,
  styles: `
    :host { display: flex; flex-wrap: wrap; align-items: center; gap: 14px 20px; padding: 18px 22px; border-radius: var(--radius-hero); background: var(--color-surface); box-shadow: 0 1px 2px rgb(var(--primary-rgb) / 0.05), 0 10px 30px -14px rgb(var(--primary-rgb) / 0.14); }
    .t { flex: 1 1 260px; min-width: 0; }
    h2 { font-family: var(--font-display); font-size: 18px; font-weight: 600; line-height: 1.25; letter-spacing: -0.2px; color: var(--color-primary); text-wrap: balance; }
    p { margin-top: 3px; font-size: 14px; line-height: 1.5; color: var(--color-text-body); text-wrap: pretty; }
    .acts { display: flex; flex-wrap: wrap; gap: 10px; }
    .acts:empty { display: none; }
  `,
})
export class NudgeComponent {
  readonly ink = input.required<InkToolName>();
  readonly title = input.required<string>();
  readonly text = input.required<string>();
}
