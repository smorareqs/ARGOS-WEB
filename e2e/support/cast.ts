import { Credentials } from '../screenplay/abilities/call-the-api';

/** Contraseña de todas las cuentas de demostración (stack/docker-compose.yml). */
export const PASSWORD = 'Argos.2026';

export interface Account extends Credentials {
  readonly name: string;
}

const account = (name: string, email: string, company?: string): Account => ({ name, email, password: PASSWORD, company });

/** Personas de la semilla (BACKEND/cmd/argos/seed.go), por lo que hacen. */
export const Cast = {
  /** Garrent · Administradora. */
  ana: account('Ana', 'ana.lopez@garrent.gt', 'Garrent'),
  /** Garrent · Supervisor. */
  jorge: account('Jorge', 'jorge.pena@garrent.gt', 'Garrent'),
  /** Garrent · Limpieza. */
  maria: account('María', 'maria.ramos@garrent.gt', 'Garrent'),
  /** Garrent · Mantenimiento. */
  luis: account('Luis', 'luis.torres@garrent.gt', 'Garrent'),
  /** Garrent · Seguridad. */
  sofia: account('Sofía', 'sofia.mendez@garrent.gt', 'Garrent'),
  /** Garrent · Propietario. */
  ricardo: account('Ricardo', 'ricardo.castillo@garrent.gt', 'Garrent'),
  /** Garrent · Ama de llaves. */
  elena: account('Elena', 'elena.cux@garrent.gt', 'Garrent'),
  /** Garrent · Jefe de mantenimiento. */
  mario: account('Mario', 'mario.estrada@garrent.gt', 'Garrent'),
  /** Costa Limpia · Administrador (en Garrent es supervisor). */
  carlos: account('Carlos', 'carlos.ruiz@argos.gt', 'Costa Limpia'),
  /** Administración de ARGOS, sin empresa. */
  paula: account('Paula', 'plataforma@argos.gt'),
} as const;
