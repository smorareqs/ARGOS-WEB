import { AuditRecord } from '../../../core/http/audit-api';
import { ROLE_NAMES } from '../../../core/auth/permissions';
import { LOCALE, tr } from '../../../core/i18n/i18n';

export interface AuditChange {
  readonly label: string;
  /** null = antes no tenía valor (o es un alta). */
  readonly before: string | null;
  readonly after: string | null;
}

/** Los campos que alguien sin formación técnica reconoce. Los demás (ids, claves) van en "Datos técnicos". */
const FIELD: Readonly<Record<string, string>> = {
  code: tr('Código'), name: tr('Nombre'), title: tr('Título'), type: tr('Tipo'), status: tr('Estado'), is_active: tr('Activo'),
  address: tr('Dirección'), zone: tr('Zona'), bedrooms: tr('Habitaciones'), bathrooms: tr('Baños'), max_guests: tr('Huéspedes'),
  notes: tr('Notas'), note: tr('Nota'), description: tr('Descripción'), reason: tr('Motivo'), resolution: tr('Qué se hizo'),
  category: tr('Categoría'), brand: tr('Marca'), model: tr('Modelo'), location: tr('Lugar'), area: tr('Área'), space: tr('Espacio'), plate: tr('Placa'),
  date: tr('Fecha'), start: tr('Desde'), end: tr('Hasta'), from: tr('Desde'), to: tr('Hasta'), starts_at: tr('Entrada'), ends_at: tr('Salida'),
  starts_on: tr('Desde'), ends_on: tr('Hasta'), check_in: tr('Llegada'), check_out: tr('Salida'), scheduled_for: tr('Programada para'), next_due_at: tr('Toca el'),
  occurred_on: tr('Fecha'), period_start: tr('Desde'), period_end: tr('Hasta'), warranty_until: tr('Garantía hasta'),
  channel: tr('Canal'), guest: tr('Huésped'), full_name: tr('Nombre'), email: tr('Correo'), phone: tr('Teléfono'), contact_name: tr('Contacto'),
  urgency: tr('Urgencia'), assignee_name: tr('Responsable'), vendor_name: tr('Proveedor'), employee_name: tr('Colaborador'), person_name: tr('Persona'),
  qty: tr('Cantidad'), min: tr('Mínimo'), sku: tr('Código'), cost: tr('Costo'), amount: tr('Monto'), net_amount: tr('Líquido'), net_total: tr('Líquido'), base_amount: tr('Base'),
  overtime_amount: tr('Horas extra'), pay_rate: tr('Pago'), position: tr('Puesto'), employee_code: tr('Código'), role_key: tr('Rol'), score: tr('Puntaje'), result: tr('Resultado'),
  template: tr('Formato'), service_type: tr('Especialidad'), days: tr('Días'), frequency_days: tr('Cada cuántos días'), lead_days: tr('Días de aviso'), with_pay: tr('Con goce de sueldo'),
  sections: tr('Secciones'), items: tr('Puntos'), photos: tr('Fotos'), employees: tr('Colaboradores'), reward: tr('Premio'),
};

/** Valores que la base guarda como código. */
const VALUE: Readonly<Record<string, string>> = {
  active: tr('Activo'), inactive: tr('Inactivo'), suspended: tr('Suspendido'), pending: tr('Pendiente'), draft: tr('Borrador'), review: tr('En revisión'),
  open: tr('Nueva'), assigned: tr('Asignada'), in_progress: tr('En curso'), resolved: tr('Resuelta'), closed: tr('Cerrada'), rejected: tr('Rechazada'),
  confirmed: tr('Confirmada'), cancelled: tr('Cancelada'), approved: tr('Aprobada'), done: tr('Terminada'), validated: tr('Validada'), returned: tr('Devuelta'),
  operational: tr('Operando'), needs_attention: tr('Necesita atención'), in_repair: tr('En reparación'), out_of_service: tr('Fuera de servicio'),
  low: tr('Baja'), medium: tr('Media'), high: tr('Alta'), critical: tr('Crítica'),
  apartment: tr('Apartamento'), house: tr('Casa'), admin: tr('Administrador'), cash: tr('Efectivo'), transfer: tr('Transferencia'), card: tr('Tarjeta'),
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const STAMP = /^\d{4}-\d{2}-\d{2}T/;

function show(v: unknown, key = ''): string | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'boolean') return v ? tr('Sí') : tr('No');
  if (typeof v === 'number') return v.toLocaleString(LOCALE);
  if (Array.isArray(v)) return v.length && v.every((x) => typeof x === 'string') ? v.join(', ') : v.length ? String(v.length) : null;
  if (typeof v !== 'string') return null;
  if (DATE.test(v)) return new Date(`${v}T12:00:00`).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' });
  if (STAMP.test(v)) return new Date(v).toLocaleString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  // Los roles propios de la empresa no están en la lista: se ve su clave.
  if (key === 'role_key') return ROLE_NAMES[v as keyof typeof ROLE_NAMES] ?? v;
  return VALUE[v] ?? v;
}

/**
 * Lo que cambió, en palabras: con "antes" y "después" solo las diferencias; en
 * un alta o un borrado, los datos con que quedó. Lo que no tiene nombre para
 * una persona (ids, claves, coordenadas) no sale aquí.
 */
export function auditChanges(r: Pick<AuditRecord, 'before' | 'after'>): AuditChange[] {
  const before = r.before ?? {};
  const after = r.after ?? {};
  const editing = !!r.before && !!r.after;
  return Object.keys(FIELD)
    .filter((k) => k in before || k in after)
    .map((k) => ({ label: FIELD[k], before: show(before[k], k), after: show(after[k], k) }))
    .filter((c) => (editing ? c.before !== c.after : c.before !== null || c.after !== null));
}
