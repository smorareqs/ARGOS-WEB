import { PERMISSIONS, Permission } from '../../../core/auth/permissions';
import { InkIconName } from '../../../shared/atoms/ink-icon/ink-icon.component';
import { InkToolName } from '../../../shared/atoms/ink-tool/ink-tool.component';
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
  'tasks.housekeeping': tr('Ver tareas de limpieza e inspección'),
  'tasks.maintenance': tr('Ver tareas de mantenimiento'),
  'inventory.read': tr('Ver inventario'),
  'inventory.manage': tr('Registrar entradas, ajustes y artículos'),
  'inventory.checkout': tr('Sacar artículos a custodia'),
  'inventory.reconcile': tr('Resolver discrepancias'),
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
  'security.dashboard': tr('Ver el tablero de seguridad'),
  'hr.attendance.own': tr('Marcar su propia asistencia'),
  'hr.attendance.manage': tr('Ver y corregir asistencia'),
  'hr.payroll.manage': tr('Calcular y cerrar nómina'),
  'hr.payroll.export': tr('Descargar nómina y boletas'),
  'hr.disciplinary.manage': tr('Registrar acciones disciplinarias'),
  'hr.disciplinary.own': tr('Ver sus propias acciones disciplinarias'),
  'hr.schedules.manage': tr('Armar turnos y rotaciones de todas las áreas'),
  'hr.schedules.team': tr('Armar el cuadro de turnos de su área'),
  'hr.requests.own': tr('Pedir vacaciones, permisos y cambios de turno'),
  'hr.requests.team': tr('Aprobar las solicitudes de su área'),
  'hr.requests.manage': tr('Aprobar todas las solicitudes'),
  'hr.evaluations.own': tr('Ver y confirmar sus propias evaluaciones'),
  'hr.evaluations.team': tr('Evaluar a las personas de su área'),
  'hr.evaluations.manage': tr('Evaluar a todos y editar los formatos'),
  'metrics.own': tr('Ver sus propias métricas'),
  'metrics.team': tr('Ver métricas de su equipo'),
  'metrics.all': tr('Ver todas las métricas'),
  'alerts.read': tr('Ver alertas'),
  'alerts.manage': tr('Reconocer y resolver alertas'),
  'chat.internal': tr('Usar el chat interno'),
  'chat.guest': tr('Chatear con huéspedes'),
  'audit.read': tr('Ver la bitácora'),
  'reports.export': tr('Exportar reportes'),
};

/** Con qué se hace cada cosa: el dibujo del permiso en el tablero del rol. */
const PERMISSION_INK: Record<Permission, InkToolName> = {
  'tenant.settings': 'building',
  'tenant.billing': 'card',
  'users.read': 'people',
  'users.manage': 'letter',
  'roles.manage': 'key',
  'properties.read': 'house',
  'properties.manage': 'pencil',
  'properties.access_info': 'key',
  'tasks.read': 'clipboard',
  'tasks.manage': 'pencil',
  'tasks.assign': 'calendar',
  'tasks.execute': 'phone',
  'tasks.validate': 'stamp',
  'tasks.housekeeping': 'broom',
  'tasks.maintenance': 'wrench',
  'inventory.read': 'box',
  'inventory.manage': 'pencil',
  'inventory.checkout': 'bag',
  'inventory.reconcile': 'scale',
  'maintenance.read': 'wrench',
  'maintenance.report': 'megaphone',
  'maintenance.manage': 'gear',
  'maintenance.assign': 'people',
  'maintenance.execute': 'phone',
  'reservations.read': 'calendar',
  'reservations.manage': 'pencil',
  'reservations.checkin': 'door',
  'reservations.departure': 'suitcase',
  'guests.read': 'people',
  'guests.manage': 'notebook',
  'guests.documents': 'badge',
  'deposits.read': 'receipt',
  'deposits.manage': 'cash',
  'parking.read': 'car',
  'parking.manage': 'cone',
  'shared_areas.manage': 'gear',
  'shared_areas.book': 'ticket',
  'shared_areas.read': 'umbrella',
  'security.dashboard': 'shield',
  'hr.attendance.own': 'clock',
  'hr.attendance.manage': 'notebook',
  'hr.payroll.manage': 'cash',
  'hr.payroll.export': 'receipt',
  'hr.disciplinary.manage': 'megaphone',
  'hr.disciplinary.own': 'badge',
  'hr.schedules.manage': 'calendar',
  'hr.schedules.team': 'people',
  'hr.requests.own': 'umbrella',
  'hr.requests.team': 'stamp',
  'hr.requests.manage': 'letter',
  'hr.evaluations.own': 'star',
  'hr.evaluations.team': 'pencil',
  'hr.evaluations.manage': 'clipboard',
  'metrics.own': 'star',
  'metrics.team': 'people',
  'metrics.all': 'chart',
  'alerts.read': 'bell',
  'alerts.manage': 'stamp',
  'chat.internal': 'chat',
  'chat.guest': 'suitcase',
  'audit.read': 'notebook',
  'reports.export': 'receipt',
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

/** Dibujo de cada módulo: el mismo del menú. */
const MODULE_INK: Record<string, InkIconName> = {
  tenant: 'building',
  users: 'people',
  properties: 'house',
  tasks: 'clipboard',
  inventory: 'box',
  maintenance: 'wrench',
  reservations: 'suitcase',
  parking: 'car',
  security: 'shield',
  hr: 'badge',
  metrics: 'chart',
  alerts: 'bell',
  chat: 'chat',
};

export interface PermissionItem {
  readonly key: Permission;
  readonly label: string;
  readonly ink: InkToolName;
}

export interface PermissionGroup {
  readonly module: string;
  readonly ink: InkIconName;
  readonly items: readonly PermissionItem[];
}

export const PERMISSION_GROUPS: readonly PermissionGroup[] = (() => {
  const out = new Map<string, { ink: InkIconName; items: PermissionItem[] }>();
  for (const p of PERMISSIONS) {
    const prefix = p.split('.')[0];
    const mod = MODULES[prefix] ?? tr('Otros');
    const group = out.get(mod) ?? { ink: MODULE_INK[prefix] ?? 'notebook', items: [] };
    group.items.push({ key: p, label: LABELS[p], ink: PERMISSION_INK[p] });
    out.set(mod, group);
  }
  return [...out].map(([module, g]) => ({ module, ...g }));
})();

/** Cuánto puede en un módulo: todo, una parte o nada. */
export type AccessLevel = 'full' | 'some' | 'none';

export interface ModuleAccess extends PermissionGroup {
  readonly level: AccessLevel;
  /** Lo que puede hacer ahí y lo que no. */
  readonly can: readonly PermissionItem[];
  readonly cannot: readonly PermissionItem[];
}

/**
 * Lee un rol por módulos, siempre en el mismo orden para poder comparar uno con
 * otro. Un módulo está completo aunque falten los permisos sobre lo propio
 * (*.own): quien gestiona todo no los necesita, así que tampoco se le cuentan
 * como algo que no puede.
 */
export function roleAccess(permissions: Iterable<Permission>): readonly ModuleAccess[] {
  const has = new Set(permissions);
  return PERMISSION_GROUPS.map((g) => {
    const can = g.items.filter((p) => has.has(p.key));
    const full = g.items.every((p) => has.has(p.key) || p.key.endsWith('.own'));
    return { ...g, can, cannot: full ? [] : g.items.filter((p) => !has.has(p.key)), level: full ? 'full' : can.length ? 'some' : 'none' };
  });
}

/** Lo que hace falta para que un permiso sirva: sin ver las reservas no se entra a crearlas. */
const NEEDS: Partial<Record<Permission, Permission>> = {
  'users.manage': 'users.read',
  'properties.manage': 'properties.read',
  'properties.access_info': 'properties.read',
  'tasks.manage': 'tasks.read',
  'tasks.assign': 'tasks.read',
  'tasks.execute': 'tasks.read',
  'tasks.validate': 'tasks.read',
  'tasks.housekeeping': 'tasks.read',
  'tasks.maintenance': 'tasks.read',
  'inventory.manage': 'inventory.read',
  'inventory.checkout': 'inventory.read',
  'inventory.reconcile': 'inventory.read',
  'maintenance.manage': 'maintenance.read',
  'maintenance.assign': 'maintenance.read',
  'maintenance.execute': 'maintenance.read',
  'reservations.manage': 'reservations.read',
  'reservations.checkin': 'reservations.read',
  'reservations.departure': 'reservations.read',
  'guests.read': 'reservations.read',
  'guests.manage': 'guests.read',
  'guests.documents': 'guests.read',
  'deposits.read': 'reservations.read',
  'deposits.manage': 'deposits.read',
  'parking.manage': 'parking.read',
  'shared_areas.manage': 'shared_areas.read',
  'shared_areas.book': 'shared_areas.read',
  'alerts.manage': 'alerts.read',
};

/** Una tarea solo se ve con el permiso de su área: sin ninguna, el itinerario sale vacío. */
const AREAS: readonly Permission[] = ['tasks.housekeeping', 'tasks.maintenance'];

const isTask = (p: Permission) => p.startsWith('tasks.');

/** Solo se dan permisos que uno tiene; los de alcance propio (*.own), siempre. */
export const isGrantable = (session: { can(p: Permission): boolean }, p: Permission): boolean => p.endsWith('.own') || session.can(p);
export const canGrant = (session: { can(p: Permission): boolean }, list: readonly Permission[]): boolean => list.every((p) => isGrantable(session, p));

export const permissionLabel = (p: Permission): string => LABELS[p];

/** Permisos que no sirven de nada tal como está el rol. */
export function uselessPermissions(has: ReadonlySet<Permission>): readonly Permission[] {
  const noArea = !AREAS.some((a) => has.has(a));
  return PERMISSIONS.filter((p) => has.has(p) && ((NEEDS[p] && !has.has(NEEDS[p])) || (noArea && isTask(p))));
}

export interface PermissionChange {
  readonly permissions: readonly Permission[];
  /** Lo que cambió además de lo que se tocó, para contarlo en pantalla. */
  readonly also: readonly Permission[];
}

/**
 * Da o quita un permiso sin dejar el rol a medias: al dar uno se dan también
 * los que necesita, y al quitar uno se quitan los que sin él no sirven. Solo
 * mueve los que quien edita puede dar.
 */
export function setPermission(list: readonly Permission[], key: Permission, on: boolean, grantable: (p: Permission) => boolean = () => true): PermissionChange {
  const has = new Set(list);
  const also: Permission[] = [];
  if (on) {
    has.add(key);
    const add = (p: Permission) => {
      if (has.has(p) || !grantable(p)) return;
      has.add(p);
      also.push(p);
    };
    for (let p = NEEDS[key]; p; p = NEEDS[p]) add(p);
    if (isTask(key) && !AREAS.some((a) => has.has(a))) AREAS.forEach(add);
  } else {
    has.delete(key);
    for (let left = uselessPermissions(has).filter(grantable); left.length; left = uselessPermissions(has).filter(grantable)) {
      left.forEach((p) => has.delete(p));
      also.push(...left);
    }
  }
  return { permissions: [...has], also };
}

/** Lo que se puede dar de un toque en un módulo. */
export type AccessPreset = 'none' | 'read' | 'all';

/** Permisos de cada preajuste; `read` solo existe si el módulo se puede ver sin tocar nada. */
export function presetKeys(g: PermissionGroup, preset: AccessPreset): readonly Permission[] {
  if (preset === 'none') return [];
  return g.items.map((p) => p.key).filter((k) => preset === 'all' || k.endsWith('.read') || AREAS.includes(k));
}

/**
 * Preajuste que coincide con lo marcado, o '' si es una mezcla. Se compara solo
 * lo que quien edita puede dar: lo demás no depende de esa persona.
 */
export function presetOf(g: PermissionGroup, has: ReadonlySet<Permission>, grantable: (p: Permission) => boolean): AccessPreset | '' {
  const mine = g.items.map((p) => p.key).filter(grantable);
  const same = (preset: AccessPreset) => {
    const keys = presetKeys(g, preset);
    return mine.every((k) => has.has(k) === keys.includes(k));
  };
  return (['none', 'all', 'read'] as const).find(same) ?? '';
}
