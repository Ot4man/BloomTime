import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/landing').then((m) => m.LandingPage),
  },
  {
    path: 'auth',
    loadComponent: () => import('./pages/auth').then((m) => m.AuthPage),
  },
  {
    path: 'garden',
    loadComponent: () => import('./pages/garden').then((m) => m.GardenPage),
  },
  {
    path: 'select',
    loadComponent: () => import('./pages/flowers').then((m) => m.FlowersPage),
  },
  {
    path: 'focus',
    loadComponent: () => import('./pages/focus').then((m) => m.FocusPage),
  },
  {
    path: 'collection',
    loadComponent: () => import('./pages/collection').then((m) => m.CollectionPage),
  },
  {
    path: 'stats',
    loadComponent: () => import('./pages/statistics').then((m) => m.StatisticsPage),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
