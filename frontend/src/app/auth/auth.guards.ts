import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { Rol } from './auth.models';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return auth.estaAutenticado() ? true : router.createUrlTree(['/login']);
};

export const roleGuard = (rolEsperado: Rol): CanActivateFn => () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.estaAutenticado()) {
    return router.createUrlTree(['/login']);
  }

  const usuario = auth.usuario();
  if (usuario) {
    return usuario.rol === rolEsperado ? true : router.createUrlTree(['/login']);
  }

  return auth.cargarPerfil().pipe(
    map((perfil) => (perfil.rol === rolEsperado ? true : router.createUrlTree(['/login']))),
    catchError(() => {
      auth.logout();
      return of(router.createUrlTree(['/login']));
    }),
  );
};

export const inicioRedirectGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.estaAutenticado()) {
    return router.createUrlTree(['/jornadas']);
  }

  const destinoPorRol = (rol: Rol) =>
    router.createUrlTree([rol === 'TAQUILLERO' ? '/taquillero' : '/vecino']);

  const usuario = auth.usuario();
  if (usuario) {
    return destinoPorRol(usuario.rol);
  }

  return auth.cargarPerfil().pipe(
    map((perfil) => destinoPorRol(perfil.rol)),
    catchError(() => {
      auth.logout();
      return of(router.createUrlTree(['/jornadas']));
    }),
  );
};
