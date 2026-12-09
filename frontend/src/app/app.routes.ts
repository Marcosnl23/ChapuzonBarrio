import { Routes } from '@angular/router';
import { inicioRedirectGuard, roleGuard } from './auth/auth.guards';

export const routes: Routes = [
  {
    path: 'turnos',
    loadComponent: () =>
      import('./turnos/public-turnos.component').then((m) => m.PublicTurnosComponent),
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
    path: 'vecino/turnos/:id',
    loadComponent: () =>
      import('./vecino/vecino-turno-detail.component').then((m) => m.VecinoTurnoDetailComponent),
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
      import('./turnos/public-turnos.component').then((m) => m.PublicTurnosComponent),
  },
  { path: '**', redirectTo: 'turnos' },
];
