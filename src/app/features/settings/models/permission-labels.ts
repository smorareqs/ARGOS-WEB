import { PERMISSIONS, Permission } from '../../../core/auth/permissions';

/** Etiquetas en español de la matriz de permisos (W-O3), agrupadas por módulo. */
const LABELS: Record<Permission, string> = {
  'tenant.settings': 'Editar datos de la empresa',
  'tenant.billing': 'Ver y pagar la facturación',
  'settings.appearance': 'Cambiar los colores y el logo',
  'settings.notifications': 'Cambiar el sonido de los avisos',
  'users.read': 'Ver colaboradores',
  'users.manage': 'Invitar, suspender y cambiar roles',
  'roles.manage': 'Editar roles y permisos',
  'properties.read': 'Ver propiedades',
  'properties.manage': 'Crear y editar propiedades',
  'properties.access_info': 'Ver códigos y llaves de acceso',
  'tasks.read': 'Ver el itinerario',
  'tasks.manage': 'Crear y cancelar tareas',
  'tasks.assign': 'Asignar y reprogramar',
  'tasks.execute': 'Ejecutar tareas en la app',
  'tasks.validate': 'Validar o devolver tareas',
  'tasks.housekeeping': 'Tareas de limpieza e inspección',
  'tasks.maintenance': 'Tareas de mantenimiento',
  'tasks.templates': 'Configurar tareas, fotos y plantillas',
  'inventory.read': 'Ver inventario',
  'inventory.manage': 'Entradas, ajustes y artículos',
  'inventory.checkout': 'Sacar artículos a custodia',
  'inventory.reconcile': 'Conciliar discrepancias',
  'inventory.costs': 'Ver y registrar precios y facturas',
  'maintenance.read': 'Ver incidencias y activos',
  'maintenance.report': 'Reportar incidencias',
  'maintenance.manage': 'Gestionar activos y proveedores',
  'maintenance.assign': 'Asignar incidencias',
  'maintenance.execute': 'Resolver incidencias en la app',
  'reservations.read': 'Ver reservas',
  'reservations.manage': 'Crear, editar y cancelar reservas',
  'reservations.checkin': 'Registrar check-in y check-out',
  'reservations.departure': 'Marcar que el huésped ya salió',
  'guests.read': 'Ver huéspedes',
  'guests.manage': 'Editar huéspedes y lista negra',
  'guests.documents': 'Ver documentos de identidad',
  'deposits.read': 'Ver depósitos',
  'deposits.manage': 'Cobrar y devolver depósitos',
  'parking.read': 'Ver parqueos',
  'parking.manage': 'Asignar y bloquear espacios',
  'shared_areas.manage': 'Configurar áreas comunes',
  'shared_areas.book': 'Reservar áreas comunes',
  'shared_areas.read': 'Ver áreas comunes',
  'security.dashboard': 'Tablero de seguridad',
  'hr.attendance.own': 'Marcar su propia asistencia',
  'hr.attendance.manage': 'Ver y corregir asistencia',
  'hr.attendance.review': 'Revisar justificaciones de llegadas tarde',
  'hr.payroll.manage': 'Calcular y cerrar nómina',
  'hr.payroll.export': 'Descargar nómina y boletas',
  'hr.disciplinary.manage': 'Registrar acciones disciplinarias',
  'hr.disciplinary.own': 'Ver sus propias acciones',
  'hr.schedules.manage': 'Turnos, rotaciones y cuadro de todas las áreas',
  'hr.schedules.team': 'Armar el cuadro de turnos de su área',
  'hr.requests.own': 'Pedir vacaciones, permisos y cambios de turno',
  'hr.requests.team': 'Aprobar las solicitudes de su área',
  'hr.requests.manage': 'Aprobar todas las solicitudes',
  'hr.evaluations.own': 'Ver sus propias evaluaciones y dar acuse',
  'hr.evaluations.team': 'Evaluar a las personas de su área',
  'hr.evaluations.manage': 'Evaluar a todos y editar los formatos',
  'metrics.own': 'Ver sus propias métricas',
  'metrics.team': 'Ver métricas de su equipo',
  'metrics.all': 'Ver todas las métricas',
  'alerts.read': 'Ver alertas',
  'alerts.manage': 'Reconocer y resolver alertas',
  'chat.internal': 'Chat interno',
  'chat.guest': 'Chat con huéspedes',
  'audit.read': 'Ver la bitácora',
  'reports.export': 'Exportar reportes',
};

const MODULES: Record<string, string> = {
  tenant: 'Empresa',
  settings: 'Empresa',
  users: 'Colaboradores',
  roles: 'Colaboradores',
  properties: 'Propiedades',
  tasks: 'Itinerario',
  inventory: 'Inventario',
  maintenance: 'Mantenimiento',
  reservations: 'Reservas',
  guests: 'Reservas',
  deposits: 'Reservas',
  parking: 'Parqueos y áreas comunes',
  shared_areas: 'Parqueos y áreas comunes',
  security: 'Seguridad',
  hr: 'RRHH',
  metrics: 'Métricas',
  alerts: 'Control',
  audit: 'Control',
  reports: 'Control',
  chat: 'Chat',
};

export interface PermissionGroup {
  readonly module: string;
  readonly items: readonly { readonly key: Permission; readonly label: string }[];
}

export const PERMISSION_GROUPS: readonly PermissionGroup[] = (() => {
  const out = new Map<string, { key: Permission; label: string }[]>();
  for (const p of PERMISSIONS) {
    const mod = MODULES[p.split('.')[0]] ?? 'Otros';
    out.set(mod, [...(out.get(mod) ?? []), { key: p, label: LABELS[p] }]);
  }
  return [...out].map(([module, items]) => ({ module, items }));
})();

export interface RoleSummary {
  /** Módulos donde puede todo, en una sola línea; '' si no hay ninguno. */
  readonly full: string;
  /** Módulos donde puede solo una parte, con esa parte escrita como frase. */
  readonly can: readonly { readonly module: string; readonly text: string }[];
  /** Módulos sin ningún permiso, en una sola línea; '' si entra a todos. */
  readonly cannot: string;
}

const listed = (names: readonly string[]) => names.join(', ').replace(/, ([^,]+)$/, ' y $1');

/**
 * Lee un rol como texto en lugar de una matriz de casillas. Un módulo está
 * completo aunque falten los permisos sobre lo propio (*.own): quien gestiona
 * todo no los necesita. Con `detail`, también los completos se escriben.
 */
export function roleSummary(permissions: readonly Permission[], detail = false): RoleSummary {
  const has = new Set(permissions);
  const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
  const rows = PERMISSION_GROUPS.map((g) => ({
    module: g.module,
    labels: g.items.filter((p) => has.has(p.key)).map((p) => p.label),
    full: g.items.every((p) => has.has(p.key) || p.key.endsWith('.own')),
  }));
  const names = (keep: (r: (typeof rows)[number]) => boolean) => listed(rows.filter(keep).map((r) => r.module));
  return {
    full: names((r) => r.full),
    can: rows
      .filter((r) => r.labels.length && (detail || !r.full))
      .map((r) => ({ module: r.module, text: `${r.labels.map((l, i) => (i ? lower(l) : l)).join('; ')}.` })),
    cannot: names((r) => !r.labels.length),
  };
}
