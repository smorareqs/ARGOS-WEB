import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { initials } from '../../../../core/store/session.store';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { InkIconComponent } from '../../../../shared/atoms/ink-icon/ink-icon.component';
import { ActivityItem } from '../../models/dashboard.model';

/**
 * Actividad de hoy en Inicio (segunda vuelta, 2026-12-07): una frase por
 * cambio con la cara de quien lo hizo ("María Ramos empezó la limpieza de
 * Torre Botánica 504") y la hora. Lo que hace el sistema lleva el cuaderno
 * de la bitácora dibujado a tinta.
 */
@Component({
  selector: 'app-activity-feed',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, InkIconComponent],
  template: `
    <ol class="flex flex-col">
      @for (a of shown(); track $index) {
        <li class="row">
          @if (a.actor) {
            <app-avatar class="shrink-0" [initials]="ini(a.actor)" [name]="a.actor" [size]="30" tone="auto" />
          } @else {
            <span class="sys"><app-ink-icon name="notebook" [size]="26" /></span>
          }
          <p class="text">
            @if (a.actor) {
              <b>{{ a.actor }}</b> {{ lower(a.title) }}
            } @else {
              {{ a.title }}
            }
          </p>
          <time class="time tabular">{{ a.time }}</time>
        </li>
      }
    </ol>
  `,
  styles: `
    :host { display: block; }
    .row { display: flex; align-items: center; gap: 12px; padding: 9px 0; }
    .row + .row { border-top: 1px solid rgb(var(--primary-rgb) / 0.07); }
    .sys { display: grid; flex-shrink: 0; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: var(--color-surface); }
    .text { flex: 1; min-width: 0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
      font-size: 13px; line-height: 1.4; color: var(--color-text-body); }
    .text b { font-weight: 700; color: var(--color-primary); }
    .time { flex-shrink: 0; font-size: 12px; color: var(--color-text-muted); }
  `,
})
export class ActivityFeedComponent {
  readonly items = input.required<readonly ActivityItem[]>();
  /** Lo último; el resto está en la Bitácora. */
  protected readonly shown = computed(() => this.items().slice(0, 6));

  protected ini(name: string): string {
    return initials(name);
  }

  /** "Programó la incidencia…" → "programó la incidencia…" para seguir al nombre. */
  protected lower(text: string): string {
    return text.charAt(0).toLowerCase() + text.slice(1);
  }
}
