import { Permission } from '../../../core/auth/permissions';

/** Con qué permisos empieza un rol nuevo. */
export interface RoleTemplate {
  readonly key: string;
  readonly name: string;
  readonly permissions: readonly Permission[];
}

/** Lo que todo colaborador necesita para su propio trabajo. */
const OWN: readonly Permission[] = [
  'properties.read',
  'maintenance.report',
  'hr.attendance.own',
  'hr.disciplinary.own',
  'hr.requests.own',
  'hr.evaluations.own',
  'metrics.own',
  'chat.internal',
];

/**
 * Puestos comunes que no vienen como rol del sistema. Son los mismos de
 * `role_templates.dart` en la app. La clave lleva `plantilla:` para no chocar
 * con la de un rol.
 */
export const ROLE_TEMPLATES: readonly RoleTemplate[] = [
  { key: 'plantilla:parqueos', name: 'Parqueos', permissions: [...OWN, 'parking.read', 'parking.manage', 'reservations.read'] },
  {
    key: 'plantilla:recepcion',
    name: 'Recepción',
    permissions: [
      ...OWN,
      'reservations.read',
      'reservations.manage',
      'reservations.checkin',
      'reservations.departure',
      'guests.read',
      'guests.manage',
      'guests.documents',
      'deposits.read',
      'deposits.manage',
      'parking.read',
      'parking.manage',
      'shared_areas.read',
      'shared_areas.book',
      'alerts.read',
      'chat.guest',
    ],
  },
  {
    key: 'plantilla:bodega',
    name: 'Bodega y lavandería',
    permissions: [...OWN, 'inventory.read', 'inventory.manage', 'inventory.checkout', 'inventory.reconcile'],
  },
];
