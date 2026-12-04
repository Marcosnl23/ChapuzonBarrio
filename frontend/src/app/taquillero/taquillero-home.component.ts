import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';

@Component({
  selector: 'app-taquillero-home',
  standalone: true,
  template: `
    <section class="panel" aria-labelledby="taquillero-titulo">
      <div class="panel-cabecera">
        <div>
          <h2 id="taquillero-titulo">Hola, {{ nombre() }}</h2>
          <p class="panel-lead">Este espacio reunirá la venta en puerta y el control de accesos.</p>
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

      <section class="estado-vacio" aria-labelledby="taquillero-proximamente">
        <p class="eyebrow">Próximamente</p>
        <h3 id="taquillero-proximamente">Taquilla y validación QR</h3>
        <p>Cuando estos módulos estén listos, aquí podrás vender entradas y validar accesos en la puerta.</p>
      </section>
    </section>
  `,
})
export class TaquilleroHomeComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly usuario = this.auth.usuario;
  readonly nombre = computed(() => this.usuario()?.nombre ?? 'taquillero');

  cerrarSesion(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}
