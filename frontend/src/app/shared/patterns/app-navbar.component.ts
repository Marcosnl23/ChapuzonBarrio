import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import {
  Calendar,
  CreditCard,
  LogOut,
  LucideAngularModule,
  QrCode,
  Store,
  Ticket,
  Waves,
} from 'lucide-angular';
import { AuthService } from '../../auth/auth.service';
import { BadgeComponent, ButtonDirective } from '../ui';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, LucideAngularModule, BadgeComponent, ButtonDirective],
  template: `
    <header class="sticky top-0 z-30 h-[68px] w-full overflow-x-clip bg-[var(--surface)] shadow-[var(--shadow-nav)]">
      <nav
        class="container-page flex h-full items-center justify-between gap-2 sm:gap-3"
        aria-label="Navegación principal"
      >
        <a
          [routerLink]="rutaInicio()"
          data-nav-brand
          class="inline-flex min-h-11 min-w-0 shrink-0 items-center gap-2.5 rounded-full pr-1 text-[var(--ink)] no-underline transition-opacity duration-150 hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
        >
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--primary)] text-white">
            <lucide-icon
              [img]="iconoWaves"
              [size]="20"
              [strokeWidth]="2"
              [absoluteStrokeWidth]="true"
              aria-hidden="true"
            />
          </span>
          <span class="truncate text-[0.9375rem] font-extrabold tracking-[-0.02em] sm:text-[1.0625rem]">
            ChapuzónBarrio
          </span>
        </a>

        <div class="flex min-w-0 items-center gap-1.5 sm:gap-2">
          @if (rol() === 'VECINO') {
            <div class="hidden items-center gap-1 md:flex" role="group" aria-label="Accesos de vecino">
              <a
                [routerLink]="['/vecino']"
                [queryParams]="{ tab: 'jornadas' }"
                routerLinkActive="bg-[var(--primary-soft)] text-[var(--primary)]"
                [routerLinkActiveOptions]="opcionesLinkActivo"
                aria-label="Reservar"
                class="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-[var(--ink-muted)] transition-colors duration-150 hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]"
              >
                <lucide-icon
                  [img]="iconoCalendar"
                  [size]="18"
                  [strokeWidth]="2"
                  [absoluteStrokeWidth]="true"
                  aria-hidden="true"
                />
                <span>Reservar</span>
              </a>

              <a
                [routerLink]="['/vecino']"
                [queryParams]="{ tab: 'reservas' }"
                routerLinkActive="bg-[var(--primary-soft)] text-[var(--primary)]"
                [routerLinkActiveOptions]="opcionesLinkActivo"
                aria-label="Mis entradas"
                class="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-[var(--ink-muted)] transition-colors duration-150 hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]"
              >
                <lucide-icon
                  [img]="iconoTicket"
                  [size]="18"
                  [strokeWidth]="2"
                  [absoluteStrokeWidth]="true"
                  aria-hidden="true"
                />
                <span>Mis entradas</span>
              </a>

              <a
                [routerLink]="['/vecino']"
                [queryParams]="{ tab: 'bonos' }"
                routerLinkActive="bg-[var(--primary-soft)] text-[var(--primary)]"
                [routerLinkActiveOptions]="opcionesLinkActivo"
                aria-label="Bonos"
                class="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-[var(--ink-muted)] transition-colors duration-150 hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]"
              >
                <lucide-icon
                  [img]="iconoCreditCard"
                  [size]="18"
                  [strokeWidth]="2"
                  [absoluteStrokeWidth]="true"
                  aria-hidden="true"
                />
                <span>Bonos</span>
              </a>
            </div>

            <div
              class="hidden items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] py-1 pl-1.5 pr-3 sm:flex"
              data-user-chip
            >
              <span
                class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[12px] font-bold text-[var(--primary)]"
                aria-hidden="true"
              >
                {{ iniciales() }}
              </span>
              <span class="max-w-[130px] truncate text-[13px] font-semibold text-[var(--ink)]">
                {{ usuario()?.nombre }}
              </span>
            </div>

            <button
              type="button"
              uiButton
              variant="ghost"
              size="md"
              data-logout
              aria-label="Cerrar sesión"
              class="!px-2.5 sm:!px-3.5"
              (click)="cerrarSesion()"
            >
              <lucide-icon
                [img]="iconoLogOut"
                [size]="18"
                [strokeWidth]="2"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
              />
              <span class="text-[13px] font-semibold lg:hidden">Salir</span>
              <span class="hidden lg:inline">Cerrar sesión</span>
            </button>
          } @else if (rol() === 'TAQUILLERO') {
            <div class="hidden items-center gap-1 md:flex" role="group" aria-label="Accesos de taquilla">
              <a
                [routerLink]="['/taquillero']"
                [queryParams]="{ tab: 'jornadas' }"
                routerLinkActive="bg-[var(--primary-soft)] text-[var(--primary)]"
                [routerLinkActiveOptions]="opcionesLinkActivo"
                aria-label="Jornadas"
                class="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold text-[var(--ink-muted)] transition-colors duration-150 hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)] md:px-3"
              >
                <lucide-icon
                  [img]="iconoCalendar"
                  [size]="18"
                  [strokeWidth]="2"
                  [absoluteStrokeWidth]="true"
                  aria-hidden="true"
                />
                <span class="hidden lg:inline">Jornadas</span>
              </a>

              <a
                [routerLink]="['/taquillero']"
                [queryParams]="{ tab: 'taquilla' }"
                routerLinkActive="bg-[var(--primary-soft)] text-[var(--primary)]"
                [routerLinkActiveOptions]="opcionesLinkActivo"
                aria-label="Taquilla"
                class="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold text-[var(--ink-muted)] transition-colors duration-150 hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)] md:px-3"
              >
                <lucide-icon
                  [img]="iconoStore"
                  [size]="18"
                  [strokeWidth]="2"
                  [absoluteStrokeWidth]="true"
                  aria-hidden="true"
                />
                <span class="hidden lg:inline">Taquilla</span>
              </a>

              <a
                [routerLink]="['/taquillero']"
                [queryParams]="{ tab: 'qr' }"
                routerLinkActive="bg-[var(--primary-soft)] text-[var(--primary)]"
                [routerLinkActiveOptions]="opcionesLinkActivo"
                aria-label="Validar QR"
                class="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold text-[var(--ink-muted)] transition-colors duration-150 hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)] md:px-3"
              >
                <lucide-icon
                  [img]="iconoQrCode"
                  [size]="18"
                  [strokeWidth]="2"
                  [absoluteStrokeWidth]="true"
                  aria-hidden="true"
                />
                <span class="hidden md:inline">Validar QR</span>
              </a>

              <a
                [routerLink]="['/taquillero']"
                [queryParams]="{ tab: 'bonos' }"
                routerLinkActive="bg-[var(--primary-soft)] text-[var(--primary)]"
                [routerLinkActiveOptions]="opcionesLinkActivo"
                aria-label="Bonos"
                class="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold text-[var(--ink-muted)] transition-colors duration-150 hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)] md:px-3"
              >
                <lucide-icon
                  [img]="iconoCreditCard"
                  [size]="18"
                  [strokeWidth]="2"
                  [absoluteStrokeWidth]="true"
                  aria-hidden="true"
                />
                <span class="hidden lg:inline">Bonos</span>
              </a>
            </div>

            <div class="hidden items-center gap-2 sm:flex" data-user-chip>
              <ui-badge tone="info">Taquilla</ui-badge>
              <span class="hidden max-w-[120px] truncate text-[13px] font-semibold text-[var(--ink)] xl:inline">
                {{ usuario()?.nombre }}
              </span>
            </div>

            <button
              type="button"
              uiButton
              variant="ghost"
              size="md"
              data-logout
              aria-label="Cerrar sesión"
              class="!px-2.5 sm:!px-3.5"
              (click)="cerrarSesion()"
            >
              <lucide-icon
                [img]="iconoLogOut"
                [size]="18"
                [strokeWidth]="2"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
              />
              <span class="text-[13px] font-semibold xl:hidden">Salir</span>
              <span class="hidden xl:inline">Cerrar sesión</span>
            </button>
          } @else if (estaAutenticado()) {
            <a
              routerLink="/jornadas"
              class="inline-flex min-h-11 items-center rounded-full px-3 text-[13px] font-semibold text-[var(--ink-muted)] transition-colors duration-150 hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]"
            >
              Jornadas
            </a>
            <button
              type="button"
              uiButton
              variant="ghost"
              size="md"
              data-logout
              aria-label="Cerrar sesión"
              (click)="cerrarSesion()"
            >
              <lucide-icon
                [img]="iconoLogOut"
                [size]="18"
                [strokeWidth]="2"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
              />
              <span class="hidden sm:inline">Cerrar sesión</span>
            </button>
          } @else {
            <a
              routerLink="/jornadas"
              class="hidden min-h-11 items-center rounded-full px-3.5 text-[13px] font-semibold text-[var(--ink-muted)] transition-colors duration-150 hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)] sm:inline-flex"
            >
              Jornadas
            </a>
            <a
              routerLink="/login"
              uiButton
              variant="secondary"
              size="md"
              class="!px-3.5 sm:!px-5"
            >
              Entrar
            </a>
            <a
              routerLink="/register"
              uiButton
              variant="primary"
              size="md"
              class="!px-3.5 sm:!px-5"
            >
              Crear cuenta
            </a>
          }
        </div>
      </nav>
    </header>
  `,
})
export class AppNavbarComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly iconoWaves = Waves;
  readonly iconoCalendar = Calendar;
  readonly iconoTicket = Ticket;
  readonly iconoCreditCard = CreditCard;
  readonly iconoStore = Store;
  readonly iconoQrCode = QrCode;
  readonly iconoLogOut = LogOut;

  readonly opcionesLinkActivo = {
    paths: 'exact' as const,
    queryParams: 'exact' as const,
    fragment: 'ignored' as const,
    matrixParams: 'ignored' as const,
  };

  readonly usuario = this.auth.usuario;
  readonly estaAutenticado = this.auth.estaAutenticado;
  readonly rol = computed(() => this.usuario()?.rol ?? null);

  readonly rutaInicio = computed(() => {
    const rolActual = this.rol();
    if (rolActual === 'TAQUILLERO') {
      return '/taquillero';
    }
    if (rolActual === 'VECINO') {
      return '/vecino';
    }
    return '/jornadas';
  });

  readonly iniciales = computed(() => {
    const nombre = this.usuario()?.nombre?.trim();
    if (!nombre) {
      return 'CB';
    }
    return nombre
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((parte) => parte[0].toUpperCase())
      .join('');
  });

  cerrarSesion(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}
