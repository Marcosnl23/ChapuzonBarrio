import { Routes } from '@angular/router';
import { inicioRedirectGuard, roleGuard } from './auth/auth.guards';

export const routes: Routes = [
  {
    path: 'jornadas',
    loadComponent: () =>
      import('./jornadas/public-jornadas.component').then((m) => m.PublicJornadasComponent),
  },
  {
    path: 'login',
    loadComponent: () => import('./auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    loadComponent: () => import('./auth/register.component').then((m) => m.RegisterComponent),
  },
  {
    path: 'vecino',
    loadComponent: () =>
      import('./vecino/vecino-home.component').then((m) => m.VecinoHomeComponent),
    canActivate: [roleGuard('VECINO')],
  },
  {
    path: 'vecino/jornadas/:id',
    loadComponent: () =>
      import('./vecino/vecino-jornada-detail.component').then((m) => m.VecinoJornadaDetailComponent),
    canActivate: [roleGuard('VECINO')],
  },
  {
    path: 'taquillero',
    loadComponent: () =>
      import('./taquillero/taquillero-home.component').then((m) => m.TaquilleroHomeComponent),
    canActivate: [roleGuard('TAQUILLERO')],
  },
  {
    path: '',
    pathMatch: 'full',
    canActivate: [inicioRedirectGuard],
    loadComponent: () =>
      import('./jornadas/public-jornadas.component').then((m) => m.PublicJornadasComponent),
  },
  { path: '**', redirectTo: 'jornadas' },
];
