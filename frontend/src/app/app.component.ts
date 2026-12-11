import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AppNavbarComponent } from './shared/patterns/app-navbar.component';

function esRutaAuth(url: string): boolean {
  const rutaLimpia = url.split('?')[0].split('#')[0];
  return rutaLimpia === '/login' || rutaLimpia === '/register';
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, AppNavbarComponent],
  template: `
    <div [class]="esVistaAuth() ? '' : 'flex min-h-screen flex-col overflow-x-clip bg-[var(--background)]'">
      @if (!esVistaAuth()) {
        <app-navbar />
      }

      <main
        [class]="
          esVistaAuth()
            ? 'min-h-screen'
            : 'mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6 lg:px-8'
        "
      >
        <router-outlet />
      </main>

      @if (!esVistaAuth()) {
        <footer class="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-4 text-center text-[13px] text-[var(--ink-muted)]">
          <p class="m-0">
            ChapuzónBarrio · Servicio municipal del barrio · Fotografías: Unsplash (licencia abierta)
          </p>
        </footer>
      }
    </div>
  `,
})
export class AppComponent {
  private readonly router = inject(Router);

  private readonly urlActual = toSignal(
    this.router.events.pipe(
      filter((evento): evento is NavigationEnd => evento instanceof NavigationEnd),
      map((evento) => evento.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  readonly esVistaAuth = computed(() => esRutaAuth(this.urlActual()));
}
