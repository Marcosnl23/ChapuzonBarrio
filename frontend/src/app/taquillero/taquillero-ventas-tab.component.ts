import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import {
  Calendar,
  Check,
  Clock,
  Copy,
  LucideAngularModule,
  QrCode,
  Ticket,
  Users,
} from 'lucide-angular';
import * as QRCode from 'qrcode';
import { JornadaResponse, formatearFechaIso, sumarDias } from '../jornadas/jornadas.models';
import { JornadasService } from '../jornadas/jornadas.service';
import { formatearEuros } from '../bonos/bonos.models';
import { ConfirmPurchaseDialogComponent, LineaResumenCompra } from '../shared/patterns/confirm-purchase-dialog.component';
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

const FORMATO_FECHA_LARGA = new Intl.DateTimeFormat('es-ES', {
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
    ConfirmPurchaseDialogComponent,
  ],
  template: `
    <section class="grid gap-5" aria-labelledby="taquillero-ventas-titulo">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="taquillero-ventas-titulo"
            class="font-display text-[22px] font-extrabold leading-tight tracking-[-0.02em] text-[var(--ink)]"
          >
            Venta presencial en taquilla
          </h2>
          <p class="mt-0.5 text-[14px] text-[var(--ink-muted)]">
            Emite entradas directas en puerta con pase QR instantáneo y descuento real de aforo.
          </p>
        </div>

        <div class="flex flex-wrap items-end gap-2.5 rounded-md border border-[var(--border)] bg-[var(--surface)] p-2.5">
          <div class="w-44">
            <ui-field label="Fecha de la jornada" forId="taquillero-ventas-fecha">
              <lucide-icon
                uiFieldIcon
                [img]="calendarIcon"
                [size]="15"
                [strokeWidth]="2"
                [absoluteStrokeWidth]="true"
              />
              <input
                id="taquillero-ventas-fecha"
                type="date"
                uiInput
                class="ui-date-input relative pl-9 tabular-nums"
                [value]="fecha()"
                (input)="cambiarFecha($any($event.target).value)"
                (change)="cambiarFecha($any($event.target).value)"
                data-testid="ventas-fecha-input"
              />
            </ui-field>
          </div>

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
            [variant]="fecha() === diaSiguiente ? 'primary' : 'secondary'"
            (click)="cambiarFecha(diaSiguiente)"
            data-testid="ventas-siguiente-btn"
          >
            Día siguiente
          </button>
        </div>
      </div>

      @if (errorCarga()) {
        <ui-alert tone="error" title="No se pudo cargar la jornada" data-testid="ventas-error-carga">
          {{ errorCarga() }}
        </ui-alert>
      }

      <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div class="grid min-w-0 gap-4">
          <h3 class="text-[14px] font-bold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
            1. Jornada del día
          </h3>

          @if (cargando()) {
            <div class="grid gap-4" data-testid="ventas-skeletons">
              <ui-skeleton variant="card" />
            </div>
          } @else if (!jornada()) {
            <ui-card padding="lg" radius="lg">
              <div class="grid justify-items-center gap-2 py-6 text-center" data-testid="ventas-sin-jornada">
                <p class="font-display text-[17px] font-bold text-[var(--ink)]">
                  No hay jornada publicada para esta fecha
                </p>
                <p class="max-w-sm text-[14px] text-[var(--ink-muted)]">
                  Crea primero una jornada en la pestaña «Jornadas y aforo» para poder vender entradas.
                </p>
              </div>
            </ui-card>
          } @else {
            @if (jornada(); as actual) {
              <ui-card padding="lg" radius="lg" data-testid="venta-jornada-card">
                <div class="grid gap-4">
                  <div class="flex flex-wrap items-start justify-between gap-3">
                    <div class="flex items-start gap-3">
                      <span
                        class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[var(--neutral-soft)] text-[var(--cobalt)]"
                        aria-hidden="true"
                      >
                        <lucide-icon
                          [img]="calendarIcon"
                          [size]="19"
                          [strokeWidth]="2"
                          [absoluteStrokeWidth]="true"
                        />
                      </span>
                      <div>
                        <p class="font-display text-[18px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                          {{ tituloFecha(actual.fecha) }}
                        </p>
                        <p
                          class="mt-0.5 flex items-center gap-1.5 tabular-nums text-[13px] text-[var(--ink-muted)]"
                        >
                          <lucide-icon
                            [img]="clockIcon"
                            [size]="13"
                            [strokeWidth]="1.75"
                            [absoluteStrokeWidth]="true"
                          />
                          <span>
                            {{ formatearHora(actual.horaInicio) }} – {{ formatearHora(actual.horaFin) }} · {{ formatearEuros(actual.precioEntradaCentimos) }} / plaza
                          </span>
                        </p>
                      </div>
                    </div>

                    <ui-badge [tone]="tonoBadge(actual)" [dot]="true">
                      {{ etiquetaBadge(actual) }}
                    </ui-badge>
                  </div>

                  <div class="flex flex-wrap items-baseline justify-between gap-2 text-[13px]">
                    <span class="tabular-nums font-semibold text-[var(--ink-muted)]">
                      {{ actual.plazasOcupadas }} / {{ actual.aforoMaximo }} ocupadas
                    </span>
                    <span class="font-display tabular-nums text-[18px] font-extrabold text-[var(--ink)]">
                      {{ actual.plazasLibres }}
                      <span class="font-sans text-[13px] font-semibold text-[var(--ink-muted)]">
                        {{ actual.plazasLibres === 1 ? 'libre' : 'libres' }}
                      </span>
                    </span>
                  </div>

                  <ui-aforo-bar
                    [ocupadas]="actual.plazasOcupadas"
                    [maximo]="actual.aforoMaximo"
                    [estado]="actual.estado"
                    [mostrarTexto]="false"
                  />
                </div>
              </ui-card>
            }
          }

          @if (ultimaVentaEmitida(); as ultima) {
            <article
              class="grid gap-3.5 rounded-lg border border-l-[3px] border-[var(--border)] border-l-[var(--open)] bg-[var(--surface)] p-[18px]"
              data-testid="venta-ultimo-pase"
              aria-label="Último pase emitido en taquilla"
            >
              <div class="flex items-start justify-between gap-3">
                <div class="flex items-center gap-3.5 min-w-0">
                  @if (ultimoQrSvg(); as svgMini) {
                    <div
                      class="flex h-14 w-14 shrink-0 items-center justify-center rounded-md border border-[var(--border)] bg-white p-1 [&>svg]:h-full [&>svg]:w-full"
                      [innerHTML]="svgMini"
                      role="img"
                      [attr.aria-label]="'Miniatura QR de la reserva ' + ultima.id"
                    ></div>
                  } @else {
                    <div class="flex h-14 w-14 shrink-0 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--ink-muted)]">
                      <lucide-icon [img]="qrIcon" [size]="24" [strokeWidth]="1.5" [absoluteStrokeWidth]="true" />
                    </div>
                  }

                  <div class="min-w-0">
                    <p class="text-[12px] font-bold uppercase tracking-[0.04em] text-[var(--open)]">
                      Último pase emitido en taquilla
                    </p>
                    <p class="font-display mt-0.5 text-[16px] font-bold tabular-nums text-[var(--ink)]">
                      #RES-{{ ultima.id }} · {{ ultima.plazas }} {{ ultima.plazas === 1 ? 'plaza' : 'plazas' }} · {{ formatearEuros(ultima.importeCentimos) }}
                    </p>
                  </div>
                </div>

                <ui-badge class="shrink-0" tone="open" [dot]="true">Emitido</ui-badge>
              </div>

              <div class="flex min-w-0 items-center justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2">
                <code
                  class="block min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[12px] font-medium text-[var(--ink)] select-all"
                  [title]="ultima.tokenQr"
                >
                  {{ ultima.tokenQr }}
                </code>
                <button
                  type="button"
                  uiButton
                  variant="secondary"
                  size="sm"
                  class="shrink-0"
                  data-testid="venta-ultimo-copiar-btn"
                  (click)="copiarTokenUltimo(ultima.tokenQr)"
                >
                  <lucide-icon
                    [img]="copiadoUltimo() ? checkIcon : copyIcon"
                    [size]="14"
                    [strokeWidth]="2"
                    [absoluteStrokeWidth]="true"
                  />
                  <span>{{ copiadoUltimo() ? 'Copiado' : 'Copiar código' }}</span>
                </button>
              </div>
            </article>
          }
        </div>

        <ui-card padding="lg" radius="lg">
          <div class="grid gap-5">
            <div>
              <h3 class="font-display text-[18px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                2. Emisión de entradas
              </h3>
              <p class="mt-0.5 text-[14px] text-[var(--ink-muted)]">
                Máximo 4 plazas por operación, sujeto al aforo libre de la jornada.
              </p>
            </div>

            @if (errorVenta()) {
              <ui-alert tone="error" data-testid="venta-error-alert">
                {{ errorVenta() }}
              </ui-alert>
            }

            @if (cargando()) {
              <ui-skeleton variant="row" data-testid="venta-cargando-jornada" />
            } @else {
              @if (jornadaDisponible(); as disponible) {
                <div class="grid gap-2 rounded-md bg-[var(--surface-subtle)] p-4">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-[14px] font-bold text-[var(--ink)]">
                      Día completo
                    </span>
                    <span class="font-mono text-[12px] font-semibold tabular-nums text-[var(--ink-muted)]">
                      {{ disponible.fecha }}
                    </span>
                  </div>
                  <div class="flex items-center justify-between gap-2 text-[13px] text-[var(--ink-muted)]">
                    <span class="tabular-nums">
                      {{ formatearHora(disponible.horaInicio) }} – {{ formatearHora(disponible.horaFin) }}
                    </span>
                    <span class="flex items-center gap-1 tabular-nums font-semibold text-[var(--ink)]">
                      <lucide-icon [img]="usersIcon" [size]="14" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                      {{ disponible.plazasLibres }} libres
                    </span>
                  </div>
                </div>
              } @else {
                @if (jornada(); as actual) {
                  <ui-alert tone="warning" data-testid="venta-no-disponible">
                    {{
                      actual.estado === 'CERRADO'
                        ? 'La jornada está cerrada y no admite nuevas ventas en taquilla.'
                        : 'La jornada ha completado su aforo y no quedan plazas libres.'
                    }}
                  </ui-alert>
                } @else {
                  <ui-alert tone="info" data-testid="venta-sin-seleccion">
                    No hay ninguna jornada publicada para esta fecha.
                  </ui-alert>
                }
              }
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
                [disabled]="!jornadaDisponible() || vendiendo()"
                (valueChange)="plazas.set($event)"
              />
            </div>

            @if (jornadaDisponible(); as jd) {
              <div
                class="flex items-baseline justify-between gap-3 rounded-md bg-[var(--surface-subtle)] px-4 py-3"
                data-testid="venta-precio-resumen"
              >
                <span class="text-[13px] font-medium tabular-nums text-[var(--ink-muted)]">
                  {{ plazas() }} {{ plazas() === 1 ? 'plaza' : 'plazas' }} × {{ formatearEuros(jd.precioEntradaCentimos) }}
                </span>
                <span class="font-display text-[26px] font-extrabold leading-none tracking-[-0.025em] tabular-nums text-[var(--ink)]">
                  {{ formatearEuros(totalVentaCentimos()) }}
                </span>
              </div>
            }

            <button
              type="button"
              uiButton
              variant="primary"
              size="lg"
              class="w-full"
              [loading]="vendiendo()"
              [disabled]="!jornadaDisponible() || vendiendo()"
              (click)="abrirConfirmacionVenta()"
              data-testid="venta-registrar-btn"
            >
              <lucide-icon [img]="ticketIcon" [size]="18" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
              <span>Registrar venta en taquilla</span>
            </button>

            <p class="text-center text-[12px] text-[var(--ink-muted)]">
              Pago presencial simulado · Se emitirá un token QR firmado HMAC-SHA256.
            </p>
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
          <div class="flex min-w-0 flex-col gap-5" data-testid="venta-qr-dialog">
            <div class="flex flex-col items-center gap-3 rounded-md bg-[var(--surface-subtle)] p-5">
              @if (qrSvg(); as svg) {
                <div
                  class="flex h-56 w-56 items-center justify-center rounded-md border border-[var(--border)] bg-white p-3 [&>svg]:h-full [&>svg]:w-full"
                  [innerHTML]="svg"
                  data-testid="venta-qr-svg"
                  role="img"
                  [attr.aria-label]="'Código QR de la reserva ' + venta.id"
                ></div>
              } @else {
                <div class="flex h-56 w-56 items-center justify-center rounded-md bg-white text-[var(--ink-muted)]">
                  <lucide-icon [img]="qrIcon" [size]="48" [strokeWidth]="1.5" [absoluteStrokeWidth]="true" />
                </div>
              }

              <ui-badge tone="open" [dot]="true">Venta presencial registrada</ui-badge>
            </div>

            <dl class="grid grid-cols-2 gap-3">
              <div class="rounded-md bg-[var(--surface-subtle)] px-4 py-3">
                <dt class="text-[12px] font-semibold text-[var(--ink-muted)]">Reserva</dt>
                <dd class="mt-0.5 font-mono text-[15px] font-semibold text-[var(--ink)]">
                  #{{ venta.id }}
                </dd>
              </div>
              <div class="rounded-md bg-[var(--surface-subtle)] px-4 py-3">
                <dt class="text-[12px] font-semibold text-[var(--ink-muted)]">Plazas</dt>
                <dd class="mt-0.5 tabular-nums text-[15px] font-semibold text-[var(--ink)]">
                  {{ venta.plazas }} {{ venta.plazas === 1 ? 'plaza' : 'plazas' }}
                </dd>
              </div>
            </dl>

            <div class="flex min-w-0 flex-col gap-1.5">
              <p class="text-[12px] font-semibold text-[var(--ink-muted)]">Código token QR</p>
              <code
                class="block break-all rounded-md border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5 font-mono text-[13px] font-medium text-[var(--ink)]"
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
                data-testid="venta-cerrar-qr-btn"
              >
                Listo
              </button>
            </div>
          </div>
        }
      </ui-dialog>

      <app-confirm-purchase-dialog
        [open]="confirmacionAbierta()"
        title="Confirmar venta en taquilla"
        description="Revisa el importe antes de registrar la venta. El cobro se realiza en taquilla."
        [lineas]="lineasConfirmacionVenta()"
        totalEtiqueta="Total a cobrar"
        [totalValor]="formatearEuros(totalVentaCentimos())"
        nota="Pago simulado en taquilla."
        confirmLabel="Confirmar venta"
        [loading]="vendiendo()"
        (confirmed)="registrarVenta()"
        (cancelled)="cancelarConfirmacionVenta()"
      />
    </section>
  `,
})
export class TaquilleroVentasTabComponent implements OnInit, OnDestroy {
  private readonly jornadasService = inject(JornadasService);
  private readonly reservasService = inject(ReservasService);
  private readonly sanitizer = inject(DomSanitizer);

  readonly calendarIcon = Calendar;
  readonly clockIcon = Clock;
  readonly usersIcon = Users;
  readonly ticketIcon = Ticket;
  readonly qrIcon = QrCode;
  readonly copyIcon = Copy;
  readonly checkIcon = Check;

  readonly hoy = formatearFechaIso(new Date());
  readonly diaSiguiente = sumarDias(this.hoy, 1);

  readonly fecha = signal(this.hoy);
  readonly jornada = signal<JornadaResponse | null>(null);
  readonly cargando = signal(false);
  readonly errorCarga = signal<string | null>(null);

  readonly plazas = signal(1);
  readonly vendiendo = signal(false);
  readonly errorVenta = signal<string | null>(null);

  readonly ventaEmitida = signal<ReservaResponse | null>(null);
  readonly ultimaVentaEmitida = signal<ReservaResponse | null>(null);
  readonly qrSvg = signal<SafeHtml | null>(null);
  readonly ultimoQrSvg = signal<SafeHtml | null>(null);
  readonly copiado = signal(false);
  readonly copiadoUltimo = signal(false);
  readonly confirmacionAbierta = signal(false);

  private temporizadorCopiado: ReturnType<typeof setTimeout> | null = null;
  private temporizadorCopiadoUltimo: ReturnType<typeof setTimeout> | null = null;

  readonly jornadaDisponible = computed(() => {
    const actual = this.jornada();
    if (!actual || actual.estado !== 'ABIERTO' || actual.plazasLibres <= 0) {
      return null;
    }
    return actual;
  });

  readonly maxPlazas = computed(() => {
    const disponible = this.jornadaDisponible();
    if (!disponible) {
      return 1;
    }
    return Math.max(1, Math.min(4, disponible.plazasLibres));
  });

  readonly totalVentaCentimos = computed(() => {
    const j = this.jornadaDisponible();
    if (!j) return 0;
    return j.precioEntradaCentimos * this.plazas();
  });

  readonly lineasConfirmacionVenta = computed<LineaResumenCompra[]>(() => {
    const j = this.jornadaDisponible();
    if (!j) return [];
    return [
      { etiqueta: 'Fecha', valor: j.fecha },
      { etiqueta: 'Horario', valor: this.formatearHora(j.horaInicio) + '-' + this.formatearHora(j.horaFin) },
      { etiqueta: 'Plazas', valor: String(this.plazas()) },
      { etiqueta: 'Precio por plaza', valor: formatearEuros(j.precioEntradaCentimos) },
    ];
  });

  protected formatearEuros = formatearEuros;

  ngOnInit(): void {
    this.cargarJornada();
  }

  ngOnDestroy(): void {
    if (this.temporizadorCopiado !== null) {
      clearTimeout(this.temporizadorCopiado);
      this.temporizadorCopiado = null;
    }
    if (this.temporizadorCopiadoUltimo !== null) {
      clearTimeout(this.temporizadorCopiadoUltimo);
      this.temporizadorCopiadoUltimo = null;
    }
  }

  cambiarFecha(nuevaFecha: string): void {
    if (!nuevaFecha) {
      return;
    }
    this.fecha.set(nuevaFecha);
    this.errorVenta.set(null);
    this.cargarJornada();
  }

  cargarJornada(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);

    this.jornadasService.listarPorFecha(this.fecha()).subscribe({
      next: (lista) => {
        const encontrada = lista[0] ?? null;
        this.jornada.set(encontrada);
        this.cargando.set(false);
        this.ajustarPlazas(encontrada);
      },
      error: (err: unknown) => {
        this.cargando.set(false);
        this.jornada.set(null);
        this.errorCarga.set(extraerMensajeError(err, 'No se ha podido cargar la jornada del día.'));
      },
    });
  }

  abrirConfirmacionVenta(): void {
    if (!this.jornadaDisponible() || this.vendiendo()) return;
    this.errorVenta.set(null);
    this.confirmacionAbierta.set(true);
  }

  cancelarConfirmacionVenta(): void {
    if (this.vendiendo()) return;
    this.confirmacionAbierta.set(false);
  }

  registrarVenta(): void {
    const disponible = this.jornadaDisponible();
    if (!disponible) {
      return;
    }

    this.vendiendo.set(true);
    this.errorVenta.set(null);

    this.reservasService.venderEnTaquilla({ jornadaId: disponible.id, plazas: this.plazas() }).subscribe({
      next: (reserva) => {
        this.vendiendo.set(false);
        this.confirmacionAbierta.set(false);
        this.ventaEmitida.set(reserva);
        this.ultimaVentaEmitida.set(reserva);
        this.copiado.set(false);
        this.copiadoUltimo.set(false);
        void this.generarQrSvg(reserva.tokenQr);
        this.plazas.set(1);
        this.cargarJornada();
      },
      error: (err: unknown) => {
        this.vendiendo.set(false);
        this.confirmacionAbierta.set(false);
        this.errorVenta.set(extraerMensajeError(err, 'No se ha podido registrar la venta presencial.'));
        this.cargarJornada();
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

  async copiarTokenUltimo(tokenQr: string): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      return;
    }
    try {
      await navigator.clipboard.writeText(tokenQr);
      this.copiadoUltimo.set(true);
      if (this.temporizadorCopiadoUltimo !== null) {
        clearTimeout(this.temporizadorCopiadoUltimo);
      }
      this.temporizadorCopiadoUltimo = setTimeout(() => {
        this.copiadoUltimo.set(false);
      }, 2000);
    } catch {
      this.copiadoUltimo.set(false);
    }
  }

  tituloFecha(fechaIso: string): string {
    const fecha = parsearFechaLocal(fechaIso);
    if (Number.isNaN(fecha.getTime())) {
      return `Jornada · ${fechaIso}`;
    }
    return capitalizarPrimera(FORMATO_FECHA_LARGA.format(fecha));
  }

  formatearHora(hora: string): string {
    return hora.length >= 5 ? hora.slice(0, 5) : hora;
  }

  tonoBadge(jornada: JornadaResponse): UiBadgeTone {
    if (jornada.estado === 'CERRADO' || jornada.plazasLibres === 0) {
      return 'closed';
    }
    const ratioLibre = jornada.aforoMaximo > 0 ? jornada.plazasLibres / jornada.aforoMaximo : 0;
    return ratioLibre <= 0.2 ? 'warning' : 'open';
  }

  etiquetaBadge(jornada: JornadaResponse): string {
    if (jornada.estado === 'CERRADO') {
      return 'Cerrado';
    }
    if (jornada.plazasLibres === 0) {
      return 'Completo';
    }
    const ratioLibre = jornada.aforoMaximo > 0 ? jornada.plazasLibres / jornada.aforoMaximo : 0;
    return ratioLibre <= 0.2 ? 'Últimas plazas' : 'Abierto';
  }

  private ajustarPlazas(actual: JornadaResponse | null): void {
    if (!actual || actual.estado !== 'ABIERTO' || actual.plazasLibres <= 0) {
      this.plazas.set(1);
      return;
    }
    const tope = Math.max(1, Math.min(4, actual.plazasLibres));
    if (this.plazas() > tope) {
      this.plazas.set(tope);
    }
  }

  private async generarQrSvg(tokenQr: string): Promise<void> {
    try {
      const svg = await QRCode.toString(tokenQr, {
        type: 'svg',
        margin: 2,
        color: {
          dark: '#13202C',
          light: '#FFFFFF',
        },
      });
      const safe = this.sanitizer.bypassSecurityTrustHtml(svg);
      this.qrSvg.set(safe);
      this.ultimoQrSvg.set(safe);
    } catch {
      this.qrSvg.set(null);
      this.ultimoQrSvg.set(null);
    }
  }
}
