import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { Calendar, LucideAngularModule, RefreshCw, Ticket } from 'lucide-angular';
import { BonoResponse, EstadoBono, PreciosResponse, TipoBono, formatearEuros, precioBono } from '../bonos/bonos.models';
import { BonosService } from '../bonos/bonos.service';
import { extraerMensajeError } from '../shared/api-error.util';
import { ConfirmPurchaseDialogComponent, LineaResumenCompra } from '../shared/patterns/confirm-purchase-dialog.component';
import {
  AlertComponent,
  BadgeComponent,
  ButtonDirective,
  CardComponent,
  SkeletonComponent,
  UiBadgeTone,
} from '../shared/ui';

type FiltroEstadoBono = 'TODOS' | EstadoBono;

const FILTROS_ESTADO_BONO: ReadonlyArray<{ valor: FiltroEstadoBono; etiqueta: string; vacio: string }> = [
  { valor: 'TODOS', etiqueta: 'Todos', vacio: 'bonos' },
  { valor: 'ACTIVO', etiqueta: 'Activos', vacio: 'bonos activos' },
  { valor: 'AGOTADO', etiqueta: 'Agotados', vacio: 'bonos agotados' },
  { valor: 'CADUCADO', etiqueta: 'Caducados', vacio: 'bonos caducados' },
];

const ESTADO_BONO_BADGE: Record<EstadoBono, { tone: UiBadgeTone; label: string }> = {
  ACTIVO: { tone: 'open', label: 'Activo' },
  AGOTADO: { tone: 'neutral', label: 'Agotado' },
  CADUCADO: { tone: 'closed', label: 'Caducado' },
};

const FORMATO_FECHA_CORTA = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

function formatearFechaLocal(fechaIso: string): string {
  const [anio, mes, dia] = fechaIso.split('-').map(Number);
  return FORMATO_FECHA_CORTA.format(new Date(anio, mes - 1, dia));
}

function ordenarBonos(lista: BonoResponse[]): BonoResponse[] {
  return [...lista].sort((a, b) => {
    const porFecha = a.fechaCaducidad.localeCompare(b.fechaCaducidad);
    return porFecha !== 0 ? porFecha : a.id - b.id;
  });
}

@Component({
  selector: 'app-vecino-bonos-tab',
  standalone: true,
  imports: [
    AlertComponent,
    BadgeComponent,
    ButtonDirective,
    CardComponent,
    SkeletonComponent,
    LucideAngularModule,
    ConfirmPurchaseDialogComponent,
  ],
  template: `
    <section class="grid gap-6" aria-labelledby="mis-bonos-titulo">
      <div class="rounded-lg bg-[var(--cobalt)] px-6 py-6 text-white sm:px-7">
        <div class="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div class="grid gap-1.5">
            <h2
              id="mis-bonos-titulo"
              class="font-display text-[26px] font-extrabold leading-tight tracking-[-0.025em] text-white"
            >
              Mis bonos de baños
            </h2>
            <p class="max-w-xl text-[14px] text-white/80">
              Canjea tus entradas al reservar sin pasar por taquilla ni llevar cartulinas físicas.
            </p>
          </div>

          <div
            class="flex flex-col items-start border-t border-white/15 pt-4 sm:items-end sm:border-l sm:border-t-0 sm:pl-7 sm:pt-0"
            data-testid="resumen-usos-bonos"
          >
            <p class="font-display text-[40px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-[var(--buoy)]">
              {{ totalUsosDisponibles() }}
            </p>
            <span class="mt-1.5 text-[13px] font-semibold tabular-nums text-white/85">
              baños disponibles · {{ bonosActivosCount() }} {{ bonosActivosCount() === 1 ? 'bono activo' : 'bonos activos' }}
            </span>
          </div>
        </div>
      </div>

      @if (mensajeCompra(); as ok) {
        <ui-alert tone="success" data-testid="alerta-compra-bono">
          {{ ok }}
        </ui-alert>
      }

      @if (errorCompra(); as err) {
        <ui-alert tone="error" title="No se ha podido adquirir el bono">
          {{ err }}
        </ui-alert>
      }

      <div class="grid gap-3.5">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h3 class="font-display text-[18px] font-bold tracking-[-0.015em] text-[var(--ink)]">
            Tus bonos (<span class="tabular-nums">{{ bonosFiltrados().length }}</span>)
          </h3>

          @if (!cargando() && !errorCarga() && bonos().length > 0) {
            <div
              class="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Filtrar bonos por estado"
            >
              @for (opcion of filtrosEstado; track opcion.valor) {
                <button
                  type="button"
                  [attr.data-testid]="'filtro-bono-' + opcion.valor"
                  [attr.aria-pressed]="filtroEstado() === opcion.valor"
                  (click)="seleccionarFiltro(opcion.valor)"
                  [class]="clasesChipFiltro(filtroEstado() === opcion.valor)"
                >
                  <span>{{ opcion.etiqueta }}</span>
                  <span [class]="clasesContadorFiltro(filtroEstado() === opcion.valor)">
                    · {{ contarPorFiltro(opcion.valor) }}
                  </span>
                </button>
              }
            </div>
          }
        </div>

        @if (cargando()) {
          <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Cargando bonos">
            <ui-skeleton variant="card" />
            <ui-skeleton variant="card" />
            <ui-skeleton variant="card" />
          </div>
        } @else if (errorCarga()) {
          <ui-alert tone="error" title="No se han podido cargar tus bonos">
            <div class="grid gap-3">
              <p>{{ errorCarga() }}</p>
              <div>
                <button type="button" uiButton variant="secondary" size="sm" (click)="cargarBonos()">
                  <lucide-icon [img]="refreshIcon" [size]="15" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                  <span>Reintentar</span>
                </button>
              </div>
            </div>
          </ui-alert>
        } @else if (bonos().length === 0) {
          <ui-card padding="lg" radius="lg">
            <p class="text-[14px] text-[var(--ink-muted)]">
              Todavía no tienes ningún bono. Adquiere uno de 10 o 20 baños abajo para empezar a usarlo.
            </p>
          </ui-card>
        } @else if (bonosFiltrados().length === 0) {
          <ui-card padding="lg" radius="lg" data-testid="bonos-filtro-vacio">
            <div class="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
              <p class="text-[14px] text-[var(--ink-muted)]">
                No tienes {{ etiquetaVacioFiltro() }} en este momento.
              </p>
              <button
                type="button"
                uiButton
                variant="secondary"
                size="sm"
                (click)="seleccionarFiltro('TODOS')"
              >
                Ver todos
              </button>
            </div>
          </ui-card>
        } @else {
          <div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            @for (bono of bonosFiltrados(); track bono.id) {
              <ui-card padding="md" radius="lg" data-testid="tarjeta-bono">
                <div class="grid gap-4">
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <p class="font-mono text-[12px] font-medium tabular-nums text-[var(--ink-muted)]">
                        Bono #{{ bono.id }}
                      </p>
                      <h4 class="font-display text-[17px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                        {{ tituloTipo(bono.tipo) }}
                      </h4>
                    </div>
                    <ui-badge [tone]="badgeEstado(bono.estado).tone" [dot]="true">
                      {{ badgeEstado(bono.estado).label }}
                    </ui-badge>
                  </div>

                  <div class="grid gap-1.5">
                    <div class="flex items-baseline justify-between text-[13px]">
                      <span class="font-medium text-[var(--ink-muted)]">Usos restantes</span>
                      <span class="font-bold tabular-nums text-[var(--ink)]">
                        {{ bono.usosRestantes }} / {{ bono.usosTotales }} usos
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-valuemin="0"
                      [attr.aria-valuenow]="bono.usosRestantes"
                      [attr.aria-valuemax]="bono.usosTotales"
                      [attr.aria-label]="'Usos restantes del bono #' + bono.id + ': ' + bono.usosRestantes + ' de ' + bono.usosTotales"
                      class="h-[7px] w-full overflow-hidden rounded-sm bg-[var(--neutral-soft)]"
                    >
                      <div
                        class="h-full rounded-sm transition-[width] duration-200 ease-out"
                        [class]="claseBarraBono(bono)"
                        [style.width.%]="porcentajeRestante(bono)"
                      ></div>
                    </div>
                  </div>

                  <dl class="grid grid-cols-2 gap-3 border-t border-[var(--border)] pt-3 text-[13px]">
                    <div class="grid gap-0.5">
                      <dt class="inline-flex items-center gap-1.5 text-[var(--ink-muted)]">
                        <lucide-icon [img]="calendarIcon" [size]="13" [strokeWidth]="2" [absoluteStrokeWidth]="true" aria-hidden="true" />
                        <span>Compra</span>
                      </dt>
                      <dd class="font-semibold tabular-nums text-[var(--ink)]">
                        {{ formatearFecha(bono.fechaCompra) }}
                      </dd>
                    </div>
                    <div class="grid gap-0.5">
                      <dt class="inline-flex items-center gap-1.5 text-[var(--ink-muted)]">
                        <lucide-icon [img]="calendarIcon" [size]="13" [strokeWidth]="2" [absoluteStrokeWidth]="true" aria-hidden="true" />
                        <span>Caducidad</span>
                      </dt>
                      <dd class="font-semibold tabular-nums text-[var(--ink)]">
                        {{ formatearFecha(bono.fechaCaducidad) }}
                      </dd>
                    </div>
                  </dl>
                </div>
              </ui-card>
            }
          </div>
        }
      </div>

      <div class="grid gap-3.5">
        <div>
          <h3 class="font-display text-[18px] font-bold tracking-[-0.015em] text-[var(--ink)]">
            Adquirir nuevo bono
          </h3>
          <p class="mt-0.5 text-[14px] text-[var(--ink-muted)]">
            Validez de 90 días · Compra simulada sin cobro real
          </p>
        </div>

        <div class="grid gap-5 sm:grid-cols-2">
          <div class="flex h-full flex-col justify-between gap-5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
            <div class="grid gap-2.5">
              <div class="flex items-center justify-between gap-2">
                <span class="font-display text-[18px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                  Bono 10 baños
                </span>
                <ui-badge tone="info">10 usos</ui-badge>
              </div>
              <div class="flex flex-wrap items-baseline gap-2">
                <p
                  class="font-display text-[30px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-[var(--ink)]"
                  data-testid="precio-bono-10"
                >
                  {{ precioTexto('DIEZ_BANOS') }}
                </p>
                @if (precioUnitarioTexto('DIEZ_BANOS'); as unitario) {
                  <span class="text-[13px] font-medium tabular-nums text-[var(--ink-muted)]">
                    ({{ unitario }} / baño)
                  </span>
                }
              </div>
              <p class="text-[14px] leading-relaxed text-[var(--ink-muted)]">
                Pensado para visitas semanales. Puedes compartir usos con hasta 3 acompañantes en la misma reserva.
              </p>
            </div>

            <button
              type="button"
              uiButton
              variant="primary"
              size="md"
              class="w-full"
              [loading]="comprandoTipo() === 'DIEZ_BANOS'"
              [disabled]="comprandoTipo() !== null"
              data-testid="btn-comprar-10"
              (click)="solicitarCompra('DIEZ_BANOS')"
            >
              <lucide-icon [img]="ticketIcon" [size]="16" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
              <span>Adquirir bono de 10 baños</span>
            </button>
          </div>

          <div class="flex h-full flex-col justify-between gap-5 rounded-lg border-[1.5px] border-[var(--cobalt)] bg-[var(--surface)] p-6">
            <div class="grid gap-2.5">
              <div class="flex items-center justify-between gap-2">
                <span class="font-display text-[18px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                  Bono 20 baños
                </span>
                <ui-badge tone="buoy">20 usos</ui-badge>
              </div>
              <div class="flex flex-wrap items-baseline gap-2">
                <p
                  class="font-display text-[30px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-[var(--ink)]"
                  data-testid="precio-bono-20"
                >
                  {{ precioTexto('VEINTE_BANOS') }}
                </p>
                @if (precioUnitarioTexto('VEINTE_BANOS'); as unitario) {
                  <span class="text-[13px] font-medium tabular-nums text-[var(--ink-muted)]">
                    ({{ unitario }} / baño)
                  </span>
                }
              </div>
              <p class="text-[14px] leading-relaxed text-[var(--ink-muted)]">
                Ideal para disfrutar o venir en familia durante toda la temporada de verano.
              </p>
            </div>

            <button
              type="button"
              uiButton
              variant="primary"
              size="md"
              class="w-full"
              [loading]="comprandoTipo() === 'VEINTE_BANOS'"
              [disabled]="comprandoTipo() !== null"
              data-testid="btn-comprar-20"
              (click)="solicitarCompra('VEINTE_BANOS')"
            >
              <lucide-icon [img]="ticketIcon" [size]="16" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
              <span>Adquirir bono de 20 baños</span>
            </button>
          </div>
        </div>
      </div>
    </section>

    <app-confirm-purchase-dialog
      [open]="dialogoCompraAbierto()"
      title="Confirmar compra de bono"
      description="Revisa el resumen antes de confirmar. El pago es simulado (sin cobro real)."
      [lineas]="lineasCompra()"
      totalEtiqueta="Total a pagar"
      [totalValor]="totalCompra()"
      [confirmLabel]="tipoPendiente() === 'VEINTE_BANOS' ? 'Confirmar compra (20 baños)' : 'Confirmar compra (10 baños)'"
      [loading]="comprandoTipo() !== null"
      (confirmed)="confirmarCompra()"
      (cancelled)="cancelarCompra()"
    />
  `,
})
export class VecinoBonosTabComponent implements OnInit {
  private readonly bonosService = inject(BonosService);

  readonly bonosActualizados = output<BonoResponse[]>();

  readonly bonos = signal<BonoResponse[]>([]);
  readonly precios = signal<PreciosResponse | null>(null);
  readonly filtroEstado = signal<FiltroEstadoBono>('TODOS');
  readonly cargando = signal(true);
  readonly errorCarga = signal<string | null>(null);
  readonly comprandoTipo = signal<TipoBono | null>(null);
  readonly tipoPendiente = signal<TipoBono | null>(null);
  readonly mensajeCompra = signal<string | null>(null);
  readonly errorCompra = signal<string | null>(null);

  readonly filtrosEstado = FILTROS_ESTADO_BONO;
  readonly calendarIcon = Calendar;
  readonly refreshIcon = RefreshCw;
  readonly ticketIcon = Ticket;

  readonly totalUsosDisponibles = computed(() =>
    this.bonos()
      .filter((bono) => bono.estado === 'ACTIVO')
      .reduce((total, bono) => total + bono.usosRestantes, 0),
  );

  readonly bonosActivosCount = computed(
    () => this.bonos().filter((bono) => bono.estado === 'ACTIVO').length,
  );

  readonly bonosFiltrados = computed(() => {
    const filtro = this.filtroEstado();
    if (filtro === 'TODOS') {
      return this.bonos();
    }
    return this.bonos().filter((bono) => bono.estado === filtro);
  });

  readonly etiquetaVacioFiltro = computed(() => {
    const actual = this.filtroEstado();
    return FILTROS_ESTADO_BONO.find((f) => f.valor === actual)?.vacio ?? 'bonos';
  });

  readonly dialogoCompraAbierto = computed(() => this.tipoPendiente() !== null);
  readonly totalCompra = computed(() => {
    const tipo = this.tipoPendiente();
    const importe = tipo ? precioBono(tipo, this.precios()) : null;
    return importe === null ? '—' : formatearEuros(importe);
  });
  readonly lineasCompra = computed<LineaResumenCompra[]>(() => {
    const tipo = this.tipoPendiente();
    if (!tipo) return [];
    return [
      { etiqueta: 'Bono', valor: this.tituloTipo(tipo) },
      { etiqueta: 'Usos incluidos', valor: tipo === 'DIEZ_BANOS' ? '10 baños' : '20 baños' },
      { etiqueta: 'Validez', valor: '90 días' },
    ];
  });

  ngOnInit(): void {
    this.cargarBonos();
    this.bonosService.listarPrecios().subscribe({
      next: (p) => this.precios.set(p),
      error: () => undefined,
    });
  }

  cargarBonos(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);

    this.bonosService.listarPropios().subscribe({
      next: (lista) => {
        this.bonos.set(lista);
        this.cargando.set(false);
        this.bonosActualizados.emit(lista);
      },
      error: (err) => {
        this.errorCarga.set(extraerMensajeError(err, 'No se pudieron cargar tus bonos.'));
        this.cargando.set(false);
      },
    });
  }

  solicitarCompra(tipo: TipoBono): void {
    if (this.comprandoTipo() !== null) return;
    this.mensajeCompra.set(null);
    this.errorCompra.set(null);
    this.tipoPendiente.set(tipo);
  }

  cancelarCompra(): void {
    if (this.comprandoTipo() !== null) return;
    this.tipoPendiente.set(null);
  }

  confirmarCompra(): void {
    const tipo = this.tipoPendiente();
    if (!tipo || this.comprandoTipo() !== null) return;
    this.comprandoTipo.set(tipo);
    this.mensajeCompra.set(null);
    this.errorCompra.set(null);

    this.bonosService.comprar(tipo).subscribe({
      next: (nuevoBono) => {
        const actualizada = ordenarBonos([...this.bonos(), nuevoBono]);
        this.bonos.set(actualizada);
        this.comprandoTipo.set(null);
        this.tipoPendiente.set(null);
        this.mensajeCompra.set(
          `${this.tituloTipo(nuevoBono.tipo)} añadido a tu cuenta con ${nuevoBono.usosTotales} usos disponibles.`,
        );
        this.bonosActualizados.emit(actualizada);
      },
      error: (err) => {
        this.comprandoTipo.set(null);
        this.tipoPendiente.set(null);
        this.errorCompra.set(extraerMensajeError(err, 'No se pudo completar la adquisición del bono.'));
      },
    });
  }

  precioTexto(tipo: TipoBono): string {
    const importe = precioBono(tipo, this.precios());
    return importe === null ? '—' : formatearEuros(importe);
  }

  precioUnitarioTexto(tipo: TipoBono): string | null {
    const importe = precioBono(tipo, this.precios());
    if (importe === null) return null;
    const usos = tipo === 'DIEZ_BANOS' ? 10 : 20;
    return formatearEuros(Math.round(importe / usos));
  }

  tituloTipo(tipo: TipoBono): string {
    return tipo === 'DIEZ_BANOS' ? 'Bono de 10 baños' : 'Bono de 20 baños';
  }

  badgeEstado(estado: EstadoBono): { tone: UiBadgeTone; label: string } {
    return ESTADO_BONO_BADGE[estado];
  }

  porcentajeRestante(bono: BonoResponse): number {
    if (bono.usosTotales <= 0) {
      return 0;
    }
    return Math.min(100, Math.max(0, (bono.usosRestantes / bono.usosTotales) * 100));
  }

  claseBarraBono(bono: BonoResponse): string {
    if (bono.estado === 'CADUCADO') {
      return 'bg-[var(--closed)]';
    }
    if (bono.estado === 'AGOTADO' || bono.usosRestantes === 0) {
      return 'bg-[var(--border-strong)]';
    }
    const ratio = bono.usosTotales > 0 ? bono.usosRestantes / bono.usosTotales : 0;
    return ratio <= 0.2 ? 'bg-[var(--warning)]' : 'bg-[var(--open)]';
  }

  seleccionarFiltro(filtro: FiltroEstadoBono): void {
    this.filtroEstado.set(filtro);
  }

  contarPorFiltro(filtro: FiltroEstadoBono): number {
    if (filtro === 'TODOS') {
      return this.bonos().length;
    }
    return this.bonos().filter((bono) => bono.estado === filtro).length;
  }

  clasesChipFiltro(activo: boolean): string {
    const base =
      'inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border px-3 text-[13px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cobalt)]';
    return activo
      ? `${base} border-[var(--cobalt)] bg-[var(--cobalt)] text-white`
      : `${base} border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]`;
  }

  clasesContadorFiltro(activo: boolean): string {
    return activo
      ? 'tabular-nums font-bold text-white/90'
      : 'tabular-nums font-semibold text-[var(--ink-muted)]';
  }

  formatearFecha(fechaIso: string): string {
    return formatearFechaLocal(fechaIso);
  }
}
