import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from './auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="auth-card" aria-labelledby="login-titulo">
      <h2 id="login-titulo">Accede a la piscina</h2>
      <p class="auth-lead">Entra con tu cuenta para reservar turnos y gestionar tus bonos.</p>

      @if (mensajeError()) {
        <p class="alerta-error" role="alert">{{ mensajeError() }}</p>
      }

      <form class="auth-form" [formGroup]="formulario" (ngSubmit)="enviar()" novalidate>
        <div class="campo">
          <label for="login-email">Correo electrónico</label>
          <input
            id="login-email"
            type="email"
            formControlName="email"
            autocomplete="email"
            required
            [attr.aria-invalid]="campoInvalido('email')"
          />
        </div>

        <div class="campo">
          <label for="login-password">Contraseña</label>
          <input
            id="login-password"
            type="password"
            formControlName="password"
            autocomplete="current-password"
            required
            [attr.aria-invalid]="campoInvalido('password')"
          />
        </div>

        <button class="boton-principal" type="submit" [disabled]="enviando()">
          {{ enviando() ? 'Entrando...' : 'Entrar' }}
        </button>
      </form>

      <p class="auth-alternativa">
        ¿No tienes cuenta?
        <a routerLink="/register">Crear cuenta</a>
      </p>
    </section>
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly enviando = signal(false);
  readonly mensajeError = signal<string | null>(null);

  readonly formulario = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  campoInvalido(nombre: 'email' | 'password'): boolean {
    const control = this.formulario.controls[nombre];
    return control.invalid && (control.touched || control.dirty);
  }

  enviar(): void {
    this.mensajeError.set(null);
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    this.enviando.set(true);
    this.auth.login(this.formulario.getRawValue()).subscribe({
      next: (respuesta) => {
        const destino = respuesta.usuario.rol === 'TAQUILLERO' ? '/taquillero' : '/vecino';
        void this.router.navigate([destino]);
      },
      error: (error: HttpErrorResponse) => {
        this.enviando.set(false);
        this.mensajeError.set(error.error?.error ?? 'No se ha podido iniciar sesión. Inténtalo de nuevo.');
      },
    });
  }
}
