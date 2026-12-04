import { Routes } from '@angular/router';
import { LoginComponent } from './auth/login.component';
import { RegisterComponent } from './auth/register.component';
import { roleGuard } from './auth/auth.guards';
import { VecinoHomeComponent } from './vecino/vecino-home.component';
import { TaquilleroHomeComponent } from './taquillero/taquillero-home.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  { path: 'vecino', component: VecinoHomeComponent, canActivate: [roleGuard('VECINO')] },
  { path: 'taquillero', component: TaquilleroHomeComponent, canActivate: [roleGuard('TAQUILLERO')] },
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: '**', redirectTo: 'login' },
];
