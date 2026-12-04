import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    <div class="app-shell">
      <header class="app-header">
        <div class="marca">
          <span class="marca-sello" aria-hidden="true">
            <svg viewBox="0 0 24 24" focusable="false">
              <path d="M3 14c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 1.7.5 3 1.2" />
              <path d="M3 18c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 1.7.5 3 1.2" />
              <circle cx="8.5" cy="7.5" r="1.8" />
            </svg>
          </span>
          <span class="marca-texto">
            <span class="marca-nombre">{{ titulo() }}</span>
            <span class="marca-lema">La piscina de tu barrio, sin colas</span>
          </span>
        </div>
      </header>

      <main class="app-main">
        <section class="intro" aria-label="Presentación">
          <h1>{{ titulo() }}</h1>
          <p class="intro-texto">
            Reserva tu turno, gestiona tu bono y entra con tu código desde el móvil. Sin cartulinas y sin
            sorpresas en la puerta.
          </p>
          <ul class="intro-puntos">
            <li>
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <circle cx="12" cy="12" r="8" />
                <path d="M12 8v4l3 2" />
              </svg>
              <span>Turnos con aforo controlado</span>
            </li>
            <li>
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <rect x="4" y="6" width="16" height="12" rx="2" />
                <path d="M8 10h4M8 14h8" />
              </svg>
              <span>Bonos siempre a mano</span>
            </li>
          </ul>
        </section>

        <section class="contenido" aria-label="Acceso">
          <router-outlet />
        </section>
      </main>

      <footer class="app-footer">
        <p>ChapuzónBarrio · Servicio municipal del barrio</p>
      </footer>
    </div>
  `,
})
export class AppComponent {
  readonly titulo = signal('ChapuzónBarrio');
}
