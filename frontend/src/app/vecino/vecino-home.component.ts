import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Calendar, LucideAngularModule, QrCode, RefreshCw } from 'lucide-angular';
import { AuthService } from '../auth/auth.service';
import { BonoResponse } from '../bonos/bonos.models';
import { BonosService } from '../bonos/bonos.service';
import { JornadaResponse, formatearFechaIso, sumarDias } from '../jornadas/jornadas.models';
import { JornadasService } from '../jornadas/jornadas.service';
import { ReservaResponse } from '../reservas/reservas.models';
import { ReservasService } from '../reservas/reservas.service';
import { extraerMensajeError } from '../shared/api-error.util';
import { JornadaCardComponent } from '../shared/patterns/jornada-card.component';
import { QrPassCardComponent } from '../shared/patterns/qr-pass-card.component';
import { QuickFilterStripComponent } from '../shared/patterns/quick-filter-strip.component';
import {
  AlertComponent,
  BadgeComponent,
  ButtonDirective,
  CardComponent,
  DialogComponent,
  SkeletonComponent,
  TabsComponent,
  UiTabItem,
} from '../shared/ui';
import { VecinoBonosTabComponent } from './vecino-bonos-tab.component';
import { VecinoReservasTabComponent } from './vecino-reservas-tab.component';

export type VecinoTabId = 'jornadas' | 'reservas' | 'bonos';

const FORMATO_DIA_MES = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
});

function parsearFechaLocal(fechaIso: string): Date {
  const [anio, mes, dia] = fechaIso.split('-').map(Number);
  return new Date(anio, mes - 1, dia);
}

function normalizarTab(valor: string | null): VecinoTabId {
  if (valor === 'reservas' || valor === 'bonos' || valor === 'jornadas') {
    return valor;
  }
  return 'jornadas';
}

@Component({
  selector: 'app-vecino-home',
  standalone: true,
  imports: [
    AlertComponent,
    BadgeComponent,
    ButtonDirective,
    CardComponent,
    DialogComponent,
    SkeletonComponent,
    TabsComponent,
    QuickFilterStripComponent,
    JornadaCardComponent,
    QrPassCardComponent,
    VecinoReservasTabComponent,
    VecinoBonosTabComponent,
    LucideAngularModule,
  ],
  template: `
    <div class="grid gap-6">
      <div class="relative left-1/2 -ml-[50vw] w-screen border-b border-[var(--border)] bg-[var(--surface)]">
        <header class="mx-auto flex w-full max-w-[1200px] flex-col gap-3 px-4 pt-5 pb-4 sm:px-6 sm:pt-6 md:pb-0 lg:px-8">
          <h1 class="font-display text-[24px] font-extrabold leading-tight tracking-[-0.025em] text-[var(--ink)] sm:text-[28px]">
            Hola, {{ nombre() }}
          </h1>

          <ui-tabs
            class="hidden md:block"
            [items]="tabs()"
            [activeId]="tabActiva()"
            [borderless]="true"
            (tabChange)="cambiarTab($event)"
          />
        </header>
      </div>

      @if (tabActiva() === 'jornadas') {
        <section class="grid gap-5" aria-labelledby="vecino-jornadas-titulo">
          @if (proximaReservaActiva(); as proxima) {
            @if (esPaseDeHoy()) {
              <div
                class="rounded-lg bg-[var(--cobalt)] px-5 py-5 text-white sm:px-6"
                data-testid="acceso-rapido-qr"
              >
                <div class="flex flex-wrap items-center justify-between gap-4">
                  <div class="flex min-w-0 items-center gap-4">
                    <span
                      class="inline-flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-md border border-white/20 bg-white/12 text-[var(--buoy)]"
                      aria-hidden="true"
                    >
                      <lucide-icon [img]="qrIcon" [size]="26" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                    </span>
                    <div class="grid min-w-0 gap-1">
                      <div class="flex flex-wrap items-center gap-2">
                        <ui-badge tone="buoy" data-testid="pase-de-hoy-badge">
                          Tu pase de hoy{{ proxima.horaInicio && proxima.horaFin ? ' · ' + proxima.horaInicio.slice(0, 5) + '–' + proxima.horaFin.slice(0, 5) : '' }}
                        </ui-badge>
                        <span class="font-mono text-[12px] font-medium text-white/72">
                          #RES-{{ proxima.id }}
                        </span>
                      </div>
                      <p class="font-display truncate text-[18px] font-bold leading-6 text-white sm:text-[20px]">
                        Reserva confirmada · {{ proxima.plazas }} {{ proxima.plazas === 1 ? 'plaza' : 'plazas' }}
                        @if (proxima.modalidadPago === 'BONO' && proxima.bonoId !== null) {
                          <span> (Bono #{{ proxima.bonoId }})</span>
                        }
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    uiButton
                    variant="inverted"
                    size="md"
                    class="shrink-0 !px-5"
                    data-testid="btn-acceso-rapido-qr"
                    (click)="abrirQrRapido(proxima)"
                  >
                    <lucide-icon [img]="qrIcon" [size]="16" [strokeWidth]="2.2" [absoluteStrokeWidth]="true" />
                    <span>Enseñar QR</span>
                  </button>
                </div>
              </div>
            } @else {
              <div
                class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-5 py-4"
                data-testid="acceso-rapido-qr"
              >
                <div class="flex min-w-0 items-center gap-3.5">
                  <span
                    class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-[var(--surface-subtle)] text-[var(--cobalt)]"
                    aria-hidden="true"
                  >
                    <lucide-icon [img]="qrIcon" [size]="20" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                  </span>
                  <div class="min-w-0">
                    <p class="text-[12px] font-semibold text-[var(--cobalt)]">Tu próxima entrada</p>
                    <p class="font-display truncate text-[16px] font-bold text-[var(--ink)]">
                      {{ proxima.fecha ?? 'Entrada activa' }} · {{ proxima.plazas }} {{ proxima.plazas === 1 ? 'plaza' : 'plazas' }}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  uiButton
                  variant="primary"
                  size="md"
                  class="shrink-0"
                  data-testid="btn-acceso-rapido-qr"
                  (click)="abrirQrRapido(proxima)"
                >
                  Enseñar QR
                </button>
              </div>
            }
          }

          <app-quick-filter-strip
            [fechaBase]="fechaBase()"
            [soloConPlazas]="soloConPlazas()"
            (fechaBaseChange)="seleccionarFechaBase($event)"
            (soloConPlazasChange)="soloConPlazas.set($event)"
          />

          <div class="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <h2
              id="vecino-jornadas-titulo"
              class="font-display text-[20px] font-extrabold leading-tight tracking-[-0.02em] tabular-nums text-[var(--ink)] sm:text-[22px]"
            >
              Días disponibles · {{ rangoTitulo() }}
            </h2>

            @if (!cargandoJornadas() && !errorJornadas() && jornadas().length > 0) {
              <p class="tabular-nums text-[13px] font-semibold text-[var(--ink-muted)]">
                {{ jornadasFiltradas().length }} {{ jornadasFiltradas().length === 1 ? 'jornada' : 'jornadas' }} ·
                {{ totalConPlazas() }} con plazas
              </p>
            }
          </div>

          @if (cargandoJornadas()) {
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5" aria-label="Cargando jornadas">
              <ui-skeleton variant="card" />
              <ui-skeleton variant="card" />
              <ui-skeleton variant="card" />
            </div>
          } @else if (errorJornadas()) {
            <ui-alert tone="error" title="No se han podido cargar las jornadas">
              <div class="grid gap-3">
                <p>{{ errorJornadas() }}</p>
                <div>
                  <button type="button" uiButton variant="secondary" size="sm" (click)="cargarJornadas()">
                    <lucide-icon [img]="refreshIcon" [size]="15" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                    <span>Reintentar</span>
                  </button>
                </div>
              </div>
            </ui-alert>
          } @else if (jornadasFiltradas().length === 0) {
            <ui-card padding="lg" radius="lg" data-testid="jornadas-estado-vacio">
              <div class="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div class="flex items-start gap-3">
                  <span
                    class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-[var(--surface-subtle)] text-[var(--cobalt)]"
                    aria-hidden="true"
                  >
                    <lucide-icon [img]="calendarIcon" [size]="20" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                  </span>
                  <div>
                    <h3 class="font-display text-[17px] font-bold text-[var(--ink)]">
                      {{
                        jornadas().length === 0
                          ? 'No hay jornadas publicadas para esta semana'
                          : 'Ninguna jornada tiene plazas libres esta semana'
                      }}
                    </h3>
                    <p class="mt-0.5 text-[14px] text-[var(--ink-muted)]">
                      {{
                        jornadas().length === 0
                          ? 'Prueba con otra semana para consultar las próximas jornadas disponibles.'
                          : 'Limpia el filtro de disponibilidad para ver todas las jornadas publicadas.'
                      }}
                    </p>
                  </div>
                </div>

                <div class="flex flex-wrap items-center gap-2">
                  @if (jornadas().length > 0) {
                    <button type="button" uiButton variant="secondary" size="md" (click)="soloConPlazas.set(false)">
                      Limpiar filtros
                    </button>
                  } @else {
                    <button type="button" uiButton variant="secondary" size="md" (click)="verEstaSemana()">
                      Ver esta semana
                    </button>
                    <button type="button" uiButton variant="primary" size="md" (click)="verProximaSemana()">
                      Próxima semana
                    </button>
                  }
                </div>
              </div>
            </ui-card>
          } @else {
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
              @for (jornada of jornadasFiltradas(); track jornada.id) {
                <app-jornada-card
                  [jornada]="jornada"
                  [permitirDetalleCerrado]="true"
                  data-testid="tarjeta-jornada-vecino"
                  (seleccionar)="abrirDetalleJornada($event)"
                />
              }
            </div>
          }
        </section>
      }

      @if (tabActiva() === 'reservas') {
        <app-vecino-reservas-tab
          (reservasActualizadas)="onReservasActualizadas($event)"
          (explorarJornadas)="cambiarTab('jornadas')"
        />
      }

      @if (tabActiva() === 'bonos') {
        <app-vecino-bonos-tab (bonosActualizados)="onBonosActualizados($event)" />
      }
    </div>

    <ui-dialog
      [open]="reservaQrRapido() !== null"
      title="Tu entrada QR"
      description="Enseña este código en la entrada de la piscina."
      (closed)="cerrarQrRapido()"
    >
      @if (reservaQrRapido(); as activa) {
        <app-qr-pass-card [reserva]="activa" />
      }
    </ui-dialog>
  `,
})
export class VecinoHomeComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly jornadasService = inject(JornadasService);
  private readonly reservasService = inject(ReservasService);
  private readonly bonosService = inject(BonosService);

  readonly usuario = this.auth.usuario;
  readonly nombre = computed(() => this.usuario()?.nombre ?? 'vecino');

  readonly hoyIso = formatearFechaIso(new Date());
  readonly tabActiva = signal<VecinoTabId>('jornadas');
  readonly fechaBase = signal<string>(this.hoyIso);
  readonly soloConPlazas = signal<boolean>(false);

  readonly jornadas = signal<JornadaResponse[]>([]);
  readonly cargandoJornadas = signal(false);
  readonly errorJornadas = signal<string | null>(null);

  readonly reservasActivasBadge = signal<number | undefined>(undefined);
  readonly usosBonosBadge = signal<number | undefined>(undefined);
  readonly proximaReservaActiva = signal<ReservaResponse | null>(null);
  readonly reservaQrRapido = signal<ReservaResponse | null>(null);

  private jornadasCargadasParaBase: string | null = null;

  readonly calendarIcon = Calendar;
  readonly qrIcon = QrCode;
  readonly refreshIcon = RefreshCw;
  readonly hoy = formatearFechaIso(new Date());

  readonly esPaseDeHoy = computed(() => this.proximaReservaActiva()?.fecha === this.hoy);

  readonly tabs = computed<UiTabItem[]>(() => [
    { id: 'jornadas', label: 'Días disponibles' },
    { id: 'reservas', label: 'Mis entradas', badge: this.reservasActivasBadge() },
    { id: 'bonos', label: 'Mis bonos', badge: this.usosBonosBadge() },
  ]);

  readonly rangoTitulo = computed(() => {
    const desde = parsearFechaLocal(this.fechaBase());
    const hasta = parsearFechaLocal(sumarDias(this.fechaBase(), 6));
    return `${FORMATO_DIA_MES.format(desde)} – ${FORMATO_DIA_MES.format(hasta)}`;
  });

  readonly jornadasFiltradas = computed(() => {
    const filtrarPlazas = this.soloConPlazas();
    if (!filtrarPlazas) {
      return this.jornadas();
    }
    return this.jornadas().filter(
      (jornada) => jornada.estado === 'ABIERTO' && jornada.plazasLibres > 0,
    );
  });

  readonly totalConPlazas = computed(
    () =>
      this.jornadas().filter((jornada) => jornada.estado === 'ABIERTO' && jornada.plazasLibres > 0)
        .length,
  );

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
        siguienteTab === 'jornadas' &&
        !this.cargandoJornadas() &&
        this.jornadasCargadasParaBase !== this.fechaBase()
      ) {
        this.cargarJornadas();
      }
    });
  }

  cambiarTab(id: string): void {
    const tab = normalizarTab(id);
    this.tabActiva.set(tab);
    if (
      tab === 'jornadas' &&
      !this.cargandoJornadas() &&
      this.jornadasCargadasParaBase !== this.fechaBase()
    ) {
      this.cargarJornadas();
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab },
      queryParamsHandling: 'merge',
    });
  }

  seleccionarFechaBase(fechaIso: string): void {
    if (!fechaIso || fechaIso === this.fechaBase()) {
      return;
    }
    this.fechaBase.set(fechaIso);
    this.cargarJornadas();
  }

  verEstaSemana(): void {
    this.seleccionarFechaBase(this.hoyIso);
  }

  verProximaSemana(): void {
    this.seleccionarFechaBase(sumarDias(this.fechaBase(), 7));
  }

  cargarJornadas(): void {
    const desde = this.fechaBase();
    const hasta = sumarDias(desde, 6);
    this.cargandoJornadas.set(true);
    this.errorJornadas.set(null);

    this.jornadasService.listarPorRango(desde, hasta).subscribe({
      next: (lista) => {
        this.jornadas.set(lista);
        this.jornadasCargadasParaBase = desde;
        this.cargandoJornadas.set(false);
      },
      error: (err) => {
        this.errorJornadas.set(extraerMensajeError(err, 'No se pudieron cargar las jornadas de esta semana.'));
        this.cargandoJornadas.set(false);
      },
    });
  }

  abrirDetalleJornada(jornada: JornadaResponse): void {
    void this.router.navigate(['/vecino/jornadas', jornada.id], {
      queryParams: { fecha: jornada.fecha },
      state: { jornada },
    });
  }

  onReservasActualizadas(lista: ReservaResponse[]): void {
    const activas = lista.filter((item) => item.estado === 'ACTIVA');
    this.reservasActivasBadge.set(activas.length);
    this.proximaReservaActiva.set(activas[0] ?? null);
  }

  abrirQrRapido(reserva: ReservaResponse): void {
    this.reservaQrRapido.set(reserva);
  }

  cerrarQrRapido(): void {
    this.reservaQrRapido.set(null);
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
