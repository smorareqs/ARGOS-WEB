import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DashboardStore } from '../../store/dashboard.store';
import { DashboardAlert, MapPin } from '../../models/dashboard.model';
import { SessionStore } from '../../../../core/store/session.store';
import { CanDirective } from '../../../../core/auth/can.directive';
import { MapsService } from '../../../../core/services/maps.service';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { HeaderFact, PageHeaderComponent } from '../../../../shared/molecules/page-header/page-header.component';
import { SegmentedComponent } from '../../../../shared/molecules/segmented/segmented.component';
import { DemoDataNoteComponent } from '../../../../shared/molecules/demo-data-note/demo-data-note.component';
import { TodaySummaryComponent } from '../../components/today-summary/today-summary.component';
import { FirstStepsComponent } from '../../components/first-steps/first-steps.component';
import { AttentionListComponent } from '../../components/attention-list/attention-list.component';
import { PlacePostcardsComponent } from '../../components/place-postcards/place-postcards.component';
import { TeamRankingComponent } from '../../components/team-ranking/team-ranking.component';
import { PropertiesMapComponent } from '../../components/properties-map/properties-map.component';
import { RealMapComponent } from '../../components/real-map/real-map.component';
import { ActivityFeedComponent } from '../../components/activity-feed/activity-feed.component';
import { UpcomingMaintenanceComponent } from '../../components/upcoming-maintenance/upcoming-maintenance.component';
import { LOCALE, tr } from '../../../../core/i18n/i18n';

const PLACE_VIEW_KEY = 'argos.inicio.vista';

/**
 * Screen · Inicio (W-B1), "Hoy". Tercera vuelta del 2026-12-07 ("le falta
 * jerarquía"), en tres niveles:
 *  1. El resumen del día (una cifra grande: limpiezas) y lo pendiente.
 *  2. Las postales de cada edificio con sus unidades teñidas (o el mapa).
 *  3. Una columna lateral más chica y sin tarjetas: actividad,
 *     mantenimientos y equipo. En móvil va al final.
 * Cada sección enlaza a la pantalla donde se atiende.
 */
@Component({
  selector: 'app-inicio-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DemoDataNoteComponent,
    PageHeaderComponent,
    SegmentedComponent,
    CanDirective,
    RouterLink,
    IconComponent,
    ButtonComponent,
    EmptyStateComponent,
    FirstStepsComponent,
    TodaySummaryComponent,
    AttentionListComponent,
    PlacePostcardsComponent,
    TeamRankingComponent,
    PropertiesMapComponent,
    RealMapComponent,
    ActivityFeedComponent,
    UpcomingMaintenanceComponent,
  ],
  providers: [DashboardStore],
  templateUrl: './inicio.component.html',
  styles: `
    .guide:not(:empty) { display: block; margin-bottom: 36px; }
    .layout { display: grid; gap: 40px; }
    @media (min-width: 1100px) { .layout { grid-template-columns: minmax(0, 1fr) 320px; gap: 48px; align-items: start; } }
    @media (min-width: 1440px) { .layout { grid-template-columns: minmax(0, 1fr) 360px; } }
    .layout.is-wide { grid-template-columns: minmax(0, 1fr); }
    .main, .rail { min-width: 0; }
    .sec { margin-top: 36px; }
    .sec:first-child { margin-top: 0; }
    .sec-head, .side-head { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; }
    .sec-head { margin-bottom: 14px; }
    .sec-title { display: flex; align-items: center; gap: 8px; margin-right: auto; font-family: var(--font-display);
      font-size: 21px; font-weight: 700; letter-spacing: -0.3px; color: var(--color-primary); text-wrap: balance; }
    .count { display: inline-grid; place-items: center; min-width: 24px; height: 24px; padding: 0 7px; border-radius: 99px;
      background: var(--color-action); font-family: var(--font-sans); font-size: 12.5px; font-weight: 700; color: #fff; }
    .side + .side { margin-top: 28px; padding-top: 22px; border-top: 1px solid rgb(var(--primary-rgb) / 0.1); }
    .side-head { margin-bottom: 8px; }
    .side-title { margin-right: auto; font-size: 14.5px; font-weight: 700; color: var(--color-primary); }
    .more { border-radius: 6px; font-size: 13px; font-weight: 700; color: var(--color-action); transition: color var(--dur-fast); }
    .side .more { font-size: 12.5px; font-weight: 600; color: var(--color-text-secondary); }
    .more:hover { color: var(--color-primary); }
    .more:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
    .quiet { padding: 8px 0; font-size: 13px; color: var(--color-text-secondary); }
  `,
})
export class InicioComponent {
  protected readonly tr = tr;
  protected readonly store = inject(DashboardStore);
  private readonly router = inject(Router);
  private readonly session = inject(SessionStore);
  private readonly maps = inject(MapsService);
  protected readonly mapFailed = signal(false);
  /** Mapa real de Google si el backend tiene clave (ARGOS_GOOGLE_MAPS_KEY). */
  protected readonly realMap = computed(() => this.maps.config()?.provider === 'google' && !this.mapFailed());

  protected readonly placeViews = [
    { value: 'edificios', label: tr('Edificios'), icon: 'building' as const },
    { value: 'mapa', label: tr('Mapa'), icon: 'map-pin' as const },
  ];
  /** Edificios o mapa; se recuerda en este navegador. */
  protected readonly placeView = signal<'edificios' | 'mapa'>(readPlaceView());

  private readonly today = new Intl.DateTimeFormat(LOCALE, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'America/Guatemala',
  }).format(new Date());

  protected readonly facts = computed<HeaderFact[]>(() => {
    return [{ label: this.today.charAt(0).toUpperCase() + this.today.slice(1).replace(',', '') }];
  });

  /** Cada bloque sale solo si la persona puede ver esos datos (ux-ui.md §1.4). */
  protected readonly show = computed(() => {
    const has = this.store.data()?.available;
    return {
      tasks: !!has?.tasks,
      arrivals: !!has?.reservations,
      incidents: this.session.can('maintenance.read'),
      alerts: this.session.can('alerts.read'),
      activity: this.session.can('audit.read'),
    };
  });
  /** Todavía no hay propiedades: en vez de ceros va la guía (o a quién pedírselo). */
  protected readonly starting = computed(() => {
    const d = this.store.data();
    return !!d && !d.pins.length && !d.stats.cleaningsTotal && !d.totalAlerts;
  });
  protected readonly tenant = this.session.tenant;
  protected readonly hasSummary = computed(() => this.show().tasks || this.show().arrivals || this.show().incidents);
  protected readonly hasRail = computed(() => this.show().activity || this.show().incidents || this.show().tasks);

  constructor() {
    void this.store.load();
    void this.maps.load();
  }

  /** Cada alerta lleva a la pantalla donde se resuelve. */
  protected onAlertAction(a: DashboardAlert): void {
    if (a.link) {
      void this.router.navigate([a.link.path], { queryParams: a.link.query });
      return;
    }
    const target: Record<DashboardAlert['kind'], [string, Record<string, string>]> = {
      late: ['/itinerario', { vista: 'hoy' }],
      incident: ['/mantenimiento', {}],
      maintenance: ['/mantenimiento', { tab: 'preventivos' }],
      inventory: ['/inventario', { tab: 'discrepancias' }],
    };
    const [path, queryParams] = target[a.kind];
    void this.router.navigate([path], { queryParams });
  }

  /** Abre el resumen de la unidad en Propiedades. */
  protected onPin(p: MapPin): void {
    void this.router.navigate(['/propiedades'], { queryParams: { ver: p.code } });
  }

  protected go(path: string, queryParams: Record<string, string>): void {
    void this.router.navigate([path], { queryParams });
  }

  protected setPlaceView(v: string): void {
    const view = v === 'mapa' ? 'mapa' : 'edificios';
    this.placeView.set(view);
    try {
      localStorage.setItem(PLACE_VIEW_KEY, view);
    } catch {
      /* sin almacenamiento: solo dura la visita */
    }
  }
}

function readPlaceView(): 'edificios' | 'mapa' {
  try {
    return localStorage.getItem(PLACE_VIEW_KEY) === 'mapa' ? 'mapa' : 'edificios';
  } catch {
    return 'edificios';
  }
}
