import { Routes } from '@angular/router';
import { hrProviders } from './hr.providers';
import { tr } from '../../core/i18n/i18n';

/** Rutas de RRHH (W-J1–W-J5: pestañas por query param). */
export const HR_ROUTES: Routes = [
  {
    path: '',
    data: { title: tr('RRHH') },
    providers: hrProviders(),
    loadComponent: () => import('./pages/hr/hr.component').then((m) => m.HrComponent),
  },
];
