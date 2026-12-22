import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import {
  Calendar,
  CreditCard,
  LucideAngularModule,
  QrCode,
  Store,
  Ticket,
} from 'lucide-angular';
import { AuthService } from '../../auth/auth.service';

@Component({
  selector: 'app-bottom-nav',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, LucideAngularModule],
  template: `
    @if (rol() === 'VECINO') {
      <nav
        aria-label="Navegación móvil de vecino"
        data-testid="bottom-nav-vecino"
        class="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <div class="grid grid-cols-3">
          <a
            [routerLink]="['/vecino']"
            [queryParams]="{ tab: 'jornadas' }"
            routerLinkActive="!font-bold !text-[var(--cobalt)] border-t-2 border-[var(--cobalt)]"
            [routerLinkActiveOptions]="opcionesLinkActivo"
            data-bottom-nav="jornadas"
            class="flex min-h-[60px] flex-col items-center justify-center gap-1 border-t-2 border-transparent px-2 py-2 text-[12px] font-semibold text-[var(--ink-muted)] no-underline transition-colors duration-150 hover:text-[var(--ink)]"
          >
            <lucide-icon [img]="iconoCalendar" [size]="20" [strokeWidth]="2" [absoluteStrokeWidth]="true" aria-hidden="true" />
            <span>Reservar</span>
          </a>

          <a
            [routerLink]="['/vecino']"
            [queryParams]="{ tab: 'reservas' }"
            routerLinkActive="!font-bold !text-[var(--cobalt)] border-t-2 border-[var(--cobalt)]"
            [routerLinkActiveOptions]="opcionesLinkActivo"
            data-bottom-nav="reservas"
            class="flex min-h-[60px] flex-col items-center justify-center gap-1 border-t-2 border-transparent px-2 py-2 text-[12px] font-semibold text-[var(--ink-muted)] no-underline transition-colors duration-150 hover:text-[var(--ink)]"
          >
            <lucide-icon [img]="iconoTicket" [size]="20" [strokeWidth]="2" [absoluteStrokeWidth]="true" aria-hidden="true" />
            <span>Mis entradas</span>
          </a>

          <a
            [routerLink]="['/vecino']"
            [queryParams]="{ tab: 'bonos' }"
            routerLinkActive="!font-bold !text-[var(--cobalt)] border-t-2 border-[var(--cobalt)]"
            [routerLinkActiveOptions]="opcionesLinkActivo"
            data-bottom-nav="bonos"
            class="flex min-h-[60px] flex-col items-center justify-center gap-1 border-t-2 border-transparent px-2 py-2 text-[12px] font-semibold text-[var(--ink-muted)] no-underline transition-colors duration-150 hover:text-[var(--ink)]"
          >
            <lucide-icon [img]="iconoCreditCard" [size]="20" [strokeWidth]="2" [absoluteStrokeWidth]="true" aria-hidden="true" />
            <span>Bonos</span>
          </a>
        </div>
      </nav>
    } @else if (rol() === 'TAQUILLERO') {
      <nav
        aria-label="Navegación móvil de taquilla"
        data-testid="bottom-nav-taquillero"
        class="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <div class="grid grid-cols-4">
          <a
            [routerLink]="['/taquillero']"
            [queryParams]="{ tab: 'jornadas' }"
            routerLinkActive="!font-bold !text-[var(--cobalt)] border-t-2 border-[var(--cobalt)]"
            [routerLinkActiveOptions]="opcionesLinkActivo"
            data-bottom-nav="jornadas"
            class="flex min-h-[60px] flex-col items-center justify-center gap-1 border-t-2 border-transparent px-1 py-2 text-[11px] font-semibold text-[var(--ink-muted)] no-underline transition-colors duration-150 hover:text-[var(--ink)]"
          >
            <lucide-icon [img]="iconoCalendar" [size]="20" [strokeWidth]="2" [absoluteStrokeWidth]="true" aria-hidden="true" />
            <span>Jornadas</span>
          </a>

          <a
            [routerLink]="['/taquillero']"
            [queryParams]="{ tab: 'taquilla' }"
            routerLinkActive="!font-bold !text-[var(--cobalt)] border-t-2 border-[var(--cobalt)]"
            [routerLinkActiveOptions]="opcionesLinkActivo"
            data-bottom-nav="taquilla"
            class="flex min-h-[60px] flex-col items-center justify-center gap-1 border-t-2 border-transparent px-1 py-2 text-[11px] font-semibold text-[var(--ink-muted)] no-underline transition-colors duration-150 hover:text-[var(--ink)]"
          >
            <lucide-icon [img]="iconoStore" [size]="20" [strokeWidth]="2" [absoluteStrokeWidth]="true" aria-hidden="true" />
            <span>Taquilla</span>
          </a>

          <a
            [routerLink]="['/taquillero']"
            [queryParams]="{ tab: 'qr' }"
            routerLinkActive="!font-bold !text-[var(--cobalt)] border-t-2 border-[var(--cobalt)]"
            [routerLinkActiveOptions]="opcionesLinkActivo"
            data-bottom-nav="qr"
            class="flex min-h-[60px] flex-col items-center justify-center gap-1 border-t-2 border-transparent px-1 py-2 text-[11px] font-semibold text-[var(--ink-muted)] no-underline transition-colors duration-150 hover:text-[var(--ink)]"
          >
            <lucide-icon [img]="iconoQrCode" [size]="20" [strokeWidth]="2" [absoluteStrokeWidth]="true" aria-hidden="true" />
            <span>Validar QR</span>
          </a>

          <a
            [routerLink]="['/taquillero']"
            [queryParams]="{ tab: 'bonos' }"
            routerLinkActive="!font-bold !text-[var(--cobalt)] border-t-2 border-[var(--cobalt)]"
            [routerLinkActiveOptions]="opcionesLinkActivo"
            data-bottom-nav="bonos"
            class="flex min-h-[60px] flex-col items-center justify-center gap-1 border-t-2 border-transparent px-1 py-2 text-[11px] font-semibold text-[var(--ink-muted)] no-underline transition-colors duration-150 hover:text-[var(--ink)]"
          >
            <lucide-icon [img]="iconoCreditCard" [size]="20" [strokeWidth]="2" [absoluteStrokeWidth]="true" aria-hidden="true" />
            <span>Bonos</span>
          </a>
        </div>
      </nav>
    }
  `,
})
export class AppBottomNavComponent {
  private readonly auth = inject(AuthService);

  readonly iconoCalendar = Calendar;
  readonly iconoTicket = Ticket;
  readonly iconoCreditCard = CreditCard;
  readonly iconoStore = Store;
  readonly iconoQrCode = QrCode;

  readonly opcionesLinkActivo = {
    paths: 'exact' as const,
    queryParams: 'exact' as const,
    fragment: 'ignored' as const,
    matrixParams: 'ignored' as const,
  };

  readonly rol = computed(() => this.auth.usuario()?.rol ?? null);
}
