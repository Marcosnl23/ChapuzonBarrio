import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import {
  Calendar,
  Clock,
  LogOut,
  LucideAngularModule,
  RefreshCw,
  Sun,
  Sunset,
  Users,
} from 'lucide-angular';
import { AuthService } from '../auth/auth.service';
import { BonoResponse } from '../bonos/bonos.models';
import { BonosService } from '../bonos/bonos.service';
import { ReservaResponse } from '../reservas/reservas.models';
import { ReservasService } from '../reservas/reservas.service';
import { extraerMensajeError } from '../shared/api-error.util';
import {
  AforoBarComponent,
  AlertComponent,
  BadgeComponent,
  ButtonDirective,
  CardComponent,
  InputDirective,
  SkeletonComponent,
  TabsComponent,
  UiBadgeTone,
  UiTabItem,
} from '../shared/ui';
import {
  FranjaTurno,
  TurnoResponse,
  formatearFechaIso,
  sumarDias,
} from '../turnos/turnos.models';
import { TurnosService } from '../turnos/turnos.service';
import { VecinoBonosTabComponent } from './vecino-bonos-tab.component';
import { VecinoReservasTabComponent } from './vecino-reservas-tab.component';

export type VecinoTabId = 'turnos' | 'reservas' | 'bonos';
type FiltroFranja = 'TODAS' | FranjaTurno;

interface DiaRapido {
  fechaIso: string;
  etiqueta: string;
  subetiqueta: string;
}

const FORMATO_DIA_SEMANA = new Intl.DateTimeFormat('es-ES', { weekday: 'short' });
const FORMATO_DIA_MES = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });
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
    AforoBarComponent,
    AlertComponent,
    BadgeComponent,
    ButtonDirective,
    CardComponent,
    InputDirective,
    SkeletonComponent,
    TabsComponent,
    VecinoReservasTabComponent,
    VecinoBonosTabComponent,
    LucideAngularModule,
  ],
  template: `
    <div class="container-page grid gap-6 py-6 sm:py-8">
      <header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p class="text-[13px] font-semibold text-[var(--primary)]">Portal vecino</p>
          <h1 class="mt-1 text-[1.5rem] font-bold leading-tight tracking-[-0.025em] text-[var(--ink)] sm:text-[1.75rem]">
            Hola, {{ nombre() }}
          </h1>
          <p class="mt-1 text-[15px] text-[var(--ink-muted)]">
            Reserva turno con aforo real, lleva tus pases QR en el móvil y controla tus bonos de baños.
          </p>
        </div>

        <button
          type="button"
          uiButton
          variant="secondary"
          size="md"
          class="self-start sm:self-auto"
          data-testid="btn-cerrar-sesion"
          (click)="cerrarSesion()"
        >
          <lucide-icon [img]="logOutIcon" [size]="16" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
          <span>Cerrar sesión</span>
        </button>
      </header>

      <ui-tabs [items]="tabs()" [activeId]="tabActiva()" (tabChange)="cambiarTab($event)" />

      @if (tabActiva() === 'turnos') {
        <section class="grid gap-5" aria-labelledby="vecino-turnos-titulo">
          <div class="flex flex-col gap-3 rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]">
            <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div
                class="flex items-center gap-2 overflow-x-auto pb-1"
                role="group"
                aria-label="Selección rápida de día"
              >
                @for (dia of diasRapidos(); track dia.fechaIso) {
                  <button
                    type="button"
                    class="inline-flex min-h-11 shrink-0 flex-col items-center justify-center rounded-full border px-4 py-1.5 text-center transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                    [class.border-[var(--primary)]]="fechaSeleccionada() === dia.fechaIso"
                    [class.bg-[var(--primary)]]="fechaSeleccionada() === dia.fechaIso"
                    [class.text-white]="fechaSeleccionada() === dia.fechaIso"
                    [class.border-[var(--border)]]="fechaSeleccionada() !== dia.fechaIso"
                    [class.bg-[var(--surface)]]="fechaSeleccionada() !== dia.fechaIso"
                    [class.text-[var(--ink)]]="fechaSeleccionada() !== dia.fechaIso"
                    [class.hover:bg-[var(--surface-subtle)]]="fechaSeleccionada() !== dia.fechaIso"
                    [attr.aria-pressed]="fechaSeleccionada() === dia.fechaIso"
                    data-testid="chip-dia-rapido"
                    (click)="seleccionarFecha(dia.fechaIso)"
                  >
                    <span class="text-[13px] font-semibold leading-tight">{{ dia.etiqueta }}</span>
                    <span
                      [class]="
                        'text-[11px] font-medium leading-tight tabular-nums ' +
                        (fechaSeleccionada() === dia.fechaIso
                          ? 'text-white/85'
                          : 'text-[var(--ink-muted)]')
                      "
                    >
                      {{ dia.subetiqueta }}
                    </span>
                  </button>
                }
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <label class="sr-only" for="vecino-fecha-input">Elegir otra fecha</label>
                <input
                  id="vecino-fecha-input"
                  type="date"
                  uiInput
                  shape="pill"
                  class="w-auto min-w-[165px] tabular-nums"
                  [value]="fechaSeleccionada()"
                  data-testid="input-fecha-turnos"
                  (change)="onFechaInput($event)"
                />
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3">
              <h2
                id="vecino-turnos-titulo"
                class="text-[1.125rem] font-bold tracking-[-0.015em] text-[var(--ink)]"
              >
                Turnos disponibles · {{ fechaTitulo() }}
              </h2>

              <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por franja">
                <button
                  type="button"
                  class="inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                  [class.border-[var(--primary)]]="filtroFranja() === 'TODAS'"
                  [class.bg-[var(--primary-soft)]]="filtroFranja() === 'TODAS'"
                  [class.text-[var(--primary-hover)]]="filtroFranja() === 'TODAS'"
                  [class.border-[var(--border)]]="filtroFranja() !== 'TODAS'"
                  [class.bg-[var(--surface)]]="filtroFranja() !== 'TODAS'"
                  [class.text-[var(--ink-muted)]]="filtroFranja() !== 'TODAS'"
                  [attr.aria-pressed]="filtroFranja() === 'TODAS'"
                  data-testid="filtro-franja-todas"
                  (click)="filtroFranja.set('TODAS')"
                >
                  Todas
                </button>

                <button
                  type="button"
                  class="inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                  [class.border-[var(--primary)]]="filtroFranja() === 'MANANA'"
                  [class.bg-[var(--primary-soft)]]="filtroFranja() === 'MANANA'"
                  [class.text-[var(--primary-hover)]]="filtroFranja() === 'MANANA'"
                  [class.border-[var(--border)]]="filtroFranja() !== 'MANANA'"
                  [class.bg-[var(--surface)]]="filtroFranja() !== 'MANANA'"
                  [class.text-[var(--ink-muted)]]="filtroFranja() !== 'MANANA'"
                  [attr.aria-pressed]="filtroFranja() === 'MANANA'"
                  data-testid="filtro-franja-manana"
                  (click)="filtroFranja.set('MANANA')"
                >
                  <lucide-icon [img]="sunIcon" [size]="14" [strokeWidth]="2" [absoluteStrokeWidth]="true" aria-hidden="true" />
                  <span>Mañana</span>
                </button>

                <button
                  type="button"
                  class="inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                  [class.border-[var(--primary)]]="filtroFranja() === 'TARDE'"
                  [class.bg-[var(--primary-soft)]]="filtroFranja() === 'TARDE'"
                  [class.text-[var(--primary-hover)]]="filtroFranja() === 'TARDE'"
                  [class.border-[var(--border)]]="filtroFranja() !== 'TARDE'"
                  [class.bg-[var(--surface)]]="filtroFranja() !== 'TARDE'"
                  [class.text-[var(--ink-muted)]]="filtroFranja() !== 'TARDE'"
                  [attr.aria-pressed]="filtroFranja() === 'TARDE'"
                  data-testid="filtro-franja-tarde"
                  (click)="filtroFranja.set('TARDE')"
                >
                  <lucide-icon [img]="sunsetIcon" [size]="14" [strokeWidth]="2" [absoluteStrokeWidth]="true" aria-hidden="true" />
                  <span>Tarde</span>
                </button>
              </div>
            </div>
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
                <ui-card
                  [interactive]="turnoDisponible(turno)"
                  padding="sm"
                  radius="xl"
                  class="group"
                  data-testid="tarjeta-turno-vecino"
                >
                  <div class="grid gap-3">
                    <div class="relative aspect-[16/10] overflow-hidden rounded-[12px] bg-gradient-to-br from-[#0B5D73]/15 via-[#E4F2F6] to-[#EDF3F6]">
                      @if (!imagenFallida(imagenTurno(turno))) {
                        <img
                          [src]="imagenTurno(turno)"
                          [alt]="altImagenTurno(turno)"
                          loading="lazy"
                          class="h-full w-full rounded-[12px] object-cover img-outline transition-transform duration-200 ease-out group-hover:scale-[1.025]"
                          (error)="marcarImagenFallida(imagenTurno(turno))"
                        />
                      }

                      <ui-badge
                        class="absolute left-2.5 top-2.5"
                        [tone]="estadoVisual(turno).tone"
                        [overlay]="true"
                        [dot]="true"
                      >
                        {{ estadoVisual(turno).label }}
                      </ui-badge>
                    </div>

                    <div class="grid gap-3 px-2 pb-2">
                      <div class="grid gap-1.5">
                        <h3 class="text-[1.0625rem] font-bold leading-snug tracking-[-0.015em] text-[var(--ink)]">
                          {{ tituloFranja(turno.franja) }}
                        </h3>

                        <div class="grid gap-1 text-[14px] text-[var(--ink-muted)]">
                          <p class="inline-flex items-center gap-2 tabular-nums">
                            <lucide-icon [img]="clockIcon" [size]="15" [strokeWidth]="1.5" [absoluteStrokeWidth]="true" aria-hidden="true" />
                            <span>{{ turno.horaInicio }} – {{ turno.horaFin }}</span>
                          </p>
                          <p class="inline-flex items-center gap-2 tabular-nums">
                            <lucide-icon [img]="usersIcon" [size]="15" [strokeWidth]="1.5" [absoluteStrokeWidth]="true" aria-hidden="true" />
                            <span>{{ turno.plazasOcupadas }} / {{ turno.aforoMaximo }} ocupadas</span>
                          </p>
                        </div>
                      </div>

                      <ui-aforo-bar
                        [ocupadas]="turno.plazasOcupadas"
                        [maximo]="turno.aforoMaximo"
                        [estado]="turno.estado"
                      />

                      <div class="flex items-center justify-between gap-3 border-t border-[var(--border)] pt-3">
                        <p class="tabular-nums">
                          <span class="text-[1.0625rem] font-extrabold text-[var(--ink)]">
                            {{ turno.plazasLibres }}
                          </span>
                          <span class="ms-1 text-[13px] font-medium text-[var(--ink-muted)]">
                            {{ turno.plazasLibres === 1 ? 'plaza libre' : 'plazas libres' }}
                          </span>
                        </p>

                        <button
                          type="button"
                          uiButton
                          [variant]="turnoDisponible(turno) ? 'primary' : 'secondary'"
                          size="md"
                          data-testid="btn-abrir-turno"
                          (click)="abrirDetalleTurno(turno)"
                        >
                          {{ turnoDisponible(turno) ? 'Reservar' : 'Ver detalle' }}
                        </button>
                      </div>
                    </div>
                  </div>
                </ui-card>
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
  private readonly imagenesFallidas = signal<Set<string>>(new Set());

  readonly calendarIcon = Calendar;
  readonly clockIcon = Clock;
  readonly logOutIcon = LogOut;
  readonly refreshIcon = RefreshCw;
  readonly sunIcon = Sun;
  readonly sunsetIcon = Sunset;
  readonly usersIcon = Users;

  readonly tabs = computed<UiTabItem[]>(() => [
    { id: 'turnos', label: 'Turnos' },
    { id: 'reservas', label: 'Mis reservas', badge: this.reservasActivasBadge() },
    { id: 'bonos', label: 'Mis bonos', badge: this.usosBonosBadge() },
  ]);

  readonly diasRapidos = computed<DiaRapido[]>(() =>
    Array.from({ length: 6 }, (_, offset) => {
      const fechaIso = sumarDias(this.hoyIso, offset);
      const fecha = parsearFechaLocal(fechaIso);
      const etiqueta =
        offset === 0
          ? 'Hoy'
          : offset === 1
            ? 'Mañana'
            : capitalizarPrimera(FORMATO_DIA_SEMANA.format(fecha).replace('.', ''));
      return {
        fechaIso,
        etiqueta,
        subetiqueta: FORMATO_DIA_MES.format(fecha),
      };
    }),
  );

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

  onFechaInput(event: Event): void {
    const valor = (event.target as HTMLInputElement).value;
    if (valor) {
      this.seleccionarFecha(valor);
    }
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

  cerrarSesion(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }

  turnoDisponible(turno: TurnoResponse): boolean {
    return turno.estado === 'ABIERTO' && turno.plazasLibres > 0;
  }

  tituloFranja(franja: FranjaTurno): string {
    return franja === 'MANANA' ? 'Turno de mañana' : 'Turno de tarde';
  }

  imagenTurno(turno: TurnoResponse): string {
    return turno.franja === 'MANANA'
      ? '/images/pool-turno-manana.jpg'
      : '/images/pool-turno-tarde.jpg';
  }

  altImagenTurno(turno: TurnoResponse): string {
    return turno.franja === 'MANANA'
      ? 'Piscina municipal en el turno de mañana'
      : 'Piscina municipal en el turno de tarde';
  }

  estadoVisual(turno: TurnoResponse): { tone: UiBadgeTone; label: string } {
    if (turno.estado === 'CERRADO') {
      return { tone: 'closed', label: 'Cerrado' };
    }
    if (turno.plazasLibres === 0) {
      return { tone: 'closed', label: 'Completo' };
    }
    if (turno.aforoMaximo > 0 && turno.plazasLibres / turno.aforoMaximo <= 0.2) {
      return { tone: 'warning', label: 'Últimas plazas' };
    }
    return { tone: 'open', label: 'Abierto' };
  }

  imagenFallida(src: string): boolean {
    return this.imagenesFallidas().has(src);
  }

  marcarImagenFallida(src: string): void {
    this.imagenesFallidas.update((actual) => {
      const siguiente = new Set(actual);
      siguiente.add(src);
      return siguiente;
    });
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
