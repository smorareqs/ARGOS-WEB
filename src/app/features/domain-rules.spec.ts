import { nightsBetween, overlaps } from './reservations/models/reservation.model';
import { PayrollLine, PayrollPeriod, baseFor, nextRange, settle } from './hr/models/hr.model';
import { Task, isLate, progress } from './itinerary/models/task.model';
import { suggestSku, unitOf } from './inventory/models/inventory.model';
import { auditChanges } from './audit/models/audit-changes';
import { plural } from '../shared/utils/plural';
import { Plan, overLimits, priceLabel, priceOf, yearlySaving } from './billing/models/billing.model';
import { changedFields, durationLabel, fillMessage, stayLine } from './settings/models/company';
import { PERMISSION_GROUPS, presetKeys, presetOf, roleAccess, setPermission, uselessPermissions } from './settings/models/permission-labels';
import { CompanySettings } from './settings/services/settings-api.service';
import { PERMISSIONS, Permission } from '../core/auth/permissions';
import { ROLE_PERMISSIONS } from '../core/mocks/demo-seed';
import { addDays, mondayOf, toDayKey } from '../shared/utils/time';

/** Reglas de negocio de los módulos de operación (las usan pantallas y mocks). */
describe('reglas de dominio', () => {
  it('una estancia que sale el día que entra otra no se solapa', () => {
    const a = { check_in_date: '2026-11-20', check_out_date: '2026-11-23' };
    expect(overlaps(a, { check_in_date: '2026-11-23', check_out_date: '2026-11-25' })).toBe(false);
    expect(overlaps(a, { check_in_date: '2026-11-22', check_out_date: '2026-11-24' })).toBe(true);
    expect(nightsBetween(a.check_in_date, a.check_out_date)).toBe(3);
  });

  it('la nómina cobra IGSS sobre base, extras y otros devengos, y solo en planilla', () => {
    const line = {
      base_amount: 2000, overtime_amount: 200, incentives_amount: 125, other_earnings: 0, incentive_bonus_amount: 125,
      bonus14_amount: 166.67, aguinaldo_amount: 0, other_deductions: 100, on_payroll: true,
    } as unknown as PayrollLine;
    const out = settle(line, 0.0483);
    expect(out.igss_employee).toBe(106.26);
    expect(out.gross_amount).toBe(2616.67);
    expect(out.net_amount).toBe(2410.41);
    expect(settle({ ...line, on_payroll: false }, 0.0483).igss_employee).toBe(0);
  });

  it('por limpieza, la base sale de las limpiezas validadas', () => {
    const line = { pay_type: 'per_cleaning', pay_rate: 165, cleanings_count: 20, base_amount: 0 } as unknown as PayrollLine;
    expect(baseFor(line)).toBe(3300);
    expect(baseFor({ ...line, pay_type: 'fixed_monthly' } as PayrollLine)).toBe(0);
  });

  it('el siguiente período es la quincena después de la última', () => {
    const last = { period_end: '2026-11-15' } as PayrollPeriod;
    expect(nextRange('biweekly', last, '2026-11-22')).toEqual({ start: '2026-11-16', end: '2026-11-30' });
    expect(nextRange('biweekly', { period_end: '2026-11-30' } as PayrollPeriod, '2026-11-22')).toEqual({ start: '2026-12-01', end: '2026-12-15' });
    expect(nextRange('monthly', undefined, '2026-11-22')).toEqual({ start: '2026-11-01', end: '2026-11-30' });
  });

  it('una tarea va tarde si pasó su hora de inicio sin empezar o su hora de fin sin terminar; una validada no', () => {
    const base = { date: '2026-11-21', start: '09:00', end: '11:00', checklist: [{ name: 'Cocina', total: 8, done: 4 }] } as unknown as Task;
    const noon = new Date(2026, 10, 21, 12, 0);
    expect(isLate({ ...base, status: 'pending' }, noon)).toBe(true);
    expect(isLate({ ...base, status: 'validated' }, noon)).toBe(false);
    const ten = new Date(2026, 10, 21, 10, 0);
    expect(isLate({ ...base, status: 'pending' }, ten)).toBe(true);
    expect(isLate({ ...base, status: 'pending' }, new Date(2026, 10, 21, 8, 0))).toBe(false);
    expect(isLate({ ...base, status: 'in_progress' }, ten)).toBe(false);
    expect(isLate({ ...base, status: 'in_progress' }, noon)).toBe(true);
    expect(isLate({ ...base, status: 'pending', late: false }, noon)).toBe(false);
    expect(progress(base)).toBe(50);
  });

  it('las fechas viajan como día local y la semana empieza en lunes', () => {
    const sat = new Date(2026, 10, 21, 23, 30);
    expect(toDayKey(sat)).toBe('2026-11-21');
    expect(toDayKey(mondayOf(sat))).toBe('2026-11-16');
    expect(toDayKey(addDays(mondayOf(sat), 6))).toBe('2026-11-22');
  });

  it('un plan no alcanza si el uso pasa sus límites', () => {
    const plan = { price_monthly: 1450, price_yearly: 14500, limits: { max_properties: 25, max_users: 30, features: [] } } as unknown as Plan;
    expect(overLimits(plan, { properties: 25, users: 30, storage_bytes: 0 })).toEqual([]);
    expect(overLimits(plan, { properties: 26, users: 31, storage_bytes: 0 })).toEqual(['26 propiedades (permite 25)', '31 personas (permite 30)']);
    expect(overLimits({ ...plan, limits: { max_properties: null, max_users: null, features: [] } }, { properties: 999, users: 999, storage_bytes: 0 })).toEqual([]);
    expect(priceOf(plan, 'yearly')).toBe(14500);
    expect(yearlySaving(plan)).toBe(2900);
  });

  it('un plan sin precio se muestra con una raya y no ahorra nada', () => {
    const plan = { price_monthly: null, price_yearly: null } as unknown as Plan;
    expect(priceOf(plan, 'monthly')).toBeNull();
    expect(priceLabel(priceOf(plan, 'yearly'))).toBe('—');
    expect(priceLabel(0)).toBe('Q 0');
    expect(yearlySaving(plan)).toBe(0);
  });

  it('el horario dice cuánto queda para limpiar y cuándo avisa a seguridad', () => {
    const l = stayLine('11:00', '15:00', 30);
    expect(l.gap).toBe(240);
    expect(l.alarm).toBe('10:30');
    expect(l.alarmAt < l.out && l.out < l.in && l.in < 100 && l.alarmAt > 0).toBe(true);
    expect(stayLine('11:00', '15:00', 0).alarm).toBeNull();
    expect(stayLine('15:00', '11:00', 30).gap).toBeLessThan(0);
    // En los extremos del día nada se sale del eje.
    for (const x of [stayLine('00:20', '23:59', 120), stayLine('23:30', '23:45', 15)]) {
      expect([x.out, x.in, x.alarmAt].every((v) => v >= 0 && v <= 100)).toBe(true);
    }
    expect([durationLabel(240), durationLabel(210), durationLabel(45)]).toEqual(['4 h', '3 h 30 min', '45 min']);
  });

  it('el mensaje al huésped llena sus variables y deja lo que no conoce', () => {
    const sample = { huesped: 'Ana', propiedad: 'Casa', fecha_entrada: 'sábado', hora_entrada: '15:00' };
    const parts = fillMessage('Hola, {{huesped}}: {{otra}}', sample);
    expect(parts.map((p) => p.text).join('')).toBe('Hola, Ana: {{otra}}');
    expect(parts.filter((p) => p.filled).map((p) => p.text)).toEqual(['Ana']);
    expect(fillMessage('', sample)).toEqual([]);
  });

  it('al guardar solo viaja lo que cambió', () => {
    const c = { name: 'Garrent', nit: '' } as CompanySettings;
    expect(changedFields(c, { name: 'Garrent', nit: '123' })).toEqual({ nit: '123' });
    expect(changedFields(c, { name: 'Garrent' })).toEqual({});
  });

  it('un rol se lee por módulos: todo, una parte o nada', () => {
    // Al administrador del backend le falta ver "sus propias acciones": aun así RRHH está completo.
    const admin = roleAccess(PERMISSIONS.filter((p) => p !== 'hr.disciplinary.own'));
    expect(admin.every((m) => m.level === 'full' && !m.cannot.length)).toBe(true);
    expect(admin.length).toBeGreaterThan(8);
    const door = roleAccess(['properties.read', 'reservations.read', 'reservations.departure']);
    expect(door.map((m) => m.module)).toEqual(admin.map((m) => m.module));
    expect(door.filter((m) => m.level === 'full')).toEqual([]);
    expect(door.filter((m) => m.level === 'some').map((m) => [m.module, m.can.map((p) => p.label)])).toEqual([
      ['Propiedades', ['Ver propiedades']],
      ['Reservas', ['Ver reservas', 'Marcar que el huésped ya salió']],
    ]);
    expect(door.find((m) => m.module === 'Propiedades')?.cannot.map((p) => p.key)).toEqual(['properties.manage', 'properties.access_info']);
  });

  it('el acceso de un módulo se da de un toque y se reconoce', () => {
    const group = (name: string) => PERMISSION_GROUPS.find((g) => g.module === name)!;
    const all = () => true;
    expect(presetKeys(group('Reservas'), 'read')).toEqual(['reservations.read', 'guests.read', 'deposits.read']);
    expect(presetOf(group('Reservas'), new Set(presetKeys(group('Reservas'), 'read')), all)).toBe('read');
    expect(presetOf(group('Reservas'), new Set(), all)).toBe('none');
    expect(presetOf(group('Reservas'), new Set(['guests.manage'] as const), all)).toBe('');
    // Quien edita no puede dar "Editar roles y permisos": con el resto ya es todo lo que puede dar.
    const mine = (p: string) => p !== 'roles.manage';
    expect(presetOf(group('Colaboradores'), new Set(['users.read', 'users.manage'] as const), mine)).toBe('all');
  });

  it('dar o quitar un permiso no deja el rol a medias', () => {
    const on = (list: readonly Permission[], p: Permission, mine?: (p: Permission) => boolean) => setPermission(list, p, true, mine);
    const off = (list: readonly Permission[], p: Permission, mine?: (p: Permission) => boolean) => setPermission(list, p, false, mine);

    // Lo que necesita se prende con él, aunque sea en cadena.
    expect(on([], 'guests.documents')).toEqual({ permissions: ['guests.documents', 'guests.read', 'reservations.read'], also: ['guests.read', 'reservations.read'] });
    expect(on(['reservations.read'], 'reservations.manage').also).toEqual([]);
    // Al quitar "Ver reservas" se va lo que sin ella no sirve, y nada más.
    const out = off(['properties.read', 'reservations.read', 'guests.read', 'guests.manage'], 'reservations.read');
    expect(out.permissions).toEqual(['properties.read']);
    expect([...out.also].sort()).toEqual(['guests.manage', 'guests.read']);

    // Sin el área de la tarea el itinerario sale vacío.
    expect(on([], 'tasks.read').also).toEqual(['tasks.housekeeping', 'tasks.maintenance']);
    expect(on(['tasks.read', 'tasks.housekeeping'], 'tasks.manage').also).toEqual([]);
    expect(off(['tasks.read', 'tasks.housekeeping', 'tasks.maintenance'], 'tasks.maintenance').also).toEqual([]);
    expect(off(['tasks.read', 'tasks.housekeeping'], 'tasks.housekeeping').permissions).toEqual([]);

    // Lo que quien edita no puede dar no se mueve.
    const mine = (p: Permission) => p !== 'reservations.read';
    expect(on([], 'reservations.manage', mine)).toEqual({ permissions: ['reservations.manage'], also: [] });
  });

  it('ningún rol de fábrica ni preajuste trae permisos que no sirven', () => {
    for (const list of Object.values(ROLE_PERMISSIONS)) expect(uselessPermissions(new Set(list))).toEqual([]);
    for (const g of PERMISSION_GROUPS) {
      for (const preset of ['read', 'all'] as const) expect(uselessPermissions(new Set(presetKeys(g, preset)))).toEqual([]);
    }
  });

  it('el número y la palabra concuerdan', () => {
    expect(plural(1, 'crítica', 'críticas')).toBe('1 crítica');
    expect(plural(0, 'crítica', 'críticas')).toBe('0 críticas');
  });

  it('la unidad del inventario concuerda con la cantidad, esté escrita en singular o en plural', () => {
    expect([unitOf(6, 'unidad'), unitOf(1, 'unidades'), unitOf(40, 'rollo'), unitOf(1, 'bolsas')]).toEqual(['unidades', 'unidad', 'rollos', 'bolsa']);
    expect([unitOf(2, 'galón'), unitOf(3, 'ml'), unitOf(5, 'unidades')]).toEqual(['galones', 'ml', 'unidades']);
  });

  it('el código de un artículo sale de su nombre y no repite uno que ya existe', () => {
    expect(suggestSku('Jabón líquido', [])).toBe('JAB-LIQ');
    expect(suggestSku('Jabón líquido', ['JAB-LIQ', 'JAB-LIQ2'])).toBe('JAB-LIQ3');
    expect(suggestSku('  ', [])).toBe('');
  });

  it('la bitácora cuenta solo lo que cambió, en palabras y sin datos internos', () => {
    const before = { name: 'Casa 1', bedrooms: 2, is_active: true, notes: null, building_id: 'abc' };
    expect(auditChanges({ before, after: { ...before, name: 'Casa del lago', is_active: false, building_id: 'xyz' } })).toEqual([
      { label: 'Nombre', before: 'Casa 1', after: 'Casa del lago' },
      { label: 'Activo', before: 'Sí', after: 'No' },
    ]);
    // En un alta: lo que quedó, sin los campos vacíos.
    expect(auditChanges({ before: null, after: before }).map((c) => c.label)).toEqual(['Nombre', 'Activo', 'Habitaciones']);
    expect(auditChanges({ before: null, after: null })).toEqual([]);
  });
});
