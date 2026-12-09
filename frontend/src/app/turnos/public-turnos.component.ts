import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Calendar, LucideAngularModule, RefreshCw, Waves } from 'lucide-angular';
import { Subscription } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { extraerMensajeError } from '../shared/api-error.util';
import {
  FiltroFranja,
  QuickFilterStripComponent,
} from '../shared/patterns/quick-filter-strip.component';
import { TurnoCardComponent } from '../shared/patterns/turno-card.component';
import { AlertComponent, ButtonDirective, CardComponent, SkeletonComponent } from '../shared/ui';
import { TurnoResponse, formatearFechaIso, sumarDias } from './turnos.models';
import { TurnosService } from './turnos.service';

const DIAS_SEMANA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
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

@Component({
  selector: 'app-public-turnos',
  standalone: true,
  imports: [
    LucideAngularModule,
    QuickFilterStripComponent,
    TurnoCardComponent,
    AlertComponent,
    ButtonDirective,
    CardComponent,
    SkeletonComponent,
  ],
  template: `
    <section class="container-page py-6 sm:py-8" aria-labelledby="turnos-publicos-titulo">
      <div class="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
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
            id="turnos-publicos-titulo"
            class="mt-1 text-[1.5rem] font-bold leading-[1.2] tracking-[-0.025em] text-[var(--ink)] sm:text-[1.75rem]"
          >
            Turnos disponibles
          </h1>
          <p class="mt-1 text-[0.9375rem] text-[var(--ink-muted)]">
            {{ fechaFormateada() }}
          </p>
        </div>

        @if (!cargando() && !error() && turnos().length > 0) {
          <p class="tabular-nums text-[13px] font-semibold text-[var(--ink-muted)]">
            {{ turnosFiltrados().length }}
            {{ turnosFiltrados().length === 1 ? 'turno visible' : 'turnos visibles' }}
          </p>
        }
      </div>

      <app-quick-filter-strip
        class="mb-6 block"
        [fecha]="fecha()"
        [franja]="franja()"
        [soloConPlazas]="soloConPlazas()"
        [fechaBase]="hoy"
        (fechaChange)="alCambiarFecha($event)"
        (franjaChange)="franja.set($event)"
        (soloConPlazasChange)="soloConPlazas.set($event)"
      />

      @if (cargando()) {
        <div
          class="grid grid-cols-1 gap-5 sm:grid-cols-2"
          aria-busy="true"
          aria-label="Cargando turnos disponibles"
        >
          <ui-skeleton variant="card" />
          <ui-skeleton variant="card" />
        </div>
      } @else if (error()) {
        <div class="grid gap-4">
          <ui-alert tone="error" title="No hemos podido cargar los turnos">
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
      } @else if (turnos().length === 0) {
        <ui-card padding="lg" radius="xl" data-empty-turnos>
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
                  No hay turnos publicados para esta fecha
                </h2>
                <p class="mt-1 max-w-[54ch] text-[0.9375rem] text-[var(--ink-muted)]">
                  Prueba a consultar los turnos de hoy o avanza al día siguiente para ver la disponibilidad abierta.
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
                (click)="verHoy()"
              >
                Ver hoy
              </button>
              <button
                type="button"
                uiButton
                variant="primary"
                size="md"
                data-action-siguiente
                (click)="verDiaSiguiente()"
              >
                Día siguiente
              </button>
            </div>
          </div>
        </ui-card>
      } @else if (turnosFiltrados().length === 0) {
        <ui-card padding="lg" radius="xl" data-empty-filtros>
          <div class="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 class="text-[1.0625rem] font-bold text-[var(--ink)]">
                Ningún turno coincide con los filtros seleccionados
              </h2>
              <p class="mt-1 text-[0.9375rem] text-[var(--ink-muted)]">
                Hay {{ turnos().length }} {{ turnos().length === 1 ? 'turno publicado' : 'turnos publicados' }} para esta fecha. Limpia los filtros para verlos todos.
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
        <div class="grid grid-cols-1 gap-5 sm:grid-cols-2">
          @for (turno of turnosFiltrados(); track turno.id) {
            <app-turno-card [turno]="turno" (seleccionar)="seleccionarTurno($event)" />
          }
        </div>
      }
    </section>
  `,
})
export class PublicTurnosComponent implements OnInit {
  private readonly turnosService = inject(TurnosService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly iconoWaves = Waves;
  readonly iconoCalendar = Calendar;
  readonly iconoRefresh = RefreshCw;

  readonly hoy = formatearFechaIso(new Date());
  readonly fecha = signal<string>(this.leerFechaInicial());
  readonly franja = signal<FiltroFranja>('TODAS');
  readonly soloConPlazas = signal<boolean>(false);

  readonly turnos = signal<TurnoResponse[]>([]);
  readonly cargando = signal<boolean>(true);
  readonly error = signal<string | null>(null);

  readonly turnosFiltrados = computed(() => {
    const franjaActiva = this.franja();
    const filtrarPlazas = this.soloConPlazas();

    return this.turnos().filter((turno) => {
      if (franjaActiva !== 'TODAS' && turno.franja !== franjaActiva) {
        return false;
      }
      if (filtrarPlazas && (turno.estado !== 'ABIERTO' || turno.plazasLibres <= 0)) {
        return false;
      }
      return true;
    });
  });

  readonly fechaFormateada = computed(() => {
    const [anio, mes, dia] = this.fecha().split('-').map(Number);
    if (!anio || !mes || !dia) {
      return this.fecha();
    }
    const fechaDate = new Date(anio, mes - 1, dia);
    return `${DIAS_SEMANA[fechaDate.getDay()]}, ${dia} de ${MESES[mes - 1]}`;
  });

  private suscripcionActual?: Subscription;

  constructor() {
    this.destroyRef.onDestroy(() => this.suscripcionActual?.unsubscribe());
  }

  ngOnInit(): void {
    this.cargarTurnos(this.fecha());
  }

  alCambiarFecha(nuevaFecha: string): void {
    this.fecha.set(nuevaFecha);
    this.cargarTurnos(nuevaFecha);
  }

  reintentar(): void {
    this.cargarTurnos(this.fecha());
  }

  verHoy(): void {
    this.alCambiarFecha(this.hoy);
  }

  verDiaSiguiente(): void {
    this.alCambiarFecha(sumarDias(this.fecha(), 1));
  }

  limpiarFiltros(): void {
    this.franja.set('TODAS');
    this.soloConPlazas.set(false);
  }

  seleccionarTurno(turno: TurnoResponse): void {
    const usuario = this.auth.usuario();
    if (this.auth.estaAutenticado() && usuario?.rol === 'VECINO') {
      void this.router.navigate(['/vecino/turnos', turno.id], {
        queryParams: { fecha: turno.fecha },
        state: { turno },
      });
      return;
    }

    if (this.auth.estaAutenticado() && usuario?.rol === 'TAQUILLERO') {
      void this.router.navigate(['/taquillero'], {
        queryParams: { tab: 'taquilla', fecha: turno.fecha },
      });
      return;
    }

    void this.router.navigate(['/login'], {
      queryParams: { returnUrl: `/vecino/turnos/${turno.id}?fecha=${turno.fecha}` },
    });
  }

  private leerFechaInicial(): string {
    const fechaParam = this.route.snapshot.queryParamMap.get('fecha');
    if (fechaParam && /^\d{4}-\d{2}-\d{2}$/.test(fechaParam)) {
      return fechaParam;
    }
    return this.hoy;
  }

  private cargarTurnos(fecha: string): void {
    this.suscripcionActual?.unsubscribe();
    this.cargando.set(true);
    this.error.set(null);

    this.suscripcionActual = this.turnosService.listarPorFecha(fecha).subscribe({
      next: (lista) => {
        this.turnos.set(lista);
        this.cargando.set(false);
      },
      error: (err: unknown) => {
        this.turnos.set([]);
        this.cargando.set(false);
        this.error.set(
          extraerMensajeError(err, 'No hemos podido consultar los turnos de esta fecha.'),
        );
      },
    });
  }
}
