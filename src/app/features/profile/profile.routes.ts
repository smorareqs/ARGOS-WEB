import { Routes } from '@angular/router';
import { tr } from '../../core/i18n/i18n';

/** Mi perfil (fase01.md §5: perfil y sesiones). Existe en ambos modos de sesión. */
export const PROFILE_ROUTES: Routes = [
  {
    path: '',
    data: { title: tr('Mi perfil') },
    loadComponent: () => import('./pages/profile/profile.component').then((m) => m.ProfileComponent),
  },
];
