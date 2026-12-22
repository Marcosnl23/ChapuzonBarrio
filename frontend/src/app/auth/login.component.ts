import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  LucideAngularModule,
  Mail,
} from 'lucide-angular';
import { PreciosResponse, formatearEuros } from '../bonos/bonos.models';
import { BonosService } from '../bonos/bonos.service';
import { extraerMensajeError } from '../shared/api-error.util';
import {
  AlertComponent,
  BrandMarkComponent,
  ButtonDirective,
  FieldComponent,
  InputDirective,
} from '../shared/ui';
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
              Tu baño del día,<br />sin hacer cola.
            </h1>
            <p class="max-w-[490px] text-[16px] leading-6 text-white/88">
              Consulta el aforo en vivo, reserva hasta 4 plazas y accede en puerta con tu pase QR.
            </p>
          </div>

          <div class="h-[320px] w-full overflow-hidden rounded-lg border border-white/25 bg-[var(--cobalt-dark)] xl:h-[360px]">
            @if (!fotoHeroOculta()) {
              <img
                src="/images/pool-turno-tarde.jpg"
                alt="Piscina municipal con calles de nado de ChapuzónBarrio"
                fetchpriority="high"
                class="block h-full w-full object-cover object-[center_56%]"
                (error)="fotoHeroOculta.set(true)"
              />
            }
          </div>
        </div>

        <div class="grid grid-cols-3 gap-5 border-t border-white/24 pt-5" data-testid="login-metricas">
          <div class="grid gap-1">
            <span class="font-display text-[20px] font-bold leading-6 tabular-nums text-white xl:text-[22px]">
              10:00–20:30
            </span>
            <span class="text-[13px] text-white/80">Jornada diaria continua</span>
          </div>

          <div class="grid gap-1 border-l border-white/20 pl-5">
            <span
              class="font-display text-[20px] font-bold leading-6 tabular-nums text-[var(--buoy)] xl:text-[22px]"
              data-testid="login-tarifas-resumen"
            >
              {{ textoTarifaEntrada() }}
            </span>
            <span class="text-[13px] text-white/80">Entrada L–V y fin de semana</span>
          </div>

          <div class="grid gap-1 border-l border-white/20 pl-5">
            <span class="font-display text-[20px] font-bold leading-6 tabular-nums text-white xl:text-[22px]">
              10 y 20 baños
            </span>
            <span class="text-[13px] text-white/80">{{ subtituloBonos() }}</span>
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
            Tu baño del día,<br />sin hacer cola.
          </p>
        </div>
        <div class="h-1 w-full shrink-0 bg-[var(--buoy)]" aria-hidden="true"></div>
      </div>

      <section
        aria-labelledby="login-titulo"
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
            <span class="rounded-sm bg-[var(--ink)] px-3.5 py-1.5 text-[13px] font-semibold text-white">
              Entrar
            </span>
            <a
              routerLink="/register"
              class="rounded-sm px-3.5 py-1.5 text-[13px] font-semibold text-[var(--ink-muted)] no-underline transition-colors hover:text-[var(--ink)]"
            >
              Crear cuenta
            </a>
          </div>
        </div>

        <div class="mx-auto flex w-full max-w-[440px] flex-col gap-5 py-2 lg:gap-6 lg:py-6">
          <div class="flex h-11 rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] p-[3px] gap-0.5 lg:hidden">
            <span class="flex flex-1 items-center justify-center rounded-sm bg-[var(--ink)] text-[13px] font-semibold text-white">
              Entrar
            </span>
            <a
              routerLink="/register"
              class="flex flex-1 items-center justify-center rounded-sm text-[13px] font-semibold text-[var(--ink-muted)] no-underline transition-colors hover:text-[var(--ink)]"
            >
              Crear cuenta
            </a>
          </div>

          <div class="grid gap-1.5">
            <h2
              id="login-titulo"
              class="font-display text-[24px] font-extrabold leading-tight tracking-[-0.03em] text-[var(--ink)] lg:text-[34px] lg:leading-[1.12]"
            >
              Inicia sesión
            </h2>
            <p class="text-[14px] text-[var(--ink-muted)] lg:text-[15px]">
              Accede con tu cuenta de vecino o taquillero.
            </p>
          </div>

          @if (mensajeError()) {
            <ui-alert tone="error">{{ mensajeError() }}</ui-alert>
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
                [strokeWidth]="1.8"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
              />
              <input
                uiInput
                id="login-email"
                type="email"
                formControlName="email"
                autocomplete="email"
                placeholder="vecino@demo.es"
                required
                class="!pl-11 h-12"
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
                [strokeWidth]="1.8"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
              />
              <div class="relative w-full">
                <input
                  uiInput
                  id="login-password"
                  [type]="mostrarPassword() ? 'text' : 'password'"
                  formControlName="password"
                  autocomplete="current-password"
                  placeholder="••••••••"
                  required
                  class="!pl-11 !pr-12 h-12"
                  [attr.aria-invalid]="campoInvalido('password')"
                  [attr.aria-describedby]="campoPassword.describedBy()"
                />
                <button
                  type="button"
                  data-testid="toggle-password-login"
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

            <button
              #botonEnviar
              uiButton
              variant="primary"
              size="lg"
              type="submit"
              class="mt-1 h-[50px] w-full"
              [loading]="enviando()"
              [disabled]="enviando()"
            >
              <span>{{ enviando() ? 'Entrando...' : 'Entrar' }}</span>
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

          <div class="grid gap-3 rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] p-4">
            <div class="flex items-center justify-between gap-2">
              <p class="text-[13px] font-bold text-[var(--ink)]">Acceso rápido demo</p>
              <span class="hidden text-[12px] font-medium text-[var(--ink-muted)] sm:inline">
                Rellena el formulario
              </span>
            </div>

            <div class="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-demo="vecino"
                (click)="rellenarDemo('VECINO')"
                class="flex min-h-11 cursor-pointer flex-col items-start justify-center gap-0.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2.5 text-left transition-colors hover:border-[var(--cobalt)] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cobalt)]"
              >
                <span class="text-[13px] font-semibold text-[var(--ink)]">Vecino demo</span>
                <span class="hidden text-[12px] text-[var(--ink-muted)] sm:inline">vecino&#64;demo.es</span>
              </button>

              <button
                type="button"
                data-demo="taquillero"
                (click)="rellenarDemo('TAQUILLERO')"
                class="flex min-h-11 cursor-pointer flex-col items-start justify-center gap-0.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2.5 text-left transition-colors hover:border-[var(--cobalt)] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cobalt)]"
              >
                <span class="text-[13px] font-semibold text-[var(--ink)]">Taquillero demo</span>
                <span class="hidden text-[12px] text-[var(--ink-muted)] sm:inline">taquillero&#64;demo.es</span>
              </button>
            </div>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4 text-[14px]">
          <p class="hidden text-[var(--ink-muted)] lg:block">
            ¿No tienes cuenta?
            <a
              routerLink="/register"
              class="font-semibold text-[var(--cobalt)] underline underline-offset-4 transition-opacity hover:opacity-80"
            >
              Crear cuenta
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
export class LoginComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly bonosService = inject(BonosService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  private readonly botonEnviar = viewChild<ElementRef<HTMLButtonElement>>('botonEnviar');

  readonly iconoMail = Mail;
  readonly iconoLock = Lock;
  readonly iconoEye = Eye;
  readonly iconoEyeOff = EyeOff;
  readonly iconoArrowRight = ArrowRight;

  readonly enviando = signal(false);
  readonly mostrarPassword = signal(false);
  readonly mensajeError = signal<string | null>(null);
  readonly fotoHeroOculta = signal(false);
  readonly precios = signal<PreciosResponse | null>(null);

  readonly textoTarifaEntrada = computed(() => {
    const p = this.precios();
    if (!p) {
      return 'Tarifa municipal';
    }
    return `${formatearEuros(p.entradaEntreSemanaCentimos)} · ${formatearEuros(p.entradaFinSemanaCentimos)}`;
  });

  readonly subtituloBonos = computed(() => {
    const p = this.precios();
    if (!p) {
      return 'Bonos digitales de temporada';
    }
    return `Bonos digitales (${formatearEuros(p.bonoDiezCentimos)} / ${formatearEuros(p.bonoVeinteCentimos)})`;
  });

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

  ngOnInit(): void {
    this.bonosService.listarPrecios().subscribe({
      next: (p) => this.precios.set(p),
      error: () => undefined,
    });
  }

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
