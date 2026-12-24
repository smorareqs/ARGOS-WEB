import { Routes } from '@angular/router';
import { tr } from '../../core/i18n/i18n';

/** Rutas de Bitácora (W-N1). AuditApi se provee en app.config (API real o modo demo). */
export const AUDIT_ROUTES: Routes = [
  {
    path: '',
    data: { title: tr('Bitácora') },
    loadComponent: () => import('./pages/audit/audit.component').then((m) => m.AuditComponent),
  },
];
