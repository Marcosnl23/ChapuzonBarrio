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
} from 'lucide-angular';
import { AuthService } from '../../auth/auth.service';
import { BrandMarkComponent, ButtonDirective } from '../ui';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, LucideAngularModule, BrandMarkComponent, ButtonDirective],
  template: `
    <header class="sticky top-0 z-30 h-[68px] w-full overflow-x-clip border-b border-[var(--border)] bg-[var(--surface)]">
      <nav
        class="container-page flex h-full items-center justify-between gap-2 sm:gap-3"
        aria-label="Navegación principal"
      >
        <a
          [routerLink]="rutaInicio()"
          data-nav-brand
          class="inline-flex min-h-11 min-w-0 shrink-0 items-center gap-2.5 rounded-md pr-1 text-[var(--ink)] no-underline transition-opacity duration-150 hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
        >
          <ui-brand-mark variant="dark" [size]="34" />
          <span class="font-display truncate text-[1rem] font-extrabold tracking-[-0.02em] text-[var(--ink)] sm:text-[1.1875rem]">
            ChapuzónBarrio
          </span>
        </a>

        <div class="flex min-w-0 items-center gap-2 sm:gap-3">
          @if (rol() === 'VECINO') {
            <div class="hidden" role="group" aria-label="Accesos de vecino">
              <a
                [routerLink]="['/vecino']"
                [queryParams]="{ tab: 'jornadas' }"
                routerLinkActive="bg-[var(--primary-soft)] text-[var(--primary)]"
                [routerLinkActiveOptions]="opcionesLinkActivo"
                aria-label="Reservar"
              >
                <lucide-icon [img]="iconoCalendar" [size]="18" aria-hidden="true" />
                <span>Reservar</span>
              </a>
              <a
                [routerLink]="['/vecino']"
                [queryParams]="{ tab: 'reservas' }"
                routerLinkActive="bg-[var(--primary-soft)] text-[var(--primary)]"
                [routerLinkActiveOptions]="opcionesLinkActivo"
                aria-label="Mis entradas"
              >
                <lucide-icon [img]="iconoTicket" [size]="18" aria-hidden="true" />
                <span>Mis entradas</span>
              </a>
              <a
                [routerLink]="['/vecino']"
                [queryParams]="{ tab: 'bonos' }"
                routerLinkActive="bg-[var(--primary-soft)] text-[var(--primary)]"
                [routerLinkActiveOptions]="opcionesLinkActivo"
                aria-label="Bonos"
              >
                <lucide-icon [img]="iconoCreditCard" [size]="18" aria-hidden="true" />
                <span>Bonos</span>
              </a>
            </div>

            <div
              class="hidden items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] py-1 pl-1.5 pr-3 sm:flex"
              data-user-chip
            >
              <span
                class="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm bg-[var(--cobalt)] text-[11px] font-bold text-white"
                aria-hidden="true"
              >
                {{ iniciales() }}
              </span>
              <span class="max-w-[140px] truncate text-[13px] font-semibold text-[var(--ink)]">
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
                [size]="16"
                [strokeWidth]="2"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
              />
              <span class="text-[13px] font-semibold sm:hidden">Salir</span>
              <span class="hidden text-[13px] font-semibold sm:inline">Cerrar sesión</span>
            </button>
          } @else if (rol() === 'TAQUILLERO') {
            <div class="hidden" role="group" aria-label="Accesos de taquilla">
              <a
                [routerLink]="['/taquillero']"
                [queryParams]="{ tab: 'jornadas' }"
                routerLinkActive="bg-[var(--primary-soft)] text-[var(--primary)]"
                [routerLinkActiveOptions]="opcionesLinkActivo"
                aria-label="Jornadas"
              >
                <lucide-icon [img]="iconoCalendar" [size]="18" aria-hidden="true" />
                <span>Jornadas</span>
              </a>
              <a
                [routerLink]="['/taquillero']"
                [queryParams]="{ tab: 'taquilla' }"
                routerLinkActive="bg-[var(--primary-soft)] text-[var(--primary)]"
                [routerLinkActiveOptions]="opcionesLinkActivo"
                aria-label="Taquilla"
              >
                <lucide-icon [img]="iconoStore" [size]="18" aria-hidden="true" />
                <span>Taquilla</span>
              </a>
              <a
                [routerLink]="['/taquillero']"
                [queryParams]="{ tab: 'qr' }"
                routerLinkActive="bg-[var(--primary-soft)] text-[var(--primary)]"
                [routerLinkActiveOptions]="opcionesLinkActivo"
                aria-label="Validar QR"
              >
                <lucide-icon [img]="iconoQrCode" [size]="18" aria-hidden="true" />
                <span>Validar QR</span>
              </a>
              <a
                [routerLink]="['/taquillero']"
                [queryParams]="{ tab: 'bonos' }"
                routerLinkActive="bg-[var(--primary-soft)] text-[var(--primary)]"
                [routerLinkActiveOptions]="opcionesLinkActivo"
                aria-label="Bonos"
              >
                <lucide-icon [img]="iconoCreditCard" [size]="18" aria-hidden="true" />
                <span>Bonos</span>
              </a>
            </div>

            <div class="hidden items-center gap-2.5 sm:flex" data-user-chip>
              <span class="rounded-sm bg-[var(--cobalt)] px-2.5 py-1 text-[12px] font-bold leading-4 text-[var(--buoy)]">
                Taquilla
              </span>
              <span class="max-w-[140px] truncate text-[13px] font-semibold text-[var(--ink)]">
                {{ usuario()?.nombre }}
              </span>
            </div>

            <div class="hidden h-[18px] w-px shrink-0 bg-[var(--border)] sm:block" aria-hidden="true"></div>

            <button
              type="button"
              uiButton
              variant="ghost"
              size="md"
              data-logout
              aria-label="Cerrar sesión"
              class="!px-2.5 sm:!px-3"
              (click)="cerrarSesion()"
            >
              <lucide-icon
                [img]="iconoLogOut"
                [size]="16"
                [strokeWidth]="2"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
              />
              <span class="text-[13px] font-semibold sm:hidden">Salir</span>
              <span class="hidden text-[13px] font-semibold sm:inline">Cerrar sesión</span>
            </button>
          } @else if (estaAutenticado()) {
            <a
              routerLink="/jornadas"
              class="inline-flex min-h-10 items-center rounded-md bg-[var(--surface-subtle)] px-3 text-[14px] font-semibold text-[var(--cobalt)] transition-colors duration-150 hover:bg-[var(--neutral-soft)]"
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
                [size]="16"
                [strokeWidth]="2"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
              />
              <span class="hidden sm:inline">Cerrar sesión</span>
            </button>
          } @else {
            <a
              routerLink="/jornadas"
              class="hidden min-h-10 items-center rounded-md bg-[var(--surface-subtle)] px-3 text-[14px] font-semibold text-[var(--cobalt)] no-underline transition-colors duration-150 hover:bg-[var(--neutral-soft)] sm:inline-flex"
            >
              Jornadas
            </a>
            <div class="hidden h-5 w-px shrink-0 bg-[var(--border)] sm:block" aria-hidden="true"></div>
            <a
              routerLink="/login"
              uiButton
              variant="secondary"
              size="sm"
              class="min-h-10 !px-3 sm:!px-4 sm:text-[14px]"
            >
              Entrar
            </a>
            <a
              routerLink="/register"
              uiButton
              variant="primary"
              size="sm"
              class="min-h-10 !px-3 sm:!px-4.5 sm:text-[14px]"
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
