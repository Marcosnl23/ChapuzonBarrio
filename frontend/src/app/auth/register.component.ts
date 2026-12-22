import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  LucideAngularModule,
  Mail,
  User,
} from 'lucide-angular';
import { extraerMensajeError } from '../shared/api-error.util';
import {
  AlertComponent,
  BrandMarkComponent,
  ButtonDirective,
  FieldComponent,
  InputDirective,
} from '../shared/ui';
import { AuthService } from './auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    LucideAngularModule,
    AlertComponent,
    BrandMarkComponent,
    ButtonDirective,
    FieldComponent,
    InputDirective,
  ],
  template: `
    <div class="flex min-h-screen w-full flex-col bg-[var(--surface)] lg:flex-row">
      <aside class="hidden w-[52%] max-w-[752px] shrink-0 flex-col justify-between bg-[var(--cobalt)] px-12 py-10 text-white lg:flex xl:px-14 xl:py-11">
        <div class="flex items-center justify-between gap-4">
          <div class="flex items-center gap-3">
            <ui-brand-mark variant="light" [size]="36" />
            <span class="font-display text-[20px] font-extrabold tracking-[-0.02em] text-white">
              ChapuzónBarrio
            </span>
          </div>

          <div class="flex items-center gap-2 rounded-sm border border-white/28 bg-white/12 px-3 py-1.5">
            <span class="h-2 w-2 shrink-0 rounded-full bg-[var(--buoy)]" aria-hidden="true"></span>
            <span class="text-[13px] font-semibold leading-4 tabular-nums text-white">
              Jornada única · 10:00–20:30
            </span>
          </div>
        </div>

        <div class="grid gap-6">
          <div class="grid gap-3">
            <h1 class="font-display text-[42px] font-extrabold leading-[1.04] tracking-[-0.035em] text-white xl:text-[50px]">
              Tu pase de piscina,<br />siempre en el móvil.
            </h1>
            <p class="max-w-[490px] text-[16px] leading-6 text-white/88">
              Crea tu cuenta de vecino en menos de un minuto para reservar jornada y gestionar bonos.
            </p>
          </div>

          <div class="h-[320px] w-full overflow-hidden rounded-lg border border-white/25 bg-[var(--cobalt-dark)] xl:h-[360px]">
            @if (!fotoHeroOculta()) {
              <img
                src="/images/pool-auth-hero.jpg"
                alt="Piscina municipal soleada de ChapuzónBarrio"
                fetchpriority="high"
                class="block h-full w-full object-cover object-[center_68%]"
                (error)="fotoHeroOculta.set(true)"
              />
            }
          </div>
        </div>

        <div class="grid grid-cols-3 gap-5 border-t border-white/24 pt-5">
          <div class="grid gap-1">
            <span class="font-display text-[20px] font-bold leading-6 text-white xl:text-[22px]">
              Hasta 4 plazas
            </span>
            <span class="text-[13px] text-white/80">Titular y acompañantes</span>
          </div>

          <div class="grid gap-1 border-l border-white/20 pl-5">
            <span class="font-display text-[20px] font-bold leading-6 text-[var(--buoy)] xl:text-[22px]">
              Reembolso ≥ 2 h
            </span>
            <span class="text-[13px] text-white/80">Cancelando antes de 2 h</span>
          </div>

          <div class="grid gap-1 border-l border-white/20 pl-5">
            <span class="font-display text-[20px] font-bold leading-6 text-white xl:text-[22px]">
              Bono 10 o 20
            </span>
            <span class="text-[13px] text-white/80">90 días sin cartulina</span>
          </div>
        </div>
      </aside>

      <div class="flex flex-col lg:hidden">
        <div class="grid gap-3 bg-[var(--cobalt)] px-6 py-5 text-white">
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-2.5">
              <ui-brand-mark variant="light" [size]="30" />
              <span class="font-display text-[17px] font-extrabold tracking-[-0.02em] text-white">
                ChapuzónBarrio
              </span>
            </div>

            <div class="flex items-center gap-1.5 rounded-sm border border-white/28 bg-white/14 px-2.5 py-1">
              <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--buoy)]" aria-hidden="true"></span>
              <span class="text-[12px] font-semibold tabular-nums text-white">10:00–20:30</span>
            </div>
          </div>

          <p class="font-display text-[26px] font-extrabold leading-[1.1] tracking-[-0.03em] text-white">
            Tu pase de piscina,<br />siempre en el móvil.
          </p>
        </div>
        <div class="h-1 w-full shrink-0 bg-[var(--buoy)]" aria-hidden="true"></div>
      </div>

      <section
        aria-labelledby="register-titulo"
        class="flex flex-1 flex-col justify-between bg-[var(--surface)] px-6 py-5 lg:px-14 lg:py-10"
      >
        <div class="hidden items-center justify-between gap-4 lg:flex">
          <a
            routerLink="/jornadas"
            class="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--cobalt)] no-underline transition-opacity hover:opacity-80"
          >
            <span>Consultar jornadas sin entrar</span>
            <lucide-icon [img]="iconoArrowRight" [size]="16" [strokeWidth]="2.2" [absoluteStrokeWidth]="true" aria-hidden="true" />
          </a>

          <div class="flex rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] p-[3px] gap-0.5">
            <a
              routerLink="/login"
              class="rounded-sm px-3.5 py-1.5 text-[13px] font-semibold text-[var(--ink-muted)] no-underline transition-colors hover:text-[var(--ink)]"
            >
              Entrar
            </a>
            <span class="rounded-sm bg-[var(--ink)] px-3.5 py-1.5 text-[13px] font-semibold text-white">
              Crear cuenta
            </span>
          </div>
        </div>

        <div class="mx-auto flex w-full max-w-[440px] flex-col gap-5 py-2 lg:py-6">
          <div class="flex h-11 rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] p-[3px] gap-0.5 lg:hidden">
            <a
              routerLink="/login"
              class="flex flex-1 items-center justify-center rounded-sm text-[13px] font-semibold text-[var(--ink-muted)] no-underline transition-colors hover:text-[var(--ink)]"
            >
              Entrar
            </a>
            <span class="flex flex-1 items-center justify-center rounded-sm bg-[var(--ink)] text-[13px] font-semibold text-white">
              Crear cuenta
            </span>
          </div>

          <div class="grid gap-1.5">
            <h2
              id="register-titulo"
              class="font-display text-[24px] font-extrabold leading-tight tracking-[-0.03em] text-[var(--ink)] lg:text-[34px] lg:leading-[1.12]"
            >
              Crea tu cuenta de vecino
            </h2>
            <p class="text-[14px] text-[var(--ink-muted)] lg:text-[15px]">
              Reserva entradas y lleva tus bonos sin pasar por taquilla.
            </p>
          </div>

          @if (mensajeError()) {
            <ui-alert tone="error">{{ mensajeError() }}</ui-alert>
          }

          <form class="grid gap-3.5" [formGroup]="formulario" (ngSubmit)="enviar()" novalidate>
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
                [strokeWidth]="1.8"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
              />
              <input
                uiInput
                id="register-nombre"
                type="text"
                formControlName="nombre"
                autocomplete="name"
                placeholder="Lucía Martín"
                required
                class="!pl-11 h-12"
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
                [strokeWidth]="1.8"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
              />
              <input
                uiInput
                id="register-email"
                type="email"
                formControlName="email"
                autocomplete="email"
                placeholder="lucia@ejemplo.es"
                required
                class="!pl-11 h-12"
                [attr.aria-invalid]="campoInvalido('email')"
                [attr.aria-describedby]="campoEmail.describedBy()"
              />
            </ui-field>

            <ui-field
              label="Contraseña"
              forId="register-password"
              hint="Mínimo 8 caracteres."
              [error]="errorCampo('password')"
              #campoPassword
            >
              <lucide-icon
                uiFieldIcon
                [img]="iconoLock"
                [size]="18"
                [strokeWidth]="1.8"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
              />
              <div class="relative w-full">
                <input
                  uiInput
                  id="register-password"
                  [type]="mostrarPassword() ? 'text' : 'password'"
                  formControlName="password"
                  autocomplete="new-password"
                  placeholder="••••••••"
                  required
                  class="!pl-11 !pr-12 h-12"
                  [attr.aria-invalid]="campoInvalido('password')"
                  [attr.aria-describedby]="campoPassword.describedBy()"
                />
                <button
                  type="button"
                  data-testid="toggle-password-register"
                  [attr.aria-label]="mostrarPassword() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                  [attr.aria-pressed]="mostrarPassword()"
                  class="absolute right-1 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-[var(--ink-muted)] transition-colors duration-150 hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                  (click)="mostrarPassword.set(!mostrarPassword())"
                >
                  <lucide-icon
                    [img]="mostrarPassword() ? iconoEyeOff : iconoEye"
                    [size]="18"
                    [strokeWidth]="1.8"
                    [absoluteStrokeWidth]="true"
                    aria-hidden="true"
                  />
                </button>
              </div>
            </ui-field>

            <div class="rounded-sm border-l-[3px] border-l-[var(--cobalt)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-[13px] leading-[1.4] text-[var(--ink-muted)]">
              El registro público crea siempre una cuenta de vecino. Cancelación gratuita hasta 2 h antes de apertura.
            </div>

            <button
              uiButton
              variant="primary"
              size="lg"
              type="submit"
              class="mt-1 h-[50px] w-full"
              [loading]="enviando()"
              [disabled]="enviando()"
            >
              <span>{{ enviando() ? 'Creando cuenta...' : 'Crear cuenta' }}</span>
              @if (!enviando()) {
                <lucide-icon
                  [img]="iconoArrowRight"
                  [size]="16"
                  [strokeWidth]="2.2"
                  [absoluteStrokeWidth]="true"
                  aria-hidden="true"
                />
              }
            </button>
          </form>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4 text-[14px]">
          <p class="hidden text-[var(--ink-muted)] lg:block">
            ¿Ya tienes cuenta?
            <a
              routerLink="/login"
              class="font-semibold text-[var(--cobalt)] underline underline-offset-4 transition-opacity hover:opacity-80"
            >
              Entrar
            </a>
          </p>

          <a
            routerLink="/jornadas"
            class="inline-flex min-h-10 items-center gap-1.5 text-[14px] font-semibold text-[var(--cobalt)] no-underline transition-opacity hover:opacity-80 lg:hidden"
          >
            <span>Consultar jornadas sin entrar</span>
            <lucide-icon [img]="iconoArrowRight" [size]="16" [strokeWidth]="2.2" [absoluteStrokeWidth]="true" aria-hidden="true" />
          </a>

          <span class="hidden text-[13px] text-[var(--ink-muted)] lg:inline">
            Piscina Municipal · Acceso QR
          </span>
        </div>
      </section>
    </div>
  `,
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly iconoUser = User;
  readonly iconoMail = Mail;
  readonly iconoLock = Lock;
  readonly iconoEye = Eye;
  readonly iconoEyeOff = EyeOff;
  readonly iconoArrowRight = ArrowRight;

  readonly enviando = signal(false);
  readonly mostrarPassword = signal(false);
  readonly mensajeError = signal<string | null>(null);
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
