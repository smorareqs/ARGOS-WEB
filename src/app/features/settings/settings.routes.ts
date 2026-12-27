import { Routes } from '@angular/router';
import { inject } from '@angular/core';
import { MOCK_MODULES } from '../../core/tokens/api.tokens';
import { HttpSettingsApi, SettingsApi } from './services/settings-api.service';
import { MockSettingsApi } from './services/settings-api.mock';
import type { SettingsComponent } from './pages/settings/settings.component';
import { billingProviders } from '../billing/billing.providers';
import { tr } from '../../core/i18n/i18n';

/** Rutas de Configuración (W-O1, W-O3, W-O4; W-O2 vive en Colaboradores). */
export const SETTINGS_ROUTES: Routes = [
  {
    path: '',
    data: { title: tr('Configuración') },
    providers: [
      { provide: SettingsApi, useFactory: () => (inject(MOCK_MODULES).settings ? new MockSettingsApi() : new HttpSettingsApi()) },
      ...billingProviders(),
    ],
    canDeactivate: [(page: SettingsComponent) => page.canLeave()],
    loadComponent: () => import('./pages/settings/settings.component').then((m) => m.SettingsComponent),
  },
];
