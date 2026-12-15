import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Calendar, LoaderCircle, LucideAngularModule, RefreshCw, Waves } from 'lucide-angular';
import { Subscription } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { extraerMensajeError } from '../shared/api-error.util';
import { JornadaCardComponent } from '../shared/patterns/jornada-card.component';
import { QuickFilterStripComponent } from '../shared/patterns/quick-filter-strip.component';
import { AlertComponent, BadgeComponent, ButtonDirective, CardComponent, SkeletonComponent } from '../shared/ui';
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
    <section aria-labelledby="jornadas-publicas-titulo">
      <div class="mb-5 flex flex-col gap-2 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p class="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--primary)]">
            <lucide-icon
              [img]="iconoWaves"
              [size]="16"
              [strokeWidth]="2"
              [absoluteStrokeWidth]="true"
              aria-hidden="true"
            />
            <span>Piscina municipal · Aforo en tiempo real</span>
          </p>
          <h1
            id="jornadas-publicas-titulo"
            class="mt-1 text-[1.5rem] font-bold leading-[1.2] tracking-[-0.025em] text-[var(--ink)] sm:text-[1.75rem]"
          >
            Días disponibles
          </h1>
          <p class="mt-1 text-[0.9375rem] tabular-nums text-[var(--ink-muted)]">
            {{ rangoFormateado() }}
          </p>
        </div>

        @if (!cargando() && !error() && jornadas().length > 0) {
          <p class="tabular-nums text-[13px] font-semibold text-[var(--ink-muted)]">
            {{ jornadasFiltradas().length }}
            {{ jornadasFiltradas().length === 1 ? 'jornada visible' : 'jornadas visibles' }}
          </p>
        }
      </div>

      @if (!cargando() && !error() && jornadaHoy(); as hoyItem) {
        <ui-card
          padding="md"
          radius="xl"
          class="mb-5 block rounded-[20px] ring-1 ring-[var(--primary)]/15"
          data-testid="resumen-jornada-hoy"
        >
          <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div class="flex flex-wrap items-center gap-2.5">
              <ui-badge
                [tone]="hoyItem.estado === 'ABIERTO' && hoyItem.plazasLibres > 0 ? 'open' : 'neutral'"
                [dot]="true"
              >
                {{ hoyItem.estado === 'ABIERTO' && hoyItem.plazasLibres > 0 ? 'Hoy abierta' : hoyItem.estado === 'CERRADO' ? 'Hoy cerrada' : 'Hoy completa' }}
              </ui-badge>
              <span class="tabular-nums text-[0.9375rem] font-semibold text-[var(--ink)]">
                {{ hoyItem.horaInicio.slice(0, 5) }}–{{ hoyItem.horaFin.slice(0, 5) }}
              </span>
              <span class="tabular-nums text-[0.875rem] text-[var(--ink-muted)]">
                · {{ hoyItem.plazasLibres }} {{ hoyItem.plazasLibres === 1 ? 'plaza libre' : 'plazas libres' }}
              </span>
            </div>

            @if (hoyItem.estado === 'ABIERTO' && hoyItem.plazasLibres > 0) {
              <button
                type="button"
                uiButton
                variant="primary"
                size="sm"
                class="shrink-0"
                data-testid="btn-reservar-hoy"
                (click)="seleccionarJornada(hoyItem)"
              >
                Reservar hoy
              </button>
            }
          </div>
        </ui-card>
      }

      <app-quick-filter-strip
        class="mb-6 block"
        [fechaBase]="fechaBase()"
        [soloConPlazas]="soloConPlazas()"
        (fechaBaseChange)="alCambiarFechaBase($event)"
        (soloConPlazasChange)="soloConPlazas.set($event)"
      />

      @if (cargando()) {
        <div class="mb-4 flex items-center gap-2 text-[0.9375rem] text-[var(--ink-muted)]" role="status" aria-live="polite">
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
          class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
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
        <ui-card padding="lg" radius="xl" data-empty-jornadas>
          <div class="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div class="flex items-start gap-3.5">
              <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]">
                <lucide-icon
                  [img]="iconoCalendar"
                  [size]="20"
                  [strokeWidth]="2"
                  [absoluteStrokeWidth]="true"
                  aria-hidden="true"
                />
              </span>
              <div>
                <h2 class="text-[1.0625rem] font-bold text-[var(--ink)]">
                  No hay jornadas publicadas para esta semana
                </h2>
                <p class="mt-1 max-w-[54ch] text-[0.9375rem] text-[var(--ink-muted)]">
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
        <ui-card padding="lg" radius="xl" data-empty-filtros>
          <div class="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 class="text-[1.0625rem] font-bold text-[var(--ink)]">
                Ninguna jornada coincide con los filtros seleccionados
              </h2>
              <p class="mt-1 text-[0.9375rem] text-[var(--ink-muted)]">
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
        <div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly iconoWaves = Waves;
  readonly iconoCalendar = Calendar;
  readonly iconoRefresh = RefreshCw;
  readonly iconoCargando = LoaderCircle;

  readonly hoy = formatearFechaIso(new Date());
  readonly fechaBase = signal<string>(this.leerFechaInicial());
  readonly soloConPlazas = signal<boolean>(false);

  readonly jornadas = signal<JornadaResponse[]>([]);
  readonly cargando = signal<boolean>(true);
  readonly error = signal<string | null>(null);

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
