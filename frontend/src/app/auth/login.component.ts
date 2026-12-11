import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  ArrowRight,
  Clock,
  Eye,
  EyeOff,
  Lock,
  LucideAngularModule,
  Mail,
  Ticket,
  Waves,
} from 'lucide-angular';
import { extraerMensajeError } from '../shared/api-error.util';
import { AlertComponent, ButtonDirective, FieldComponent, InputDirective } from '../shared/ui';
import { Rol } from './auth.models';
import { AuthService } from './auth.service';

const CREDENCIALES_DEMO: Record<Rol, { email: string; password: string }> = {
  VECINO: { email: 'vecino@demo.es', password: 'Demo1234!' },
  TAQUILLERO: { email: 'taquillero@demo.es', password: 'Demo1234!' },
};

@Component({
  selector: 'app-login',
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
        aria-labelledby="login-titulo"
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
                Tu piscina municipal, sin colas ni cartulinas. Reserva tu jornada y entra con tu pase QR.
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
                <span>Bonos de 10 y 20 baños siempre en tu móvil</span>
              </li>
            </ul>
          </div>
        </div>

        <div class="flex flex-col justify-center px-3 py-4 sm:px-6 sm:py-6 min-[900px]:px-8 min-[900px]:py-7">
          <div class="mb-6">
            <h2
              id="login-titulo"
              class="text-[1.5rem] font-bold leading-[1.2] tracking-[-0.025em] text-[var(--ink)]"
            >
              Accede a tu cuenta
            </h2>
            <p class="mt-1.5 text-[0.9375rem] text-[var(--ink-muted)]">
              Reserva tu jornada y entra con tu pase QR sin hacer cola.
            </p>
          </div>

          @if (mensajeError()) {
            <ui-alert tone="error" class="mb-5 block">{{ mensajeError() }}</ui-alert>
          }

          <form class="grid gap-4" [formGroup]="formulario" (ngSubmit)="enviar()" novalidate>
            <ui-field
              label="Correo electrónico"
              forId="login-email"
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
                id="login-email"
                type="email"
                formControlName="email"
                autocomplete="email"
                placeholder="vecino@demo.es"
                required
                class="!pl-11"
                [attr.aria-invalid]="campoInvalido('email')"
                [attr.aria-describedby]="campoEmail.describedBy()"
              />
            </ui-field>

            <ui-field
              label="Contraseña"
              forId="login-password"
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
                  id="login-password"
                  [type]="mostrarPassword() ? 'text' : 'password'"
                  formControlName="password"
                  autocomplete="current-password"
                  placeholder="••••••••"
                  required
                  class="!pl-11 !pr-12"
                  [attr.aria-invalid]="campoInvalido('password')"
                  [attr.aria-describedby]="campoPassword.describedBy()"
                />
                <button
                  type="button"
                  data-testid="toggle-password-login"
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
              #botonEnviar
              uiButton
              variant="primary"
              size="lg"
              type="submit"
              class="mt-1 w-full"
              [loading]="enviando()"
              [disabled]="enviando()"
            >
              {{ enviando() ? 'Entrando...' : 'Entrar' }}
            </button>
          </form>

          <div class="mt-6 rounded-[16px] border border-[var(--border)] bg-[var(--surface-subtle)] p-3.5">
            <p class="text-[13px] font-semibold text-[var(--ink)]">Acceso rápido demo</p>
            <p class="mt-0.5 text-[13px] text-[var(--ink-muted)]">
              Rellena las credenciales de prueba en el formulario y pulsa Entrar.
            </p>
            <div class="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                uiButton
                variant="secondary"
                size="sm"
                data-demo="vecino"
                (click)="rellenarDemo('VECINO')"
              >
                Vecino demo
              </button>
              <button
                type="button"
                uiButton
                variant="secondary"
                size="sm"
                data-demo="taquillero"
                (click)="rellenarDemo('TAQUILLERO')"
              >
                Taquillero demo
              </button>
            </div>
          </div>

          <div class="mt-6 grid gap-1.5 border-t border-[var(--border)] pt-5 text-[0.9375rem]">
            <p class="text-[var(--ink-muted)]">
              ¿No tienes cuenta?
              <a
                routerLink="/register"
                class="font-semibold text-[var(--primary)] underline decoration-[var(--primary)]/40 underline-offset-4 transition-colors duration-150 hover:text-[var(--primary-hover)]"
              >
                Crear cuenta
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
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  private readonly botonEnviar = viewChild<ElementRef<HTMLButtonElement>>('botonEnviar');

  readonly iconoWaves = Waves;
  readonly iconoClock = Clock;
  readonly iconoTicket = Ticket;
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
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  campoInvalido(nombre: 'email' | 'password'): boolean {
    const control = this.formulario.controls[nombre];
    return control.invalid && (control.touched || control.dirty);
  }

  errorCampo(nombre: 'email' | 'password'): string | null {
    if (!this.campoInvalido(nombre)) {
      return null;
    }

    const control = this.formulario.controls[nombre];
    if (control.hasError('required')) {
      return nombre === 'email'
        ? 'Introduce tu correo electrónico.'
        : 'Introduce tu contraseña.';
    }
    if (nombre === 'email' && control.hasError('email')) {
      return 'Introduce un correo electrónico válido.';
    }
    return null;
  }

  rellenarDemo(rol: Rol): void {
    this.mensajeError.set(null);
    this.formulario.setValue(CREDENCIALES_DEMO[rol]);
    this.formulario.markAsDirty();
    this.botonEnviar()?.nativeElement.focus();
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
        const returnUrl = this.resolverReturnUrl(respuesta.usuario.rol);
        if (returnUrl) {
          void this.router.navigateByUrl(returnUrl);
          return;
        }

        const destino = respuesta.usuario.rol === 'TAQUILLERO' ? '/taquillero' : '/vecino';
        void this.router.navigate([destino]);
      },
      error: (error: HttpErrorResponse) => {
        this.enviando.set(false);
        this.mensajeError.set(
          extraerMensajeError(error, 'No se ha podido iniciar sesión. Inténtalo de nuevo.'),
        );
      },
    });
  }

  private resolverReturnUrl(rol: Rol): string | null {
    const candidato = this.route.snapshot.queryParamMap.get('returnUrl')?.trim() ?? '';
    if (!candidato.startsWith('/') || candidato.startsWith('//')) {
      return null;
    }

    if (rol === 'VECINO' && (candidato.startsWith('/vecino') || candidato.startsWith('/jornadas'))) {
      return candidato;
    }

    if (
      rol === 'TAQUILLERO' &&
      (candidato.startsWith('/taquillero') || candidato.startsWith('/jornadas'))
    ) {
      return candidato;
    }

    return null;
  }
}
