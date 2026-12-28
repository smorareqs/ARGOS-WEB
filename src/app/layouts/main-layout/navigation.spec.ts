import { buildNav } from './navigation';
import { ROLE_PERMISSIONS } from '../../core/mocks/demo-seed';
import { FeatureFlag, Permission, RoleKey } from '../../core/auth/permissions';

function labels(role: RoleKey, flags: Partial<Record<FeatureFlag, boolean>> = {}): string[] {
  const perms = new Set<Permission>(ROLE_PERMISSIONS[role]);
  return buildNav(
    (p) => perms.has(p),
    (f) => !!flags[f],
  ).flatMap((s) => s.items.map((i) => i.label));
}

describe('buildNav (menú por permisos y banderas, ux-ui.md §4.2)', () => {
  it('admin ve configuración y RRHH; los módulos con bandera solo si está activa', () => {
    const nav = labels('admin', { reservations: true });
    expect(nav).toContain('Configuración');
    expect(nav).toContain('RRHH');
    expect(nav).toContain('Reservas');
    expect(nav).not.toContain('Parqueos');
    expect(nav).not.toContain('Áreas comunes');
  });

  it('supervisor no ve Configuración; ve RRHH para aprobar solicitudes (fase 7)', () => {
    const nav = labels('supervisor', { reservations: true });
    expect(nav).toContain('Colaboradores');
    expect(nav).not.toContain('Configuración');
    expect(nav).toContain('RRHH');
  });

  it('ama de llaves y jefe de mantenimiento ven RRHH (solicitudes de su área) pero no Configuración (fase 7)', () => {
    for (const role of ['housekeeper', 'maintenance_lead'] as const) {
      const nav = labels(role, { reservations: true });
      expect(nav).toContain('RRHH');
      expect(nav).toContain('Itinerario');
      expect(nav).not.toContain('Configuración');
    }
  });

  it('colaborador de limpieza no ve Colaboradores, Bitácora ni Alertas', () => {
    const nav = labels('cleaner', { reservations: true, parking: true });
    expect(nav).toEqual(['Inicio', 'Propiedades', 'Itinerario', 'Inventario', 'Mantenimiento', 'Chat']);
  });

  it('no deja secciones vacías', () => {
    const sections = buildNav(
      () => false,
      () => false,
    );
    expect(sections.every((s) => s.items.length > 0)).toBe(true);
    expect(sections.flatMap((s) => s.items.map((i) => i.label))).toEqual(['Inicio']);
  });

  it('la consola avisa cuántas sugerencias faltan por ver; una empresa no las ve en su menú', () => {
    const item = (badges: Record<string, number>) => buildNav(() => true, () => true, true, badges).flatMap((s) => s.items).find((i) => i.route === '/plataforma/sugerencias');
    expect(item({ '/plataforma/sugerencias': 3 })?.badge).toBe(3);
    expect(item({ '/plataforma/sugerencias': 0 })?.badge).toBeUndefined();
    expect(labels('admin')).not.toContain('Sugerencias');
  });
});
