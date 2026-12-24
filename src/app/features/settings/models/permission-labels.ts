import { PERMISSIONS, Permission } from '../../../core/auth/permissions';
import { tr } from '../../../core/i18n/i18n';

/** Etiquetas en español de la matriz de permisos (W-O3), agrupadas por módulo. */
const LABELS: Record<Permission, string> = {
  'tenant.settings': tr('Editar datos de la empresa'),
  'tenant.billing': tr('Ver y pagar la facturación'),
  'users.read': tr('Ver colaboradores'),
  'users.manage': tr('Invitar, suspender y cambiar roles'),
  'roles.manage': tr('Editar roles y permisos'),
  'properties.read': tr('Ver propiedades'),
  'properties.manage': tr('Crear y editar propiedades'),
  'properties.access_info': tr('Ver códigos y llaves de acceso'),
  'tasks.read': tr('Ver el itinerario'),
  'tasks.manage': tr('Crear y cancelar tareas'),
  'tasks.assign': tr('Asignar y reprogramar'),
  'tasks.execute': tr('Ejecutar tareas en la app'),
  'tasks.validate': tr('Validar o devolver tareas'),
  'tasks.housekeeping': tr('Tareas de limpieza e inspección'),
  'tasks.maintenance': tr('Tareas de mantenimiento'),
  'inventory.read': tr('Ver inventario'),
  'inventory.manage': tr('Entradas, ajustes y artículos'),
  'inventory.checkout': tr('Sacar artículos a custodia'),
  'inventory.reconcile': tr('Conciliar discrepancias'),
  'maintenance.read': tr('Ver incidencias y activos'),
  'maintenance.report': tr('Reportar incidencias'),
  'maintenance.manage': tr('Gestionar activos y proveedores'),
  'maintenance.assign': tr('Asignar incidencias'),
  'maintenance.execute': tr('Resolver incidencias en la app'),
  'reservations.read': tr('Ver reservas'),
  'reservations.manage': tr('Crear, editar y cancelar reservas'),
  'reservations.checkin': tr('Registrar check-in y check-out'),
  'reservations.departure': tr('Marcar que el huésped ya salió'),
  'guests.read': tr('Ver huéspedes'),
  'guests.manage': tr('Editar huéspedes y lista negra'),
  'guests.documents': tr('Ver documentos de identidad'),
  'deposits.read': tr('Ver depósitos'),
  'deposits.manage': tr('Cobrar y devolver depósitos'),
  'parking.read': tr('Ver parqueos'),
  'parking.manage': tr('Asignar y bloquear espacios'),
  'shared_areas.manage': tr('Configurar áreas comunes'),
  'shared_areas.book': tr('Reservar áreas comunes'),
  'shared_areas.read': tr('Ver áreas comunes'),
  'security.dashboard': tr('Tablero de seguridad'),
  'hr.attendance.own': tr('Marcar su propia asistencia'),
  'hr.attendance.manage': tr('Ver y corregir asistencia'),
  'hr.payroll.manage': tr('Calcular y cerrar nómina'),
  'hr.payroll.export': tr('Descargar nómina y boletas'),
  'hr.disciplinary.manage': tr('Registrar acciones disciplinarias'),
  'hr.disciplinary.own': tr('Ver sus propias acciones'),
  'hr.schedules.manage': tr('Turnos, rotaciones y cuadro de todas las áreas'),
  'hr.schedules.team': tr('Armar el cuadro de turnos de su área'),
  'hr.requests.own': tr('Pedir vacaciones, permisos y cambios de turno'),
  'hr.requests.team': tr('Aprobar las solicitudes de su área'),
  'hr.requests.manage': tr('Aprobar todas las solicitudes'),
  'hr.evaluations.own': tr('Ver sus propias evaluaciones y dar acuse'),
  'hr.evaluations.team': tr('Evaluar a las personas de su área'),
  'hr.evaluations.manage': tr('Evaluar a todos y editar los formatos'),
  'metrics.own': tr('Ver sus propias métricas'),
  'metrics.team': tr('Ver métricas de su equipo'),
  'metrics.all': tr('Ver todas las métricas'),
  'alerts.read': tr('Ver alertas'),
  'alerts.manage': tr('Reconocer y resolver alertas'),
  'chat.internal': tr('Chat interno'),
  'chat.guest': tr('Chat con huéspedes'),
  'audit.read': tr('Ver la bitácora'),
  'reports.export': tr('Exportar reportes'),
};

const MODULES: Record<string, string> = {
  tenant: tr('Empresa'),
  users: tr('Colaboradores'),
  roles: tr('Colaboradores'),
  properties: tr('Propiedades'),
  tasks: tr('Itinerario'),
  inventory: tr('Inventario'),
  maintenance: tr('Mantenimiento'),
  reservations: tr('Reservas'),
  guests: tr('Reservas'),
  deposits: tr('Reservas'),
  parking: tr('Parqueos y áreas comunes'),
  shared_areas: tr('Parqueos y áreas comunes'),
  security: tr('Seguridad'),
  hr: tr('RRHH'),
  metrics: tr('Métricas'),
  alerts: tr('Control'),
  audit: tr('Control'),
  reports: tr('Control'),
  chat: tr('Chat'),
};

export interface PermissionGroup {
  readonly module: string;
  readonly items: readonly { readonly key: Permission; readonly label: string }[];
}

export const PERMISSION_GROUPS: readonly PermissionGroup[] = (() => {
  const out = new Map<string, { key: Permission; label: string }[]>();
  for (const p of PERMISSIONS) {
    const mod = MODULES[p.split('.')[0]] ?? tr('Otros');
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

const listed = (names: readonly string[]) => names.join(', ').replace(/, ([^,]+)$/, `${tr(' y ')}$1`);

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
