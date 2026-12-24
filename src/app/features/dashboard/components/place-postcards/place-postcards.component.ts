import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ArchCoverComponent } from '../../../../shared/molecules/arch-cover/arch-cover.component';
import { ArchKind, ArchSetting } from '../../../../shared/molecules/arch-cover/arch-scene';
import { unitLabel } from '../../../../shared/molecules/unit-tile/unit-tile.component';
import { settingOf } from '../../../properties/models/property.model';
import { MapPin } from '../../models/dashboard.model';
import { PIN_META } from '../properties-map/properties-map.component';
import { tr } from '../../../../core/i18n/i18n';

interface Card {
  readonly key: string;
  readonly name: string;
  readonly kind: ArchKind;
  readonly setting: ArchSetting;
  readonly units: readonly { pin: MapPin; label: string }[];
}

/**
 * "Tus propiedades hoy" en Inicio (segunda vuelta, 2026-12-07). Cada
 * edificio es una postal con su ilustración a acuarela y tinta, y debajo sus
 * unidades como fichas teñidas por estado: el color dice el estado, el
 * número dice cuál es. Sin códigos ni texto de estado en cada ficha (va en
 * la leyenda y al pasar el cursor). Las casas sin edificio comparten una
 * postal. En móvil van una debajo de otra, con el dibujo de lado.
 */
@Component({
  selector: 'app-place-postcards',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ArchCoverComponent],
  template: `
    <ul class="legend" [attr.aria-label]="tr('Estados de hoy')">
      @for (l of legend(); track l.status) {
        <li><i class="sw" [class]="'is-' + l.status"></i>{{ meta[l.status].label }} <b class="tabular">{{ l.count }}</b></li>
      }
    </ul>
    <div class="cards">
      @for (c of cards(); track c.key) {
        <article class="card" [attr.aria-label]="c.name">
          <div class="cover"><app-arch-cover class="block h-full" [seed]="c.name" [kind]="c.kind" [setting]="c.setting" /></div>
          <div class="body">
            <h3 class="name">{{ c.name }}</h3>
            <div class="chips">
              @for (u of c.units; track u.pin.id) {
                <button
                  type="button"
                  class="chip"
                  [class]="'is-' + u.pin.status"
                  [title]="u.pin.name + ': ' + meta[u.pin.status].label"
                  [attr.aria-label]="u.pin.name + ', ' + meta[u.pin.status].label"
                  (click)="open.emit(u.pin)"
                >
                  {{ u.label }}
                </button>
              }
            </div>
          </div>
        </article>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .legend { display: flex; flex-wrap: wrap; gap: 6px 16px; margin-bottom: 14px; font-size: 12.5px; color: var(--color-text-secondary); }
    .legend li { display: flex; align-items: center; gap: 6px; }
    .legend b { font-weight: 700; color: var(--color-primary); }
    .legend .sw { width: 12px; height: 12px; border-radius: 4px; box-shadow: inset 0 0 0 1.5px color-mix(in srgb, currentColor 45%, transparent); }
    .cards { display: grid; gap: 12px; }
    @media (min-width: 768px) { .cards { grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); align-items: start; gap: 18px; } }
    .card { display: grid; grid-template-columns: 92px minmax(0, 1fr); overflow: hidden; border-radius: var(--radius-hero);
      background: var(--color-surface); box-shadow: 0 1px 2px rgb(var(--primary-rgb) / 0.05), 0 6px 20px rgb(var(--primary-rgb) / 0.06); }
    @media (min-width: 768px) { .card { display: flex; flex-direction: column; } }
    .cover { min-height: 92px; overflow: hidden; }
    @media (min-width: 768px) { .cover { height: 116px; } }
    .body { display: flex; flex: 1; flex-direction: column; gap: 10px; padding: 12px 14px 14px; }
    @media (min-width: 768px) { .body { gap: 12px; padding: 14px 16px 16px; } }
    .name { font-family: var(--font-display); font-size: 15.5px; font-weight: 700; line-height: 1.25; color: var(--color-primary); }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .chip { max-width: 100%; height: 30px; padding: 0 11px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
      border-radius: var(--radius-field); font-size: 12.5px; font-weight: 600; font-variant-numeric: tabular-nums;
      transition: transform var(--spring-snappy-dur) var(--spring-snappy), box-shadow var(--dur-fast); }
    .chip:hover { transform: translateY(-1px); box-shadow: var(--shadow-e1); }
    .chip:active { transform: scale(.96); }
    .chip:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
    .is-ready { background: var(--color-surface); color: var(--color-primary); box-shadow: inset 0 0 0 1px var(--color-border-field); }
    .is-occupied { background: color-mix(in srgb, var(--color-primary) 12%, var(--color-surface)); color: var(--color-primary); }
    .is-cleaning { background: var(--color-warning-soft); color: #7a5418; }
    .is-incident { background: var(--color-danger-soft); color: var(--color-danger); }
    @media (prefers-reduced-motion: reduce) { .chip { transition: none; } .chip:hover, .chip:active { transform: none; } }
  `,
})
export class PlacePostcardsComponent {
  protected readonly tr = tr;
  readonly pins = input.required<readonly MapPin[]>();
  readonly open = output<MapPin>();
  protected readonly meta = PIN_META;

  /** Cuántas unidades hay en cada estado (solo los que tienen alguna). */
  protected readonly legend = computed(() =>
    (['ready', 'occupied', 'cleaning', 'incident'] as const)
      .map((status) => ({ status, count: this.pins().filter((p) => p.status === status).length }))
      .filter((l) => l.count > 0),
  );

  protected readonly cards = computed<Card[]>(() => {
    const groups = new Map<string, MapPin[]>();
    for (const p of this.pins()) groups.set(p.building ?? '', [...(groups.get(p.building ?? '') ?? []), p]);
    return [...groups]
      .sort(([a], [b]) => (!a ? 1 : !b ? -1 : a.localeCompare(b, 'es')))
      .map(([building, pins]) => {
        const zone = pins.find((p) => p.zone)?.zone ?? null;
        return {
          key: building || 'casas',
          name: building || tr('Casas'),
          kind: building ? 'tower' : 'house',
          setting: settingOf({ zone, building_name: building || null, type: building ? 'apartment' : 'house' }),
          units: pins
            .map((pin) => ({ pin, label: building ? unitLabel(pin.name, building) : pin.name }))
            .sort((x, y) => x.label.localeCompare(y.label, 'es', { numeric: true })),
        } satisfies Card;
      });
  });
}
