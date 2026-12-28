import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { initials } from '../../../../core/store/session.store';
import { ArchCoverComponent } from '../../../../shared/molecules/arch-cover/arch-cover.component';
import { UnitState, UnitTileComponent, unitLabel } from '../../../../shared/molecules/unit-tile/unit-tile.component';
import { InkToolComponent } from '../../../../shared/atoms/ink-tool/ink-tool.component';
import { BadgeComponent } from '../../../../shared/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { Building, Property, TYPE_LABEL, TodayStatus, settingOf } from '../../models/property.model';
import { STATUS_META, gapsOf } from '../../models/property-status';
import { isOne, tr } from '../../../../core/i18n/i18n';

interface GroupFact {
  readonly value: number | string;
  readonly label: string;
  readonly dot?: string;
  readonly tone?: 'warn' | 'bad' | 'muted';
}

interface Unit {
  readonly p: Property;
  readonly label: string;
  readonly meta: string;
  readonly state: UnitState | null;
  readonly people: { name: string; initials: string }[];
}

interface Group {
  readonly key: string;
  readonly building: Building | null;
  readonly units: readonly Unit[];
  readonly facts: readonly GroupFact[];
}

const TODAY: [TodayStatus, string, string][] = [
  ['ready', tr('lista'), tr('listas')],
  ['cleaning', tr('en limpieza'), tr('en limpieza')],
  ['pending', tr('por limpiar'), tr('por limpiar')],
  ['occupied', tr('ocupada'), tr('ocupadas')],
];
const GAP_LABEL: Record<string, string> = { [tr('Sin asignados')]: tr('sin asignar'), [tr('Sin checklist')]: tr('sin checklist'), [tr('Falta cómo entrar')]: tr('sin cómo entrar') };
/**
 * Vista "Por edificio" de Propiedades (2026-12-07). Cada edificio con sus
 * unidades en una grilla (1102, 207, Hab. 3…), como los complejos de Guesty,
 * las unidades de Hostaway y la grilla de habitaciones de Mews. La cabecera
 * de cada edificio resume cuántas unidades hay y qué les falta. Las casas sin
 * edificio van al final. Con filtros solo se ven los edificios con
 * coincidencias.
 */
@Component({
  selector: 'app-property-groups',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ArchCoverComponent, UnitTileComponent, InkToolComponent, BadgeComponent, ButtonComponent, IconComponent],
  template: `
    @for (g of groups(); track g.key; let gi = $index) {
      <section class="group reveal" [style.--i]="gi" [attr.aria-labelledby]="'grupo-' + g.key">
        <header class="flex items-center gap-3.5">
          <div class="thumb" [class.is-off]="g.building && !g.building.is_active">
            @if (g.building; as b) {
              <app-arch-cover class="block h-full" [seed]="b.name" kind="tower" [setting]="setting(b)" />
            } @else {
              <app-ink-tool name="house" [size]="34" />
            }
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h2 class="name" [id]="'grupo-' + g.key">{{ g.building?.name ?? tr('Casas y unidades sueltas') }}</h2>
              @if (g.building && !g.building.is_active) {
                <app-badge tone="muted" icon="ban" size="sm">{{ tr('Inactivo') }}</app-badge>
              }
              @if (canManage() && g.building; as b) {
                <app-button class="-my-1 shrink-0" variant="ghost" size="sm" [ariaLabel]="tr('Editar {0}', b.name)" (pressed)="editBuilding.emit(b)"><app-icon name="pencil" [size]="15" /> {{ tr('Editar') }}</app-button>
              }
            </div>
            <ul class="facts">
              <li class="where">{{ where(g.building) }}</li>
              @for (f of g.facts; track f.label) {
                <li [class]="f.tone ? 'is-' + f.tone : ''">
                  @if (f.dot) {
                    <i [style.background]="f.dot"></i>
                  }
                  <b class="tabular">{{ f.value }}</b> {{ f.label }}
                </li>
              }
            </ul>
          </div>
        </header>

        <div class="units mt-3.5">
          @for (u of g.units; track u.p.id) {
            <app-unit-tile
              [label]="u.label"
              [code]="u.p.code"
              [meta]="u.meta"
              [state]="u.state"
              [people]="u.people"
              [incidents]="u.p.open_incidents ?? 0"
              [off]="!u.p.is_active"
              [current]="activeCode() === u.p.code"
              [fresh]="justCreated() === u.p.id"
              (pressed)="open.emit(u.p)"
            />
          }
          @if (canManage() && !filtered() && (!g.building || g.building.is_active)) {
            <button type="button" class="add" (click)="addUnit.emit(g.building)">
              <app-icon name="plus" [size]="18" />
              <span>{{ g.units.length ? (g.building ? tr('Agregar unidad') : tr('Agregar casa')) : tr('Agregar la primera unidad') }}</span>
            </button>
          } @else if (!g.units.length) {
            <p class="py-6 text-[13px] text-text-secondary">{{ tr('Este edificio todavía no tiene unidades.') }}</p>
          }
        </div>
      </section>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 28px; }
    .group + .group { padding-top: 24px; border-top: 1px solid var(--color-border-card); }
    .thumb { display: grid; flex-shrink: 0; place-items: center; width: 52px; height: 52px; overflow: hidden;
      border-radius: var(--radius-tile); background: var(--color-teal-washed); box-shadow: var(--shadow-e1); }
    .thumb.is-off { filter: grayscale(.85) opacity(.75); }
    .name { font-family: var(--font-display); font-size: 18px; font-weight: 700; line-height: 1.2; letter-spacing: -0.3px; color: var(--color-primary); }
    .facts { display: flex; flex-wrap: wrap; gap: 2px 14px; margin-top: 3px; font-size: 12.5px; color: var(--color-text-body); }
    .facts b { color: var(--color-primary); font-weight: 700; }
    .facts i { display: inline-block; width: 7px; height: 7px; margin-right: 5px; border-radius: 50%; vertical-align: 1px; }
    .facts .where { color: var(--color-text-secondary); }
    .facts .is-warn, .facts .is-warn b { color: var(--color-warning); }
    .facts .is-bad, .facts .is-bad b { color: var(--color-danger); }
    .facts .is-muted, .facts .is-muted b { color: var(--color-text-muted); }
    .units { display: grid; grid-template-columns: repeat(auto-fill, minmax(176px, 1fr)); gap: 10px; }
    @media (max-width: 420px) { .units { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .add { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; min-height: 116px; padding: 12px;
      border: 1.5px dashed var(--color-border-field); border-radius: var(--radius-tile); color: var(--color-text-secondary);
      font-size: 12.5px; font-weight: 600; transition: border-color var(--dur-fast), color var(--dur-fast), background var(--dur-fast); }
    .add:hover { border-color: var(--color-teal-muted); color: var(--color-primary); background: var(--color-surface-soft); }
    .add:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
  `,
})
export class PropertyGroupsComponent {
  protected readonly tr = tr;
  /** Propiedades ya filtradas. */
  readonly properties = input.required<readonly Property[]>();
  /** Todas, para saber cuántas tiene cada edificio sin filtros. */
  readonly all = input.required<readonly Property[]>();
  readonly buildings = input.required<readonly Building[]>();
  /** Hay búsqueda o filtro de estado: se esconden los edificios vacíos. */
  readonly filtered = input<boolean>(false);
  /** Filtro por edificio: solo ese grupo, aunque esté vacío. */
  readonly onlyBuilding = input<string | null>(null);
  readonly canManage = input<boolean>(false);
  readonly activeCode = input<string | null>(null);
  readonly justCreated = input<string | null>(null);

  readonly open = output<Property>();
  readonly addUnit = output<Building | null>();
  readonly editBuilding = output<Building>();

  protected readonly groups = computed<Group[]>(() => {
    const props = this.properties();
    const filtered = this.filtered();
    const only = this.onlyBuilding();
    const known = new Set(this.buildings().map((b) => b.id));
    const byBuilding = new Map<string, Property[]>();
    const loose: Property[] = [];
    for (const p of props) {
      if (p.building_id && known.has(p.building_id)) byBuilding.set(p.building_id, [...(byBuilding.get(p.building_id) ?? []), p]);
      else loose.push(p);
    }
    const totals = new Map<string, number>();
    for (const p of this.all()) if (p.building_id) totals.set(p.building_id, (totals.get(p.building_id) ?? 0) + 1);

    const groups: Group[] = [...this.buildings()]
      .filter((b) => (only ? b.id === only : byBuilding.has(b.id) || (!filtered && b.is_active)))
      .sort((a, b) => Number(b.is_active) - Number(a.is_active) || a.name.localeCompare(b.name, 'es'))
      .map((b) => this.group(b.id, b, byBuilding.get(b.id) ?? [], filtered ? (totals.get(b.id) ?? 0) : null));
    if (loose.length && !only) groups.push(this.group('sueltas', null, loose, null));
    return groups;
  });

  protected setting(b: Building) {
    return settingOf({ zone: b.zone, building_name: b.name, type: 'apartment' });
  }

  protected where(b: Building | null): string {
    if (!b) return tr('Sin edificio');
    return [b.address, b.zone].filter(Boolean).join(', ') || tr('Sin dirección');
  }

  private group(key: string, b: Building | null, props: readonly Property[], total: number | null): Group {
    const units = props
      .map((p) => this.unit(p, b))
      .sort((x, y) => Number(y.p.is_active) - Number(x.p.is_active) || x.label.localeCompare(y.label, 'es', { numeric: true }));
    const n = props.length;
    const noun = b ? (isOne(n) && total === null ? tr('unidad') : tr('unidades')) : isOne(n) ? tr('propiedad') : tr('propiedades');
    const facts: GroupFact[] = [{ value: total !== null && total !== n ? tr('{0} de {1}', n, total) : n, label: noun }];
    const active = props.filter((p) => p.is_active);
    for (const [status, one, many] of TODAY) {
      const c = active.filter((p) => p.today_status === status).length;
      if (c) facts.push({ value: c, label: c === 1 ? one : many, dot: STATUS_META[status].dot });
    }
    const incidents = active.reduce((sum, p) => sum + (p.open_incidents ?? 0), 0);
    if (incidents) facts.push({ value: incidents, label: incidents === 1 ? tr('incidencia') : tr('incidencias'), tone: 'bad' });
    for (const [gap, label] of Object.entries(GAP_LABEL)) {
      const c = active.filter((p) => gapsOf(p).includes(gap)).length;
      if (c) facts.push({ value: c, label, tone: 'warn' });
    }
    const off = n - active.length;
    if (off) facts.push({ value: off, label: off === 1 ? tr('inactiva') : tr('inactivas'), tone: 'muted' });
    return { key, building: b, units, facts };
  }

  private unit(p: Property, b: Building | null): Unit {
    const type = TYPE_LABEL[p.type];
    const meta = b
      ? p.bedrooms && p.type !== 'room'
        ? tr('{0}, {1} hab.', type, p.bedrooms)
        : type
      : [type, p.zone ?? p.building_zone].filter(Boolean).join(tr(' en '));
    return {
      p,
      label: unitLabel(p.name, b?.name),
      meta,
      state: stateOf(p),
      people: p.assigned.map((a) => ({ name: a.full_name, initials: initials(a.full_name) })),
    };
  }
}

/** Lo que dice la ficha: estado del día, lo que falta o nada si está al día. */
function stateOf(p: Property): UnitState | null {
  if (!p.is_active) return { label: tr('Inactiva##propiedad'), dot: 'var(--color-text-muted)', tone: 'muted' };
  if (p.today_status) {
    const m = STATUS_META[p.today_status];
    return { label: m.label, dot: m.dot };
  }
  const gaps = gapsOf(p);
  if (gaps.length) return { label: gaps.length > 1 ? `${gaps[0]} +${gaps.length - 1}` : gaps[0], dot: 'var(--color-warning)', tone: 'warn' };
  return null;
}
