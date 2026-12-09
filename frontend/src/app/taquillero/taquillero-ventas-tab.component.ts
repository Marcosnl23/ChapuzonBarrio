import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import {
  Calendar,
  Check,
  Clock,
  Copy,
  LucideAngularModule,
  QrCode,
  Sun,
  Sunset,
  Ticket,
  Users,
} from 'lucide-angular';
import * as QRCode from 'qrcode';
import { ReservaResponse } from '../reservas/reservas.models';
import { ReservasService } from '../reservas/reservas.service';
import { extraerMensajeError } from '../shared/api-error.util';
import {
  AforoBarComponent,
  AlertComponent,
  BadgeComponent,
  ButtonDirective,
  CardComponent,
  DialogComponent,
  FieldComponent,
  InputDirective,
  PlazasStepperComponent,
  SkeletonComponent,
  UiBadgeTone,
} from '../shared/ui';
import { FranjaTurno, TurnoResponse, formatearFechaIso, sumarDias } from '../turnos/turnos.models';
import { TurnosService } from '../turnos/turnos.service';

@Component({
  selector: 'app-taquillero-ventas-tab',
  standalone: true,
  imports: [
    LucideAngularModule,
    AforoBarComponent,
    AlertComponent,
    BadgeComponent,
    ButtonDirective,
    CardComponent,
    DialogComponent,
    FieldComponent,
    InputDirective,
    PlazasStepperComponent,
    SkeletonComponent,
  ],
  template: `
    <section class="grid gap-6" aria-labelledby="taquillero-ventas-titulo">
      <div>
        <h2
          id="taquillero-ventas-titulo"
          class="text-[20px] font-bold tracking-[-0.02em] text-[var(--ink)]"
        >
          Venta presencial en taquilla
        </h2>
        <p class="mt-0.5 text-[15px] text-[var(--ink-muted)]">
          Emite entradas directas en puerta con pase QR instantáneo y descuento real de aforo.
        </p>
      </div>

      <ui-card padding="md" radius="xl">
        <div class="flex flex-wrap items-end gap-3">
          <div class="w-48">
            <ui-field label="Fecha del turno" forId="taquillero-ventas-fecha">
              <lucide-icon
                uiFieldIcon
                [img]="calendarIcon"
                [size]="16"
                [strokeWidth]="2"
                [absoluteStrokeWidth]="true"
              />
              <input
                id="taquillero-ventas-fecha"
                type="date"
                uiInput
                class="pl-10 tabular-nums"
                [value]="fecha()"
                (input)="cambiarFecha($any($event.target).value)"
                (change)="cambiarFecha($any($event.target).value)"
                data-testid="ventas-fecha-input"
              />
            </ui-field>
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              uiButton
              size="md"
              [variant]="fecha() === hoy ? 'primary' : 'secondary'"
              (click)="cambiarFecha(hoy)"
              data-testid="ventas-hoy-btn"
            >
              Hoy
            </button>
            <button
              type="button"
              uiButton
              size="md"
              [variant]="fecha() === manana ? 'primary' : 'secondary'"
              (click)="cambiarFecha(manana)"
              data-testid="ventas-manana-btn"
            >
              Mañana
            </button>
          </div>
        </div>
      </ui-card>

      @if (errorCarga()) {
        <ui-alert tone="error" title="No se pudieron cargar los turnos" data-testid="ventas-error-carga">
          {{ errorCarga() }}
        </ui-alert>
      }

      <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div class="grid gap-4">
          <h3 class="text-[15px] font-bold text-[var(--ink)]">1. Selecciona un turno disponible</h3>

          @if (cargando()) {
            <div class="grid gap-4" data-testid="ventas-skeletons">
              <ui-skeleton variant="card" />
              <ui-skeleton variant="card" />
            </div>
          } @else if (turnos().length === 0) {
            <ui-card padding="lg" radius="xl">
              <div class="grid justify-items-center gap-2 py-6 text-center" data-testid="ventas-sin-turnos">
                <p class="text-[16px] font-bold text-[var(--ink)]">
                  No hay turnos publicados para esta fecha
                </p>
                <p class="max-w-sm text-[14px] text-[var(--ink-muted)]">
                  Crea primero un turno en la pestaña «Turnos y aforo» para poder vender entradas.
                </p>
              </div>
            </ui-card>
          } @else {
            <div class="grid gap-3.5" role="radiogroup" aria-label="Turnos disponibles para venta">
              @for (turno of turnos(); track turno.id) {
                <button
                  type="button"
                  role="radio"
                  [attr.aria-checked]="turnoSeleccionadoId() === turno.id"
                  [disabled]="!esSeleccionable(turno)"
                  (click)="seleccionarTurno(turno)"
                  [attr.data-testid]="'venta-turno-' + turno.id"
                  [class]="clasesTurnoCard(turno)"
                >
                  <div class="grid gap-3.5">
                    <div class="flex flex-wrap items-start justify-between gap-3">
                      <div class="flex items-start gap-3">
                        <span
                          class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--primary-soft)] text-[var(--primary)]"
                          aria-hidden="true"
                        >
                          <lucide-icon
                            [img]="turno.franja === 'MANANA' ? sunIcon : sunsetIcon"
                            [size]="20"
                            [strokeWidth]="2"
                            [absoluteStrokeWidth]="true"
                          />
                        </span>
                        <div>
                          <p class="text-[17px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                            {{ etiquetaFranja(turno.franja) }}
                          </p>
                          <p
                            class="mt-0.5 flex items-center gap-1.5 tabular-nums text-[14px] text-[var(--ink-muted)]"
                          >
                            <lucide-icon
                              [img]="clockIcon"
                              [size]="14"
                              [strokeWidth]="1.75"
                              [absoluteStrokeWidth]="true"
                            />
                            <span>
                              {{ formatearHora(turno.horaInicio) }} – {{ formatearHora(turno.horaFin) }}
                            </span>
                          </p>
                        </div>
                      </div>

                      <ui-badge [tone]="tonoBadge(turno)" [dot]="true">
                        {{ etiquetaBadge(turno) }}
                      </ui-badge>
                    </div>

                    <ui-aforo-bar
                      [ocupadas]="turno.plazasOcupadas"
                      [maximo]="turno.aforoMaximo"
                      [estado]="turno.estado"
                    />
                  </div>
                </button>
              }
            </div>
          }
        </div>

        <ui-card padding="lg" radius="xl">
          <div class="grid gap-5">
            <div>
              <h3 class="text-[17px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                2. Emisión de entradas
              </h3>
              <p class="mt-0.5 text-[14px] text-[var(--ink-muted)]">
                Máximo 4 plazas por operación, sujeto al aforo libre del turno.
              </p>
            </div>

            @if (errorVenta()) {
              <ui-alert tone="error" data-testid="venta-error-alert">
                {{ errorVenta() }}
              </ui-alert>
            }

            @if (turnoSeleccionado(); as seleccionado) {
              <div class="grid gap-2 rounded-[12px] bg-[var(--surface-subtle)] p-4">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[14px] font-bold text-[var(--ink)]">
                    {{ etiquetaFranja(seleccionado.franja) }}
                  </span>
                  <span class="tabular-nums text-[13px] font-semibold text-[var(--ink-muted)]">
                    {{ seleccionado.fecha }}
                  </span>
                </div>
                <div class="flex items-center justify-between gap-2 text-[13px] text-[var(--ink-muted)]">
                  <span class="tabular-nums">
                    {{ formatearHora(seleccionado.horaInicio) }} – {{ formatearHora(seleccionado.horaFin) }}
                  </span>
                  <span class="flex items-center gap-1 tabular-nums font-semibold text-[var(--ink)]">
                    <lucide-icon [img]="usersIcon" [size]="14" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                    {{ seleccionado.plazasLibres }} libres
                  </span>
                </div>
              </div>
            } @else {
              <ui-alert tone="info" data-testid="venta-sin-seleccion">
                No hay ningún turno abierto con plazas libres seleccionado para esta fecha.
              </ui-alert>
            }

            <div class="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
              <div>
                <p class="text-[13px] font-semibold text-[var(--ink)]">Número de plazas</p>
                <p class="tabular-nums text-[12px] text-[var(--ink-muted)]">
                  Hasta {{ maxPlazas() }} {{ maxPlazas() === 1 ? 'plaza' : 'plazas' }} en esta venta
                </p>
              </div>

              <ui-plazas-stepper
                [value]="plazas()"
                [max]="maxPlazas()"
                [disabled]="!turnoSeleccionado() || vendiendo()"
                (valueChange)="plazas.set($event)"
              />
            </div>

            <button
              type="button"
              uiButton
              variant="primary"
              size="lg"
              class="w-full"
              [loading]="vendiendo()"
              [disabled]="!turnoSeleccionado() || vendiendo()"
              (click)="registrarVenta()"
              data-testid="venta-registrar-btn"
            >
              <lucide-icon [img]="ticketIcon" [size]="18" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
              <span>Registrar venta en taquilla</span>
            </button>
          </div>
        </ui-card>
      </div>

      <ui-dialog
        [open]="ventaEmitida() !== null"
        title="Pase QR de taquilla emitido"
        description="Muestra o entrega este código QR para validar la entrada en puerta."
        (closed)="cerrarDialogoQr()"
      >
        @if (ventaEmitida(); as venta) {
          <div class="grid gap-5" data-testid="venta-qr-dialog">
            <div class="flex flex-col items-center gap-3 rounded-[16px] bg-[var(--surface-subtle)] p-5">
              @if (qrSvg(); as svg) {
                <div
                  class="flex h-56 w-56 items-center justify-center rounded-[12px] border border-[var(--border)] bg-white p-3 [&>svg]:h-full [&>svg]:w-full"
                  [innerHTML]="svg"
                  data-testid="venta-qr-svg"
                  role="img"
                  [attr.aria-label]="'Código QR de la reserva ' + venta.id"
                ></div>
              } @else {
                <div class="flex h-56 w-56 items-center justify-center rounded-[12px] bg-white text-[var(--ink-muted)]">
                  <lucide-icon [img]="qrIcon" [size]="48" [strokeWidth]="1.5" [absoluteStrokeWidth]="true" />
                </div>
              }

              <ui-badge tone="open" [dot]="true">Venta presencial registrada</ui-badge>
            </div>

            <dl class="grid grid-cols-2 gap-3">
              <div class="rounded-[12px] bg-[var(--surface-subtle)] px-4 py-3">
                <dt class="text-[12px] font-semibold text-[var(--ink-muted)]">Reserva</dt>
                <dd class="mt-0.5 font-mono text-[15px] font-semibold text-[var(--ink)]">
                  #{{ venta.id }}
                </dd>
              </div>
              <div class="rounded-[12px] bg-[var(--surface-subtle)] px-4 py-3">
                <dt class="text-[12px] font-semibold text-[var(--ink-muted)]">Plazas</dt>
                <dd class="mt-0.5 tabular-nums text-[15px] font-semibold text-[var(--ink)]">
                  {{ venta.plazas }} {{ venta.plazas === 1 ? 'plaza' : 'plazas' }}
                </dd>
              </div>
            </dl>

            <div class="grid gap-1.5">
              <p class="text-[12px] font-semibold text-[var(--ink-muted)]">Código token QR</p>
              <code
                class="block break-all rounded-[12px] border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5 font-mono text-[13px] font-medium text-[var(--ink)]"
                data-testid="venta-qr-token"
              >
                {{ venta.tokenQr }}
              </code>
            </div>

            <div class="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                uiButton
                variant="secondary"
                size="md"
                (click)="copiarToken(venta.tokenQr)"
                data-testid="venta-copiar-token-btn"
              >
                <lucide-icon
                  [img]="copiado() ? checkIcon : copyIcon"
                  [size]="16"
                  [strokeWidth]="2"
                  [absoluteStrokeWidth]="true"
                />
                <span>{{ copiado() ? 'Código copiado' : 'Copiar código' }}</span>
              </button>

              <button
                type="button"
                uiButton
                variant="primary"
                size="md"
                (click)="cerrarDialogoQr()"
              >
                Listo
              </button>
            </div>
          </div>
        }
      </ui-dialog>
    </section>
  `,
})
export class TaquilleroVentasTabComponent implements OnInit, OnDestroy {
  private readonly turnosService = inject(TurnosService);
  private readonly reservasService = inject(ReservasService);
  private readonly sanitizer = inject(DomSanitizer);

  readonly calendarIcon = Calendar;
  readonly clockIcon = Clock;
  readonly usersIcon = Users;
  readonly ticketIcon = Ticket;
  readonly qrIcon = QrCode;
  readonly copyIcon = Copy;
  readonly checkIcon = Check;
  readonly sunIcon = Sun;
  readonly sunsetIcon = Sunset;

  readonly hoy = formatearFechaIso(new Date());
  readonly manana = sumarDias(this.hoy, 1);

  readonly fecha = signal(this.hoy);
  readonly turnos = signal<TurnoResponse[]>([]);
  readonly cargando = signal(false);
  readonly errorCarga = signal<string | null>(null);

  readonly turnoSeleccionadoId = signal<number | null>(null);
  readonly plazas = signal(1);
  readonly vendiendo = signal(false);
  readonly errorVenta = signal<string | null>(null);

  readonly ventaEmitida = signal<ReservaResponse | null>(null);
  readonly qrSvg = signal<SafeHtml | null>(null);
  readonly copiado = signal(false);

  private temporizadorCopiado: ReturnType<typeof setTimeout> | null = null;

  readonly turnoSeleccionado = computed(() => {
    const id = this.turnoSeleccionadoId();
    if (id === null) {
      return null;
    }
    const encontrado = this.turnos().find((turno) => turno.id === id) ?? null;
    return encontrado && this.esSeleccionable(encontrado) ? encontrado : null;
  });

  readonly maxPlazas = computed(() => {
    const seleccionado = this.turnoSeleccionado();
    if (!seleccionado) {
      return 1;
    }
    return Math.max(1, Math.min(4, seleccionado.plazasLibres));
  });

  ngOnInit(): void {
    this.cargarTurnos();
  }

  ngOnDestroy(): void {
    if (this.temporizadorCopiado !== null) {
      clearTimeout(this.temporizadorCopiado);
      this.temporizadorCopiado = null;
    }
  }

  cambiarFecha(nuevaFecha: string): void {
    if (!nuevaFecha) {
      return;
    }
    this.fecha.set(nuevaFecha);
    this.errorVenta.set(null);
    this.cargarTurnos();
  }

  cargarTurnos(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);

    this.turnosService.listarPorFecha(this.fecha()).subscribe({
      next: (lista) => {
        this.turnos.set(lista);
        this.cargando.set(false);
        this.sincronizarSeleccion(lista);
      },
      error: (err: unknown) => {
        this.cargando.set(false);
        this.errorCarga.set(extraerMensajeError(err, 'No se han podido cargar los turnos del día.'));
      },
    });
  }

  esSeleccionable(turno: TurnoResponse): boolean {
    return turno.estado === 'ABIERTO' && turno.plazasLibres > 0;
  }

  seleccionarTurno(turno: TurnoResponse): void {
    if (!this.esSeleccionable(turno)) {
      return;
    }
    this.turnoSeleccionadoId.set(turno.id);
    this.errorVenta.set(null);
    const tope = Math.max(1, Math.min(4, turno.plazasLibres));
    if (this.plazas() > tope) {
      this.plazas.set(tope);
    }
  }

  registrarVenta(): void {
    const turno = this.turnoSeleccionado();
    if (!turno) {
      return;
    }

    this.vendiendo.set(true);
    this.errorVenta.set(null);

    this.reservasService.venderEnTaquilla({ turnoId: turno.id, plazas: this.plazas() }).subscribe({
      next: (reserva) => {
        this.vendiendo.set(false);
        this.ventaEmitida.set(reserva);
        this.copiado.set(false);
        void this.generarQrSvg(reserva.tokenQr);
        this.plazas.set(1);
        this.cargarTurnos();
      },
      error: (err: unknown) => {
        this.vendiendo.set(false);
        this.errorVenta.set(extraerMensajeError(err, 'No se ha podido registrar la venta presencial.'));
        this.cargarTurnos();
      },
    });
  }

  cerrarDialogoQr(): void {
    this.ventaEmitida.set(null);
    this.qrSvg.set(null);
    this.copiado.set(false);
  }

  async copiarToken(tokenQr: string): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      return;
    }
    try {
      await navigator.clipboard.writeText(tokenQr);
      this.copiado.set(true);
      if (this.temporizadorCopiado !== null) {
        clearTimeout(this.temporizadorCopiado);
      }
      this.temporizadorCopiado = setTimeout(() => {
        this.copiado.set(false);
      }, 2000);
    } catch {
      this.copiado.set(false);
    }
  }

  etiquetaFranja(franja: FranjaTurno): string {
    return franja === 'MANANA' ? 'Turno de mañana' : 'Turno de tarde';
  }

  formatearHora(hora: string): string {
    return hora.length >= 5 ? hora.slice(0, 5) : hora;
  }

  tonoBadge(turno: TurnoResponse): UiBadgeTone {
    if (turno.estado === 'CERRADO' || turno.plazasLibres === 0) {
      return 'closed';
    }
    const ratioLibre = turno.aforoMaximo > 0 ? turno.plazasLibres / turno.aforoMaximo : 0;
    return ratioLibre <= 0.2 ? 'warning' : 'open';
  }

  etiquetaBadge(turno: TurnoResponse): string {
    if (turno.estado === 'CERRADO') {
      return 'Cerrado';
    }
    if (turno.plazasLibres === 0) {
      return 'Completo';
    }
    const ratioLibre = turno.aforoMaximo > 0 ? turno.plazasLibres / turno.aforoMaximo : 0;
    return ratioLibre <= 0.2 ? 'Últimas plazas' : 'Abierto';
  }

  clasesTurnoCard(turno: TurnoResponse): string {
    const base =
      'w-full rounded-[20px] border-2 p-5 text-left shadow-[var(--shadow-card)] transition-[border-color,background-color,box-shadow] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-65';
    const seleccionado = this.turnoSeleccionadoId() === turno.id;
    const estadoVisual = seleccionado
      ? 'border-[var(--primary)] bg-[var(--primary-soft)]'
      : 'border-transparent bg-[var(--surface)]';
    const hover = this.esSeleccionable(turno) ? 'hover:shadow-[var(--shadow-card-hover)]' : '';
    return `${base} ${estadoVisual} ${hover}`;
  }

  private sincronizarSeleccion(lista: TurnoResponse[]): void {
    const actual = lista.find((turno) => turno.id === this.turnoSeleccionadoId());
    if (actual && this.esSeleccionable(actual)) {
      const tope = Math.max(1, Math.min(4, actual.plazasLibres));
      if (this.plazas() > tope) {
        this.plazas.set(tope);
      }
      return;
    }

    const primeroDisponible = lista.find((turno) => this.esSeleccionable(turno)) ?? null;
    this.turnoSeleccionadoId.set(primeroDisponible ? primeroDisponible.id : null);
    if (primeroDisponible) {
      const tope = Math.max(1, Math.min(4, primeroDisponible.plazasLibres));
      if (this.plazas() > tope) {
        this.plazas.set(tope);
      }
    } else {
      this.plazas.set(1);
    }
  }

  private async generarQrSvg(tokenQr: string): Promise<void> {
    try {
      const svg = await QRCode.toString(tokenQr, {
        type: 'svg',
        margin: 2,
        color: {
          dark: '#0F2933',
          light: '#FFFFFF',
        },
      });
      this.qrSvg.set(this.sanitizer.bypassSecurityTrustHtml(svg));
    } catch {
      this.qrSvg.set(null);
    }
  }
}
