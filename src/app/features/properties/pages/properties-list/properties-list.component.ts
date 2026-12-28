import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { PropertiesStore, PropertyFilters, StatusFilter } from '../../store/properties.store';
import { Building, Property, PropertyDraft, PropertyPreset, TYPE_LABEL } from '../../models/property.model';
import { STATUS_META, statusOf } from '../../models/property-status';
import { PropertyCardComponent, placeOf } from '../../components/property-card/property-card.component';
import { PropertyDetailComponent } from '../../components/property-detail/property-detail.component';
import { PropertyFormComponent } from '../../components/property-form/property-form.component';
import { PropertyCoverComponent } from '../../components/property-cover/property-cover.component';
import { BuildingDrawerComponent } from '../../components/building-drawer/building-drawer.component';
import { PropertyGroupsComponent } from '../../components/property-groups/property-groups.component';
import { TemplatesPanelComponent } from '../../components/templates-panel/templates-panel.component';
import { CanDirective } from '../../../../core/auth/can.directive';
import { initials } from '../../../../core/store/session.store';
import { HeaderFact, PageHeaderComponent } from '../../../../shared/molecules/page-header/page-header.component';
import { FilterChipsComponent, ChipOption } from '../../../../shared/molecules/filter-chips/filter-chips.component';
import { SegmentedComponent } from '../../../../shared/molecules/segmented/segmented.component';
import { TabOption, TabsComponent } from '../../../../shared/molecules/tabs/tabs.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { AvatarStackComponent } from '../../../../shared/molecules/avatar-stack/avatar-stack.component';
import { DrawerComponent } from '../../../../shared/organisms/drawer/drawer.component';
import { CellDefDirective, DataTableComponent, TableColumn } from '../../../../shared/organisms/data-table/data-table.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { InputComponent } from '../../../../shared/atoms/input/input.component';
import { SelectComponent } from '../../../../shared/atoms/select/select.component';
import { BadgeComponent } from '../../../../shared/atoms/badge/badge.component';
import { PHOTOS } from '../../../../shared/media/photos';
import { ModuleStartComponent, StartStep } from '../../../../shared/molecules/module-start/module-start.component';
import { tr } from '../../../../core/i18n/i18n';

type Tab = 'propiedades' | 'checklists';
type View = 'edificios' | 'fotos' | 'tabla';

/**
 * Screen · Propiedades (W-C1) y Checklists (W-C4) como pestañas. list-page:
 * filtros con estado en la URL, tres vistas (`?vista=`): por edificio (la de
 * inicio desde 2026-12-07: cada edificio con sus unidades, W-C3), fotos y
 * tabla. Drawer de resumen que mantiene la lista detrás (`?ver=CODIGO`) y
 * "Abrir ficha" (W-C2, /propiedades/CODIGO). `?seccion=edificios` (la
 * pestaña de antes) cae en la vista por edificio.
 */
@Component({
  selector: 'app-properties-list-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    PropertyCardComponent,
    PropertyDetailComponent,
    PropertyFormComponent,
    PropertyCoverComponent,
    BuildingDrawerComponent,
    PropertyGroupsComponent,
    TemplatesPanelComponent,
    CanDirective,
    PageHeaderComponent,
    FilterChipsComponent,
    SegmentedComponent,
    TabsComponent,
    EmptyStateComponent,
    AvatarStackComponent,
    DrawerComponent,
    DataTableComponent,
    CellDefDirective,
    ButtonComponent,
    IconComponent,
    InputComponent,
    SelectComponent,
    BadgeComponent,
    ModuleStartComponent,
  ],
  providers: [PropertiesStore],
  templateUrl: './properties-list.component.html',
})
export class PropertiesListComponent {
  protected readonly tr = tr;
  protected readonly store = inject(PropertiesStore);
  private readonly router = inject(Router);

  /** Query params (withComponentInputBinding): el estado vive en la URL. */
  readonly q = input<string | undefined>();
  readonly estado = input<string | undefined>();
  readonly edificio = input<string | undefined>();
  readonly vista = input<string | undefined>();
  readonly ver = input<string | undefined>();
  readonly seccion = input<string | undefined>();
  /** `?crear=1` abre el alta de la sección (lo usa la guía de Inicio). */
  readonly crear = input<string | undefined>();

  protected readonly buildingDrawer = viewChild(BuildingDrawerComponent);
  protected readonly templatesPanel = viewChild(TemplatesPanelComponent);

  protected readonly search = signal('');
  protected readonly creating = signal(false);
  protected readonly preset = signal<PropertyPreset | null>(null);

  protected readonly tab = computed<Tab>(() => (this.seccion() === 'checklists' ? 'checklists' : 'propiedades'));
  protected readonly tabOptions = computed<TabOption[]>(() => [
    { value: 'propiedades', ink: 'house', label: tr('Propiedades'), count: this.store.loading() ? null : this.store.items().length },
    { value: 'checklists', ink: 'clipboard', label: tr('Checklists'), count: this.store.loading() ? null : this.store.templates().length },
  ]);

  protected readonly facts = computed<HeaderFact[]>(() => {
    if (this.store.loading()) return [{ label: tr('Cargando tus propiedades…') }];
    const s = this.store.summary();
    const facts: HeaderFact[] = [
      { value: s.active, label: s.active === 1 ? tr('activa') : tr('activas') },
      { value: s.buildings, label: s.buildings === 1 ? tr('edificio') : tr('edificios') },
    ];
    if (s.unassigned) facts.push({ value: s.unassigned, label: tr('sin asignar'), tone: 'warn' });
    return facts;
  });

  /** Ni propiedades ni edificios: va el arranque en vez de la lista con filtros. */
  protected readonly starting = computed(() => !this.store.loading() && !this.store.error() && !this.store.items().length && !this.store.buildings().length);
  protected readonly startPhoto = PHOTOS.whiteVilla;
  protected readonly startSteps: readonly StartStep[] = [
    { ink: 'house', title: tr('Le pones código y nombre'), text: tr('Con eso basta. La foto, la dirección y el acceso los agregas cuando quieras.') },
    { ink: 'people', title: tr('Eliges quién trabaja ahí'), text: tr('Esas personas ven la propiedad en su teléfono.') },
    { ink: 'clipboard', title: tr('Le das su lista de limpieza'), text: tr('Qué revisar y de qué pedir foto cada vez.') },
  ];

  protected readonly filters = computed<PropertyFilters>(() => ({
    q: this.q() ?? '',
    status: (this.estado() as StatusFilter) ?? 'all',
    building: this.edificio() ?? 'all',
  }));
  protected readonly view = computed<View>(() => {
    const v = this.vista();
    return v === 'tabla' ? 'tabla' : v === 'fotos' || v === 'tarjetas' ? 'fotos' : 'edificios';
  });
  /** Búsqueda o estado (el edificio no cuenta: en la vista por edificio enfoca un grupo). */
  protected readonly filtered = computed(() => !!this.q()?.trim() || (this.estado() ?? 'all') !== 'all');
  protected readonly results = computed(() => this.store.apply(this.filters()));

  protected readonly chips = computed<ChipOption[]>(() => {
    const today: [StatusFilter, string, string][] = this.store.hasToday()
      ? [
          ['ready', tr('Listas'), STATUS_META.ready.dot],
          ['cleaning', tr('En limpieza'), STATUS_META.cleaning.dot],
          ['pending', tr('Por limpiar'), STATUS_META.pending.dot],
          ['occupied', tr('Ocupadas'), STATUS_META.occupied.dot],
        ]
      : [];
    const all: [StatusFilter, string, string?][] = [
      ['all', tr('Todas##propiedades')],
      ...today,
      ['active', tr('Activas'), STATUS_META.active.dot],
      ['unassigned', tr('Sin asignados'), 'var(--color-warning)'],
      ['no-checklist', tr('Sin checklist'), 'var(--color-warning)'],
      ['no-access', tr('Falta cómo entrar')],
      ['inactive', tr('Inactivas')],
    ];
    const counts = this.store.counts(this.filters(), all.map(([k]) => k));
    return all
      .filter(([k]) => k === 'all' || k === 'active' || counts[k] > 0 || k === this.filters().status)
      .map(([value, label, dot]) => ({ value, label, count: counts[value], dot }));
  });

  protected readonly buildingOptions = computed(() => [
    { value: 'all', label: tr('Todos los edificios') },
    ...this.store.buildings().map((b) => ({ value: b.id, label: b.name })),
  ]);

  protected readonly viewOptions = [
    { value: 'edificios', label: tr('Por edificio'), icon: 'building' as const },
    { value: 'fotos', label: tr('Fotos'), icon: 'grid' as const },
    { value: 'tabla', label: tr('Tabla'), icon: 'list' as const },
  ];

  protected readonly selected = computed(() => {
    const code = this.ver();
    return code ? (this.store.items().find((p) => p.code === code) ?? null) : null;
  });

  protected readonly columns: TableColumn<Property>[] = [
    { key: 'name', label: tr('Propiedad'), sortable: true, value: (p) => p.code },
    { key: 'building', label: tr('Edificio o zona'), sortable: true, priority: 'lg', value: (p) => placeOf(p) },
    { key: 'assigned', label: tr('Asignados'), priority: 'md', sortable: true, value: (p) => p.assigned.length },
    { key: 'checklist', label: tr('Checklist'), priority: 'lg', sortable: true, value: (p) => p.checklist_template_name ?? '' },
    { key: 'access', label: tr('Acceso'), priority: 'md', align: 'center' },
    { key: 'status', label: tr('Estado'), sortable: true, value: (p) => statusOf(p).label },
  ];
  protected readonly rowKey = (p: Property) => p.code;
  protected readonly statusOf = statusOf;
  protected readonly place = placeOf;
  protected readonly typeName = (p: Property) => TYPE_LABEL[p.type];
  protected readonly stack = (p: Property) => p.assigned.map((a) => ({ name: a.full_name, initials: initials(a.full_name) }));

  constructor() {
    void this.store.load();

    // `?crear=1`: abre el alta cuando la sección ya está en pantalla y limpia la URL.
    effect(() => {
      if (!this.crear() || this.store.loading() || !this.store.canManage()) return;
      const panel = this.templatesPanel();
      if (this.tab() === 'checklists' && !panel) return;
      untracked(() => {
        if (panel) panel.openCreate();
        else this.openCreate();
        this.setParam('crear', null);
      });
    });

    // La caja de búsqueda escribe en la URL con 300 ms de retardo (ux-ui.md §3.2).
    effect(() => {
      const fromUrl = this.q() ?? '';
      untracked(() => {
        if (fromUrl !== this.search()) this.search.set(fromUrl);
      });
    });
    let timer: ReturnType<typeof setTimeout> | undefined;
    effect(() => {
      const text = this.search();
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (text !== (untracked(this.q) ?? '')) this.setParam('q', text.trim() ? text : null);
      }, 300);
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(timer));
  }

  protected setParam(key: string, value: string | null): void {
    void this.router.navigate([], { queryParams: { [key]: value }, queryParamsHandling: 'merge', replaceUrl: key !== 'ver' });
  }

  protected setTab(v: string): void {
    void this.router.navigate([], { queryParams: { seccion: v === 'propiedades' ? null : v } });
  }

  protected setStatus(v: string): void {
    this.setParam('estado', v === 'all' ? null : v);
  }

  protected setBuilding(v: string): void {
    this.setParam('edificio', v === 'all' ? null : v);
  }

  protected setView(v: string): void {
    this.setParam('vista', v === 'edificios' ? null : v);
  }

  protected clearFilters(): void {
    this.search.set('');
    void this.router.navigate([], { queryParams: { vista: this.vista() ?? null }, replaceUrl: true });
  }

  protected openProperty(p: Property): void {
    this.setParam('ver', p.code);
  }

  protected openFicha(p: Property): void {
    void this.router.navigate(['/propiedades', p.code]);
  }

  protected closeDetail(open: boolean): void {
    if (!open) this.setParam('ver', null);
  }

  /** Alta; desde un edificio arranca con su edificio, el tipo más común y el prefijo de código de sus unidades. */
  protected openCreate(building?: Building | null): void {
    this.store.clearSaveError();
    this.preset.set(building ? this.presetFor(building) : null);
    this.creating.set(true);
  }

  private presetFor(b: Building): PropertyPreset {
    const units = this.store.items().filter((p) => p.building_id === b.id);
    const tally = new Map<Property['type'], number>();
    for (const p of units) tally.set(p.type, (tally.get(p.type) ?? 0) + 1);
    const type = [...tally].sort((x, y) => y[1] - x[1])[0]?.[0] ?? 'apartment';
    const prefixes = new Set(units.map((p) => (p.code.includes('-') ? p.code.slice(0, p.code.lastIndexOf('-') + 1) : '')));
    const code = prefixes.size === 1 ? [...prefixes][0] : '';
    return { building_id: b.id, type, code: code || undefined };
  }

  protected async create(draft: PropertyDraft): Promise<void> {
    const created = await this.store.create(draft);
    if (created) this.creating.set(false);
  }

  /** Abre "Nueva tarea" en el Itinerario con esta propiedad elegida. */
  protected schedule(p: Property): void {
    void this.router.navigate(['/itinerario'], { queryParams: { nueva: p.code } });
  }
}
