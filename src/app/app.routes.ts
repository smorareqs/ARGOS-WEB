import { Routes } from '@angular/router';
import {
  anyPermissionGuard,
  authGuard,
  featureGuard,
  guestGuard,
  permissionGuard,
  platformGuard,
  tenantGuard,
} from './core/guards/auth.guards';
import { tr } from './core/i18n/i18n';

const authLayout = () =>
  import('./layouts/auth-layout/auth-layout.component').then((m) => m.AuthLayoutComponent);

/** Marco del panel. Se exporta para pedirlo mientras se restaura la sesión (app.config.ts). */
export const panelLayout = () =>
  import('./layouts/main-layout/main-layout.component').then((m) => m.MainLayoutComponent);

/**
 * Fronteras de enrutamiento raíz (ARCHITECTURE.md §4).
 * Sólo despacha de alto nivel con `loadChildren` / lazy `loadComponent`.
 * Cada sección exige su permiso (fase01.md §5 `permissionGuard`); las de una
 * empresa no existen en modo plataforma y la consola de ARGOS solo existe en él.
 */
export const routes: Routes = [
  {
    // Sitio público: presenta la plataforma y lleva al login o a crear una cuenta.
    path: '',
    pathMatch: 'full',
    loadChildren: () => import('./features/landing/landing.routes').then((m) => m.LANDING_ROUTES),
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: authLayout,
    children: [{ path: '', loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES) }],
  },
  {
    path: 'registro',
    canActivate: [guestGuard],
    loadComponent: authLayout,
    children: [
      {
        path: '',
        title: tr('Crea tu cuenta · ARGOS'),
        loadComponent: () => import('./features/auth/pages/register/register.component').then((m) => m.RegisterComponent),
      },
    ],
  },
  {
    // Enlaces de los correos: funcionan con o sin sesión abierta (W-A4, W-A5).
    path: '',
    loadComponent: authLayout,
    children: [
      {
        path: 'restablecer',
        title: tr('Crea una contraseña nueva · ARGOS'),
        loadComponent: () =>
          import('./features/auth/pages/reset-password/reset-password.component').then((m) => m.ResetPasswordComponent),
      },
      {
        path: 'invitacion',
        title: tr('Acepta tu invitación · ARGOS'),
        loadComponent: () =>
          import('./features/auth/pages/accept-invitation/accept-invitation.component').then(
            (m) => m.AcceptInvitationComponent,
          ),
      },
    ],
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: panelLayout,
    children: [
      {
        path: 'perfil',
        loadChildren: () => import('./features/profile/profile.routes').then((m) => m.PROFILE_ROUTES),
      },
      {
        path: 'plataforma',
        canActivate: [platformGuard],
        loadChildren: () => import('./features/platform/platform.routes').then((m) => m.PLATFORM_ROUTES),
      },
      {
        path: '',
        canActivateChild: [tenantGuard],
        children: [
          {
            path: 'inicio',
            loadChildren: () => import('./features/dashboard/dashboard.routes').then((m) => m.DASHBOARD_ROUTES),
          },
          {
            path: 'propiedades',
            canActivate: [permissionGuard('properties.read')],
            loadChildren: () => import('./features/properties/properties.routes').then((m) => m.PROPERTIES_ROUTES),
          },
          {
            path: 'colaboradores',
            canActivate: [permissionGuard('users.read')],
            loadChildren: () => import('./features/team/team.routes').then((m) => m.TEAM_ROUTES),
          },
          {
            path: 'itinerario',
            canActivate: [permissionGuard('tasks.read')],
            loadChildren: () => import('./features/itinerary/itinerary.routes').then((m) => m.ITINERARY_ROUTES),
          },
          {
            path: 'inventario',
            canActivate: [permissionGuard('inventory.read')],
            loadChildren: () => import('./features/inventory/inventory.routes').then((m) => m.INVENTORY_ROUTES),
          },
          {
            path: 'mantenimiento',
            canActivate: [permissionGuard('maintenance.read')],
            loadChildren: () =>
              import('./features/maintenance/maintenance.routes').then((m) => m.MAINTENANCE_ROUTES),
          },
          {
            path: 'reservas',
            canActivate: [permissionGuard('reservations.read'), featureGuard('reservations')],
            loadChildren: () =>
              import('./features/reservations/reservations.routes').then((m) => m.RESERVATIONS_ROUTES),
          },
          {
            path: 'areas-comunes',
            canActivate: [permissionGuard('shared_areas.read'), featureGuard('shared_areas')],
            loadChildren: () =>
              import('./features/shared-areas/shared-areas.routes').then((m) => m.SHARED_AREAS_ROUTES),
          },
          {
            path: 'parqueos',
            canActivate: [permissionGuard('parking.read'), featureGuard('parking')],
            loadChildren: () => import('./features/parking/parking.routes').then((m) => m.PARKING_ROUTES),
          },
          {
            path: 'chat',
            canActivate: [anyPermissionGuard('chat.internal', 'chat.guest')],
            loadChildren: () => import('./features/chat/chat.routes').then((m) => m.CHAT_ROUTES),
          },
          {
            path: 'rrhh',
            canActivate: [anyPermissionGuard('hr.attendance.manage', 'hr.payroll.manage', 'hr.payroll.export', 'hr.disciplinary.manage', 'hr.requests.team', 'hr.requests.manage', 'hr.evaluations.team', 'hr.evaluations.manage', 'hr.schedules.manage', 'hr.schedules.team')],
            loadChildren: () => import('./features/hr/hr.routes').then((m) => m.HR_ROUTES),
          },
          {
            path: 'metricas',
            canActivate: [anyPermissionGuard('metrics.team', 'metrics.all')],
            loadChildren: () => import('./features/metrics/metrics.routes').then((m) => m.METRICS_ROUTES),
          },
          {
            path: 'alertas',
            canActivate: [permissionGuard('alerts.read')],
            loadChildren: () => import('./features/alerts/alerts.routes').then((m) => m.ALERTS_ROUTES),
          },
          {
            path: 'bitacora',
            canActivate: [permissionGuard('audit.read')],
            loadChildren: () => import('./features/audit/audit.routes').then((m) => m.AUDIT_ROUTES),
          },
          {
            path: 'configuracion',
            canActivate: [anyPermissionGuard('tenant.settings', 'tenant.billing', 'roles.manage')],
            loadChildren: () => import('./features/settings/settings.routes').then((m) => m.SETTINGS_ROUTES),
          },
        ],
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
