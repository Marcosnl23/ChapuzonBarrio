import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Calendar, LucideAngularModule, RefreshCw } from 'lucide-angular';
import { AuthService } from '../auth/auth.service';
import { BonoResponse } from '../bonos/bonos.models';
import { BonosService } from '../bonos/bonos.service';
import { ReservaResponse } from '../reservas/reservas.models';
import { ReservasService } from '../reservas/reservas.service';
import { extraerMensajeError } from '../shared/api-error.util';
import { QuickFilterStripComponent, FiltroFranja } from '../shared/patterns/quick-filter-strip.component';
import { TurnoCardComponent } from '../shared/patterns/turno-card.component';
import {
  AlertComponent,
  ButtonDirective,
  CardComponent,
  SkeletonComponent,
  TabsComponent,
  UiTabItem,
} from '../shared/ui';
import { TurnoResponse, formatearFechaIso, sumarDias } from '../turnos/turnos.models';
import { TurnosService } from '../turnos/turnos.service';
import { VecinoBonosTabComponent } from './vecino-bonos-tab.component';
import { VecinoReservasTabComponent } from './vecino-reservas-tab.component';

export type VecinoTabId = 'turnos' | 'reservas' | 'bonos';

const FORMATO_FECHA_TITULO = new Intl.DateTimeFormat('es-ES', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

function capitalizarPrimera(texto: string): string {
  return texto.length > 0 ? texto.charAt(0).toUpperCase() + texto.slice(1) : texto;
}

function parsearFechaLocal(fechaIso: string): Date {
  const [anio, mes, dia] = fechaIso.split('-').map(Number);
  return new Date(anio, mes - 1, dia);
}

function normalizarTab(valor: string | null): VecinoTabId {
  if (valor === 'reservas' || valor === 'bonos' || valor === 'turnos') {
    return valor;
  }
  return 'turnos';
}

@Component({
  selector: 'app-vecino-home',
  standalone: true,
  imports: [
    AlertComponent,
    ButtonDirective,
    CardComponent,
    SkeletonComponent,
    TabsComponent,
    QuickFilterStripComponent,
    TurnoCardComponent,
    VecinoReservasTabComponent,
    VecinoBonosTabComponent,
    LucideAngularModule,
  ],
  template: `
    <div class="container-page grid gap-6 py-6 sm:py-8">
      <header class="flex flex-col gap-2">
        <p class="text-[13px] font-semibold text-[var(--primary)]">Portal vecino</p>
        <h1 class="mt-1 text-[1.5rem] font-bold leading-tight tracking-[-0.025em] text-[var(--ink)] sm:text-[1.75rem]">
          Hola, {{ nombre() }}
        </h1>
        <p class="mt-1 text-[15px] text-[var(--ink-muted)]">
          Reserva turno con aforo real, lleva tus pases QR en el móvil y controla tus bonos de baños.
        </p>
      </header>

      <ui-tabs [items]="tabs()" [activeId]="tabActiva()" (tabChange)="cambiarTab($event)" />

      @if (tabActiva() === 'turnos') {
        <section class="grid gap-5" aria-labelledby="vecino-turnos-titulo">
          <app-quick-filter-strip
            [fecha]="fechaSeleccionada()"
            [franja]="filtroFranja()"
            [fechaBase]="hoyIso"
            (fechaChange)="seleccionarFecha($event)"
            (franjaChange)="filtroFranja.set($event)"
          />

          <div class="flex flex-wrap items-center justify-between gap-3">
            <h2
              id="vecino-turnos-titulo"
              class="text-[1.125rem] font-bold tracking-[-0.015em] text-[var(--ink)]"
            >
              Turnos disponibles · {{ fechaTitulo() }}
            </h2>
          </div>

          @if (cargandoTurnos()) {
            <div class="grid gap-5 sm:grid-cols-2" aria-label="Cargando turnos">
              <ui-skeleton variant="card" />
              <ui-skeleton variant="card" />
            </div>
          } @else if (errorTurnos()) {
            <ui-alert tone="error" title="No se han podido cargar los turnos">
              <div class="grid gap-3">
                <p>{{ errorTurnos() }}</p>
                <div>
                  <button type="button" uiButton variant="secondary" size="sm" (click)="cargarTurnos()">
                    <lucide-icon [img]="refreshIcon" [size]="15" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                    <span>Reintentar</span>
                  </button>
                </div>
              </div>
            </ui-alert>
          } @else if (turnosFiltrados().length === 0) {
            <ui-card padding="lg" radius="xl" data-testid="turnos-estado-vacio">
              <div class="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div class="flex items-start gap-3">
                  <span
                    class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]"
                    aria-hidden="true"
                  >
                    <lucide-icon [img]="calendarIcon" [size]="20" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                  </span>
                  <div>
                    <h3 class="text-[17px] font-bold text-[var(--ink)]">
                      {{
                        turnos().length === 0
                          ? 'No hay turnos publicados para esta fecha'
                          : 'No hay turnos en la franja seleccionada'
                      }}
                    </h3>
                    <p class="mt-0.5 text-[15px] text-[var(--ink-muted)]">
                      Prueba con otro día o revisa todas las franjas disponibles.
                    </p>
                  </div>
                </div>

                <div class="flex flex-wrap items-center gap-2">
                  @if (turnos().length > 0) {
                    <button type="button" uiButton variant="secondary" size="md" (click)="filtroFranja.set('TODAS')">
                      Ver todas las franjas
                    </button>
                  } @else {
                    <button type="button" uiButton variant="secondary" size="md" (click)="verHoy()">
                      Ver hoy
                    </button>
                    <button type="button" uiButton variant="primary" size="md" (click)="verDiaSiguiente()">
                      Día siguiente
                    </button>
                  }
                </div>
              </div>
            </ui-card>
          } @else {
            <div class="grid gap-5 sm:grid-cols-2">
              @for (turno of turnosFiltrados(); track turno.id) {
                <app-turno-card
                  [turno]="turno"
                  [permitirDetalleCerrado]="true"
                  data-testid="tarjeta-turno-vecino"
                  (seleccionar)="abrirDetalleTurno($event)"
                />
              }
            </div>
          }
        </section>
      }

      @if (tabActiva() === 'reservas') {
        <app-vecino-reservas-tab
          (reservasActualizadas)="onReservasActualizadas($event)"
          (explorarTurnos)="cambiarTab('turnos')"
        />
      }

      @if (tabActiva() === 'bonos') {
        <app-vecino-bonos-tab (bonosActualizados)="onBonosActualizados($event)" />
      }
    </div>
  `,
})
export class VecinoHomeComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly turnosService = inject(TurnosService);
  private readonly reservasService = inject(ReservasService);
  private readonly bonosService = inject(BonosService);

  readonly usuario = this.auth.usuario;
  readonly nombre = computed(() => this.usuario()?.nombre ?? 'vecino');

  readonly hoyIso = formatearFechaIso(new Date());
  readonly tabActiva = signal<VecinoTabId>('turnos');
  readonly fechaSeleccionada = signal<string>(this.hoyIso);
  readonly filtroFranja = signal<FiltroFranja>('TODAS');

  readonly turnos = signal<TurnoResponse[]>([]);
  readonly cargandoTurnos = signal(false);
  readonly errorTurnos = signal<string | null>(null);

  readonly reservasActivasBadge = signal<number | undefined>(undefined);
  readonly usosBonosBadge = signal<number | undefined>(undefined);

  private turnosCargadosParaFecha: string | null = null;

  readonly calendarIcon = Calendar;
  readonly refreshIcon = RefreshCw;

  readonly tabs = computed<UiTabItem[]>(() => [
    { id: 'turnos', label: 'Turnos' },
    { id: 'reservas', label: 'Mis reservas', badge: this.reservasActivasBadge() },
    { id: 'bonos', label: 'Mis bonos', badge: this.usosBonosBadge() },
  ]);

  readonly fechaTitulo = computed(() =>
    capitalizarPrimera(FORMATO_FECHA_TITULO.format(parsearFechaLocal(this.fechaSeleccionada()))),
  );

  readonly turnosFiltrados = computed(() => {
    const franja = this.filtroFranja();
    if (franja === 'TODAS') {
      return this.turnos();
    }
    return this.turnos().filter((turno) => turno.franja === franja);
  });

  ngOnInit(): void {
    const tabInicial = normalizarTab(this.route.snapshot.queryParamMap.get('tab'));
    this.tabActiva.set(tabInicial);

    if (tabInicial !== 'reservas') {
      this.cargarResumenReservas();
    }
    if (tabInicial !== 'bonos') {
      this.cargarResumenBonos();
    }

    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const siguienteTab = normalizarTab(params.get('tab'));
      this.tabActiva.set(siguienteTab);
      if (
        siguienteTab === 'turnos' &&
        !this.cargandoTurnos() &&
        this.turnosCargadosParaFecha !== this.fechaSeleccionada()
      ) {
        this.cargarTurnos();
      }
    });
  }

  cambiarTab(id: string): void {
    const tab = normalizarTab(id);
    this.tabActiva.set(tab);
    if (
      tab === 'turnos' &&
      !this.cargandoTurnos() &&
      this.turnosCargadosParaFecha !== this.fechaSeleccionada()
    ) {
      this.cargarTurnos();
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab },
      queryParamsHandling: 'merge',
    });
  }

  seleccionarFecha(fechaIso: string): void {
    if (!fechaIso || fechaIso === this.fechaSeleccionada()) {
      return;
    }
    this.fechaSeleccionada.set(fechaIso);
    this.cargarTurnos();
  }

  verHoy(): void {
    this.seleccionarFecha(this.hoyIso);
  }

  verDiaSiguiente(): void {
    this.seleccionarFecha(sumarDias(this.fechaSeleccionada(), 1));
  }

  cargarTurnos(): void {
    const fecha = this.fechaSeleccionada();
    this.cargandoTurnos.set(true);
    this.errorTurnos.set(null);

    this.turnosService.listarPorFecha(fecha).subscribe({
      next: (lista) => {
        this.turnos.set(lista);
        this.turnosCargadosParaFecha = fecha;
        this.cargandoTurnos.set(false);
      },
      error: (err) => {
        this.errorTurnos.set(extraerMensajeError(err, 'No se pudieron cargar los turnos de esta fecha.'));
        this.cargandoTurnos.set(false);
      },
    });
  }

  abrirDetalleTurno(turno: TurnoResponse): void {
    void this.router.navigate(['/vecino/turnos', turno.id], {
      queryParams: { fecha: turno.fecha },
      state: { turno },
    });
  }

  onReservasActualizadas(lista: ReservaResponse[]): void {
    this.reservasActivasBadge.set(lista.filter((item) => item.estado === 'ACTIVA').length);
  }

  onBonosActualizados(lista: BonoResponse[]): void {
    const totalUsos = lista
      .filter((bono) => bono.estado === 'ACTIVO')
      .reduce((acc, bono) => acc + bono.usosRestantes, 0);
    this.usosBonosBadge.set(totalUsos);
  }

  private cargarResumenReservas(): void {
    this.reservasService.listarPropias().subscribe({
      next: (lista) => this.onReservasActualizadas(lista),
      error: () => {
        // Contador opcional en la pestaña: si falla, se cargará al abrir Mis reservas.
      },
    });
  }

  private cargarResumenBonos(): void {
    this.bonosService.listarPropios().subscribe({
      next: (lista) => this.onBonosActualizados(lista),
      error: () => {
        // Contador opcional en la pestaña: si falla, se cargará al abrir Mis bonos.
      },
    });
  }
}
