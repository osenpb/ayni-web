import { HttpHandlerFn, HttpRequest, HttpErrorResponse } from '@angular/common/http';
import { Injector, inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { LoggerService } from '../services/logger.service';
import { AuthService } from '../services/auth.service';

const RUTAS_AUTH = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
];

export function authInterceptor(req: HttpRequest<unknown>, next: HttpHandlerFn) {
  const logger = inject(LoggerService);
  const injector = inject(Injector);
  const token = localStorage.getItem('token');
  const esRutaAuth = RUTAS_AUTH.some((ruta) => req.url.includes(ruta));

  if (token && !esRutaAuth) {
    req = req.clone({
      headers: req.headers.set('Authorization', `Bearer ${token}`),
    });
  }

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // El backend responde 401 con el token vencido o inválido: cerrar la sesión y volver al login.
      if (error.status === 401 && !esRutaAuth && token) {
        logger.warn('Sesión expirada o inválida (401) en:', req.url);
        injector.get(AuthService).logout();
        const router = injector.get(Router);
        if (!router.url.startsWith('/auth')) {
          router.navigate(['/auth/login']);
        }
      }
      return throwError(() => error);
    })
  );
}
