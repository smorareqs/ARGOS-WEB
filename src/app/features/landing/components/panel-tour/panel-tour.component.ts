import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { InkIconComponent, InkIconName } from '../../../../shared/atoms/ink-icon/ink-icon.component';
import { ScrollProgressDirective } from '../../../../shared/directives/scroll-progress.directive';
import { shotUrl } from '../../data/shots';
import { tr } from '../../../../core/i18n/i18n';

interface Screen {
  readonly key: string;
  readonly icon: InkIconName;
  readonly label: string;
  readonly text: string;
  readonly alt: string;
  /** En el teléfono la captura se acerca a este lado en vez de encogerse. */
  readonly side?: 'right';
}

/**
 * El panel web por dentro: cinco pantallas reales, del mismo sábado que cuentan
 * las cuatro horas, que se cambian con las pestañas de la ventana.
 */
@Component({
  selector: 'app-panel-tour',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InkIconComponent, ScrollProgressDirective],
  template: `
    <div class="land-wrap">
      <div class="top">
        <h2 class="land-h2">{{ tr('Lo que pasa hoy en todas tus propiedades, en una pantalla.') }}</h2>
        <p class="land-text" aria-live="polite">{{ current().text }}</p>
      </div>
      <div class="view" [appScrollProgress]="0.4">
        <div class="tabs" role="group" [attr.aria-label]="tr('Pantallas del panel')">
          @for (s of screens; track s.key; let i = $index) {
            <button type="button" [class.on]="i === index()" [attr.aria-pressed]="i === index()" (click)="show(i)">
              <app-ink-icon [name]="s.icon" [size]="28" />{{ s.label }}
            </button>
          }
        </div>
        <div class="win" [class.first]="index() === 0">
          @for (s of screens; track s.key; let i = $index) {
            @if (seen().has(i)) {
              <img [src]="shot(s.key)" [class.on]="i === index()" [class.right]="s.side" width="2400" height="1500" loading="lazy" decoding="async" [alt]="i === index() ? s.alt : ''" />
            }
          }
        </div>
      </div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .top { display: grid; gap: 22px; }
    .top p { min-height: 4.8em; max-width: 30em; color: rgb(255 255 255 / 0.84); }
    .view { margin-top: clamp(26px, 3vw, 60px); transform-origin: 50% 0;
      transform: perspective(2200px) rotateX(calc((1 - var(--p, 1)) * 11deg)) scale(calc(0.93 + var(--p, 1) * 0.07)); }
    .tabs { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; }
    button { display: flex; align-items: center; gap: 10px; flex: none; height: 58px; padding: 0 22px 0 16px; border-radius: 12px 12px 0 0; background: #0f4954;
      font-size: 15.5px; font-weight: 700; color: rgb(255 255 255 / 0.9); transition: background-color var(--dur-fast), color var(--dur-fast); }
    button:hover { background: #1a5a66; }
    button.on { background: #f9f8f3; color: var(--color-primary); }
    button:focus-visible { outline-offset: -4px; }
    .win { position: relative; overflow: hidden; aspect-ratio: 4 / 5; border-radius: 0 0 12px 12px; background: #f9f8f3; box-shadow: 0 50px 80px -40px rgb(0 10 12 / 0.9); }
    img { position: absolute; inset: 0 auto auto 0; height: 100%; width: auto; max-width: none; opacity: 0; transition: opacity 260ms var(--ease-standard); }
    img.right { inset: 0 0 auto auto; }
    img.on { opacity: 1; }
    @media (min-width: 768px) {
      .win { aspect-ratio: 2400 / 1500; border-radius: 0 14px 14px 14px; }
      .win:not(.first) { border-top-left-radius: 14px; }
      img { width: 100%; height: auto; }
    }
    @media (min-width: 1024px) {
      .top { grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); align-items: end; gap: 60px; }
      button { height: 66px; padding: 0 28px 0 20px; font-size: clamp(15.5px, 1.05vw, 20px); }
    }
    @media (prefers-reduced-motion: reduce) { .view { transform: none; } img { transition: none; } }
  `,
})
export class PanelTourComponent {
  protected readonly tr = tr;
  protected readonly shot = shotUrl;
  protected readonly screens: readonly Screen[] = [
    {
      key: 'hoy',
      icon: 'house',
      label: tr('Hoy'),
      text: tr('Alertas, avance de limpiezas, incidencias abiertas y llegadas del día. Se actualiza solo mientras tu equipo trabaja.'),
      alt: tr('Pantalla de inicio del panel de ARGOS: 4 de 8 limpiezas terminadas, incidencias, llegadas, pendientes y la actividad del equipo.'),
    },
    {
      key: 'limpiezas',
      icon: 'broom',
      label: tr('Limpiezas'),
      text: tr('Las casas del día en el orden en que salen los huéspedes: cuál ya se puede limpiar, quién está adentro y cuánto le falta.'),
      alt: tr('Tablero de limpiezas de hoy en ARGOS: listas para limpiar, en limpieza y terminadas.'),
    },
    {
      key: 'semana',
      icon: 'clipboard',
      label: tr('Semana'),
      text: tr('El trabajo de todo el equipo, día por día. Para cambiar a alguien, arrastras la tarea a otra persona.'),
      alt: tr('Semana del equipo en ARGOS, con las tareas de cada persona por día.'),
    },
    {
      key: 'reserva',
      icon: 'suitcase',
      label: tr('Reservas'),
      text: tr('Cada reserva con sus huéspedes, su depósito y sus inspecciones. Las de Airbnb y Booking entran solas por iCal.'),
      alt: tr('Ficha de la reserva de Lucía Morales en ARGOS: fechas, depósito y datos de registro.'),
      side: 'right',
    },
    {
      key: 'mantenimiento',
      icon: 'wrench',
      label: tr('Mantenimiento'),
      text: tr('Lo que se reportó, quién lo atiende y qué falta asignar. Los preventivos se programan con fecha.'),
      alt: tr('Tablero de mantenimiento de ARGOS con incidencias nuevas, asignadas, en curso y resueltas.'),
    },
  ];

  protected readonly index = signal(0);
  protected readonly current = computed(() => this.screens[this.index()]);
  /** Las que ya se pidieron: una captura no se descarga hasta que se abre su pestaña. */
  protected readonly seen = signal<ReadonlySet<number>>(new Set([0]));

  protected show(i: number): void {
    this.seen.update((s) => new Set(s).add(i));
    this.index.set(i);
  }
}
