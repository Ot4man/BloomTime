import { isPlatformBrowser } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { CanActivateFn, Router } from '@angular/router';
import { filter, map, take } from 'rxjs';
import { GardenStore } from './garden.store';

export const accountGuard: CanActivateFn = (route, state) => {
  const store = inject(GardenStore);
  const router = inject(Router);
  const decide = () => {
    if (!store.isAuthenticated()) return router.createUrlTree(['/auth'], { queryParams: { returnTo: state.url } });
    if (route.routeConfig?.path === 'admin' && store.currentUser()?.role !== 'ADMIN') {
      return router.createUrlTree(['/profile']);
    }
    return true;
  };
  if (!isPlatformBrowser(inject(PLATFORM_ID)) || !store.restoringSession()) return decide();
  return toObservable(store.restoringSession).pipe(filter(value => !value), take(1), map(decide));
};
