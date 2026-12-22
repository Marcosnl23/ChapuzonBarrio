import { NgTemplateOutlet } from '@angular/common';
import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Calendar,
  CreditCard,
  LucideAngularModule,
  QrCode,
  RefreshCw,
  Ticket,
  Users,
} from 'lucide-angular';
import { AuthService } from '../auth/auth.service';
import { formatearEuros } from '../bonos/bonos.models';
import {
  EstadoReserva,
  ReservaResponse,
  guardarPasesActivosCache,
  leerPasesActivosCache,
  parsearFechaDesdeTokenQr,
} from '../reservas/reservas.models';
import { ReservasService } from '../reservas/reservas.service';
import { extraerMensajeError } from '../shared/api-error.util';
import { QrPassCardComponent } from '../shared/patterns/qr-pass-card.component';
import {
  AlertComponent,
  BadgeComponent,
  ButtonDirective,
  CardComponent,
  DialogComponent,
  SkeletonComponent,
  UiBadgeTone,
} from '../shared/ui';

type FiltroReservas = 'TODAS' | 'ACTIVAS' | 'HISTORIAL';

const ESTADO_BADGE: Record<EstadoReserva, { tone: UiBadgeTone; label: string }> = {
  ACTIVA: { tone: 'open', label: 'Activa' },
  VALIDADA: { tone: 'info', label: 'Validada' },
  CANCELADA: { tone: 'closed', label: 'Cancelada' },
};

const FORMATO_FECHA = new Intl.DateTimeFormat('es-ES', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

function capitalizarPrimera(texto: string): string {
  return texto.length > 0 ? texto.charAt(0).toUpperCase() + texto.slice(1) : texto;
}

function formatearHora(hora: string | null | undefined): string | null {
  if (!hora) return null;
  return hora.length >= 5 ? hora.slice(0, 5) : hora;
}

function inicioJornadaTimestamp(reserva: ReservaResponse): number | null {
  const fecha = reserva.fecha ?? parsearFechaDesdeTokenQr(reserva.tokenQr);
  const hora = formatearHora(reserva.horaInicio);
  if (!fecha || !hora) return null;
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const [horas, minutos] = hora.split(':').map(Number);
  if (!anio || !mes || !dia || Number.isNaN(horas) || Number.isNaN(minutos)) return null;
  return new Date(anio, mes - 1, dia, horas, minutos, 0, 0).getTime();
}

@Component({
  selector: 'app-vecino-reservas-tab',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    AlertComponent,
    BadgeComponent,
    ButtonDirective,
    CardComponent,
    DialogComponent,
    SkeletonComponent,
    QrPassCardComponent,
    LucideAngularModule,
  ],
  template: `
    <section class="grid gap-5" aria-labelledby="mis-reservas-titulo">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="mis-reservas-titulo"
            class="font-display text-[24px] font-extrabold leading-tight tracking-[-0.025em] text-[var(--ink)]"
          >
            Mis entradas
          </h2>
          <p class="mt-1 text-[14px] text-[var(--ink-muted)]">
            Enseña tu código QR en la puerta o consulta tus visitas anteriores.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar reservas por estado">
          <button
            type="button"
            [class]="clasesChipFiltro(filtro() === 'TODAS')"
            [attr.aria-pressed]="filtro() === 'TODAS'"
            data-testid="filtro-todas"
            (click)="filtro.set('TODAS')"
          >
            <span>Todas</span>
            <span class="tabular-nums">· {{ reservas().length }}</span>
          </button>

          <button
            type="button"
            [class]="clasesChipFiltro(filtro() === 'ACTIVAS')"
            [attr.aria-pressed]="filtro() === 'ACTIVAS'"
            data-testid="filtro-activas"
            (click)="filtro.set('ACTIVAS')"
          >
            <span>Activas</span>
            <span class="tabular-nums">· {{ reservasActivas().length }}</span>
          </button>

          <button
            type="button"
            [class]="clasesChipFiltro(filtro() === 'HISTORIAL')"
            [attr.aria-pressed]="filtro() === 'HISTORIAL'"
            data-testid="filtro-historial"
            (click)="filtro.set('HISTORIAL')"
          >
            <span>Historial</span>
            <span class="tabular-nums">· {{ reservasHistorial().length }}</span>
          </button>
        </div>
      </div>

      @if (avisoOffline()) {
        <ui-alert tone="warning" data-testid="alerta-offline">
          {{ avisoOffline() }}
        </ui-alert>
      }

      @if (resultadoCancelacion(); as feedback) {
        <ui-alert [tone]="feedback.tone" data-testid="alerta-cancelacion">
          {{ feedback.mensaje }}
        </ui-alert>
      }

      @if (errorAccion(); as errAccion) {
        <ui-alert tone="error" title="No se ha podido completar la acción">
          {{ errAccion }}
        </ui-alert>
      }

      @if (cargando()) {
        <div class="grid gap-4 sm:grid-cols-2" aria-label="Cargando reservas">
          <ui-skeleton variant="card" />
          <ui-skeleton variant="card" />
        </div>
      } @else if (errorCarga()) {
        <ui-alert tone="error" title="No se han podido cargar tus reservas">
          <div class="grid gap-3">
            <p>{{ errorCarga() }}</p>
            <div>
              <button type="button" uiButton variant="secondary" size="sm" (click)="cargarReservas()">
                <lucide-icon [img]="refreshIcon" [size]="15" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                <span>Reintentar</span>
              </button>
            </div>
          </div>
        </ui-alert>
      } @else if (reservas().length === 0) {
        <ui-card padding="lg" radius="lg">
          <div class="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div class="flex items-start gap-3">
              <span
                class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-[var(--neutral-soft)] text-[var(--cobalt)]"
                aria-hidden="true"
              >
                <lucide-icon [img]="ticketIcon" [size]="20" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
              </span>
              <div>
                <h3 class="font-display text-[17px] font-bold text-[var(--ink)]">Aún no tienes reservas</h3>
                <p class="mt-0.5 text-[14px] text-[var(--ink-muted)]">
                  Elige una jornada abierta para obtener tu pase QR y entrar sin colas.
                </p>
              </div>
            </div>
            <button type="button" uiButton variant="primary" size="md" (click)="explorarJornadas.emit()">
              Ver jornadas disponibles
            </button>
          </div>
        </ui-card>
      } @else {
        <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.25fr_400px]">
          <div class="grid min-w-0 gap-5">
            @if (filtro() === 'TODAS') {
              @if (reservasActivas().length > 0) {
                <div class="grid gap-3" data-testid="seccion-reservas-activas">
                  <h3 class="text-[14px] font-bold uppercase tracking-[0.04em] text-[var(--ink)]">
                    Reservas activas (<span class="tabular-nums">{{ reservasActivas().length }}</span>)
                  </h3>
                  <div class="grid gap-3.5">
                    @for (reserva of reservasActivas(); track reserva.id) {
                      <ng-container [ngTemplateOutlet]="tarjetaActiva" [ngTemplateOutletContext]="{ $implicit: reserva }" />
                    }
                  </div>
                </div>
              }

              @if (reservasHistorial().length > 0) {
                <div class="grid gap-3" data-testid="seccion-reservas-historial">
                  <h3 class="text-[14px] font-bold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                    Historial (<span class="tabular-nums">{{ reservasHistorial().length }}</span>)
                  </h3>
                  <div class="grid gap-3">
                    @for (reserva of reservasHistorial(); track reserva.id) {
                      <ng-container [ngTemplateOutlet]="tarjetaHistorial" [ngTemplateOutletContext]="{ $implicit: reserva }" />
                    }
                  </div>
                </div>
              }
            } @else {
              @if (reservasFiltradas().length === 0) {
                <ui-card padding="lg" radius="lg">
                  <p class="text-[14px] text-[var(--ink-muted)]">
                    {{
                      filtro() === 'ACTIVAS'
                        ? 'No tienes reservas activas en este momento.'
                        : 'Todavía no hay reservas en tu historial.'
                    }}
                  </p>
                </ui-card>
              } @else {
                <div class="grid gap-3.5">
                  @for (reserva of reservasFiltradas(); track reserva.id) {
                    @if (reserva.estado === 'ACTIVA') {
                      <ng-container [ngTemplateOutlet]="tarjetaActiva" [ngTemplateOutletContext]="{ $implicit: reserva }" />
                    } @else {
                      <ng-container [ngTemplateOutlet]="tarjetaHistorial" [ngTemplateOutletContext]="{ $implicit: reserva }" />
                    }
                  }
                </div>
              }
            }
          </div>

          <aside class="hidden min-w-0 lg:sticky lg:top-24 lg:block" data-testid="panel-qr-inline" aria-label="Pase QR seleccionado">
            @if (reservaSeleccionada(); as seleccionada) {
              <app-qr-pass-card
                [reserva]="seleccionada"
                [mostrarCancelar]="false"
              />
            }
          </aside>
        </div>
      }

      <ng-template #tarjetaActiva let-reserva>
        <article
          data-testid="tarjeta-reserva"
          class="cursor-pointer rounded-lg border border-l-[3px] border-[var(--border)] border-l-[var(--cobalt)] bg-[var(--surface)] p-5 transition-colors hover:border-[var(--border-strong)] hover:border-l-[var(--cobalt)]"
          [class.ring-1]="reservaSeleccionada()?.id === reserva.id"
          [class.ring-[var(--cobalt)]]="reservaSeleccionada()?.id === reserva.id"
          (click)="seleccionarReserva(reserva)"
        >
          <div class="grid gap-4">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <h4 class="font-display text-[20px] font-bold leading-snug tracking-[-0.015em] tabular-nums text-[var(--ink)]">
                  {{ fechaReserva(reserva) ?? tituloJornada(reserva) }}
                </h4>
                <p class="mt-0.5 font-mono text-[12px] font-medium tabular-nums text-[var(--ink-muted)]">
                  {{ tituloJornada(reserva) }} · #RES-{{ reserva.id }}
                </p>
              </div>
              <ui-badge class="shrink-0" [tone]="badgeEstado(reserva.estado).tone" [dot]="true">
                {{ badgeEstado(reserva.estado).label }}
              </ui-badge>
            </div>

            <dl class="flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-[var(--border)] py-3 text-[13px]">
              <div class="flex items-center gap-1.5">
                <lucide-icon [img]="usersIcon" [size]="14" [strokeWidth]="1.75" [absoluteStrokeWidth]="true" class="text-[var(--ink-muted)]" aria-hidden="true" />
                <dt class="sr-only">Plazas</dt>
                <dd class="font-semibold tabular-nums text-[var(--ink)]">
                  {{ reserva.plazas }} {{ reserva.plazas === 1 ? 'plaza' : 'plazas' }}
                </dd>
              </div>
              <div class="flex items-center gap-1.5">
                <dt class="text-[var(--ink-muted)]">Modalidad:</dt>
                <dd class="font-semibold text-[var(--ink)]">{{ modalidadReserva(reserva) }}</dd>
              </div>
              <div class="flex items-center gap-1.5">
                <dt class="text-[var(--ink-muted)]">Importe:</dt>
                <dd class="font-semibold tabular-nums text-[var(--ink)]">{{ importeTexto(reserva) }}</dd>
              </div>
            </dl>

            <div class="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                uiButton
                variant="primary"
                size="md"
                data-testid="btn-ver-qr"
                (click)="$event.stopPropagation(); abrirQr(reserva)"
              >
                <lucide-icon [img]="qrIcon" [size]="16" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                <span>Ver código QR</span>
              </button>

              <button
                type="button"
                uiButton
                variant="destructive-outline"
                size="md"
                data-testid="btn-cancelar-reserva"
                (click)="$event.stopPropagation(); solicitarCancelacion(reserva)"
              >
                Cancelar reserva
              </button>
            </div>
          </div>
        </article>
      </ng-template>

      <ng-template #tarjetaHistorial let-reserva>
        <article
          data-testid="tarjeta-reserva"
          class="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface)] p-[18px] transition-colors hover:border-[var(--border-strong)]"
          [class.border-[var(--cobalt)]]="reservaSeleccionada()?.id === reserva.id"
          (click)="seleccionarReserva(reserva)"
        >
          <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <h4 class="font-display text-[16px] font-bold leading-snug tracking-[-0.015em] tabular-nums text-[var(--ink)]">
                  {{ fechaReserva(reserva) ?? tituloJornada(reserva) }}
                </h4>
                <ui-badge [tone]="badgeEstado(reserva.estado).tone" [dot]="true">
                  {{ badgeEstado(reserva.estado).label }}
                </ui-badge>
              </div>
              <p class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-[var(--ink-muted)]">
                <span class="font-mono text-[12px] tabular-nums">{{ tituloJornada(reserva) }} · #RES-{{ reserva.id }}</span>
                <span>·</span>
                <span class="tabular-nums">{{ reserva.plazas }} {{ reserva.plazas === 1 ? 'plaza' : 'plazas' }}</span>
                <span>·</span>
                <span>{{ modalidadReserva(reserva) }}</span>
              </p>
            </div>

            <button
              type="button"
              uiButton
              variant="secondary"
              size="sm"
              class="shrink-0"
              data-testid="btn-ver-qr"
              (click)="$event.stopPropagation(); abrirQr(reserva)"
            >
              <lucide-icon [img]="qrIcon" [size]="15" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
              <span>Ver QR</span>
            </button>
          </div>
        </article>
      </ng-template>
    </section>

    <ui-dialog
      [open]="reservaQr() !== null"
      title="Pase de acceso QR"
      description="Enseña este código en la entrada de la piscina municipal."
      (closed)="cerrarQr()"
    >
      @if (reservaQr(); as seleccionada) {
        <app-qr-pass-card
          [reserva]="seleccionada"
          [mostrarCancelar]="true"
          (cancelar)="solicitarCancelacionDesdeQr($event)"
        />
      }
    </ui-dialog>

    <ui-dialog
      [open]="reservaACancelar() !== null"
      title="Cancelar reserva"
      description="Revisa las condiciones de cancelación antes de confirmar."
      (closed)="cerrarConfirmacion()"
    >
      @if (reservaACancelar(); as pendiente) {
        <div class="grid gap-4">
          <div class="rounded-md bg-[var(--surface-subtle)] p-3.5 text-[14px] text-[var(--ink)]">
            <p class="font-semibold">
              Reserva #{{ pendiente.id }} · {{ tituloJornada(pendiente) }} ·
              <span class="tabular-nums">{{ pendiente.plazas }} {{ pendiente.plazas === 1 ? 'plaza' : 'plazas' }}</span>
            </p>
            <p class="mt-1 text-[var(--ink-muted)]">{{ modalidadReserva(pendiente) }}</p>
          </div>

          <ui-alert [tone]="tonoAvisoCancelacion(pendiente)" [title]="tituloAvisoCancelacion(pendiente)" data-testid="alerta-aviso-2h">
            {{ mensajeAvisoCancelacion(pendiente) }}
          </ui-alert>

          <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              uiButton
              variant="secondary"
              size="md"
              [disabled]="cancelando()"
              (click)="cerrarConfirmacion()"
            >
              Mantener reserva
            </button>
            <button
              type="button"
              uiButton
              variant="destructive"
              size="md"
              [loading]="cancelando()"
              [disabled]="cancelando()"
              data-testid="btn-confirmar-cancelacion"
              (click)="confirmarCancelacion()"
            >
              Confirmar cancelación
            </button>
          </div>
        </div>
      }
    </ui-dialog>
  `,
})
export class VecinoReservasTabComponent implements OnInit {
  private readonly reservasService = inject(ReservasService);
  private readonly auth = inject(AuthService);

  readonly reservasActualizadas = output<ReservaResponse[]>();
  readonly explorarJornadas = output<void>();

  readonly reservas = signal<ReservaResponse[]>([]);
  readonly cargando = signal(true);
  readonly errorCarga = signal<string | null>(null);
  readonly errorAccion = signal<string | null>(null);
  readonly avisoOffline = signal<string | null>(null);
  readonly filtro = signal<FiltroReservas>('TODAS');
  readonly reservaSeleccionadaId = signal<number | null>(null);
  readonly reservaQr = signal<ReservaResponse | null>(null);
  readonly reservaACancelar = signal<ReservaResponse | null>(null);
  readonly cancelando = signal(false);
  readonly resultadoCancelacion = signal<{ tone: 'success' | 'warning'; mensaje: string } | null>(null);

  readonly calendarIcon = Calendar;
  readonly creditCardIcon = CreditCard;
  readonly qrIcon = QrCode;
  readonly refreshIcon = RefreshCw;
  readonly ticketIcon = Ticket;
  readonly usersIcon = Users;

  readonly reservasActivas = computed(() =>
    this.reservas().filter((reserva) => reserva.estado === 'ACTIVA'),
  );

  readonly reservasHistorial = computed(() =>
    this.reservas().filter((reserva) => reserva.estado !== 'ACTIVA'),
  );

  readonly reservasFiltradas = computed(() => {
    switch (this.filtro()) {
      case 'ACTIVAS':
        return this.reservasActivas();
      case 'HISTORIAL':
        return this.reservasHistorial();
      default:
        return this.reservas();
    }
  });

  readonly reservaSeleccionada = computed<ReservaResponse | null>(() => {
    const visibles = this.reservasFiltradas();
    if (visibles.length === 0) return null;
    const idActual = this.reservaSeleccionadaId();
    if (idActual !== null) {
      const encontrada = visibles.find((r) => r.id === idActual);
      if (encontrada) return encontrada;
    }
    return visibles.find((r) => r.estado === 'ACTIVA') ?? visibles[0];
  });

  ngOnInit(): void {
    this.cargarReservas();
  }

  cargarReservas(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.avisoOffline.set(null);

    this.reservasService.listarPropias().subscribe({
      next: (lista) => {
        this.reservas.set(lista);
        this.cargando.set(false);
        this.reservasActualizadas.emit(lista);
        const usuarioId = this.auth.usuario()?.id;
        if (typeof usuarioId === 'number') {
          guardarPasesActivosCache(usuarioId, lista);
        }
      },
      error: (err) => {
        this.cargando.set(false);
        const esOffline = err instanceof HttpErrorResponse && err.status === 0;
        const usuarioId = this.auth.usuario()?.id;
        if (esOffline && typeof usuarioId === 'number') {
          const cache = leerPasesActivosCache(usuarioId);
          if (cache.length > 0) {
            this.reservas.set(cache);
            this.avisoOffline.set('Sin conexión: mostrando tus últimos pases sincronizados.');
            this.reservasActualizadas.emit(cache);
            return;
          }
        }
        this.errorCarga.set(extraerMensajeError(err, 'No se pudieron cargar tus reservas.'));
      },
    });
  }

  clasesChipFiltro(activo: boolean): string {
    const base =
      'inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-md border px-3.5 text-[13px] font-semibold transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cobalt)]';
    return activo
      ? `${base} border-[var(--cobalt)] bg-[var(--cobalt)] text-white`
      : `${base} border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]`;
  }

  badgeEstado(estado: EstadoReserva): { tone: UiBadgeTone; label: string } {
    return ESTADO_BADGE[estado];
  }

  modalidadReserva(reserva: ReservaResponse): string {
    if (reserva.modalidadPago === 'BONO' && reserva.bonoId !== null) {
      return `Bono #${reserva.bonoId}`;
    }
    return 'Pago en taquilla';
  }

  importeTexto(reserva: ReservaResponse): string {
    if (reserva.importeCentimos > 0) {
      return formatearEuros(reserva.importeCentimos);
    }
    return reserva.modalidadPago === 'BONO' ? 'Descontado de bono' : 'En taquilla';
  }

  tituloJornada(reserva: ReservaResponse): string {
    const inicio = formatearHora(reserva.horaInicio);
    const fin = formatearHora(reserva.horaFin);
    if (inicio && fin) {
      return `Jornada · ${inicio}–${fin}`;
    }
    if (inicio) {
      return `Jornada · ${inicio}`;
    }
    return `Jornada #${reserva.jornadaId}`;
  }

  fechaReserva(reserva: ReservaResponse): string | null {
    const fechaIso = reserva.fecha ?? parsearFechaDesdeTokenQr(reserva.tokenQr);
    if (!fechaIso) {
      return null;
    }
    const [anio, mes, dia] = fechaIso.split('-').map(Number);
    return capitalizarPrimera(FORMATO_FECHA.format(new Date(anio, mes - 1, dia)));
  }

  private horasHastaInicio(reserva: ReservaResponse): number | null {
    const inicio = inicioJornadaTimestamp(reserva);
    if (inicio === null) return null;
    return (inicio - Date.now()) / (1000 * 60 * 60);
  }

  tonoAvisoCancelacion(reserva: ReservaResponse): 'info' | 'warning' {
    const horas = this.horasHastaInicio(reserva);
    if (horas === null) return 'warning';
    return horas >= 2 ? 'info' : 'warning';
  }

  tituloAvisoCancelacion(reserva: ReservaResponse): string {
    const horas = this.horasHastaInicio(reserva);
    if (horas === null) return 'Aviso sobre la cancelación';
    return horas >= 2 ? 'Dentro de la ventana de cancelación' : 'Fuera de la ventana de 2 horas';
  }

  mensajeAvisoCancelacion(reserva: ReservaResponse): string {
    const horas = this.horasHastaInicio(reserva);
    if (horas === null) {
      return 'Si cancelas al menos 2 horas antes de la apertura recuperarás los usos del bono y las plazas volverán a quedar libres. Con menos de 2 horas, se cancela sin devolución.';
    }
    if (horas >= 2) {
      return 'Faltan más de 2 horas para la apertura: al cancelar recuperarás tus usos del bono y las plazas quedarán libres.';
    }
    return 'Faltan menos de 2 horas para la apertura: si cancelas ahora no se devolverán los usos del bono ni se liberarán las plazas.';
  }

  seleccionarReserva(reserva: ReservaResponse): void {
    this.reservaSeleccionadaId.set(reserva.id);
  }

  abrirQr(reserva: ReservaResponse): void {
    this.reservaSeleccionadaId.set(reserva.id);
    this.reservaQr.set(reserva);
  }

  cerrarQr(): void {
    this.reservaQr.set(null);
  }

  solicitarCancelacion(reserva: ReservaResponse): void {
    this.errorAccion.set(null);
    this.reservaACancelar.set(reserva);
  }

  solicitarCancelacionDesdeQr(reserva: ReservaResponse): void {
    this.reservaQr.set(null);
    this.solicitarCancelacion(reserva);
  }

  cerrarConfirmacion(): void {
    if (!this.cancelando()) {
      this.reservaACancelar.set(null);
    }
  }

  confirmarCancelacion(): void {
    const objetivo = this.reservaACancelar();
    if (!objetivo || this.cancelando()) {
      return;
    }

    this.cancelando.set(true);
    this.errorAccion.set(null);
    this.resultadoCancelacion.set(null);

    this.reservasService.cancelar(objetivo.id).subscribe({
      next: (respuesta) => {
        this.cancelando.set(false);
        this.reservaACancelar.set(null);
        this.resultadoCancelacion.set(
          respuesta.reembolsado
            ? {
                tone: 'success',
                mensaje:
                  'Reserva cancelada. Se han liberado las plazas y devuelto los usos del bono si aplicaba.',
              }
            : {
                tone: 'warning',
                mensaje:
                  'Reserva cancelada fuera de la ventana de 2 horas. No se devuelven usos ni se liberan plazas.',
              },
        );
        this.cargarReservas();
      },
      error: (err) => {
        this.cancelando.set(false);
        this.reservaACancelar.set(null);
        this.errorAccion.set(extraerMensajeError(err, 'No se ha podido cancelar la reserva.'));
      },
    });
  }
}
