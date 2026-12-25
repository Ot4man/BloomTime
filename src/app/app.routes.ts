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
    path: 'marketplace',
    data: { inventoryOnly: false },
    loadComponent: () => import('./pages/marketplace').then((m) => m.MarketplacePage),
  },
  {
    path: 'inventory',
    data: { inventoryOnly: true },
    loadComponent: () => import('./pages/marketplace').then((m) => m.MarketplacePage),
  },
  {
    path: 'shared-gardens',
    loadComponent: () => import('./pages/shared-gardens').then((m) => m.SharedGardensPage),
  },
  {
    path: 'shared-gardens/:id',
    loadComponent: () => import('./pages/shared-garden-details').then((m) => m.SharedGardenDetailsPage),
  },
  {
    path: 'session-history',
    loadComponent: () => import('./pages/session-history').then((m) => m.SessionHistoryPage),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
