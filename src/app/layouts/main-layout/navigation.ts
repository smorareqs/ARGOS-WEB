import { FeatureFlag, Permission } from '../../core/auth/permissions';
import { SidebarSection } from '../../shared/organisms/sidebar/sidebar.component';
import { IconName } from '../../shared/atoms/icon/icon.component';
import { InkIconName } from '../../shared/atoms/ink-icon/ink-icon.component';
import { tr } from '../../core/i18n/i18n';

interface NavEntry {
  readonly label: string;
  readonly icon: IconName;
  /** Dibujo a tinta de la sección en el menú. */
  readonly ink: InkIconName;
  readonly route: string;
  /** Basta con uno de estos permisos. */
  readonly anyOf?: readonly Permission[];
  readonly feature?: FeatureFlag;
  readonly soon?: boolean;
}

interface NavGroup {
  readonly label: string | null;
  readonly items: readonly NavEntry[];
}

/**
 * Navegación del portal (ux-ui.md §4.2): orden fijo y cada entrada aparece
 * solo si el rol tiene el permiso y la bandera del tenant está activa.
 * `soon` marca módulos de fases siguientes.
 */
const NAV: readonly NavGroup[] = [
  {
    label: null,
    items: [{ label: tr('Inicio'), icon: 'home', ink: 'sun', route: '/inicio' }],
  },
  {
    label: tr('Operación'),
    items: [
      { label: tr('Propiedades'), icon: 'building', ink: 'house', route: '/propiedades', anyOf: ['properties.read'] },
      { label: tr('Itinerario'), icon: 'itinerary', ink: 'clipboard', route: '/itinerario', anyOf: ['tasks.read'] },
      { label: tr('Inventario'), icon: 'inventory', ink: 'box', route: '/inventario', anyOf: ['inventory.read'] },
      { label: tr('Mantenimiento'), icon: 'maintenance', ink: 'wrench', route: '/mantenimiento', anyOf: ['maintenance.read'] },
      { label: tr('Reservas'), icon: 'calendar-check', ink: 'suitcase', route: '/reservas', anyOf: ['reservations.read'], feature: 'reservations' },
      { label: tr('Áreas comunes'), icon: 'umbrella', ink: 'umbrella', route: '/areas-comunes', anyOf: ['shared_areas.read'], feature: 'shared_areas' },
      { label: tr('Parqueos'), icon: 'car', ink: 'car', route: '/parqueos', anyOf: ['parking.read'], feature: 'parking' },
      { label: tr('Chat'), icon: 'chat', ink: 'chat', route: '/chat', anyOf: ['chat.internal', 'chat.guest'] },
    ],
  },
  {
    label: tr('Equipo'),
    items: [
      { label: tr('Colaboradores'), icon: 'employees', ink: 'people', route: '/colaboradores', anyOf: ['users.read'] },
      { label: tr('RRHH'), icon: 'badge', ink: 'badge', route: '/rrhh', anyOf: ['hr.attendance.manage', 'hr.payroll.manage', 'hr.payroll.export', 'hr.disciplinary.manage', 'hr.requests.team', 'hr.requests.manage', 'hr.evaluations.team', 'hr.evaluations.manage', 'hr.schedules.manage', 'hr.schedules.team'] },
      { label: tr('Métricas'), icon: 'metrics', ink: 'chart', route: '/metricas', anyOf: ['metrics.team', 'metrics.all'] },
    ],
  },
  {
    label: tr('Control'),
    items: [
      { label: tr('Alertas'), icon: 'bell', ink: 'bell', route: '/alertas', anyOf: ['alerts.read'] },
      { label: tr('Bitácora'), icon: 'logbook', ink: 'notebook', route: '/bitacora', anyOf: ['audit.read'] },
      { label: tr('Configuración'), icon: 'settings', ink: 'gear', route: '/configuracion', anyOf: ['tenant.settings', 'tenant.billing', 'roles.manage'] },
    ],
  },
];

/** Consola de la administración de ARGOS (W-P1, W-P4): sin empresa activa. */
const PLATFORM_NAV: readonly SidebarSection[] = [
  {
    label: 'ARGOS',
    items: [
      { label: tr('Empresas'), icon: 'apartments', ink: 'building', route: '/plataforma/empresas' },
      { label: tr('Planes'), icon: 'badge', ink: 'ticket', route: '/plataforma/planes' },
      { label: tr('Suscripciones'), icon: 'settings', ink: 'card', route: '/plataforma/suscripciones' },
      { label: tr('Sugerencias'), icon: 'mail', ink: 'mailbox', route: '/plataforma/sugerencias' },
      { label: tr('Bitácora de plataforma'), icon: 'logbook', ink: 'notebook', route: '/plataforma/bitacora' },
    ],
  },
];

export function buildNav(
  can: (p: Permission) => boolean,
  hasFeature: (f: FeatureFlag) => boolean,
  platform = false,
  /** Lo que falta ver en una sección de la consola, por ruta. */
  badges: Readonly<Record<string, number>> = {},
): SidebarSection[] {
  if (platform) return PLATFORM_NAV.map((s) => ({ ...s, items: s.items.map((i) => ({ ...i, badge: badges[i.route] || undefined })) }));
  return NAV.map((g) => ({
    label: g.label,
    items: g.items
      .filter((i) => (!i.anyOf || i.anyOf.some(can)) && (!i.feature || hasFeature(i.feature)))
      .map((i) => ({ label: i.label, icon: i.icon, ink: i.ink, route: i.route, soon: i.soon })),
  })).filter((g) => g.items.length > 0);
}
