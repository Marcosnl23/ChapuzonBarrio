import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Calendar, LogOut, LucideAngularModule, ShieldCheck } from 'lucide-angular';
import { AuthService } from '../auth/auth.service';
import { QrValidatorPanelComponent } from '../shared/patterns/qr-validator-panel.component';
import { BadgeComponent, ButtonDirective, TabsComponent, UiTabItem } from '../shared/ui';
import { TaquilleroBonosTabComponent } from './taquillero-bonos-tab.component';
import { TaquilleroTurnosTabComponent } from './taquillero-turnos-tab.component';
import { TaquilleroVentasTabComponent } from './taquillero-ventas-tab.component';

export type TaquilleroTabId = 'turnos' | 'taquilla' | 'qr' | 'bonos';

const TABS_VALIDAS: ReadonlySet<TaquilleroTabId> = new Set(['turnos', 'taquilla', 'qr', 'bonos']);

function normalizarTab(valor: string | null): TaquilleroTabId {
  if (valor && TABS_VALIDAS.has(valor as TaquilleroTabId)) {
    return valor as TaquilleroTabId;
  }
  return 'turnos';
}

function formatearFechaHoy(): string {
  const texto = new Intl.DateTimeFormat('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

@Component({
  selector: 'app-taquillero-home',
  standalone: true,
  imports: [
    LucideAngularModule,
    BadgeComponent,
    ButtonDirective,
    TabsComponent,
    TaquilleroTurnosTabComponent,
    TaquilleroVentasTabComponent,
    QrValidatorPanelComponent,
    TaquilleroBonosTabComponent,
  ],
  template: `
    <div class="container-page grid gap-6 py-6 sm:py-8">
      <header
        class="grid gap-5 rounded-[20px] border border-transparent bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] sm:p-6"
        aria-labelledby="taquillero-titulo"
      >
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="grid gap-1.5">
            <div class="flex flex-wrap items-center gap-2.5">
              <ui-badge tone="info" [dot]="true">Taquilla municipal</ui-badge>
              <span
                class="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--ink-muted)]"
                data-testid="taquillero-fecha-hoy"
              >
                <lucide-icon
                  [img]="calendarIcon"
                  [size]="14"
                  [strokeWidth]="2"
                  [absoluteStrokeWidth]="true"
                />
                <span>{{ fechaHoy }}</span>
              </span>
            </div>

            <h1
              id="taquillero-titulo"
              class="text-[24px] font-bold tracking-[-0.025em] text-[var(--ink)] sm:text-[28px]"
            >
              Panel de taquilla
            </h1>
            <p class="text-[15px] text-[var(--ink-muted)]">
              Control operativo de turnos, venta presencial, validación de pases QR y emisión de bonos.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-3">
            @if (usuario(); as actual) {
              <div
                class="inline-flex items-center gap-2 rounded-full bg-[var(--surface-subtle)] px-3.5 py-2 text-[13px] font-semibold text-[var(--ink)]"
                data-testid="taquillero-usuario"
              >
                <lucide-icon
                  [img]="shieldIcon"
                  [size]="15"
                  [strokeWidth]="2"
                  [absoluteStrokeWidth]="true"
                  class="text-[var(--primary)]"
                />
                <span>{{ actual.nombre }}</span>
              </div>
            }

            <button
              type="button"
              uiButton
              variant="secondary"
              size="sm"
              (click)="cerrarSesion()"
              data-testid="taquillero-logout-btn"
            >
              <lucide-icon [img]="logoutIcon" [size]="15" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
              <span>Cerrar sesión</span>
            </button>
          </div>
        </div>

        <ui-tabs
          [items]="tabs"
          [activeId]="tabActiva()"
          (tabChange)="seleccionarTab($event)"
        />
      </header>

      <main
        role="tabpanel"
        [attr.aria-labelledby]="'ui-tab-' + tabActiva()"
        class="min-w-0"
      >
        @switch (tabActiva()) {
          @case ('turnos') {
            <app-taquillero-turnos-tab />
          }
          @case ('taquilla') {
            <app-taquillero-ventas-tab />
          }
          @case ('qr') {
            <app-qr-validator-panel />
          }
          @case ('bonos') {
            <app-taquillero-bonos-tab />
          }
        }
      </main>
    </div>
  `,
})
export class TaquilleroHomeComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly calendarIcon = Calendar;
  readonly shieldIcon = ShieldCheck;
  readonly logoutIcon = LogOut;

  readonly fechaHoy = formatearFechaHoy();
  readonly usuario = this.auth.usuario;
  readonly nombre = computed(() => this.usuario()?.nombre ?? 'taquillero');

  readonly tabs: UiTabItem[] = [
    { id: 'turnos', label: 'Turnos y aforo' },
    { id: 'taquilla', label: 'Taquilla' },
    { id: 'qr', label: 'Validar QR' },
    { id: 'bonos', label: 'Bonos' },
  ];

  readonly tabActiva = signal<TaquilleroTabId>(
    normalizarTab(this.route.snapshot.queryParamMap.get('tab')),
  );

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.tabActiva.set(normalizarTab(params.get('tab')));
    });
  }

  seleccionarTab(id: string): void {
    const tab = normalizarTab(id);
    this.tabActiva.set(tab);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab },
      queryParamsHandling: 'merge',
    });
  }

  cerrarSesion(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}
