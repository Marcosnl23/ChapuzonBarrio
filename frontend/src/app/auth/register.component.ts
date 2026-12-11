import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  ArrowRight,
  Clock,
  Eye,
  EyeOff,
  Lock,
  LucideAngularModule,
  Mail,
  Ticket,
  User,
  Waves,
} from 'lucide-angular';
import { extraerMensajeError } from '../shared/api-error.util';
import { AlertComponent, ButtonDirective, FieldComponent, InputDirective } from '../shared/ui';
import { AuthService } from './auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    LucideAngularModule,
    AlertComponent,
    ButtonDirective,
    FieldComponent,
    InputDirective,
  ],
  template: `
    <div class="relative flex min-h-[calc(100vh-4rem)] w-full items-center justify-center overflow-hidden bg-[var(--background)] px-4 py-6 sm:px-6 sm:py-10">
      <div class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        @if (!fondoOculto()) {
          <img
            src="/images/pool-auth-hero.jpg"
            alt=""
            class="h-full w-full scale-105 object-cover opacity-25 blur-xl"
            (error)="fondoOculto.set(true)"
          />
        }
        <div class="absolute inset-0 bg-[var(--background)]/75 backdrop-blur-sm"></div>
      </div>

      <section
        aria-labelledby="register-titulo"
        class="relative z-10 grid w-full max-w-[960px] grid-cols-1 gap-3 rounded-[28px] border border-transparent bg-[var(--surface)] p-3 shadow-[var(--shadow-modal)] min-[900px]:grid-cols-2"
      >
        <div class="relative flex min-h-[100px] flex-col justify-between overflow-hidden rounded-[16px] bg-gradient-to-br from-[#0B5D73] to-[#08485A] p-4 text-white img-outline min-[900px]:min-h-[540px] min-[900px]:p-8">
          @if (!fotoHeroOculta()) {
            <img
              src="/images/pool-auth-hero.jpg"
              alt="Piscina municipal soleada de ChapuzónBarrio"
              fetchpriority="high"
              class="absolute inset-0 h-full w-full object-cover"
              (error)="fotoHeroOculta.set(true)"
            />
          }
          <div
            class="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#06242E]/90 via-[#06242E]/45 to-[#06242E]/25"
            aria-hidden="true"
          ></div>

          <div class="relative z-10 flex items-center gap-2.5">
            <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-white/30 bg-white/15 backdrop-blur-sm">
              <lucide-icon
                [img]="iconoWaves"
                [size]="20"
                [strokeWidth]="2"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
              />
            </span>
            <span class="text-[1rem] font-extrabold tracking-[-0.02em] text-white">
              ChapuzónBarrio
            </span>
          </div>

          <div class="relative z-10 mt-6 grid gap-3 min-[900px]:mt-0 min-[900px]:gap-5">
            <div>
              <h1 class="text-[1.5rem] font-extrabold leading-[1.08] tracking-[-0.03em] text-white min-[900px]:text-[2.25rem]">
                Bienvenido a ChapuzónBarrio
              </h1>
              <p class="mt-2 hidden max-w-[34ch] text-[0.9375rem] leading-[1.5] text-white/90 min-[900px]:block">
                Crea tu perfil de vecino para reservar hasta 4 plazas por jornada y llevar tus bonos en el móvil.
              </p>
            </div>

            <ul class="hidden gap-2.5 text-[0.875rem] font-medium text-white/95 min-[900px]:grid">
              <li class="flex items-center gap-2.5">
                <lucide-icon
                  [img]="iconoClock"
                  [size]="18"
                  [strokeWidth]="2"
                  [absoluteStrokeWidth]="true"
                  aria-hidden="true"
                />
                <span>Aforo real por jornada diaria</span>
              </li>
              <li class="flex items-center gap-2.5">
                <lucide-icon
                  [img]="iconoTicket"
                  [size]="18"
                  [strokeWidth]="2"
                  [absoluteStrokeWidth]="true"
                  aria-hidden="true"
                />
                <span>Bonos de 10 y 20 baños sin cartulinas físicas</span>
              </li>
            </ul>
          </div>
        </div>

        <div class="flex flex-col justify-center px-3 py-4 sm:px-6 sm:py-6 min-[900px]:px-8 min-[900px]:py-7">
          <div class="mb-6">
            <h2
              id="register-titulo"
              class="text-[1.5rem] font-bold leading-[1.2] tracking-[-0.025em] text-[var(--ink)]"
            >
              Crea tu cuenta de vecino
            </h2>
            <p class="mt-1.5 text-[0.9375rem] text-[var(--ink-muted)]">
              Reserva entradas y gestiona tus bonos sin pasar por taquilla.
            </p>
          </div>

          @if (mensajeError()) {
            <ui-alert tone="error" class="mb-5 block">{{ mensajeError() }}</ui-alert>
          }

          <form class="grid gap-4" [formGroup]="formulario" (ngSubmit)="enviar()" novalidate>
            <ui-field
              label="Nombre"
              forId="register-nombre"
              [error]="errorCampo('nombre')"
              #campoNombre
            >
              <lucide-icon
                uiFieldIcon
                [img]="iconoUser"
                [size]="18"
                [strokeWidth]="1.5"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
              />
              <input
                uiInput
                shape="pill"
                id="register-nombre"
                type="text"
                formControlName="nombre"
                autocomplete="name"
                placeholder="Lucía Martín"
                required
                class="!pl-11"
                [attr.aria-invalid]="campoInvalido('nombre')"
                [attr.aria-describedby]="campoNombre.describedBy()"
              />
            </ui-field>

            <ui-field
              label="Correo electrónico"
              forId="register-email"
              [error]="errorCampo('email')"
              #campoEmail
            >
              <lucide-icon
                uiFieldIcon
                [img]="iconoMail"
                [size]="18"
                [strokeWidth]="1.5"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
              />
              <input
                uiInput
                shape="pill"
                id="register-email"
                type="email"
                formControlName="email"
                autocomplete="email"
                placeholder="lucia@ejemplo.es"
                required
                class="!pl-11"
                [attr.aria-invalid]="campoInvalido('email')"
                [attr.aria-describedby]="campoEmail.describedBy()"
              />
            </ui-field>

            <ui-field
              label="Contraseña"
              forId="register-password"
              hint="Mínimo 8 caracteres"
              [error]="errorCampo('password')"
              #campoPassword
            >
              <lucide-icon
                uiFieldIcon
                [img]="iconoLock"
                [size]="18"
                [strokeWidth]="1.5"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
              />
              <div class="relative w-full">
                <input
                  uiInput
                  shape="pill"
                  id="register-password"
                  [type]="mostrarPassword() ? 'text' : 'password'"
                  formControlName="password"
                  autocomplete="new-password"
                  placeholder="••••••••"
                  required
                  class="!pl-11 !pr-12"
                  [attr.aria-invalid]="campoInvalido('password')"
                  [attr.aria-describedby]="campoPassword.describedBy()"
                />
                <button
                  type="button"
                  data-testid="toggle-password-register"
                  [attr.aria-label]="mostrarPassword() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                  [attr.aria-pressed]="mostrarPassword()"
                  class="absolute right-1 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors duration-150 hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                  (click)="mostrarPassword.set(!mostrarPassword())"
                >
                  <lucide-icon
                    [img]="mostrarPassword() ? iconoEyeOff : iconoEye"
                    [size]="18"
                    [strokeWidth]="1.75"
                    [absoluteStrokeWidth]="true"
                    aria-hidden="true"
                  />
                </button>
              </div>
            </ui-field>

            <button
              uiButton
              variant="primary"
              size="lg"
              type="submit"
              class="mt-1 w-full"
              [loading]="enviando()"
              [disabled]="enviando()"
            >
              {{ enviando() ? 'Creando cuenta...' : 'Crear cuenta' }}
            </button>
          </form>

          <div class="mt-6 grid gap-1.5 border-t border-[var(--border)] pt-5 text-[0.9375rem]">
            <p class="text-[var(--ink-muted)]">
              ¿Ya tienes cuenta?
              <a
                routerLink="/login"
                class="font-semibold text-[var(--primary)] underline decoration-[var(--primary)]/40 underline-offset-4 transition-colors duration-150 hover:text-[var(--primary-hover)]"
              >
                Entrar
              </a>
            </p>
            <a
              routerLink="/jornadas"
              class="inline-flex min-h-11 w-fit items-center gap-1.5 text-[13px] font-semibold text-[var(--primary)] transition-colors duration-150 hover:text-[var(--primary-hover)]"
            >
              <span>Consultar jornadas disponibles sin entrar</span>
              <lucide-icon
                [img]="iconoArrowRight"
                [size]="16"
                [strokeWidth]="2"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
              />
            </a>
          </div>
        </div>
      </section>
    </div>
  `,
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly iconoWaves = Waves;
  readonly iconoClock = Clock;
  readonly iconoTicket = Ticket;
  readonly iconoUser = User;
  readonly iconoMail = Mail;
  readonly iconoLock = Lock;
  readonly iconoEye = Eye;
  readonly iconoEyeOff = EyeOff;
  readonly iconoArrowRight = ArrowRight;

  readonly enviando = signal(false);
  readonly mostrarPassword = signal(false);
  readonly mensajeError = signal<string | null>(null);
  readonly fondoOculto = signal(false);
  readonly fotoHeroOculta = signal(false);

  readonly formulario = new FormGroup({
    nombre: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  campoInvalido(nombre: 'nombre' | 'email' | 'password'): boolean {
    const control = this.formulario.controls[nombre];
    return control.invalid && (control.touched || control.dirty);
  }

  errorCampo(nombre: 'nombre' | 'email' | 'password'): string | null {
    if (!this.campoInvalido(nombre)) {
      return null;
    }

    const control = this.formulario.controls[nombre];
    if (control.hasError('required')) {
      if (nombre === 'nombre') {
        return 'Introduce tu nombre.';
      }
      if (nombre === 'email') {
        return 'Introduce tu correo electrónico.';
      }
      return 'Introduce una contraseña.';
    }
    if (nombre === 'email' && control.hasError('email')) {
      return 'Introduce un correo electrónico válido.';
    }
    return null;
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
        this.mensajeError.set(
          extraerMensajeError(error, 'No se ha podido crear la cuenta. Inténtalo de nuevo.'),
        );
      },
    });
  }
}
