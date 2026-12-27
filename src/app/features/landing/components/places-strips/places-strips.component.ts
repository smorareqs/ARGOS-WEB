import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FlagComponent } from '../../../../shared/atoms/flag/flag.component';
import { PhotoComponent } from '../../../../shared/atoms/photo/photo.component';
import { PLACES, Place } from '../../data/places';
import { LANGS, tr } from '../../../../core/i18n/i18n';

/**
 * Siete lugares de tres países, uno al lado del otro y de borde a borde. El que
 * se señala se abre; en el teléfono se pasan con el dedo.
 */
@Component({
  selector: 'app-places-strips',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FlagComponent, PhotoComponent],
  template: `
    <section aria-labelledby="places-title">
      <div class="land-wrap top">
        <h2 id="places-title" class="land-h2">{{ tr('De Antigua a Banff, la misma forma de trabajar.') }}</h2>
        <div>
          <p class="land-text">{{ tr('Cada persona ve el panel en su idioma, y la app sigue funcionando sin señal: en una cabaña de montaña o en el sótano de un edificio.') }}</p>
          <ul class="langs">
            @for (l of languages; track l.code) {
              <li [attr.lang]="l.code"><app-flag [code]="l.flag" [width]="30" />{{ l.label }}</li>
            }
          </ul>
        </div>
      </div>
      <div class="strips">
        @for (p of places; track p.name; let i = $index) {
          <button type="button" class="strip" [class.on]="i === open()" [attr.aria-pressed]="i === open()" (click)="open.set(i)" (pointerenter)="hover($event, i)">
            <app-photo class="ph" [photo]="p.photo" [decorative]="true" sizes="(min-width: 900px) 50vw, 80vw" />
            <span class="tag"><app-flag [code]="p.flag" [width]="36" /><b>{{ p.name }}</b> <span>{{ p.country }}</span></span>
          </button>
        }
      </div>
    </section>
  `,
  styles: `
    :host { display: block; }
    .top { display: grid; gap: 22px; }
    .top p { max-width: 32em; color: var(--color-text-body); }
    .langs { display: flex; flex-wrap: wrap; gap: 12px 26px; margin-top: 20px; font-size: 16px; font-weight: 700; }
    .langs li { display: flex; align-items: center; gap: 10px; }
    .strips { display: flex; gap: 6px; height: 460px; margin-top: 36px; padding-inline: 20px; overflow-x: auto; scroll-snap-type: x mandatory; scroll-padding-inline: 20px; scrollbar-width: none; }
    .strip { position: relative; flex: 0 0 78vw; overflow: hidden; border-radius: 10px; scroll-snap-align: start; background: var(--color-primary); text-align: left; color: #fff; }
    .ph { position: absolute; inset: 0; background: transparent; }
    .strip::after { content: ''; position: absolute; inset: auto 0 0; height: 200px; background: linear-gradient(rgb(0 29 35 / 0), rgb(0 29 35 / 0.82)); }
    .tag { position: absolute; bottom: 20px; left: 20px; z-index: 1; display: grid; justify-items: start; font-size: 14px; line-height: 1.3; white-space: nowrap; }
    .tag app-flag { margin-bottom: 12px; border-radius: 4px; }
    .tag b { font-size: 19px; }
    .strip:focus-visible { outline-offset: -5px; outline-width: 3px; }
    @media (min-width: 900px) {
      .top { grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); align-items: end; gap: 60px; }
      .strips { height: clamp(460px, 42vw, 980px); margin-top: clamp(48px, 4.6vw, 100px); padding: 0; overflow: hidden; }
      .strip { flex: 1 1 0; border-radius: 0; transition: flex-grow 720ms var(--spring-gentle); }
      .strip.on { flex-grow: 4.4; }
      /* La foto mide siempre lo mismo: la franja la descubre, no la estira. */
      .ph { inset: 0 auto 0 50%; width: 47vw; transform: translateX(-50%); }
      .tag { left: 16px; right: 8px; bottom: 26px; white-space: normal; }
      .tag b { font-size: clamp(15.5px, 1.15vw, 23px); line-height: 1.2; }
    }
    @media (prefers-reduced-motion: reduce) { .strip { transition: none; } }
  `,
})
export class PlacesStripsComponent {
  protected readonly tr = tr;
  protected readonly languages = LANGS;
  protected readonly places: readonly Place[] = [PLACES.antigua, PLACES.banff, PLACES.miami, PLACES.quebec, PLACES.laJolla, PLACES.tremblant, PLACES.atitlan];
  protected readonly open = signal(1);

  /** Con ratón basta señalar; con el dedo, tocar. */
  protected hover(e: PointerEvent, i: number): void {
    if (e.pointerType === 'mouse') this.open.set(i);
  }
}
