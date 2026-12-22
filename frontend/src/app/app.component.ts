import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from './auth/auth.service';
import { AppBottomNavComponent } from './shared/patterns/app-bottom-nav.component';
import { AppNavbarComponent } from './shared/patterns/app-navbar.component';

function esRutaAuth(url: string): boolean {
  const rutaLimpia = url.split('?')[0].split('#')[0];
  return rutaLimpia === '/login' || rutaLimpia === '/register';
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, AppNavbarComponent, AppBottomNavComponent],
  template: `
    <div [class]="esVistaAuth() ? '' : 'flex min-h-screen flex-col overflow-x-clip bg-[var(--background)]'">
      @if (!esVistaAuth()) {
        <app-navbar />
      }

      <main
        [class]="
          esVistaAuth()
            ? 'min-h-screen'
            : 'mx-auto w-full max-w-[1200px] flex-1 px-4 pt-0 pb-10 sm:px-6 lg:px-8' +
              (mostrarBottomNav() ? ' pb-24 md:pb-10' : '')
        "
      >
        <router-outlet />
      </main>

      @if (!esVistaAuth()) {
        <footer
          [class]="
            'border-t border-[var(--border)] bg-[var(--surface)] px-4 py-4 text-center text-[12px] text-[var(--ink-muted)]' +
            (mostrarBottomNav() ? ' mb-[60px] md:mb-0' : '')
          "
        >
          <p class="mx-auto m-0 max-w-[1200px]">
            ChapuzónBarrio · Servicio municipal del barrio · Fotografías: Unsplash (licencia abierta)
          </p>
        </footer>

        <app-bottom-nav />
      }
    </div>
  `,
})
export class AppComponent {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  private readonly urlActual = toSignal(
    this.router.events.pipe(
      filter((evento): evento is NavigationEnd => evento instanceof NavigationEnd),
      map((evento) => evento.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  readonly esVistaAuth = computed(() => esRutaAuth(this.urlActual()));
  readonly mostrarBottomNav = computed(() => {
    const rol = this.auth.usuario()?.rol;
    return rol === 'VECINO' || rol === 'TAQUILLERO';
  });
}
