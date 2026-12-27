import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FlagComponent } from '../../../../shared/atoms/flag/flag.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { PhotoComponent } from '../../../../shared/atoms/photo/photo.component';
import { PhoneComponent } from '../phone/phone.component';
import { PLACES, Place } from '../../data/places';
import { rotation } from '../../data/rotation';
import { TRIAL_DAYS } from '../../data/plans';
import { shotUrl } from '../../data/shots';
import { tr } from '../../../../core/i18n/i18n';

const SLIDE_MS = 6500;

/** Un lugar y la fila de su casa en el calendario de la captura. */
interface Slide extends Place {
  readonly row: number;
}

/**
 * Portada: un paisaje de borde a borde que rota entre Canadá, Guatemala y
 * Estados Unidos, el mensaje sobre el cielo y, encima, el producto real: el
 * calendario del panel y la app de quien limpia. Al cambiar la foto, el marco
 * naranja y la bandera pasan a la fila de la casa de ese lugar.
 */
@Component({
  selector: 'app-landing-hero',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, FlagComponent, IconComponent, PhotoComponent, PhoneComponent],
  template: `
    <div class="photos" role="group" [attr.aria-label]="tr('Fotos de lugares')">
      @for (p of slides; track p.name; let i = $index) {
        <app-photo class="slide" [class.on]="i === rot.index()" [photo]="p.photo" [eager]="i === 0" [decorative]="i !== rot.index()" />
      }
    </div>

    <div class="copy land-wrap">
      <h1 class="font-display">{{ tr('Cada propiedad lista para el próximo huésped.') }}</h1>
      <p class="land-text">{{ tr('Limpieza, mantenimiento, inventario y huéspedes de tus alquileres de corto plazo, en un solo lugar.') }}</p>
      <div class="acts">
        @if (signedIn()) {
          <a routerLink="/inicio" class="cta cta-lg">{{ tr('Ir a mi panel') }}</a>
        } @else {
          <a routerLink="/registro" class="cta cta-lg">{{ tr('Crear cuenta') }}</a>
        }
        <a [routerLink]="[]" fragment="operacion" class="see">{{ tr('Ver cómo funciona') }}</a>
      </div>
      @if (!signedIn()) {
        <p class="trial">{{ tr('{0} días de prueba. Sin tarjeta.', trialDays) }}</p>
      }
    </div>

    <div class="stage land-wrap">
      <div class="panel">
        <img [src]="shot" width="2400" height="1052" decoding="async" [alt]="tr('Calendario de reservas de ARGOS: estancias de Airbnb, Booking.com y directas en cada propiedad.')" />
        <span class="mark" [style.--row]="current().row" aria-hidden="true"><app-flag [code]="current().flag" [width]="42" /></span>
      </div>
      <app-phone class="phone" clock="11:40">
        <img src="images/producto/app-limpieza.webp" width="840" height="1818" decoding="async" [alt]="tr('La app de ARGOS durante una limpieza: 5 de 14 puntos hechos y la foto que falta en el baño.')" />
      </app-phone>
    </div>

    <div class="foot land-wrap">
      <button type="button" class="press" [attr.aria-label]="rot.paused() ? tr('Seguir pasando fotos') : tr('Pausar las fotos')" (click)="rot.toggle()">
        <app-icon [name]="rot.paused() ? 'play' : 'pause'" [size]="16" />
      </button>
      <p>
        <b>{{ current().name }}, {{ current().country }}</b>
        <a [href]="current().photo.source" target="_blank" rel="noopener">{{ tr('Foto: {0} · {1}', current().photo.credit, current().photo.license) }}</a>
      </p>
    </div>
  `,
  styleUrl: './landing-hero.component.css',
})
export class LandingHeroComponent {
  protected readonly tr = tr;
  readonly signedIn = input<boolean>(false);

  protected readonly trialDays = TRIAL_DAYS;
  protected readonly shot = shotUrl('reservas');
  protected readonly slides: readonly Slide[] = [
    { ...PLACES.banff, row: 1 },
    { ...PLACES.antiguaView, row: 0 },
    { ...PLACES.miami, row: 2 },
    { ...PLACES.tremblant, row: 4 },
    { ...PLACES.laJolla, row: 3 },
  ];
  protected readonly rot = rotation(this.slides.length, SLIDE_MS);
  protected readonly current = computed(() => this.slides[this.rot.index()]);
}
