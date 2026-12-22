import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { LucideAngularModule, QrCode } from 'lucide-angular';
import { BonoResponse, TipoBono, formatearEuros } from '../bonos/bonos.models';
import { BonosService } from '../bonos/bonos.service';
import { JornadaResponse } from '../jornadas/jornadas.models';
import { JornadasService } from '../jornadas/jornadas.service';
import { CrearReservaVecinoRequest, ReservaResponse } from '../reservas/reservas.models';
import { ReservasService } from '../reservas/reservas.service';
import { extraerMensajeError } from '../shared/api-error.util';
import { ConfirmPurchaseDialogComponent, LineaResumenCompra } from '../shared/patterns/confirm-purchase-dialog.component';
import { JornadaDetailHeaderComponent } from '../shared/patterns/jornada-detail-header.component';
import { QrPassCardComponent } from '../shared/patterns/qr-pass-card.component';
import {
  AlertComponent,
  ButtonDirective,
  CardComponent,
  DialogComponent,
  PlazasStepperComponent,
  SkeletonComponent,
} from '../shared/ui';

type ModalidadSeleccionada = 'BONO' | 'TAQUILLA';

const FORMATO_FECHA_CORTA = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

function formatearFechaLocal(fechaIso: string): string {
  const [anio, mes, dia] = fechaIso.split('-').map(Number);
  return FORMATO_FECHA_CORTA.format(new Date(anio, mes - 1, dia));
}

function leerJornadaDesdeState(jornadaId: number): JornadaResponse | null {
  if (typeof history === 'undefined') {
    return null;
  }
  const estado = history.state as { jornada?: unknown } | null;
  if (!estado || typeof estado !== 'object' || !estado.jornada || typeof estado.jornada !== 'object') {
    return null;
  }
  const candidato = estado.jornada as Partial<JornadaResponse>;
  return candidato.id === jornadaId && typeof candidato.fecha === 'string'
    ? (candidato as JornadaResponse)
    : null;
}

@Component({
  selector: 'app-vecino-jornada-detail',
  standalone: true,
  imports: [
    RouterLink,
    AlertComponent,
    ButtonDirective,
    CardComponent,
    DialogComponent,
    PlazasStepperComponent,
    SkeletonComponent,
    JornadaDetailHeaderComponent,
    QrPassCardComponent,
    LucideAngularModule,
    ConfirmPurchaseDialogComponent,
  ],
  template: `
    <div class="pt-6">
      @if (cargandoJornada()) {
        <div class="grid gap-5" aria-label="Cargando detalle de la jornada">
          <ui-skeleton variant="kpi" class="w-full" />
          <div class="grid grid-cols-1 gap-6 lg:grid-cols-[1.15fr_0.85fr]">
            <ui-skeleton variant="card" />
            <ui-skeleton variant="card" />
          </div>
        </div>
      } @else if (errorCargaJornada()) {
        <div class="mx-auto grid max-w-xl gap-4 py-8">
          <ui-alert tone="error" title="Jornada no disponible" data-testid="alerta-jornada-no-encontrada">
            {{ errorCargaJornada() }}
          </ui-alert>
          <div>
            <button type="button" uiButton variant="primary" size="md" (click)="volverAJornadas()">
              Volver a días disponibles
            </button>
          </div>
        </div>
      } @else {
        @if (jornada(); as jornadaActual) {
          <div class="grid gap-6">
            <app-jornada-detail-header [jornada]="jornadaActual" (volver)="volverAJornadas()" />

            @if (reservaActiva(); as activa) {
              <ui-alert tone="success" title="Ya tienes reserva" data-testid="banner-ya-tienes-reserva">
                <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p class="m-0 text-[14px]">
                    Tienes una reserva activa para esta jornada ({{ activa.plazas }} {{ activa.plazas === 1 ? 'plaza' : 'plazas' }}).
                  </p>
                  <button
                    type="button"
                    uiButton
                    variant="primary"
                    size="sm"
                    class="shrink-0"
                    data-testid="btn-ver-qr-reserva-activa"
                    (click)="abrirQrReservaActiva()"
                  >
                    <lucide-icon [img]="qrIcon" [size]="15" [strokeWidth]="2" [absoluteStrokeWidth]="true" aria-hidden="true" />
                    <span>Ver QR del pase</span>
                  </button>
                </div>
              </ui-alert>
            }

            <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.15fr_0.85fr]">
              <div class="grid gap-5">
                <ui-card padding="md" radius="lg" class="[&>div]:p-5.5" data-testid="detalles-jornada-card">
                  <div class="grid gap-3.5">
                    <h2 class="font-display text-[19px] font-bold leading-6 text-[var(--ink)]">
                      Detalles de la jornada
                    </h2>

                    <dl class="grid">
                      <div class="flex items-center justify-between border-b border-[var(--border)] py-2.5 text-[14px]">
                        <dt class="font-semibold text-[var(--ink)]">Horario continuo</dt>
                        <dd class="tabular-nums text-[var(--ink-muted)]">
                          {{ jornadaActual.horaInicio.slice(0, 5) }}–{{ jornadaActual.horaFin.slice(0, 5) }}
                        </dd>
                      </div>
                      <div class="flex items-center justify-between border-b border-[var(--border)] py-2.5 text-[14px]">
                        <dt class="font-semibold text-[var(--ink)]">Plazas ocupadas</dt>
                        <dd class="tabular-nums text-[var(--ink-muted)]">
                          {{ jornadaActual.plazasOcupadas }} / {{ jornadaActual.aforoMaximo }}
                        </dd>
                      </div>
                      <div class="flex items-center justify-between border-b border-[var(--border)] py-2.5 text-[14px]">
                        <dt class="font-semibold text-[var(--ink)]">Plazas libres</dt>
                        <dd class="font-bold tabular-nums text-[var(--ink)]">
                          {{ jornadaActual.plazasLibres }}
                        </dd>
                      </div>
                      <div class="flex items-center justify-between border-b border-[var(--border)] py-2.5 text-[14px]">
                        <dt class="font-semibold text-[var(--ink)]">Tarifa por plaza</dt>
                        <dd class="font-bold tabular-nums text-[var(--ink)]">
                          {{ formatearEuros(jornadaActual.precioEntradaCentimos) }}
                        </dd>
                      </div>
                      <div class="flex items-center justify-between py-2.5 text-[14px]">
                        <dt class="font-semibold text-[var(--ink)]">Estado</dt>
                        <dd class="font-semibold text-[var(--ink-muted)]">
                          {{ jornadaActual.estado === 'ABIERTO' ? 'Abierta' : 'Cerrada' }}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </ui-card>

                <ui-card padding="md" radius="lg" aria-label="Normas de la jornada">
                  <div class="grid gap-2.5">
                    <h2 class="font-display text-[16px] font-bold leading-5 text-[var(--ink)]">
                      Normas de la jornada
                    </h2>
                    <ul class="m-0 grid list-none gap-2 p-0 text-[13px] leading-5 text-[var(--ink-muted)]">
                      <li>· Máx. 4 plazas por reserva (titular y acompañantes).</li>
                      <li>· 1 reserva activa por vecino y jornada diaria.</li>
                      <li>· Cancelación con reembolso hasta 2 horas antes de la apertura de la jornada.</li>
                      <li>· Pase QR inmediato de un solo uso para validar en puerta.</li>
                    </ul>
                  </div>
                </ui-card>
              </div>

              <ui-card padding="lg" radius="lg">
                <form class="grid gap-4.5" (submit)="onSubmit($event)">
                  <div class="grid gap-1">
                    <h2 class="font-display text-[20px] font-extrabold leading-6 text-[var(--ink)]">
                      Sacar pase para esta jornada
                    </h2>
                    <p class="text-[14px] text-[var(--ink-muted)]">
                      Indica cuántas personas venís y cómo quieres entrar.
                    </p>
                  </div>

                  @if (errorReserva(); as errReserva) {
                    <ui-alert tone="error" title="No se pudo confirmar la reserva" data-testid="alerta-error-reserva">
                      {{ errReserva }}
                    </ui-alert>
                  }

                  @if (jornadaActual.estado === 'CERRADO') {
                    <ui-alert tone="warning" title="Jornada cerrada">
                      Esta jornada no admite nuevas reservas en este momento.
                    </ui-alert>
                  } @else if (jornadaActual.plazasLibres === 0) {
                    <ui-alert tone="warning" title="Aforo completo">
                      No quedan plazas libres en esta jornada.
                    </ui-alert>
                  }

                  <div class="flex items-center justify-between gap-4 rounded-md bg-[var(--surface-subtle)] px-4 py-3.5">
                    <div class="grid gap-0.5">
                      <span class="text-[14px] font-bold text-[var(--ink)]">Plazas</span>
                      <span class="text-[12px] tabular-nums text-[var(--ink-muted)]">
                        Hasta {{ maxPlazas() }} {{ maxPlazas() === 1 ? 'plaza' : 'plazas' }} por operación
                      </span>
                    </div>
                    <ui-plazas-stepper
                      [value]="plazas()"
                      [max]="maxPlazas()"
                      [disabled]="!jornadaDisponible() || enviando()"
                      (valueChange)="actualizarPlazas($event)"
                    />
                  </div>

                  <fieldset class="m-0 grid gap-2.5 border-0 p-0">
                    <legend class="mb-1 text-[13px] font-bold text-[var(--ink)]">
                      Cómo vas a entrar
                    </legend>

                    <label [class]="claseModalidad('BONO')">
                      <div class="flex w-full items-center justify-between gap-2">
                        <span class="flex items-center gap-2">
                          <input
                            type="radio"
                            name="modalidad"
                            value="BONO"
                            class="h-4 w-4 accent-[var(--cobalt)]"
                            [checked]="modalidad() === 'BONO'"
                            [disabled]="bonosActivos().length === 0 || enviando()"
                            data-testid="radio-modalidad-bono"
                            (change)="seleccionarModalidad('BONO')"
                          />
                          <span class="text-[14px] font-bold text-[var(--ink)]">Usar bono activo</span>
                        </span>

                        @if (bonoRecomendado() !== null) {
                          <span
                            class="rounded-sm bg-[var(--cobalt)] px-2 py-0.5 text-[11px] font-semibold text-[var(--buoy)]"
                            data-testid="badge-bono-recomendado"
                          >
                            Recomendado
                          </span>
                        }
                      </div>

                      <div class="grid w-full gap-2">
                        @if (cargandoBonos()) {
                          <ui-skeleton variant="row" />
                        } @else if (bonosActivos().length > 0) {
                          <div class="grid gap-2" role="group" aria-label="Selecciona tu bono activo">
                            @for (bono of bonosActivos(); track bono.id) {
                              <button
                                type="button"
                                [class]="claseOpcionBono(bono.id)"
                                [disabled]="modalidad() !== 'BONO' || enviando()"
                                [attr.aria-pressed]="bonoSeleccionadoId() === bono.id"
                                [attr.data-bono-id]="bono.id"
                                data-testid="opcion-bono"
                                (click)="seleccionarBonoManual(bono.id)"
                              >
                                <span class="text-[13px] font-bold text-[var(--ink)]">
                                  {{ etiquetaTipoBono(bono.tipo) }} (#{{ bono.id }})
                                </span>
                                <span class="text-[12px] tabular-nums text-[var(--ink-muted)]">
                                  {{ bono.usosRestantes }} / {{ bono.usosTotales }} usos restantes · Caduca {{ formatearCaducidad(bono.fechaCaducidad) }}
                                </span>
                                @if (bono.usosRestantes < plazas()) {
                                  <span class="text-[12px] font-semibold text-[var(--warning)]">
                                    Saldo insuficiente para {{ plazas() }} plazas
                                  </span>
                                }
                              </button>
                            }

                            @if (!tieneBonoConSaldoSuficiente()) {
                              <p class="text-[13px] text-[var(--warning)]">
                                Ninguno de tus bonos activos tiene saldo suficiente para {{ plazas() }} plazas.
                                <a
                                  routerLink="/vecino"
                                  [queryParams]="{ tab: 'bonos' }"
                                  class="font-semibold text-[var(--cobalt)] underline underline-offset-2"
                                  data-testid="link-comprar-bono"
                                >
                                  Comprar bono de 10 o 20 baños
                                </a>
                              </p>
                            }
                          </div>
                        } @else {
                          <p class="text-[13px] text-[var(--ink-muted)]">
                            No tienes bonos activos ahora mismo.
                            <a
                              routerLink="/vecino"
                              [queryParams]="{ tab: 'bonos' }"
                              class="font-semibold text-[var(--cobalt)] underline underline-offset-2"
                              data-testid="link-comprar-bono"
                            >
                              Comprar bono de 10 o 20 baños
                            </a>
                          </p>
                        }
                      </div>
                    </label>

                    <label [class]="claseModalidadTaquilla()">
                      <input
                        type="radio"
                        name="modalidad"
                        value="TAQUILLA"
                        class="mt-0.5 h-4 w-4 accent-[var(--cobalt)]"
                        [checked]="modalidad() === 'TAQUILLA'"
                        [disabled]="enviando()"
                        data-testid="radio-modalidad-taquilla"
                        (change)="seleccionarModalidad('TAQUILLA')"
                      />
                      <div class="grid gap-0.5">
                        <span class="text-[14px] font-semibold text-[var(--ink)]">
                          Pagar al llegar en taquilla
                        </span>
                        <span class="text-[12px] tabular-nums text-[var(--ink-muted)]">
                          {{ plazas() }} × {{ formatearEuros(jornadaActual.precioEntradaCentimos) }} = {{ formatearEuros(jornadaActual.precioEntradaCentimos * plazas()) }} · Pago en puerta
                        </span>
                      </div>
                    </label>
                  </fieldset>

                  <div class="flex items-baseline justify-between gap-3 border-t border-[var(--border)] pt-3.5">
                    <span class="text-[13px] text-[var(--ink-muted)]">
                      {{ modalidad() === 'BONO' ? 'Total a descontar' : 'Total en taquilla' }}
                    </span>
                    <span class="font-display text-[20px] font-extrabold tabular-nums text-[var(--ink)]">
                      @if (modalidad() === 'BONO') {
                        {{ plazas() }} {{ plazas() === 1 ? 'uso' : 'usos' }}
                        <span class="font-sans text-[13px] font-normal text-[var(--ink-muted)]">(0,00 €)</span>
                      } @else {
                        {{ formatearEuros(totalReservaCentimos()) }}
                      }
                    </span>
                  </div>

                  <button
                    type="submit"
                    uiButton
                    variant="primary"
                    size="lg"
                    class="w-full"
                    [loading]="enviando()"
                    [disabled]="!puedeConfirmar()"
                    data-testid="btn-confirmar-reserva"
                  >
                    Confirmar reserva ({{ plazas() }} {{ plazas() === 1 ? 'plaza' : 'plazas' }})
                  </button>
                </form>
              </ui-card>
            </div>

            <app-confirm-purchase-dialog
              [open]="confirmacionAbierta()"
              title="Confirmar reserva"
              [description]="modalidad() === 'BONO' ? 'Vas a reservar usando tu bono. Confirma para descontar los usos.' : 'Revisa el importe antes de confirmar. El pago se realiza en taquilla.'"
              [lineas]="lineasConfirmacionReserva()"
              [totalEtiqueta]="modalidad() === 'BONO' ? 'Total' : 'Total a pagar en taquilla'"
              [totalValor]="formatearEuros(totalReservaCentimos())"
              [nota]="notaConfirmacionReserva()"
              [confirmLabel]="modalidad() === 'BONO' ? 'Confirmar reserva con bono' : 'Confirmar reserva'"
              [loading]="enviando()"
              (confirmed)="confirmarReserva()"
              (cancelled)="cancelarConfirmacion()"
            />
          </div>
        }
      }
    </div>

    <ui-dialog
      [open]="reservaCreada() !== null"
      title="Reserva confirmada"
      description="Ya tienes tu pase listo. Preséntalo en la entrada de la piscina."
      (closed)="cerrarDialogoQr()"
    >
      @if (reservaCreada(); as nuevaReserva) {
        <div class="flex min-w-0 flex-col gap-4">
          <app-qr-pass-card [reserva]="nuevaReserva" />

          <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" uiButton variant="secondary" size="md" (click)="cerrarDialogoQr()">
              Seguir viendo la jornada
            </button>
            <a
              uiButton
              variant="primary"
              size="md"
              routerLink="/vecino"
              [queryParams]="{ tab: 'reservas' }"
              data-testid="link-ir-a-reservas"
            >
              Ir a mis reservas
            </a>
          </div>
        </div>
      }
    </ui-dialog>
  `,
})
export class VecinoJornadaDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly jornadasService = inject(JornadasService);
  private readonly bonosService = inject(BonosService);
  private readonly reservasService = inject(ReservasService);

  readonly jornada = signal<JornadaResponse | null>(null);
  readonly cargandoJornada = signal(true);
  readonly errorCargaJornada = signal<string | null>(null);

  readonly bonos = signal<BonoResponse[]>([]);
  readonly cargandoBonos = signal(true);

  readonly plazas = signal(1);
  readonly modalidad = signal<ModalidadSeleccionada>('TAQUILLA');
  readonly bonoSeleccionadoId = signal<number | null>(null);
  readonly enviando = signal(false);
  readonly errorReserva = signal<string | null>(null);
  readonly reservaCreada = signal<ReservaResponse | null>(null);
  readonly reservaActiva = signal<ReservaResponse | null>(null);
  readonly confirmacionAbierta = signal(false);

  private modalidadTocadaPorUsuario = false;
  private bonoSeleccionadoManualmente = false;

  readonly qrIcon = QrCode;

  readonly bonosActivos = computed(() =>
    this.bonos().filter((bono) => bono.estado === 'ACTIVO'),
  );

  readonly bonoRecomendado = computed(() => {
    const plazasNecesarias = this.plazas();
    const compatibles = this.bonosActivos().filter((b) => b.usosRestantes >= plazasNecesarias);
    if (compatibles.length === 0) return null;
    return [...compatibles].sort((a, b) => a.fechaCaducidad.localeCompare(b.fechaCaducidad))[0] ?? null;
  });

  readonly jornadaDisponible = computed(() => {
    const actual = this.jornada();
    return actual !== null && actual.estado === 'ABIERTO' && actual.plazasLibres > 0;
  });

  readonly maxPlazas = computed(() => {
    const actual = this.jornada();
    if (!actual || actual.plazasLibres <= 0) {
      return 1;
    }
    return Math.min(4, actual.plazasLibres);
  });

  readonly tieneBonoConSaldoSuficiente = computed(() =>
    this.bonosActivos().some((bono) => bono.usosRestantes >= this.plazas()),
  );

  readonly puedeConfirmar = computed(() => {
    if (!this.jornadaDisponible() || this.enviando() || this.reservaActiva() !== null) {
      return false;
    }
    if (this.modalidad() === 'BONO') {
      return this.bonoSeleccionadoId() !== null;
    }
    return true;
  });

  readonly totalReservaCentimos = computed(() => {
    const j = this.jornada();
    if (!j) return 0;
    return this.modalidad() === 'BONO' ? 0 : j.precioEntradaCentimos * this.plazas();
  });

  readonly lineasConfirmacionReserva = computed<LineaResumenCompra[]>(() => {
    const j = this.jornada();
    if (!j) return [];
    const lineas: LineaResumenCompra[] = [
      { etiqueta: 'Fecha', valor: j.fecha },
      { etiqueta: 'Horario', valor: `${j.horaInicio.slice(0, 5)}-${j.horaFin.slice(0, 5)}` },
      { etiqueta: 'Plazas', valor: String(this.plazas()) },
    ];
    if (this.modalidad() === 'BONO') {
      const bono = this.bonosActivos().find((b) => b.id === this.bonoSeleccionadoId());
      lineas.push({ etiqueta: 'Modalidad', valor: bono ? `Bono #${bono.id} (${this.etiquetaTipoBono(bono.tipo)})` : 'Bono' });
      lineas.push({ etiqueta: 'Usos a descontar', valor: String(this.plazas()) });
    } else {
      lineas.push({ etiqueta: 'Precio por plaza', valor: formatearEuros(j.precioEntradaCentimos) });
      lineas.push({ etiqueta: 'Modalidad', valor: 'Pago en taquilla' });
    }
    return lineas;
  });

  readonly notaConfirmacionReserva = computed(() =>
    this.modalidad() === 'BONO'
      ? 'Se descontarán usos del bono. Sin cobro en taquilla.'
      : 'Pago simulado: se abonará en taquilla al llegar.',
  );

  protected formatearEuros = formatearEuros;

  ngOnInit(): void {
    const idParam = Number(this.route.snapshot.paramMap.get('id'));

    if (!Number.isInteger(idParam) || idParam <= 0) {
      this.cargandoJornada.set(false);
      this.errorCargaJornada.set('El identificador de la jornada no es válido.');
      return;
    }

    const desdeState = leerJornadaDesdeState(idParam);
    if (desdeState) {
      this.jornada.set(desdeState);
      this.cargandoJornada.set(false);
    } else {
      this.cargarJornadaPorId(idParam);
    }

    this.cargarBonos();
    this.cargarReservaActiva(idParam);
  }

  volverAJornadas(): void {
    void this.router.navigate(['/vecino'], { queryParams: { tab: 'jornadas' } });
  }

  actualizarPlazas(valor: number): void {
    this.plazas.set(valor);
    this.errorReserva.set(null);
    this.sincronizarSeleccionBono();
  }

  seleccionarModalidad(nueva: ModalidadSeleccionada): void {
    this.modalidadTocadaPorUsuario = true;
    this.modalidad.set(nueva);
    this.errorReserva.set(null);

    if (nueva === 'BONO' && this.bonoSeleccionadoId() === null) {
      this.sincronizarSeleccionBono();
    }
  }

  seleccionarBonoManual(bonoId: number): void {
    this.bonoSeleccionadoId.set(bonoId);
    this.bonoSeleccionadoManualmente = true;
    this.errorReserva.set(null);
  }

  formatearCaducidad(fechaIso: string): string {
    return formatearFechaLocal(fechaIso);
  }

  claseOpcionBono(bonoId: number): string {
    const base =
      'grid w-full cursor-pointer gap-0.5 rounded-md border px-3 py-2.5 text-left transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cobalt)] disabled:cursor-not-allowed disabled:opacity-60';
    const seleccionado =
      this.bonoSeleccionadoId() === bonoId
        ? 'border-[var(--cobalt)] bg-[var(--surface)]'
        : 'border-[var(--border)] bg-[var(--surface)]/80 hover:border-[var(--border-strong)]';
    return `${base} ${seleccionado}`;
  }

  etiquetaTipoBono(tipo: TipoBono): string {
    return tipo === 'DIEZ_BANOS' ? 'Bono 10 baños' : 'Bono 20 baños';
  }

  claseModalidad(opcion: ModalidadSeleccionada): string {
    const base =
      'grid cursor-pointer gap-2.5 rounded-md p-3.5 transition-colors duration-150 ease-out';
    const estado =
      this.modalidad() === opcion
        ? 'border-2 border-[var(--cobalt)] bg-[var(--surface-subtle)]'
        : 'border border-[var(--border-strong)] bg-[var(--surface)]';
    const opacidad = opcion === 'BONO' && this.bonosActivos().length === 0 ? 'opacity-65' : '';
    return `${base} ${estado} ${opacidad}`.trim();
  }

  claseModalidadTaquilla(): string {
    const base =
      'flex cursor-pointer items-start gap-2.5 rounded-md p-3.5 transition-colors duration-150 ease-out';
    const estado =
      this.modalidad() === 'TAQUILLA'
        ? 'border-2 border-[var(--cobalt)] bg-[var(--surface-subtle)]'
        : 'border border-[var(--border-strong)] bg-[var(--surface)]';
    return `${base} ${estado}`;
  }

  onSubmit(event: Event): void {
    event.preventDefault();
    this.abrirConfirmacion();
  }

  abrirConfirmacion(): void {
    if (!this.puedeConfirmar()) return;
    this.errorReserva.set(null);
    this.confirmacionAbierta.set(true);
  }

  cancelarConfirmacion(): void {
    if (this.enviando()) return;
    this.confirmacionAbierta.set(false);
  }

  confirmarReserva(): void {
    const actual = this.jornada();
    if (!actual || !this.puedeConfirmar()) {
      return;
    }

    this.enviando.set(true);
    this.errorReserva.set(null);

    const usarBono = this.modalidad() === 'BONO';
    const recomendado = this.bonoRecomendado();
    const seleccionadoEsRecomendadoAuto =
      usarBono &&
      !this.bonoSeleccionadoManualmente &&
      recomendado !== null &&
      this.bonoSeleccionadoId() === recomendado.id;

    const payload: CrearReservaVecinoRequest = {
      jornadaId: actual.id,
      plazas: this.plazas(),
      bonoId: usarBono ? this.bonoSeleccionadoId() : null,
      ...(seleccionadoEsRecomendadoAuto ? { usarBonoAutomatico: true } : {}),
    };

    this.reservasService.reservar(payload).subscribe({
      next: (reserva) => {
        this.enviando.set(false);
        this.confirmacionAbierta.set(false);
        this.reservaActiva.set(reserva);
        this.reservaCreada.set(reserva);
        this.refrescarJornadaActual(actual.id);
        this.cargarBonos();
      },
      error: (err) => {
        this.enviando.set(false);
        this.confirmacionAbierta.set(false);
        this.errorReserva.set(
          extraerMensajeError(err, 'No se ha podido completar la reserva en esta jornada.'),
        );
        this.refrescarJornadaActual(actual.id);
      },
    });
  }

  cerrarDialogoQr(): void {
    this.reservaCreada.set(null);
  }

  abrirQrReservaActiva(): void {
    const activa = this.reservaActiva();
    if (activa) {
      this.reservaCreada.set(activa);
    }
  }

  private cargarReservaActiva(jornadaId: number): void {
    this.reservasService.listarPropias().subscribe({
      next: (reservas) => {
        const activa =
          reservas.find((r) => r.jornadaId === jornadaId && r.estado === 'ACTIVA') ?? null;
        this.reservaActiva.set(activa);
      },
      error: () => {
        // Silencioso: si falla la consulta auxiliar no bloquea la ficha.
      },
    });
  }

  private cargarJornadaPorId(jornadaId: number): void {
    this.cargandoJornada.set(true);
    this.errorCargaJornada.set(null);

    this.jornadasService.obtenerPorId(jornadaId).subscribe({
      next: (jornada) => {
        this.jornada.set(jornada);
        this.ajustarPlazasAlLimite(jornada);
        this.cargandoJornada.set(false);
      },
      error: (err) => {
        this.errorCargaJornada.set(extraerMensajeError(err, 'No se pudo cargar la información de la jornada.'));
        this.cargandoJornada.set(false);
      },
    });
  }

  private refrescarJornadaActual(jornadaId: number): void {
    this.jornadasService.obtenerPorId(jornadaId).subscribe({
      next: (actualizada) => {
        this.jornada.set(actualizada);
        this.ajustarPlazasAlLimite(actualizada);
      },
      error: () => {
        // Si falla la recarga silenciosa conservamos el estado visible sin ocultar el error principal.
      },
    });
  }

  private cargarBonos(): void {
    this.cargandoBonos.set(true);
    this.bonosService.listarPropios().subscribe({
      next: (lista) => {
        this.bonos.set(lista);
        this.cargandoBonos.set(false);
        this.sincronizarSeleccionBono();
      },
      error: () => {
        this.cargandoBonos.set(false);
      },
    });
  }

  private sincronizarSeleccionBono(): void {
    const activos = this.bonosActivos();
    if (activos.length === 0) {
      this.bonoSeleccionadoId.set(null);
      if (!this.modalidadTocadaPorUsuario) this.modalidad.set('TAQUILLA');
      return;
    }

    const plazasNecesarias = this.plazas();
    const compatibles = activos.filter((b) => b.usosRestantes >= plazasNecesarias);
    const recomendado = compatibles.length > 0
      ? [...compatibles].sort((a, b) => a.fechaCaducidad.localeCompare(b.fechaCaducidad))[0]
      : null;

    const seleccionadoActual = this.bonoSeleccionadoId();
    const seleccionadoSigueActivo = activos.some((b) => b.id === seleccionadoActual);

    if (!this.bonoSeleccionadoManualmente) {
      const elegido = recomendado ?? activos[0];
      this.bonoSeleccionadoId.set(elegido.id);
    } else if (!seleccionadoSigueActivo) {
      const elegido = recomendado ?? activos[0];
      this.bonoSeleccionadoId.set(elegido.id);
      this.bonoSeleccionadoManualmente = false;
    }

    if (!this.modalidadTocadaPorUsuario) {
      this.modalidad.set('BONO');
    }
  }

  private ajustarPlazasAlLimite(jornada: JornadaResponse): void {
    const limite = Math.min(4, Math.max(1, jornada.plazasLibres));
    if (this.plazas() > limite) {
      this.plazas.set(limite);
    }
  }
}
