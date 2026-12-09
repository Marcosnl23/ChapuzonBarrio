import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import {
  Calendar,
  CreditCard,
  LucideAngularModule,
  QrCode,
  RefreshCw,
  Ticket,
  Users,
} from 'lucide-angular';
import {
  EstadoReserva,
  ReservaResponse,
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

@Component({
  selector: 'app-vecino-reservas-tab',
  standalone: true,
  imports: [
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
          <h2 id="mis-reservas-titulo" class="text-[1.5rem] font-bold leading-tight tracking-[-0.025em] text-[var(--ink)]">
            Mis reservas
          </h2>
          <p class="mt-1 text-[15px] text-[var(--ink-muted)]">
            Consulta tus pases QR activos y el historial de visitas a la piscina.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar reservas por estado">
          <button
            type="button"
            class="inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-[13px] font-semibold transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            [class.border-[var(--primary)]]="filtro() === 'TODAS'"
            [class.bg-[var(--primary-soft)]]="filtro() === 'TODAS'"
            [class.text-[var(--primary-hover)]]="filtro() === 'TODAS'"
            [class.border-[var(--border)]]="filtro() !== 'TODAS'"
            [class.bg-[var(--surface)]]="filtro() !== 'TODAS'"
            [class.text-[var(--ink-muted)]]="filtro() !== 'TODAS'"
            [attr.aria-pressed]="filtro() === 'TODAS'"
            data-testid="filtro-todas"
            (click)="filtro.set('TODAS')"
          >
            <span>Todas</span>
            <span class="tabular-nums">{{ reservas().length }}</span>
          </button>

          <button
            type="button"
            class="inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-[13px] font-semibold transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            [class.border-[var(--primary)]]="filtro() === 'ACTIVAS'"
            [class.bg-[var(--primary-soft)]]="filtro() === 'ACTIVAS'"
            [class.text-[var(--primary-hover)]]="filtro() === 'ACTIVAS'"
            [class.border-[var(--border)]]="filtro() !== 'ACTIVAS'"
            [class.bg-[var(--surface)]]="filtro() !== 'ACTIVAS'"
            [class.text-[var(--ink-muted)]]="filtro() !== 'ACTIVAS'"
            [attr.aria-pressed]="filtro() === 'ACTIVAS'"
            data-testid="filtro-activas"
            (click)="filtro.set('ACTIVAS')"
          >
            <span>Activas</span>
            <span class="tabular-nums">{{ reservasActivas().length }}</span>
          </button>

          <button
            type="button"
            class="inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-[13px] font-semibold transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            [class.border-[var(--primary)]]="filtro() === 'HISTORIAL'"
            [class.bg-[var(--primary-soft)]]="filtro() === 'HISTORIAL'"
            [class.text-[var(--primary-hover)]]="filtro() === 'HISTORIAL'"
            [class.border-[var(--border)]]="filtro() !== 'HISTORIAL'"
            [class.bg-[var(--surface)]]="filtro() !== 'HISTORIAL'"
            [class.text-[var(--ink-muted)]]="filtro() !== 'HISTORIAL'"
            [attr.aria-pressed]="filtro() === 'HISTORIAL'"
            data-testid="filtro-historial"
            (click)="filtro.set('HISTORIAL')"
          >
            <span>Historial</span>
            <span class="tabular-nums">{{ reservasHistorial().length }}</span>
          </button>
        </div>
      </div>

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
        <ui-card padding="lg" radius="xl">
          <div class="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div class="flex items-start gap-3">
              <span
                class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]"
                aria-hidden="true"
              >
                <lucide-icon [img]="ticketIcon" [size]="20" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
              </span>
              <div>
                <h3 class="text-[17px] font-bold text-[var(--ink)]">Aún no tienes reservas</h3>
                <p class="mt-0.5 text-[15px] text-[var(--ink-muted)]">
                  Elige un turno abierto para obtener tu pase QR y entrar sin colas.
                </p>
              </div>
            </div>
            <button type="button" uiButton variant="primary" size="md" (click)="explorarTurnos.emit()">
              Ver turnos disponibles
            </button>
          </div>
        </ui-card>
      } @else {
        @if (filtro() === 'TODAS') {
          @if (reservasActivas().length > 0) {
            <div class="grid gap-3" data-testid="seccion-reservas-activas">
              <h3 class="text-[15px] font-bold text-[var(--ink)]">
                Reservas activas (<span class="tabular-nums">{{ reservasActivas().length }}</span>)
              </h3>
              <div class="grid gap-4 sm:grid-cols-2">
                @for (reserva of reservasActivas(); track reserva.id) {
                  <ui-card padding="md" radius="xl" data-testid="tarjeta-reserva">
                    <div class="grid gap-4">
                      <div class="flex items-start justify-between gap-2">
                        <div>
                          <p class="font-mono text-[13px] font-medium tabular-nums text-[var(--ink-muted)]">
                            Reserva #{{ reserva.id }}
                          </p>
                          <h4 class="text-[17px] font-bold leading-snug tracking-[-0.015em] text-[var(--ink)]">
                            Turno #{{ reserva.turnoId }}
                          </h4>
                        </div>
                        <ui-badge [tone]="badgeEstado(reserva.estado).tone" [dot]="true">
                          {{ badgeEstado(reserva.estado).label }}
                        </ui-badge>
                      </div>

                      <dl class="grid gap-2 text-[14px] text-[var(--ink-muted)]">
                        @if (fechaReserva(reserva); as fecha) {
                          <div class="flex items-center gap-2">
                            <lucide-icon [img]="calendarIcon" [size]="15" [strokeWidth]="1.5" [absoluteStrokeWidth]="true" aria-hidden="true" />
                            <dt class="sr-only">Fecha</dt>
                            <dd class="font-medium tabular-nums text-[var(--ink)]">{{ fecha }}</dd>
                          </div>
                        }
                        <div class="flex items-center gap-2">
                          <lucide-icon [img]="usersIcon" [size]="15" [strokeWidth]="1.5" [absoluteStrokeWidth]="true" aria-hidden="true" />
                          <dt class="sr-only">Plazas</dt>
                          <dd class="tabular-nums">
                            {{ reserva.plazas }} {{ reserva.plazas === 1 ? 'plaza' : 'plazas' }}
                          </dd>
                        </div>
                        <div class="flex items-center gap-2">
                          <lucide-icon [img]="creditCardIcon" [size]="15" [strokeWidth]="1.5" [absoluteStrokeWidth]="true" aria-hidden="true" />
                          <dt class="sr-only">Modalidad</dt>
                          <dd>{{ modalidadReserva(reserva) }}</dd>
                        </div>
                      </dl>

                      <div class="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                        <button
                          type="button"
                          uiButton
                          variant="primary"
                          size="md"
                          data-testid="btn-ver-qr"
                          (click)="abrirQr(reserva)"
                        >
                          <lucide-icon [img]="qrIcon" [size]="16" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                          <span>Ver código QR</span>
                        </button>
                        <button
                          type="button"
                          uiButton
                          variant="destructive"
                          size="md"
                          data-testid="btn-cancelar-reserva"
                          (click)="solicitarCancelacion(reserva)"
                        >
                          Cancelar reserva
                        </button>
                      </div>
                    </div>
                  </ui-card>
                }
              </div>
            </div>
          }

          @if (reservasHistorial().length > 0) {
            <div class="grid gap-3" data-testid="seccion-reservas-historial">
              <h3 class="text-[15px] font-bold text-[var(--ink-muted)]">
                Historial (<span class="tabular-nums">{{ reservasHistorial().length }}</span>)
              </h3>
              <div class="grid gap-4 sm:grid-cols-2">
                @for (reserva of reservasHistorial(); track reserva.id) {
                  <ui-card padding="md" radius="xl" data-testid="tarjeta-reserva">
                    <div class="grid gap-4">
                      <div class="flex items-start justify-between gap-2">
                        <div>
                          <p class="font-mono text-[13px] font-medium tabular-nums text-[var(--ink-muted)]">
                            Reserva #{{ reserva.id }}
                          </p>
                          <h4 class="text-[17px] font-bold leading-snug tracking-[-0.015em] text-[var(--ink)]">
                            Turno #{{ reserva.turnoId }}
                          </h4>
                        </div>
                        <ui-badge [tone]="badgeEstado(reserva.estado).tone" [dot]="true">
                          {{ badgeEstado(reserva.estado).label }}
                        </ui-badge>
                      </div>

                      <dl class="grid gap-2 text-[14px] text-[var(--ink-muted)]">
                        @if (fechaReserva(reserva); as fecha) {
                          <div class="flex items-center gap-2">
                            <lucide-icon [img]="calendarIcon" [size]="15" [strokeWidth]="1.5" [absoluteStrokeWidth]="true" aria-hidden="true" />
                            <dt class="sr-only">Fecha</dt>
                            <dd class="font-medium tabular-nums text-[var(--ink)]">{{ fecha }}</dd>
                          </div>
                        }
                        <div class="flex items-center gap-2">
                          <lucide-icon [img]="usersIcon" [size]="15" [strokeWidth]="1.5" [absoluteStrokeWidth]="true" aria-hidden="true" />
                          <dt class="sr-only">Plazas</dt>
                          <dd class="tabular-nums">
                            {{ reserva.plazas }} {{ reserva.plazas === 1 ? 'plaza' : 'plazas' }}
                          </dd>
                        </div>
                        <div class="flex items-center gap-2">
                          <lucide-icon [img]="creditCardIcon" [size]="15" [strokeWidth]="1.5" [absoluteStrokeWidth]="true" aria-hidden="true" />
                          <dt class="sr-only">Modalidad</dt>
                          <dd>{{ modalidadReserva(reserva) }}</dd>
                        </div>
                      </dl>

                      <div class="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                        <button
                          type="button"
                          uiButton
                          variant="secondary"
                          size="md"
                          data-testid="btn-ver-qr"
                          (click)="abrirQr(reserva)"
                        >
                          <lucide-icon [img]="qrIcon" [size]="16" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                          <span>Ver código QR</span>
                        </button>
                      </div>
                    </div>
                  </ui-card>
                }
              </div>
            </div>
          }
        } @else {
          @if (reservasFiltradas().length === 0) {
            <ui-card padding="lg" radius="xl">
              <p class="text-[15px] text-[var(--ink-muted)]">
                {{
                  filtro() === 'ACTIVAS'
                    ? 'No tienes reservas activas en este momento.'
                    : 'Todavía no hay reservas en tu historial.'
                }}
              </p>
            </ui-card>
          } @else {
            <div class="grid gap-4 sm:grid-cols-2">
              @for (reserva of reservasFiltradas(); track reserva.id) {
                <ui-card padding="md" radius="xl" data-testid="tarjeta-reserva">
                  <div class="grid gap-4">
                    <div class="flex items-start justify-between gap-2">
                      <div>
                        <p class="font-mono text-[13px] font-medium tabular-nums text-[var(--ink-muted)]">
                          Reserva #{{ reserva.id }}
                        </p>
                        <h4 class="text-[17px] font-bold leading-snug tracking-[-0.015em] text-[var(--ink)]">
                          Turno #{{ reserva.turnoId }}
                        </h4>
                      </div>
                      <ui-badge [tone]="badgeEstado(reserva.estado).tone" [dot]="true">
                        {{ badgeEstado(reserva.estado).label }}
                      </ui-badge>
                    </div>

                    <dl class="grid gap-2 text-[14px] text-[var(--ink-muted)]">
                      @if (fechaReserva(reserva); as fecha) {
                        <div class="flex items-center gap-2">
                          <lucide-icon [img]="calendarIcon" [size]="15" [strokeWidth]="1.5" [absoluteStrokeWidth]="true" aria-hidden="true" />
                          <dt class="sr-only">Fecha</dt>
                          <dd class="font-medium tabular-nums text-[var(--ink)]">{{ fecha }}</dd>
                        </div>
                      }
                      <div class="flex items-center gap-2">
                        <lucide-icon [img]="usersIcon" [size]="15" [strokeWidth]="1.5" [absoluteStrokeWidth]="true" aria-hidden="true" />
                        <dt class="sr-only">Plazas</dt>
                        <dd class="tabular-nums">
                          {{ reserva.plazas }} {{ reserva.plazas === 1 ? 'plaza' : 'plazas' }}
                        </dd>
                      </div>
                      <div class="flex items-center gap-2">
                        <lucide-icon [img]="creditCardIcon" [size]="15" [strokeWidth]="1.5" [absoluteStrokeWidth]="true" aria-hidden="true" />
                        <dt class="sr-only">Modalidad</dt>
                        <dd>{{ modalidadReserva(reserva) }}</dd>
                      </div>
                    </dl>

                    <div class="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                      <button
                        type="button"
                        uiButton
                        [variant]="reserva.estado === 'ACTIVA' ? 'primary' : 'secondary'"
                        size="md"
                        data-testid="btn-ver-qr"
                        (click)="abrirQr(reserva)"
                      >
                        <lucide-icon [img]="qrIcon" [size]="16" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                        <span>Ver código QR</span>
                      </button>

                      @if (reserva.estado === 'ACTIVA') {
                        <button
                          type="button"
                          uiButton
                          variant="destructive"
                          size="md"
                          data-testid="btn-cancelar-reserva"
                          (click)="solicitarCancelacion(reserva)"
                        >
                          Cancelar reserva
                        </button>
                      }
                    </div>
                  </div>
                </ui-card>
              }
            </div>
          }
        }
      }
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
          <div class="rounded-[12px] bg-[var(--surface-subtle)] p-3.5 text-[14px] text-[var(--ink)]">
            <p class="font-semibold">
              Reserva #{{ pendiente.id }} · Turno #{{ pendiente.turnoId }} ·
              <span class="tabular-nums">{{ pendiente.plazas }} {{ pendiente.plazas === 1 ? 'plaza' : 'plazas' }}</span>
            </p>
            <p class="mt-1 text-[var(--ink-muted)]">{{ modalidadReserva(pendiente) }}</p>
          </div>

          <ui-alert tone="warning" title="Regla de las 2 horas">
            Si cancelas con al menos 2 horas de antelación al inicio del turno recuperarás los usos del bono y las plazas volverán al aforo. Con menos de 2 horas, se cancela sin devolución ni liberación de plazas.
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

  readonly reservasActualizadas = output<ReservaResponse[]>();
  readonly explorarTurnos = output<void>();

  readonly reservas = signal<ReservaResponse[]>([]);
  readonly cargando = signal(true);
  readonly errorCarga = signal<string | null>(null);
  readonly errorAccion = signal<string | null>(null);
  readonly filtro = signal<FiltroReservas>('TODAS');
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

  ngOnInit(): void {
    this.cargarReservas();
  }

  cargarReservas(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);

    this.reservasService.listarPropias().subscribe({
      next: (lista) => {
        this.reservas.set(lista);
        this.cargando.set(false);
        this.reservasActualizadas.emit(lista);
      },
      error: (err) => {
        this.errorCarga.set(extraerMensajeError(err, 'No se pudieron cargar tus reservas.'));
        this.cargando.set(false);
      },
    });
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

  fechaReserva(reserva: ReservaResponse): string | null {
    const fechaIso = parsearFechaDesdeTokenQr(reserva.tokenQr);
    if (!fechaIso) {
      return null;
    }
    const [anio, mes, dia] = fechaIso.split('-').map(Number);
    return capitalizarPrimera(FORMATO_FECHA.format(new Date(anio, mes - 1, dia)));
  }

  abrirQr(reserva: ReservaResponse): void {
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
