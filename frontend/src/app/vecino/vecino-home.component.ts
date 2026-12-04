import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';

@Component({
  selector: 'app-vecino-home',
  standalone: true,
  template: `
    <section class="panel" aria-labelledby="vecino-titulo">
      <div class="panel-cabecera">
        <div>
          <h2 id="vecino-titulo">Hola, {{ nombre() }}</h2>
          <p class="panel-lead">Desde aquí podrás organizar tus baños sin pasar por la taquilla.</p>
        </div>
        <button type="button" class="boton-secundario" (click)="cerrarSesion()">Cerrar sesión</button>
      </div>

      <dl class="datos-usuario">
        <div>
          <dt>Nombre</dt>
          <dd>{{ usuario()?.nombre }}</dd>
        </div>
        <div>
          <dt>Correo</dt>
          <dd>{{ usuario()?.email }}</dd>
        </div>
        <div>
          <dt>Rol</dt>
          <dd>{{ usuario()?.rol }}</dd>
        </div>
      </dl>

      <section class="estado-vacio" aria-labelledby="vecino-proximamente">
        <p class="eyebrow">Próximamente</p>
        <h3 id="vecino-proximamente">Turnos y bonos</h3>
        <p>Cuando estos módulos estén listos, aquí verás tus próximas reservas y el saldo de tus bonos.</p>
      </section>
    </section>
  `,
})
export class VecinoHomeComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly usuario = this.auth.usuario;
  readonly nombre = computed(() => this.usuario()?.nombre ?? 'vecino');

  cerrarSesion(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}
