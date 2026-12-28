import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { RankingRow } from '../../models/dashboard.model';
import { tr } from '../../../../core/i18n/i18n';

/**
 * El equipo de hoy en Inicio: las caras en fila, de más a menos, y alrededor de
 * cada una el aro que se llena con las limpiezas que ya terminó ("2 de 4"). El
 * aro completo cambia de color: esa persona ya acabó su día.
 */
@Component({
  selector: 'app-team-ranking',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent],
  template: `
    <ol class="team">
      @for (row of rows(); track row.name; let i = $index) {
        <li class="person reveal" [style.--i]="3 + i" [class.is-done]="row.total > 0 && row.done >= row.total" [attr.aria-label]="tr('{0}: {1} de {2} tareas terminadas hoy', row.name, row.done, row.total)">
          <span class="face">
            <svg viewBox="0 0 62 62" aria-hidden="true"><circle cx="31" cy="31" r="29" />@if (row.done) { <circle class="arc" cx="31" cy="31" r="29" pathLength="100" [style.--p]="Math.min(100, (row.done / row.total) * 100)" /> }</svg>
            <app-avatar [initials]="row.initials" [name]="row.name" [size]="52" tone="auto" />
          </span>
          <span class="name">{{ short(row.name) }}</span>
          <span class="score tabular">{{ tr('{0} de {1}', row.done, row.total) }}</span>
        </li>
      }
    </ol>
  `,
  styles: `
    :host { display: block; }
    .team { display: grid; grid-template-columns: repeat(auto-fill, minmax(68px, 1fr)); gap: 12px 6px; }
    .person { display: flex; flex-direction: column; align-items: center; gap: 2px; text-align: center; }
    .face { position: relative; display: grid; place-items: center; width: 62px; height: 62px; margin-bottom: 4px; }
    .face svg { position: absolute; inset: 0; transform: rotate(-90deg); fill: none; stroke: var(--color-track); stroke-width: 3; }
    .arc { stroke: var(--color-secondary); stroke-linecap: round; stroke-dasharray: 100; stroke-dashoffset: calc(100 - var(--p)); animation: arc 1s var(--ease-enter) 0.35s backwards; }
    .is-done .arc { stroke: var(--color-success); }
    .name { max-width: 100%; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 12.5px; font-weight: 600; color: var(--color-primary); }
    .score { font-size: 12px; color: var(--color-text-secondary); }
    .is-done .score { color: var(--color-success); font-weight: 700; }
    @keyframes arc { from { stroke-dashoffset: 100; } }
    @media (prefers-reduced-motion: reduce) { .arc { animation: none; } }
  `,
})
export class TeamRankingComponent {
  protected readonly tr = tr;
  protected readonly Math = Math;
  readonly rows = input.required<readonly RankingRow[]>();

  /** "María Ramos" → "María R." */
  protected short(name: string): string {
    const [first, last] = name.split(' ');
    return last ? `${first} ${last.charAt(0)}.` : first;
  }
}
