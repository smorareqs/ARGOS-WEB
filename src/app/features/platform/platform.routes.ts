import { Routes } from '@angular/router';
import { billingProviders } from '../billing/billing.providers';
import { tr } from '../../core/i18n/i18n';

/** Consola de la administración de ARGOS (fase01.md §5 · W-P1, W-P4; fase06.md · W-P2 planes, W-P3 suscripciones). */
export const PLATFORM_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'empresas' },
  {
    path: 'empresas',
    data: { title: tr('Empresas') },
    loadComponent: () => import('./pages/tenants/platform-tenants.component').then((m) => m.PlatformTenantsComponent),
  },
  {
    path: 'planes',
    data: { title: tr('Planes') },
    providers: billingProviders(),
    loadComponent: () => import('./pages/plans/platform-plans.component').then((m) => m.PlatformPlansComponent),
  },
  {
    path: 'suscripciones',
    data: { title: tr('Suscripciones') },
    providers: billingProviders(),
    loadComponent: () => import('./pages/subscriptions/platform-subscriptions.component').then((m) => m.PlatformSubscriptionsComponent),
  },
  {
    path: 'sugerencias',
    data: { title: tr('Sugerencias') },
    loadComponent: () => import('./pages/feedback/platform-feedback.component').then((m) => m.PlatformFeedbackComponent),
  },
  {
    path: 'bitacora',
    data: { title: tr('Bitácora de plataforma') },
    loadComponent: () => import('./pages/audit/platform-audit.component').then((m) => m.PlatformAuditComponent),
  },
];
