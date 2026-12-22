import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Calendar, LucideAngularModule, ShieldCheck } from 'lucide-angular';
import { AuthService } from '../auth/auth.service';
import { QrValidatorPanelComponent } from '../shared/patterns/qr-validator-panel.component';
import { TabsComponent, UiTabItem } from '../shared/ui';
import { TaquilleroBonosTabComponent } from './taquillero-bonos-tab.component';
import { TaquilleroJornadasTabComponent } from './taquillero-jornadas-tab.component';
import { TaquilleroResumenHoyComponent } from './taquillero-resumen-hoy.component';
import { TaquilleroVentasTabComponent } from './taquillero-ventas-tab.component';

export type TaquilleroTabId = 'jornadas' | 'taquilla' | 'qr' | 'bonos';

const TABS_VALIDAS: ReadonlySet<TaquilleroTabId> = new Set(['jornadas', 'taquilla', 'qr', 'bonos']);

function normalizarTab(valor: string | null): TaquilleroTabId {
  if (valor && TABS_VALIDAS.has(valor as TaquilleroTabId)) {
    return valor as TaquilleroTabId;
  }
  return 'jornadas';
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
    TabsComponent,
    TaquilleroJornadasTabComponent,
    TaquilleroResumenHoyComponent,
    TaquilleroVentasTabComponent,
    QrValidatorPanelComponent,
    TaquilleroBonosTabComponent,
  ],
  template: `
    <div class="grid min-w-0 gap-6">
      <header
        class="relative left-1/2 -ml-[50vw] w-screen border-b border-[var(--border)] bg-[var(--surface)]"
        aria-labelledby="taquillero-titulo"
      >
        <div class="mx-auto grid max-w-[1200px] min-w-0 gap-3 px-4 pt-5 sm:px-6">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-2 md:pb-0">
            <div class="grid gap-1">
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

              <h1
                id="taquillero-titulo"
                class="font-display text-[26px] font-extrabold leading-tight tracking-[-0.025em] text-[var(--ink)]"
              >
                Panel de taquilla
              </h1>
            </div>
          </div>

          <ui-tabs
            class="hidden md:block"
            [borderless]="true"
            [items]="tabs"
            [activeId]="tabActiva()"
            (tabChange)="seleccionarTab($event)"
          />
        </div>
      </header>

      <main
        role="tabpanel"
        [attr.aria-labelledby]="'ui-tab-' + tabActiva()"
        class="min-w-0"
      >
        @switch (tabActiva()) {
          @case ('jornadas') {
            <div class="grid min-w-0 gap-6">
              <app-taquillero-resumen-hoy (navegarTab)="seleccionarTab($event)" />
              <app-taquillero-jornadas-tab />
            </div>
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

  readonly fechaHoy = formatearFechaHoy();
  readonly usuario = this.auth.usuario;
  readonly nombre = computed(() => this.usuario()?.nombre ?? 'taquillero');

  readonly tabs: UiTabItem[] = [
    { id: 'jornadas', label: 'Jornadas y aforo' },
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
}
