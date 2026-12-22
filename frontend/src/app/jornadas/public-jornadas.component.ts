import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ArrowRight, Calendar, Clock, LoaderCircle, LucideAngularModule, RefreshCw } from 'lucide-angular';
import { Subscription } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { PreciosResponse, formatearEuros } from '../bonos/bonos.models';
import { BonosService } from '../bonos/bonos.service';
import { extraerMensajeError } from '../shared/api-error.util';
import { JornadaCardComponent } from '../shared/patterns/jornada-card.component';
import { QuickFilterStripComponent } from '../shared/patterns/quick-filter-strip.component';
import {
  AlertComponent,
  BadgeComponent,
  ButtonDirective,
  CardComponent,
  SkeletonComponent,
} from '../shared/ui';
import { JornadaResponse, formatearFechaIso, sumarDias } from './jornadas.models';
import { JornadasService } from './jornadas.service';

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const FORMATO_FECHA_HERO = new Intl.DateTimeFormat('es-ES', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

function parsearFechaLocal(fechaIso: string): Date {
  const [anio, mes, dia] = fechaIso.split('-').map(Number);
  return new Date(anio, mes - 1, dia);
}

function capitalizarPrimera(texto: string): string {
  return texto.length > 0 ? texto.charAt(0).toUpperCase() + texto.slice(1) : texto;
}

function formatearDiaMes(fechaIso: string): string {
  const [anio, mes, dia] = fechaIso.split('-').map(Number);
  if (!anio || !mes || !dia) {
    return fechaIso;
  }
  return `${dia} de ${MESES[mes - 1]}`;
}

@Component({
  selector: 'app-public-jornadas',
  standalone: true,
  imports: [
    LucideAngularModule,
    QuickFilterStripComponent,
    JornadaCardComponent,
    AlertComponent,
    BadgeComponent,
    ButtonDirective,
    CardComponent,
    SkeletonComponent,
  ],
  template: `
    <section aria-labelledby="jornadas-publicas-titulo" class="grid gap-6 pt-5 sm:pt-7">
      @if (!cargando() && !error() && jornadaHoy(); as hoyItem) {
        <div
          class="overflow-hidden rounded-lg bg-[var(--cobalt)] text-white"
          data-testid="resumen-jornada-hoy"
        >
          <div class="relative h-32 w-full overflow-hidden bg-[var(--cobalt-dark)] lg:hidden">
            @if (!fotoHeroOculta()) {
              <img
                src="/images/pool-turno-tarde.jpg"
                alt="Piscina municipal con calles de nado"
                class="block h-full w-full object-cover object-[center_56%]"
                (error)="fotoHeroOculta.set(true)"
              />
            }
          </div>
          <div class="h-[3px] w-full bg-[var(--buoy)] lg:hidden" aria-hidden="true"></div>

          <div class="flex flex-col gap-5 p-4 sm:p-6 lg:flex-row lg:items-stretch lg:gap-8 lg:px-8 lg:py-7">
            <div class="flex flex-1 flex-col justify-between gap-4 lg:gap-5">
              <div class="flex flex-wrap items-center justify-between gap-3 lg:justify-start">
                <ui-badge
                  [tone]="hoyItem.estado === 'ABIERTO' && hoyItem.plazasLibres > 0 ? 'buoy' : hoyItem.estado === 'CERRADO' ? 'neutral' : 'closed'"
                  [dot]="true"
                >
                  {{ etiquetaEstadoHoy(hoyItem) }} · {{ fechaHoyLarga(hoyItem.fecha) }}
                </ui-badge>

                <span class="inline-flex items-center gap-1.5 text-[13px] font-medium tabular-nums text-white/88">
                  <lucide-icon [img]="iconoClock" [size]="15" [strokeWidth]="2" [absoluteStrokeWidth]="true" aria-hidden="true" />
                  <span>{{ hoyItem.horaInicio.slice(0, 5) }}–{{ hoyItem.horaFin.slice(0, 5) }}</span>
                </span>
              </div>

              <div class="grid gap-3.5">
                <h2 class="hidden font-display text-[34px] font-extrabold leading-[1.1] tracking-[-0.03em] text-white lg:block">
                  {{
                    hoyItem.estado === 'ABIERTO' && hoyItem.plazasLibres > 0
                      ? 'Piscina municipal abierta hoy'
                      : hoyItem.estado === 'CERRADO'
                        ? 'Piscina municipal cerrada hoy'
                        : 'Aforo completo hoy'
                  }}
                </h2>

                <div class="flex items-end justify-between gap-6 lg:justify-start lg:gap-7">
                  <div class="grid gap-0.5">
                    <div class="flex items-baseline gap-2">
                      <span class="font-display text-[28px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-white lg:text-[38px]">
                        {{ hoyItem.plazasLibres }}
                      </span>
                      <span class="text-[14px] font-medium text-white/86 lg:text-[15px]">
                        {{ hoyItem.plazasLibres === 1 ? 'plaza libre' : 'plazas libres' }}
                      </span>
                    </div>
                    <span class="text-[12px] tabular-nums text-white/72 lg:text-[13px]">
                      {{ hoyItem.plazasOcupadas }} / {{ hoyItem.aforoMaximo }} ocupadas
                    </span>
                  </div>

                  <div class="grid gap-0.5 border-l border-white/20 pl-5 text-right lg:pl-6 lg:text-left">
                    <span class="font-display text-[22px] font-bold leading-7 tabular-nums text-[var(--buoy)] lg:text-[28px]">
                      {{ formatearEuros(hoyItem.precioEntradaCentimos) }}
                    </span>
                    <span class="text-[11px] text-white/78 lg:text-[13px]">por plaza hoy</span>
                  </div>
                </div>

                <div
                  class="h-2 w-full max-w-[460px] overflow-hidden rounded-sm bg-white/20"
                  role="progressbar"
                  aria-valuemin="0"
                  [attr.aria-valuenow]="porcentajeOcupadoHoy(hoyItem)"
                  aria-valuemax="100"
                  aria-label="Ocupación de la jornada de hoy"
                >
                  <div
                    class="h-full rounded-sm transition-[width] duration-200"
                    [class.bg-[var(--buoy)]]="porcentajeOcupadoHoy(hoyItem) < 100"
                    [class.bg-[#F87171]]="porcentajeOcupadoHoy(hoyItem) >= 100"
                    [style.width.%]="porcentajeOcupadoHoy(hoyItem)"
                  ></div>
                </div>
              </div>

              @if (hoyItem.estado === 'ABIERTO' && hoyItem.plazasLibres > 0) {
                <div class="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    uiButton
                    variant="inverted"
                    size="md"
                    class="w-full lg:w-auto lg:!px-5.5"
                    data-testid="btn-reservar-hoy"
                    (click)="seleccionarJornada(hoyItem)"
                  >
                    <span>Reservar hoy</span>
                    <lucide-icon [img]="iconoArrowRight" [size]="16" [strokeWidth]="2.2" [absoluteStrokeWidth]="true" aria-hidden="true" />
                  </button>
                  <span class="hidden text-[13px] text-white/78 lg:inline">
                    Acceso en puerta con código QR · Cancelación ≥ 2 h
                  </span>
                </div>
              }
            </div>

            <div class="hidden h-64 w-[420px] shrink-0 overflow-hidden rounded-md border border-white/20 bg-[var(--cobalt-dark)] lg:block">
              @if (!fotoHeroOculta()) {
                <img
                  src="/images/pool-turno-tarde.jpg"
                  alt="Piscina municipal con calles de nado"
                  class="block h-full w-full object-cover object-[center_56%]"
                  (error)="fotoHeroOculta.set(true)"
                />
              }
            </div>
          </div>

          @if (precios(); as p) {
            <div
              class="flex flex-wrap items-center justify-between gap-3 border-t border-white/12 bg-[var(--cobalt-dark)] px-4 py-2.5 text-[12px] lg:px-8 lg:py-3 lg:text-[13px]"
              data-testid="hero-franja-precios"
            >
              <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-white/86 lg:gap-x-5">
                <span>
                  Entrada L–V <strong class="tabular-nums text-[var(--buoy)]">{{ formatearEuros(p.entradaEntreSemanaCentimos) }}</strong>
                </span>
                <span class="hidden h-3.5 w-px bg-white/22 lg:inline-block" aria-hidden="true"></span>
                <span>
                  Fin de semana <strong class="tabular-nums text-[var(--buoy)]">{{ formatearEuros(p.entradaFinSemanaCentimos) }}</strong>
                </span>
                <span class="hidden h-3.5 w-px bg-white/22 lg:inline-block" aria-hidden="true"></span>
                <span>
                  Bono 10 baños <strong class="tabular-nums text-white">{{ formatearEuros(p.bonoDiezCentimos) }}</strong>
                </span>
                <span class="hidden h-3.5 w-px bg-white/22 lg:inline-block" aria-hidden="true"></span>
                <span>
                  Bono 20 baños <strong class="tabular-nums text-white">{{ formatearEuros(p.bonoVeinteCentimos) }}</strong>
                </span>
              </div>

              <span class="hidden text-[12px] font-medium text-white/72 lg:inline">
                Máx. 4 plazas por reserva
              </span>
            </div>
          }
        </div>
      }

      <div class="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            id="jornadas-publicas-titulo"
            class="font-display text-[22px] font-extrabold leading-tight tracking-[-0.025em] text-[var(--ink)] sm:text-[24px]"
          >
            Días disponibles
          </h1>
          <p class="mt-0.5 text-[14px] tabular-nums text-[var(--ink-muted)]">
            {{ rangoFormateado() }} · Jornada única diaria
          </p>
        </div>

        @if (!cargando() && !error() && jornadas().length > 0) {
          <p class="tabular-nums text-[13px] font-semibold text-[var(--ink-muted)]">
            {{ jornadasFiltradas().length }}
            {{ jornadasFiltradas().length === 1 ? 'jornada publicada' : 'jornadas publicadas' }} ·
            {{ totalConPlazas() }} con plazas
          </p>
        }
      </div>

      <app-quick-filter-strip
        class="block"
        [fechaBase]="fechaBase()"
        [soloConPlazas]="soloConPlazas()"
        (fechaBaseChange)="alCambiarFechaBase($event)"
        (soloConPlazasChange)="soloConPlazas.set($event)"
      />

      @if (cargando()) {
        <div class="flex items-center gap-2 text-[14px] text-[var(--ink-muted)]" role="status" aria-live="polite">
          <lucide-icon
            [img]="iconoCargando"
            [size]="18"
            [strokeWidth]="2"
            [absoluteStrokeWidth]="true"
            class="animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
          <span>Cargando jornadas…</span>
        </div>
        <div
          class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5"
          aria-busy="true"
          aria-label="Cargando jornadas disponibles"
        >
          <ui-skeleton variant="card" />
          <ui-skeleton variant="card" />
          <ui-skeleton variant="card" />
        </div>
      } @else if (error()) {
        <div class="grid gap-4">
          <ui-alert tone="error" title="No hemos podido cargar las jornadas">
            {{ error() }}
          </ui-alert>
          <div>
            <button
              type="button"
              uiButton
              variant="secondary"
              size="md"
              (click)="reintentar()"
            >
              <lucide-icon
                [img]="iconoRefresh"
                [size]="16"
                [strokeWidth]="2"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
              />
              <span>Reintentar</span>
            </button>
          </div>
        </div>
      } @else if (jornadas().length === 0) {
        <ui-card padding="lg" radius="lg" data-empty-jornadas>
          <div class="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div class="flex items-start gap-3.5">
              <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-[var(--surface-subtle)] text-[var(--cobalt)]">
                <lucide-icon
                  [img]="iconoCalendar"
                  [size]="20"
                  [strokeWidth]="2"
                  [absoluteStrokeWidth]="true"
                  aria-hidden="true"
                />
              </span>
              <div>
                <h2 class="font-display text-[17px] font-bold text-[var(--ink)]">
                  No hay jornadas publicadas para esta semana
                </h2>
                <p class="mt-1 max-w-[54ch] text-[14px] text-[var(--ink-muted)]">
                  Prueba a consultar la semana actual o avanza a la próxima semana para ver la disponibilidad abierta.
                </p>
              </div>
            </div>

            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                uiButton
                variant="secondary"
                size="md"
                data-action-hoy
                (click)="verEstaSemana()"
              >
                Ver esta semana
              </button>
              <button
                type="button"
                uiButton
                variant="primary"
                size="md"
                data-action-siguiente
                (click)="verProximaSemana()"
              >
                Próxima semana
              </button>
            </div>
          </div>
        </ui-card>
      } @else if (jornadasFiltradas().length === 0) {
        <ui-card padding="lg" radius="lg" data-empty-filtros>
          <div class="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 class="font-display text-[17px] font-bold text-[var(--ink)]">
                Ninguna jornada coincide con los filtros seleccionados
              </h2>
              <p class="mt-1 text-[14px] text-[var(--ink-muted)]">
                Hay {{ jornadas().length }} {{ jornadas().length === 1 ? 'jornada publicada' : 'jornadas publicadas' }} esta semana. Limpia el filtro para verlas todas.
              </p>
            </div>
            <button
              type="button"
              uiButton
              variant="secondary"
              size="md"
              (click)="limpiarFiltros()"
            >
              Limpiar filtros
            </button>
          </div>
        </ui-card>
      } @else {
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          @for (jornada of jornadasFiltradas(); track jornada.id) {
            <app-jornada-card [jornada]="jornada" (seleccionar)="seleccionarJornada($event)" />
          }
        </div>
      }
    </section>
  `,
})
export class PublicJornadasComponent implements OnInit {
  private readonly jornadasService = inject(JornadasService);
  private readonly bonosService = inject(BonosService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly iconoCalendar = Calendar;
  readonly iconoClock = Clock;
  readonly iconoArrowRight = ArrowRight;
  readonly iconoRefresh = RefreshCw;
  readonly iconoCargando = LoaderCircle;

  readonly hoy = formatearFechaIso(new Date());
  readonly fechaBase = signal<string>(this.leerFechaInicial());
  readonly soloConPlazas = signal<boolean>(false);

  readonly jornadas = signal<JornadaResponse[]>([]);
  readonly precios = signal<PreciosResponse | null>(null);
  readonly cargando = signal<boolean>(true);
  readonly error = signal<string | null>(null);
  readonly fotoHeroOculta = signal(false);

  protected readonly formatearEuros = formatearEuros;

  readonly jornadaHoy = computed(() => {
    return this.jornadas().find((j) => j.fecha === this.hoy) ?? null;
  });

  readonly jornadasFiltradas = computed(() => {
    const filtrarPlazas = this.soloConPlazas();

    return this.jornadas().filter((jornada) => {
      if (filtrarPlazas && (jornada.estado !== 'ABIERTO' || jornada.plazasLibres <= 0)) {
        return false;
      }
      return true;
    });
  });

  readonly totalConPlazas = computed(
    () =>
      this.jornadas().filter((j) => j.estado === 'ABIERTO' && j.plazasLibres > 0).length,
  );

  readonly rangoFormateado = computed(() => {
    const desde = this.fechaBase();
    const hasta = sumarDias(desde, 6);
    return `Del ${formatearDiaMes(desde)} al ${formatearDiaMes(hasta)}`;
  });

  private suscripcionActual?: Subscription;

  constructor() {
    this.destroyRef.onDestroy(() => this.suscripcionActual?.unsubscribe());
  }

  ngOnInit(): void {
    this.cargarJornadas(this.fechaBase());
    this.bonosService.listarPrecios().subscribe({
      next: (p) => this.precios.set(p),
      error: () => undefined,
    });
  }

  etiquetaEstadoHoy(item: JornadaResponse): string {
    if (item.estado === 'CERRADO') return 'Hoy cerrada';
    if (item.plazasLibres <= 0) return 'Hoy completa';
    return 'Hoy abierta';
  }

  fechaHoyLarga(fechaIso: string): string {
    const fecha = parsearFechaLocal(fechaIso);
    if (Number.isNaN(fecha.getTime())) {
      return fechaIso;
    }
    return capitalizarPrimera(FORMATO_FECHA_HERO.format(fecha));
  }

  porcentajeOcupadoHoy(item: JornadaResponse): number {
    if (item.aforoMaximo <= 0) return 0;
    return Math.min(100, Math.max(0, Math.round((item.plazasOcupadas / item.aforoMaximo) * 100)));
  }

  alCambiarFechaBase(nuevaFecha: string): void {
    this.fechaBase.set(nuevaFecha);
    this.cargarJornadas(nuevaFecha);
  }

  reintentar(): void {
    this.cargarJornadas(this.fechaBase());
  }

  verEstaSemana(): void {
    this.alCambiarFechaBase(this.hoy);
  }

  verProximaSemana(): void {
    this.alCambiarFechaBase(sumarDias(this.fechaBase(), 7));
  }

  limpiarFiltros(): void {
    this.soloConPlazas.set(false);
  }

  seleccionarJornada(jornada: JornadaResponse): void {
    const usuario = this.auth.usuario();
    if (this.auth.estaAutenticado() && usuario?.rol === 'VECINO') {
      void this.router.navigate(['/vecino/jornadas', jornada.id], {
        queryParams: { fecha: jornada.fecha },
        state: { jornada },
      });
      return;
    }

    if (this.auth.estaAutenticado() && usuario?.rol === 'TAQUILLERO') {
      void this.router.navigate(['/taquillero'], {
        queryParams: { tab: 'taquilla', fecha: jornada.fecha },
      });
      return;
    }

    void this.router.navigate(['/login'], {
      queryParams: { returnUrl: `/vecino/jornadas/${jornada.id}?fecha=${jornada.fecha}` },
    });
  }

  private leerFechaInicial(): string {
    const fechaParam = this.route.snapshot.queryParamMap.get('fecha');
    if (fechaParam && /^\d{4}-\d{2}-\d{2}$/.test(fechaParam)) {
      return fechaParam;
    }
    return this.hoy;
  }

  private cargarJornadas(fechaDesde: string): void {
    this.suscripcionActual?.unsubscribe();
    this.cargando.set(true);
    this.error.set(null);

    const fechaHasta = sumarDias(fechaDesde, 6);
    this.suscripcionActual = this.jornadasService.listarPorRango(fechaDesde, fechaHasta).subscribe({
      next: (lista) => {
        this.jornadas.set(lista);
        this.cargando.set(false);
      },
      error: (err: unknown) => {
        this.jornadas.set([]);
        this.cargando.set(false);
        this.error.set(
          extraerMensajeError(err, 'No hemos podido consultar las jornadas de esta semana.'),
        );
      },
    });
  }
}
