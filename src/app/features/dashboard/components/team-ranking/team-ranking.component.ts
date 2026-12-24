import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { RankingRow } from '../../models/dashboard.model';
import { tr } from '../../../../core/i18n/i18n';

/**
 * Equipo de la semana en Inicio (segunda vuelta, 2026-12-07): las caras en
 * fila, de más a menos, con el nombre corto y el puntaje. Quien va primero
 * lleva un aro dorado. Reemplaza las barras numeradas.
 */
@Component({
  selector: 'app-team-ranking',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent],
  template: `
    <ol class="team">
      @for (row of rows(); track row.name; let first = $first) {
        <li class="person" [class.is-first]="first" [attr.aria-label]="tr('{0}, {1} puntos', row.name, row.score)">
          <span class="face"><app-avatar [initials]="row.initials" [name]="row.name" [size]="52" tone="auto" /></span>
          <span class="name">{{ short(row.name) }}</span>
          <span class="score tabular">{{ row.score }}</span>
        </li>
      }
    </ol>
  `,
  styles: `
    :host { display: block; }
    .team { display: grid; grid-template-columns: repeat(auto-fill, minmax(60px, 1fr)); gap: 12px 6px; }
    .person { display: flex; flex-direction: column; align-items: center; gap: 2px; text-align: center; }
    .face { display: inline-flex; margin-bottom: 6px; border-radius: 50%; }
    .is-first .face { box-shadow: 0 0 0 2.5px var(--color-background), 0 0 0 4.5px var(--color-secondary); }
    .name { max-width: 100%; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 12.5px; font-weight: 600; color: var(--color-primary); }
    .score { font-size: 12px; color: var(--color-text-muted); }
    .is-first .score { color: var(--color-secondary); font-weight: 700; }
  `,
})
export class TeamRankingComponent {
  protected readonly tr = tr;
  readonly rows = input.required<readonly RankingRow[]>();

  /** "María Ramos" → "María R." */
  protected short(name: string): string {
    const [first, last] = name.split(' ');
    return last ? `${first} ${last.charAt(0)}.` : first;
  }
}
