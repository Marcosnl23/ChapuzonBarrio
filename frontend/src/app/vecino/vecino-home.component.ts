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
    <div class="grid gap-5 sm:gap-6">
      <header class="flex flex-col gap-1">
        <h1 class="text-[1.375rem] font-bold leading-tight tracking-[-0.025em] text-[var(--ink)] sm:text-[1.75rem]">
          Hola, {{ nombre() }}
        </h1>
      </header>

      <ui-tabs
        class="hidden md:block"
        [items]="tabs()"
        [activeId]="tabActiva()"
        (tabChange)="cambiarTab($event)"
      />

      @if (tabActiva() === 'jornadas') {
        <section class="grid gap-4 sm:gap-5" aria-labelledby="vecino-jornadas-titulo">
          @if (proximaReservaActiva(); as proxima) {
            @if (esPaseDeHoy()) {
              <div
                class="rounded-[20px] border border-[#0D6B84]/40 bg-[#0B5D73] p-4 text-white shadow-[0_10px_24px_-12px_rgba(7,62,78,0.4)] sm:p-5"
                data-testid="acceso-rapido-qr"
              >
                <div class="flex flex-wrap items-center justify-between gap-4">
                  <div class="flex min-w-0 items-center gap-3.5">
                    <span
                      class="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-white/15 text-white"
                      aria-hidden="true"
                    >
                      <lucide-icon [img]="qrIcon" [size]="24" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                    </span>
                    <div class="min-w-0 grid gap-0.5">
                      <div class="flex flex-wrap items-center gap-2">
                        <span
                          class="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.05em] text-emerald-200"
                          data-testid="pase-de-hoy-badge"
                        >
                          <span class="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true"></span>
                          <span>Tu pase de hoy</span>
                        </span>
                        @if (proxima.horaInicio && proxima.horaFin) {
                          <span class="text-[12px] font-medium text-white/80 tabular-nums">
                            {{ proxima.horaInicio.slice(0, 5) }}–{{ proxima.horaFin.slice(0, 5) }}
                          </span>
                        }
                      </div>
                      <p class="truncate text-[16px] font-extrabold tracking-[-0.015em] text-white sm:text-[17px]">
                        Lista para entrar · {{ proxima.plazas }} {{ proxima.plazas === 1 ? 'plaza' : 'plazas' }}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    class="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[12px] bg-white px-4 py-2.5 text-[14px] font-bold text-[#0B5D73] shadow-sm transition hover:bg-white/90"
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
                class="flex items-center justify-between gap-3 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 shadow-[var(--shadow-card)]"
                data-testid="acceso-rapido-qr"
              >
                <div class="flex min-w-0 items-center gap-3">
                  <span
                    class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--primary-soft)] text-[var(--primary)]"
                    aria-hidden="true"
                  >
                    <lucide-icon [img]="qrIcon" [size]="20" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                  </span>
                  <div class="min-w-0">
                    <p class="text-[12px] font-semibold text-[var(--primary)]">Tu próxima entrada</p>
                    <p class="truncate text-[15px] font-bold text-[var(--ink)]">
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

          <div
            class="relative overflow-hidden rounded-[20px] bg-gradient-to-r from-[#0B5D73] to-[#1D8AA4] img-outline"
            data-testid="banner-piscina-vecino"
          >
            <img
              src="/images/pool-turno-manana.jpg"
              alt="Piscina municipal iluminada al sol"
              class="h-32 w-full object-cover object-center sm:h-40"
            />
            <div
              class="absolute inset-0 bg-gradient-to-r from-[#063442]/85 via-[#063442]/55 to-transparent"
              aria-hidden="true"
            ></div>
            <div class="absolute inset-0 flex flex-col justify-end p-5 sm:p-6">
              <p class="text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-white/80">
                Piscina municipal
              </p>
              <h2
                id="vecino-jornadas-titulo"
                class="mt-1 text-[1.25rem] font-bold tracking-[-0.015em] tabular-nums text-white sm:text-[1.5rem]"
              >
                Días disponibles · {{ rangoTitulo() }}
              </h2>
            </div>
          </div>

          @if (cargandoJornadas()) {
            <div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Cargando jornadas">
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
            <ui-card padding="lg" radius="xl" data-testid="jornadas-estado-vacio">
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
                        jornadas().length === 0
                          ? 'No hay jornadas publicadas para esta semana'
                          : 'Ninguna jornada tiene plazas libres esta semana'
                      }}
                    </h3>
                    <p class="mt-0.5 text-[15px] text-[var(--ink-muted)]">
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
            <div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
