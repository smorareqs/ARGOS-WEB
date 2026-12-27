import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { FlagComponent } from '../../../../shared/atoms/flag/flag.component';
import { PhotoComponent } from '../../../../shared/atoms/photo/photo.component';
import { PhoneComponent } from '../phone/phone.component';
import { DAY } from '../../data/day';
import { KeyLine, keyLine } from './key-line';
import { tr } from '../../../../core/i18n/i18n';

/** Altura de la pantalla (0–1) donde se está leyendo. */
const READING = 0.6;

/**
 * La pieza principal de la landing: las cuatro horas entre una salida y la
 * siguiente llegada, contadas con las pantallas reales de cada persona. La
 * línea es la greca del símbolo: avanza con el scroll, da una vuelta en cada
 * hora y termina dibujando la casa. A la derecha, el teléfono, el lugar y el
 * reloj cambian con la hora que se está leyendo; en móvil cada hora trae el suyo.
 */
@Component({
  selector: 'app-four-hours',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, FlagComponent, PhotoComponent, PhoneComponent],
  template: `
    <div class="land-wrap head">
      <h2 class="land-h2">{{ tr('Entre una salida y la siguiente llegada hay cuatro horas.') }}</h2>
      <p class="land-text">{{ tr('Así pasan en una casa de Antigua, vistas desde el teléfono de cada persona.') }}</p>
    </div>

    <div class="hours">
      <div class="col">
        <ol #list>
          @for (s of steps; track s.time; let i = $index) {
            <li [class.on]="i === active()">
              <p class="time">{{ s.time }}</p>
              <h3 class="land-h3">{{ s.title }}</h3>
              <p class="land-text">{{ s.text }}</p>
              <p class="who">
                <app-avatar [initials]="s.initials" [name]="s.who" [size]="46" />
                <span><b>{{ s.who }}</b>{{ s.role }}</span>
              </p>
              <div class="mob">
                <app-photo class="ph" [photo]="s.photo" [decorative]="true" sizes="92vw" />
                <app-phone [clock]="s.time" [light]="!!s.light"><img [src]="url(s.shot)" width="840" height="1818" loading="lazy" decoding="async" [alt]="s.alt" /></app-phone>
              </div>
            </li>
          }
          <li class="end"><p class="land-h3">{{ tr('La casa quedó lista y nadie tuvo que preguntar.') }}</p></li>
        </ol>
        @if (line(); as l) {
          <svg class="line" aria-hidden="true">
            <path class="track" [attr.d]="l.d" />
            <path class="run" [attr.d]="l.d" [attr.stroke-dasharray]="l.total" [style.stroke-dashoffset]="l.total - drawn()" />
          </svg>
        }
      </div>

      <div class="stage">
        @for (s of steps; track s.time; let i = $index) {
          @if (i <= near()) {
            <app-photo class="ph" [class.on]="i === active()" [photo]="s.photo" [decorative]="true" sizes="55vw" />
          }
        }
        <app-phone class="phone" [clock]="steps[active()].time" [light]="!!steps[active()].light">
          <div class="screens">
            @for (s of steps; track s.time; let i = $index) {
              @if (i <= near()) {
                <img [src]="url(s.shot)" [class.on]="i === active()" width="840" height="1818" decoding="async" [alt]="i === active() ? s.alt : ''" />
              }
            }
          </div>
        </app-phone>
        <p class="where"><app-flag code="gt" [width]="24" /> {{ tr('Casa del Arco, Antigua') }}</p>
      </div>
    </div>
  `,
  styleUrl: './four-hours.component.css',
})
export class FourHoursComponent {
  protected readonly tr = tr;
  protected readonly steps = DAY;

  protected readonly active = signal(0);
  /** Hasta qué hora se cargan imágenes: la que sigue ya está lista al llegar. */
  protected readonly near = signal(-1);
  protected readonly line = signal<KeyLine | null>(null);
  protected readonly drawn = signal(0);

  private readonly list = viewChild.required<ElementRef<HTMLOListElement>>('list');
  private marks: readonly number[] = [];
  private frame = 0;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const ol = this.list().nativeElement;
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const read = () => {
        this.frame = 0;
        const line = this.line();
        if (!line) return;
        const y = window.innerHeight * READING - ol.getBoundingClientRect().top;
        this.drawn.set(still ? line.total : line.at(y));
        const i = Math.max(0, this.marks.filter((m) => m <= y).length - 1);
        this.active.set(i);
        this.near.update((n) => Math.max(n, y > -window.innerHeight ? i + 1 : -1));
      };
      const onScroll = () => {
        if (!this.frame) this.frame = requestAnimationFrame(read);
      };
      const resize = new ResizeObserver(() => {
        this.measure(ol);
        read();
      });
      resize.observe(ol);
      window.addEventListener('scroll', onScroll, { passive: true });
      destroyRef.onDestroy(() => {
        resize.disconnect();
        cancelAnimationFrame(this.frame);
        window.removeEventListener('scroll', onScroll);
      });
    });
  }

  protected url(shot: string): string {
    return `images/producto/${shot}.webp`;
  }

  /** La greca mide lo mismo que las cifras: cuatro pasos, del pie al tope. */
  private measure(ol: HTMLElement): void {
    const top = ol.getBoundingClientRect().top;
    const middle = (el: Element) => {
      const r = el.getBoundingClientRect();
      return r.top - top + r.height / 2;
    };
    const times = [...ol.querySelectorAll('.time')];
    const step = (parseFloat(getComputedStyle(times[0]).fontSize) * 0.71) / 4;
    const stroke = step * 0.46;
    this.marks = times.map((t) => middle(t) - step * 2);
    const floor = middle(ol.querySelector('.end p')!) + (18 * stroke) / 4.6;
    this.line.set(keyLine(this.marks, floor, step * 0.9 + stroke, step, stroke));
    ol.parentElement!.style.setProperty('--stroke', `${stroke.toFixed(1)}px`);
  }
}
