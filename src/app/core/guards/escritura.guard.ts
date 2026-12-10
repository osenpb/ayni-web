import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/** Bloquea las pantallas que modifican datos (crear/editar) a la cuenta de visitante. */
export const escrituraGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isVisitante() ? inject(Router).createUrlTree(['/admin/dashboard']) : true;
};

/** Pantallas exclusivas del superadmin (por ejemplo, usuarios y roles). */
export const superadminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.hasRole('SUPERADMIN') ? true : inject(Router).createUrlTree(['/admin/dashboard']);
};
