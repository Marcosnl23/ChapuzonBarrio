import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from './auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="auth-card" aria-labelledby="register-titulo">
      <h2 id="register-titulo">Crea tu cuenta de vecino</h2>
      <p class="auth-lead">Reserva entradas y lleva el control de tus bonos sin cartulinas.</p>

      @if (mensajeError()) {
        <p class="alerta-error" role="alert">{{ mensajeError() }}</p>
      }

      <form class="auth-form" [formGroup]="formulario" (ngSubmit)="enviar()" novalidate>
        <div class="campo">
          <label for="register-nombre">Nombre</label>
          <input
            id="register-nombre"
            type="text"
            formControlName="nombre"
            autocomplete="name"
            required
            [attr.aria-invalid]="campoInvalido('nombre')"
          />
        </div>

        <div class="campo">
          <label for="register-email">Correo electrónico</label>
          <input
            id="register-email"
            type="email"
            formControlName="email"
            autocomplete="email"
            required
            [attr.aria-invalid]="campoInvalido('email')"
          />
        </div>

        <div class="campo">
          <label for="register-password">Contraseña</label>
          <input
            id="register-password"
            type="password"
            formControlName="password"
            autocomplete="new-password"
            required
            [attr.aria-invalid]="campoInvalido('password')"
          />
        </div>

        <button class="boton-principal" type="submit" [disabled]="enviando()">
          {{ enviando() ? 'Creando cuenta...' : 'Crear cuenta' }}
        </button>
      </form>

      <p class="auth-alternativa">
        ¿Ya tienes cuenta?
        <a routerLink="/login">Entrar</a>
      </p>
    </section>
  `,
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly enviando = signal(false);
  readonly mensajeError = signal<string | null>(null);

  readonly formulario = new FormGroup({
    nombre: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  campoInvalido(nombre: 'nombre' | 'email' | 'password'): boolean {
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
    this.auth.register(this.formulario.getRawValue()).subscribe({
      next: () => {
        void this.router.navigate(['/vecino']);
      },
      error: (error: HttpErrorResponse) => {
        this.enviando.set(false);
        this.mensajeError.set(error.error?.error ?? 'No se ha podido crear la cuenta. Inténtalo de nuevo.');
      },
    });
  }
}
