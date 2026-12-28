import { Injectable, inject } from '@angular/core';
import { ApiClient } from './http-api';
import { Page } from './page';
import { elides, tr } from '../i18n/i18n';

/**
 * Bitácora de la empresa (`GET /audit`, permiso `audit.read`; fase02.md §4).
 * La usan la pantalla Bitácora (W-N1), el historial de la ficha de propiedad
 * (W-C2) y la ficha del colaborador (W-D2).
 */
export interface AuditRecord {
  readonly id: string;
  readonly actor_id: string | null;
  /** null = lo hizo el sistema. */
  readonly actor_name: string | null;
  readonly actor_email: string | null;
  readonly actor_role: string | null;
  /** `<entidad>.<verbo>`, p. ej. `property.updated`. */
  readonly action: string;
  readonly entity: string;
  readonly entity_id: string | null;
  /** Nombre legible de la entidad (código, nombre o correo). */
  readonly entity_label: string | null;
  readonly property_id: string | null;
  readonly property_code: string | null;
  readonly property_name: string | null;
  readonly before: Readonly<Record<string, unknown>> | null;
  readonly after: Readonly<Record<string, unknown>> | null;
  readonly ip: string | null;
  readonly user_agent: string | null;
  readonly created_at: string;
}

export interface AuditQuery {
  readonly entity?: string;
  readonly entity_id?: string;
  readonly property_id?: string;
  readonly actor_id?: string;
  /** Prefijo de la acción (`property.`). */
  readonly action?: string;
  /** RFC 3339; `to` es excluyente. */
  readonly from?: string;
  readonly to?: string;
  readonly cursor?: string;
  readonly limit?: number;
}

/** Se elige en app.config: API real o mock del modo demo (MOCK_MODULES.audit). */
export abstract class AuditApi {
  abstract page(q: AuditQuery): Promise<Page<AuditRecord>>;

  /** Sigue el cursor hasta `max` filas. */
  async all(q: AuditQuery, max = 1000): Promise<AuditRecord[]> {
    const out: AuditRecord[] = [];
    let cursor: string | undefined;
    do {
      const page = await this.page({ ...q, cursor, limit: 500 });
      out.push(...page.items);
      cursor = page.next_cursor ?? undefined;
    } while (cursor && out.length < max);
    return out;
  }
}

@Injectable()
export class HttpAuditApi extends AuditApi {
  private readonly http = inject(ApiClient);

  page(q: AuditQuery): Promise<Page<AuditRecord>> {
    const params: Record<string, string | number> = {};
    for (const [k, v] of Object.entries(q)) {
      if (v !== undefined && v !== null && v !== '') params[k] = v as string | number;
    }
    return this.http.get<Page<AuditRecord>>('/audit', params);
  }
}

const VERBS: Record<string, string> = {
  'property.created': tr('Dio de alta la propiedad'),
  'property.updated': tr('Editó la propiedad'),
  'property.deleted': tr('Borró la propiedad'),
  'property.access_viewed': tr('Consultó el acceso de'),
  'property.assignments_changed': tr('Cambió los asignados de'),
  'property.owners_changed': tr('Cambió los propietarios de'),
  'building.created': tr('Dio de alta el edificio'),
  'building.updated': tr('Editó el edificio'),
  'building.deleted': tr('Borró el edificio'),
  'checklist_template.created': tr('Creó la plantilla'),
  'checklist_template.updated': tr('Editó la plantilla'),
  'checklist_template.deleted': tr('Borró la plantilla'),
  'employee.created': tr('Creó la ficha laboral de'),
  'employee.updated': tr('Editó la ficha laboral de'),
  'employee.schedule_changed': tr('Cambió el horario de'),
  'member.role_changed': tr('Cambió el rol de'),
  'member.suspended': tr('Suspendió a'),
  'member.reactivated': tr('Reactivó a'),
  'member.sessions_revoked': tr('Cerró las sesiones de'),
  'invitation.created': tr('Invitó a'),
  'invitation.resent': tr('Reenvió la invitación a'),
  'invitation.revoked': tr('Canceló la invitación de'),
  'invitation.accepted': tr('Aceptó la invitación'),
  'role.created': tr('Creó el rol'),
  'role.updated': tr('Editó el rol'),
  'role.reset': tr('Devolvió a como venía el rol'),
  'role.deleted': tr('Borró el rol'),
  'tenant.created': tr('Creó la empresa'),
  'tenant.settings_updated': tr('Cambió la configuración de la empresa'),
  // Fase 3: mantenimiento y alertas.
  'vendor.created': tr('Dio de alta al proveedor'),
  'vendor.updated': tr('Editó al proveedor'),
  'asset.created': tr('Dio de alta el activo'),
  'asset.updated': tr('Editó el activo'),
  'asset.status_changed': tr('Cambió el estado de'),
  'asset.document_added': tr('Adjuntó un documento a'),
  'asset.document_removed': tr('Quitó un documento de'),
  'maintenance_plan.created': tr('Creó el preventivo'),
  'maintenance_plan.updated': tr('Editó el preventivo'),
  'ticket.created': tr('Reportó la incidencia'),
  'ticket.updated': tr('Corrigió la incidencia'),
  'ticket.assigned': tr('Asignó la incidencia'),
  'ticket.started': tr('Empezó a atender'),
  'ticket.resolved': tr('Resolvió la incidencia'),
  'ticket.closed': tr('Cerró la incidencia'),
  'ticket.rejected': tr('Rechazó la incidencia'),
  'ticket.reopened': tr('Reabrió la incidencia'),
  'alert.acknowledged': tr('Se hizo cargo de la alerta'),
  'alert.resolved': tr('Resolvió la alerta'),
  'reservation.created': tr('Creó la reserva'),
  'reservation.updated': tr('Editó la reserva'),
  'reservation.confirmed': tr('Confirmó la reserva'),
  'reservation.cancelled': tr('Canceló la reserva'),
  'reservation.no_show': tr('Marcó que no llegó el huésped de'),
  'reservation.checked_in': tr('Registró el check-in de'),
  'reservation.checked_out': tr('Registró el check-out de'),
  'deposit.received': tr('Registró el depósito de'),
  'deposit.returned': tr('Devolvió el depósito de'),
  'deposit.retained': tr('Retuvo parte del depósito de'),
  'inspection.created': tr('Registró la inspección de'),
  'guest.created': tr('Agregó al huésped'),
  'guest.updated': tr('Editó al huésped'),
  'guest.blacklist_changed': tr('Cambió la lista negra de'),
  'guest.document_added': tr('Registró el documento de'),
  'guest.document_viewed': tr('Vio el documento de'),
  'channel.created': tr('Creó el canal'),
  'channel.updated': tr('Editó el canal'),
  'ical_feed.created': tr('Agregó el calendario iCal'),
  'ical_feed.updated': tr('Editó el calendario iCal'),
  'ical_feed.deleted': tr('Quitó el calendario iCal'),
  'payroll.period_created': tr('Creó el período de nómina'),
  'payroll.period_computed': tr('Calculó la nómina de'),
  'payroll.period_reviewed': tr('Pasó a revisión'),
  'payroll.period_reopened': tr('Volvió a borrador'),
  'payroll.period_closed': tr('Cerró la nómina de'),
  'payroll.period_deleted': tr('Borró el período de nómina'),
  'payroll.entry_updated': tr('Corrigió la línea de nómina de'),
  'payroll.settings_updated': tr('Cambió la'),
  'disciplinary.created': tr('Registró una acción disciplinaria a'),
  'disciplinary.acknowledged': tr('Dio acuse de su acción disciplinaria:'),
  'evaluation.created': tr('Evaluó a'),
  'evaluation.updated': tr('Corrigió la evaluación de'),
  'evaluation.deleted': tr('Borró una evaluación'),
  'evaluation.acknowledged': tr('Dio acuse de su evaluación:'),
  'evaluation_template.created': tr('Creó el formato de evaluación'),
  'evaluation_template.updated': tr('Editó el formato de evaluación'),
  'evaluation_template.deleted': tr('Borró un formato de evaluación'),
  'ticket.scheduled': tr('Programó la incidencia'),
  'hr_request.created': tr('Registró una solicitud de'),
  'hr_request.approved': tr('Aprobó la solicitud de'),
  'hr_request.rejected': tr('Rechazó la solicitud de'),
  'hr_request.cancelled': tr('Canceló la solicitud de'),
  'hr_request.peer_accepted': tr('Aceptó cubrir el turno de'),
  'hr_request.peer_rejected': tr('No aceptó cubrir el turno de'),
  'shift_template.created': tr('Creó el turno'),
  'shift_template.updated': tr('Editó el turno'),
  'employee.rotation_changed': tr('Cambió la rotación de'),
  'employee.rotation_removed': tr('Quitó la rotación de'),
  'reservation.requested': tr('Recibió la solicitud de reserva'),
  'roster.planned': tr('Planificó los turnos del equipo'),
  'roster.copied': tr('Copió los turnos de otra semana'),
  // Tareas, inventario, asistencia y espacios.
  'task.created': tr('Creó una tarea en'),
  'task.assigned': tr('Asignó la tarea de'),
  'task.started': tr('Inició la tarea de'),
  'task.completed': tr('Terminó la tarea de'),
  'task.validated': tr('Validó la tarea de'),
  'task.returned': tr('Devolvió la tarea de'),
  'task.cancelled': tr('Canceló la tarea de'),
  'task.rescheduled': tr('Reprogramó la tarea de'),
  'inventory.item_created': tr('Creó el artículo'),
  'inventory.item_updated': tr('Editó el artículo'),
  'inventory.warehouse_created': tr('Creó la bodega'),
  'inventory.warehouse_updated': tr('Editó la bodega'),
  'inventory.movement': tr('Registró un movimiento de inventario'),
  'inventory.discrepancy_opened': tr('Encontró una diferencia de'),
  'inventory.discrepancy_justified': tr('Explicó una diferencia'),
  'inventory.discrepancy_closed': tr('Cerró una diferencia'),
  'inventory.restock_requested': tr('Pidió insumos para'),
  'inventory.restock_approved': tr('Aprobó un pedido de insumos'),
  'inventory.restock_rejected': tr('Rechazó un pedido de insumos'),
  'inventory.restock_fulfilled': tr('Entregó un pedido de insumos'),
  'attendance.manual': tr('Registró a mano la asistencia de'),
  'attendance.corrected': tr('Corrigió la asistencia de'),
  'attendance.autoclosed': tr('Cerró la jornada de'),
  'parking.space_created': tr('Dio de alta el parqueo'),
  'parking.space_updated': tr('Editó el parqueo'),
  'parking.assigned': tr('Asignó el parqueo'),
  'parking.released': tr('Liberó el parqueo'),
  'shared_area.created': tr('Creó el área común'),
  'shared_area.updated': tr('Editó un área común'),
  'shared_area.booked': tr('Reservó el área común'),
  'shared_area.cancelled': tr('Canceló la reserva de área común en'),
  'lock.device_created': tr('Agregó la cerradura de'),
  'lock.device_updated': tr('Editó la cerradura de'),
  'security.alarm_attended': tr('Atendió la alarma de'),
  'goal.created': tr('Creó la meta'),
  'goal.updated': tr('Editó la meta'),
  'api_key.created': tr('Creó la clave de API'),
  'api_key.revoked': tr('Revocó la clave de API'),
};

/** Las acciones sobre personas cuando el cambio de asignaciones es por persona. */
const USER_VERBS: Record<string, string> = {
  'property.assignments_changed': tr('Cambió las propiedades asignadas a'),
  'property.owners_changed': tr('Cambió las propiedades de'),
};

/** Nombre de la entidad según lo que guardó el movimiento, si la API no lo trae aparte. */
function savedLabel(r: AuditRecord): string | null {
  const data = r.after ?? r.before ?? {};
  for (const key of ['name', 'title', 'code', 'space', 'area', 'item', 'employee_name']) {
    const v = data[key];
    if (typeof v === 'string' && v) return v;
  }
  return null;
}

/** Frase legible de una fila ("Editó la propiedad TB-504"). */
export function auditPhrase(r: AuditRecord): string {
  const verb = (r.entity === 'user' ? USER_VERBS[r.action] : undefined) ?? VERBS[r.action];
  if (!verb) return r.action;
  if (r.action === 'invitation.accepted' || r.action === 'tenant.settings_updated') return verb;
  const label = r.entity_label ?? savedLabel(r) ?? r.property_code;
  // "Diego registró una solicitud de Diego" → "Diego registró una solicitud".
  if (label && label === r.actor_name && / (de|of|for|from|pour)$/.test(verb)) return verb.replace(/ \S+$/, '');
  if (label && label === r.actor_name && verb.endsWith(':')) return verb.slice(0, -1);
  if (!label) return verb.replace(/ (de|en|para|a|of|at|for|from|in|à|pour)$/, '');
  return verb.endsWith(' de') && elides(label) ? `${verb.slice(0, -1)}'${label}` : `${verb} ${label}`;
}

/** Navegador y sistema a partir del agente de usuario ("Chrome · Windows"). */
export function deviceOf(ua: string | null): string {
  if (!ua) return tr('Desconocido');
  if (/^Go-http-client|^curl/i.test(ua)) return 'Script';
  if (/dart|okhttp|argos-app/i.test(ua)) return tr('App ARGOS');
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : tr('Navegador');
  const os = /iPhone|iPad/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${browser} · ${os}` : browser;
}
