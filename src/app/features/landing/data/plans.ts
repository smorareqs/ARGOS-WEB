import { tr } from '../../../core/i18n/i18n';

export interface LandingPlan {
  readonly key: 'inicio' | 'operacion' | 'completo';
  readonly name: string;
  readonly text: string;
  /** USD al mes. */
  readonly monthly: number;
  /** USD al año, pagado de una vez: 10 meses. */
  readonly yearly: number;
  /** Límite de propiedades; null = sin límite. */
  readonly properties: number | null;
  readonly features: readonly string[];
}

/** Días de prueba de quien se registra solo (`signups.TrialDays` en la API). */
export const TRIAL_DAYS = 15;

/**
 * Precios de la landing. PROPUESTA del 2026-12-26 (docs/PRECIOS.md): los límites
 * y funciones son los de `shared.plans` en la API, pero los precios de la API
 * siguen sin definir. Al aprobarlos hay que ponerlos también en
 * Administración ARGOS → Planes, con moneda USD.
 */
export const LANDING_PLANS: readonly LandingPlan[] = [
  {
    key: 'inicio',
    name: tr('Inicio##plan'),
    text: tr('Para ordenar tus primeras propiedades.'),
    monthly: 19,
    yearly: 190,
    properties: 8,
    features: [tr('Hasta {0} propiedades', 8), tr('Hasta {0} personas', 10), tr('Limpieza, mantenimiento e inventario'), tr('Reservas y calendarios de Airbnb y Booking')],
  },
  {
    key: 'operacion',
    name: tr('Operación##plan'),
    text: tr('Para un equipo que ya trabaja todos los días.'),
    monthly: 49,
    yearly: 490,
    properties: 25,
    features: [tr('Hasta {0} propiedades', 25), tr('Hasta {0} personas', 30), tr('Todo lo del plan Inicio'), tr('Parqueos y áreas comunes'), tr('Nómina para Guatemala')],
  },
  {
    key: 'completo',
    name: tr('Completo##plan'),
    text: tr('Para crecer sin contar propiedades.'),
    monthly: 99,
    yearly: 990,
    properties: null,
    features: [tr('Propiedades sin límite'), tr('Personas sin límite'), tr('Todo lo del plan Operación'), tr('Chat con huéspedes')],
  },
];
