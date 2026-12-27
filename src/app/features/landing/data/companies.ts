import { BrandPalette } from '../../../core/brand/brand';
import { DEMO_LOGOS } from '../../../shared/media/demo-brands';
import { tr } from '../../../core/i18n/i18n';
import { activity } from './activity';

export interface DemoCompany {
  readonly name: string;
  readonly logo: string;
  /** El rol de Carlos Ruiz en esa empresa. */
  readonly role: string;
  readonly palette: BrandPalette;
  readonly cleanings: { readonly done: number; readonly inProgress: number; readonly pending: number };
  readonly incidents: number;
  readonly arrivals: number;
  readonly teams: number;
  readonly log: readonly { readonly who: string; readonly initials: string; readonly phrase: string; readonly time: string }[];
}

/**
 * Tres empresas inventadas para mostrar la marca propia (Configuración → Marca).
 * Ninguna es cliente. Los colores cumplen los mismos límites que pide el panel
 * (`brandProblem`): blanco legible sobre el principal y sobre el de los botones.
 */
export const COMPANIES: readonly DemoCompany[] = [
  {
    name: 'Costa Limpia',
    logo: DEMO_LOGOS.costaLimpia,
    role: tr('Administrador'),
    palette: { primary: '#0F4C6E', accent: '#E3A32B', action: '#0E6E9E', background: '#EDF4F7' },
    cleanings: { done: 4, inProgress: 2, pending: 2 },
    incidents: 5,
    arrivals: 4,
    teams: 4,
    log: [
      { who: 'Luis Pérez', initials: 'LP', phrase: activity('ticket.started', tr('El aire no enfría')), time: '12:22' },
      { who: 'Julien Roy', initials: 'JR', phrase: activity('task.completed', 'Cascade Cabin'), time: '11:18' },
    ],
  },
  {
    name: 'Bugambilia Stays',
    logo: DEMO_LOGOS.bugambilia,
    role: tr('Supervisor'),
    palette: { primary: '#6B1D43', accent: '#E8A13A', action: '#B0285F', background: '#FBF1F2' },
    cleanings: { done: 9, inProgress: 3, pending: 2 },
    incidents: 2,
    arrivals: 7,
    teams: 6,
    log: [
      { who: 'Sofía Marín', initials: 'SM', phrase: activity('task.completed', 'Casa Jacaranda'), time: '12:16' },
      { who: 'Pedro Coy', initials: 'PC', phrase: activity('task.started', 'Patio 4'), time: '12:03' },
    ],
  },
  {
    name: 'Lago Stays',
    logo: DEMO_LOGOS.lagoStays,
    role: tr('Propietario'),
    palette: { primary: '#2C5747', accent: '#E2703F', action: '#B84F22', background: '#F8F1E3' },
    cleanings: { done: 3, inProgress: 1, pending: 1 },
    incidents: 1,
    arrivals: 2,
    teams: 2,
    log: [
      { who: 'Rosa Ixcoy', initials: 'RI', phrase: activity('task.completed', 'Cabaña San Marcos'), time: '11:52' },
      { who: 'Diego Paz', initials: 'DP', phrase: activity('task.started', 'Mirador Santa Cruz'), time: '11:37' },
    ],
  },
];
