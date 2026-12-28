import { Account, Cast } from '@support';

/** Las secciones de una empresa en el orden del menú, con su ruta y su título. */
export const SECTIONS = {
  Inicio: '/inicio',
  Propiedades: '/propiedades',
  Itinerario: '/itinerario',
  Inventario: '/inventario',
  Mantenimiento: '/mantenimiento',
  Reservas: '/reservas',
  'Áreas comunes': '/areas-comunes',
  Parqueos: '/parqueos',
  Chat: '/chat',
  Colaboradores: '/colaboradores',
  RRHH: '/rrhh',
  Métricas: '/metricas',
  Alertas: '/alertas',
  Bitácora: '/bitacora',
  Configuración: '/configuracion',
} as const;

export type Section = keyof typeof SECTIONS;

interface Role {
  readonly role: string;
  readonly who: Account;
  /** Lo que muestra su menú (navigation.ts + matriz de roles + módulos de la empresa). */
  readonly menu: readonly Section[];
  /** Rutas para las que no tiene permiso: deben devolverlo a Inicio. */
  readonly denied: readonly Section[];
}

const role = (name: string, who: Account, menu: readonly Section[], denied: readonly Section[]): Role => ({
  role: name, who, menu, denied,
});

// Garrent no tiene parqueos; Costa Limpia no tiene áreas comunes.
export const ROLES: readonly Role[] = [
  role('Administradora', Cast.ana,
    ['Inicio', 'Propiedades', 'Itinerario', 'Inventario', 'Mantenimiento', 'Reservas', 'Áreas comunes', 'Chat', 'Colaboradores', 'RRHH', 'Métricas', 'Alertas', 'Bitácora', 'Configuración'],
    []),
  role('Supervisor', Cast.jorge,
    ['Inicio', 'Propiedades', 'Itinerario', 'Inventario', 'Mantenimiento', 'Reservas', 'Áreas comunes', 'Chat', 'Colaboradores', 'RRHH', 'Métricas', 'Alertas', 'Bitácora'],
    ['Configuración']),
  role('Ama de llaves', Cast.elena,
    ['Inicio', 'Propiedades', 'Itinerario', 'Inventario', 'Mantenimiento', 'Reservas', 'Chat', 'Colaboradores', 'RRHH', 'Métricas', 'Alertas'],
    ['Áreas comunes', 'Parqueos', 'Bitácora', 'Configuración']),
  role('Jefe de mantenimiento', Cast.mario,
    ['Inicio', 'Propiedades', 'Itinerario', 'Inventario', 'Mantenimiento', 'Reservas', 'Chat', 'Colaboradores', 'RRHH', 'Métricas', 'Alertas'],
    ['Áreas comunes', 'Parqueos', 'Bitácora', 'Configuración']),
  role('Limpieza', Cast.maria,
    ['Inicio', 'Propiedades', 'Itinerario', 'Inventario', 'Mantenimiento', 'Chat'],
    ['Reservas', 'Áreas comunes', 'Parqueos', 'Colaboradores', 'RRHH', 'Métricas', 'Alertas', 'Bitácora', 'Configuración']),
  role('Mantenimiento', Cast.luis,
    ['Inicio', 'Propiedades', 'Itinerario', 'Inventario', 'Mantenimiento', 'Chat', 'Alertas'],
    ['Reservas', 'Áreas comunes', 'Parqueos', 'Colaboradores', 'RRHH', 'Métricas', 'Bitácora', 'Configuración']),
  role('Seguridad', Cast.sofia,
    ['Inicio', 'Propiedades', 'Reservas', 'Áreas comunes', 'Chat', 'Alertas'],
    ['Itinerario', 'Inventario', 'Mantenimiento', 'Colaboradores', 'RRHH', 'Métricas', 'Bitácora', 'Configuración']),
  role('Propietario', Cast.ricardo,
    ['Inicio', 'Propiedades', 'Itinerario', 'Mantenimiento', 'Reservas', 'Métricas'],
    ['Inventario', 'Áreas comunes', 'Parqueos', 'Chat', 'Colaboradores', 'RRHH', 'Alertas', 'Bitácora', 'Configuración']),
  role('Administrador de Costa Limpia', Cast.carlos,
    ['Inicio', 'Propiedades', 'Itinerario', 'Inventario', 'Mantenimiento', 'Reservas', 'Parqueos', 'Chat', 'Colaboradores', 'RRHH', 'Métricas', 'Alertas', 'Bitácora', 'Configuración'],
    []),
];

export const PLATFORM = {
  Empresas: '/plataforma/empresas',
  Planes: '/plataforma/planes',
  Suscripciones: '/plataforma/suscripciones',
  Sugerencias: '/plataforma/sugerencias',
  'Bitácora de plataforma': '/plataforma/bitacora',
} as const;
