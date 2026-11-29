import { Routes } from '@angular/router';

import { authGuard } from './contexts/identity-access/presentation/guards/auth.guard';
import { roleGuard } from './contexts/identity-access/presentation/guards/role.guard';
import { UserRole } from './contexts/identity-access/domain/enums/user-role';

const loadAuthenticationPage = () => import(
  './contexts/identity-access/presentation/pages/login-page/login-page'
).then(m => m.LoginPage);

export const routes: Routes = [

  {
    path: 'login',
    loadComponent: loadAuthenticationPage
  },
  {
    path: 'register',
    data: { register: true },
    loadComponent: loadAuthenticationPage
  },

  // Segmento 2: Implementadores
  {
    path: 'implementer',
    canActivate: [
      authGuard,
      roleGuard(UserRole.IMPLEMENTER)
    ],
    canActivateChild: [authGuard, roleGuard(UserRole.IMPLEMENTER)],
    loadComponent: () => import('./core/layout/app-shell/app-shell').then(m => m.AppShell),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import(
          './contexts/space-management/presentation/pages/implementer-page/implementer-page'
        ).then(m => m.ImplementerPage)
      },
      {
        path: 'spaces/:spaceId',
        data: { implementer: true },
        loadComponent: () => import(
          './contexts/iot-monitoring/presentation/pages/space-monitoring-page/space-monitoring-page'
        ).then(m => m.SpaceMonitoringPage)
      }
    ]
  },

  // Segmento 1: Propietarios
  {
    path: '',
    loadComponent: () =>
      import('./core/layout/app-shell/app-shell')
        .then(m => m.AppShell),

    canActivate: [
      authGuard,
      roleGuard(UserRole.HOME_OWNER)
    ],
    canActivateChild: [authGuard, roleGuard(UserRole.HOME_OWNER)],

    children: [
      {
        path: 'spaces',
        loadComponent: () =>
          import(
            './contexts/space-management/presentation/pages/spaces-page/spaces-page'
          ).then(m => m.SpacesPage)
      },

      {
        path: 'spaces/:spaceId/monitoring',
        loadComponent: () =>
          import(
            './contexts/iot-monitoring/presentation/pages/space-monitoring-page/space-monitoring-page'
          ).then(m => m.SpaceMonitoringPage)
      },

      {
        path: 'spaces/:spaceId/details',
        loadComponent: () => import(
          './contexts/space-management/presentation/pages/space-details-page/space-details-page'
        ).then(m => m.SpaceDetailsPage)
      },

      {
        path: 'dashboard',
        loadComponent: () =>
          import(
            './contexts/space-management/presentation/pages/dashboard-page/dashboard-page'
          ).then(m => m.DashboardPage)
      },

      {
        path: 'monitoring/temperature',
        loadComponent: () =>
          import(
            './contexts/iot-monitoring/presentation/pages/temperature-page/temperature-page'
          ).then(m => m.TemperaturePage)
      },

      {
        path: 'monitoring/security',
        loadComponent: () =>
          import(
            './contexts/iot-monitoring/presentation/pages/security-page/security-page'
          ).then(m => m.SecurityPage)
      },

      
      {
        path: 'monitoring/humidity',
        loadComponent: () =>
          import(
            './contexts/iot-monitoring/presentation/pages/humidity-page/humidity-page'
          ).then(m => m.HumidityPage)
      },


      {
        path: 'alerts',
        loadComponent: () =>
          import(
            './contexts/iot-monitoring/presentation/pages/alerts-page/alerts-page'
          ).then(m => m.AlertsPage)
      },

      {
        path: 'payments',
        loadComponent: () =>
          import(
            './contexts/payment-management/presentation/pages/payments-page/payments-page'
          ).then(m => m.PaymentsPage)
      },

      {
        path: 'installation-requests',
        loadComponent: () => import(
          './contexts/space-management/presentation/pages/owner-requests-page/owner-requests-page'
        ).then(m => m.OwnerRequestsPage)
      },

      {
        path: 'reports',
        loadComponent: () =>
          import(
            './contexts/report-management/presentation/pages/reports-page/reports-page'
          ).then(m => m.ReportsPage)
      },

      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'dashboard'
      }

    ]
  },

  {
    path: 'not-found',
    loadComponent: () =>
      import(
        './shared/components/not-found-page/not-found-page'
      ).then(m => m.NotFoundPage)
  },

  {
    path: '**',
    redirectTo: 'not-found'
  }

];
