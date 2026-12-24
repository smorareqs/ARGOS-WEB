import { Routes } from '@angular/router';
import { tr } from '../../core/i18n/i18n';

/**
 * Rutas internas del dominio de autenticación.
 * Cada pantalla se carga con `loadComponent` (tree-shaking por página, §4).
 */
export const AUTH_ROUTES: Routes = [
  {
    path: '',
    title: tr('Iniciar sesión · ARGOS'),
    loadComponent: () => import('./pages/login/login.component').then((m) => m.LoginComponent),
  },
];
