import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { InViewDirective } from '../../../../shared/directives/in-view.directive';
import { activity } from '../../data/activity';
import { tr } from '../../../../core/i18n/i18n';

interface Entry {
  readonly time: string;
  readonly who: string;
  readonly initials: string;
  readonly phrase: string;
  readonly device: string;
  readonly title: string;
  readonly text: string;
}

/**
 * Seguridad contada con la propia bitácora: a la izquierda, líneas como las que
 * quedan en ARGOS (mismas frases que el panel); a la derecha, qué protege cada una.
 */
@Component({
  selector: 'app-logbook',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, InViewDirective],
  template: `
    <div class="land-wrap">
      <div class="top">
        <h2 class="land-h2">{{ tr('Tu información, bajo llave.') }}</h2>
        <p class="land-text">{{ tr('Cada cambio y cada consulta de datos sensibles queda en la bitácora, con quién, cuándo y desde dónde. Nadie puede editarla ni borrarla.') }}</p>
      </div>
      <ol [appInView]="0.1">
        @for (e of entries; track e.title; let i = $index) {
          <li>
            <div class="row" [style.--d]="i">
              <span class="time tabular">{{ e.time }}</span>
              <app-avatar [initials]="e.initials" [name]="e.who" [size]="44" />
              <p><b>{{ e.who }}</b> {{ e.phrase }}<span>{{ e.device }}</span></p>
            </div>
            <div class="why">
              <h3 class="land-h3">{{ e.title }}</h3>
              <p>{{ e.text }}</p>
            </div>
          </li>
        }
      </ol>
      <p class="more land-text">{{ tr('Además, cada quien puede activar la verificación en dos pasos, y tu empresa puede exigirla a los administradores.') }}</p>
    </div>
  `,
  styles: `
    :host { display: block; }
    .top { display: grid; gap: 22px; }
    .top p, .why p, .more { color: var(--color-text-body); }
    .top p { max-width: 34em; }
    ol { margin-top: clamp(40px, 4.6vw, 96px); }
    li { display: grid; gap: 16px; padding-block: 26px; border-top: 1px solid rgb(0 56 65 / 0.16); }
    li:last-child { border-bottom: 1px solid rgb(0 56 65 / 0.16); }
    .row { display: grid; grid-template-columns: auto 1fr; gap: 4px 14px; align-items: center; padding: 16px 18px; border-radius: 10px; background: var(--color-background); }
    .time { grid-column: 1 / -1; font-size: 13.5px; }
    .row p { font-size: 16px; line-height: 1.4; }
    .row span { color: var(--color-text-body); }
    .row p span { display: block; margin-top: 2px; font-size: 13.5px; }
    .why p { max-width: 34em; margin-top: 6px; font-size: clamp(15.5px, 1.05vw, 20px); line-height: 1.6; }
    .more { max-width: 42em; margin-top: 30px; }
    @media (min-width: 900px) {
      .top { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: end; gap: 60px; }
      li { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: center; gap: 60px; padding-block: clamp(22px, 2vw, 40px); }
      .row { grid-template-columns: 62px auto 1fr; gap: 18px; padding: clamp(18px, 1.5vw, 30px) clamp(20px, 1.7vw, 34px); }
      .time { grid-column: auto; font-size: 16px; }
      .row p { font-size: clamp(16px, 1.15vw, 22px); }
      /* Las líneas se van anotando, una tras otra, como en la bitácora. */
      .row { opacity: 0; transform: translateX(-24px); transition: opacity 500ms var(--ease-enter), transform 700ms var(--spring-gentle); transition-delay: calc(var(--d) * 160ms); }
      .is-in .row { opacity: 1; transform: none; }
    }
    @media (prefers-reduced-motion: reduce) { .row { opacity: 1; transform: none; transition: none; } }
  `,
})
export class LogbookComponent {
  protected readonly tr = tr;
  protected readonly entries: readonly Entry[] = [
    {
      time: '11:02',
      who: 'Ana López',
      initials: 'AL',
      phrase: activity('property.access_viewed', 'Casa del Arco'),
      device: tr('App ARGOS'),
      title: tr('Códigos que no andan en un chat'),
      text: tr('Las llaves, los códigos y el wifi de cada casa se muestran 30 segundos en la app, y queda escrito quién los vio.'),
    },
    {
      time: '10:20',
      who: 'Marta Díaz',
      initials: 'MD',
      phrase: activity('guest.document_viewed', 'Lucía Morales'),
      device: 'Chrome · Windows',
      title: tr('Documentos que se borran solos'),
      text: tr('Las fotos de DPI y pasaporte se eliminan 90 días después del check-out.'),
    },
    {
      time: '09:45',
      who: 'Carlos Ruiz',
      initials: 'CR',
      phrase: activity('member.sessions_revoked', 'Diego Paz'),
      device: 'Safari · iPhone',
      title: tr('Un teléfono perdido no es un problema'),
      text: tr('Cierras el acceso de ese equipo desde cualquier lugar. Los demás siguen trabajando.'),
    },
    {
      time: '08:30',
      who: 'Carlos Ruiz',
      initials: 'CR',
      phrase: activity('member.role_changed', 'Julien Roy'),
      device: 'Chrome · Windows',
      title: tr('Cada quien ve lo suyo'),
      text: tr('Siete roles listos y los que quieras crear, con permisos por módulo.'),
    },
  ];
}
