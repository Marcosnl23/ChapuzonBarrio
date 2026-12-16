import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  Clock,
  CreditCard,
  LucideAngularModule,
  QrCode,
  ShieldCheck,
  Ticket,
  Users,
} from 'lucide-angular';
import { BonoResponse, TipoBono, formatearEuros } from '../bonos/bonos.models';
import { BonosService } from '../bonos/bonos.service';
import { JornadaResponse } from '../jornadas/jornadas.models';
import { ConfirmPurchaseDialogComponent, LineaResumenCompra } from '../shared/patterns/confirm-purchase-dialog.component';
import { JornadasService } from '../jornadas/jornadas.service';
import { CrearReservaVecinoRequest, ReservaResponse } from '../reservas/reservas.models';
import { ReservasService } from '../reservas/reservas.service';
import { extraerMensajeError } from '../shared/api-error.util';
import { JornadaDetailHeaderComponent } from '../shared/patterns/jornada-detail-header.component';
import { QrPassCardComponent } from '../shared/patterns/qr-pass-card.component';
import {
  AlertComponent,
  BadgeComponent,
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
    BadgeComponent,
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
    <div>
      @if (cargandoJornada()) {
        <div class="mx-auto grid max-w-2xl gap-5" aria-label="Cargando detalle de la jornada">
          <div class="flex items-center justify-between gap-4">
            <ui-skeleton variant="row" class="max-w-md" />
            <ui-skeleton variant="kpi" />
          </div>
          <ui-skeleton variant="card" />
        </div>
      } @else if (errorCargaJornada()) {
        <div class="mx-auto grid max-w-xl gap-4 py-8">
          <ui-alert tone="error" title="Jornada no disponible" data-testid="alerta-jornada-no-encontrada">
            {{ errorCargaJornada() }}
          </ui-alert>
          <div>
            <button type="button" uiButton variant="primary" size="md" (click)="volverAJornadas()">
              Volver a jornadas
            </button>
          </div>
        </div>
      } @else {
        @if (jornada(); as jornadaActual) {
        <div class="mx-auto grid max-w-2xl gap-5">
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

          <ui-card padding="lg" radius="xl">
            <form class="grid gap-5" (submit)="onSubmit($event)">
              <div class="grid gap-1">
                <h2 class="text-[1.125rem] font-bold tracking-[-0.02em] text-[var(--ink)]">
                  Sacar pase para esta jornada
                </h2>
                <p class="text-[14px] text-[var(--ink-muted)]">
                  Indica cuántas personas venís y si usas bono o pagas en taquilla.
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

              <div class="flex items-center justify-between gap-4 rounded-[12px] bg-[var(--surface-subtle)] p-3.5">
                <div class="grid gap-0.5">
                  <span class="text-[13px] font-semibold text-[var(--ink)]">Plazas</span>
                  <span class="text-[13px] tabular-nums text-[var(--ink-muted)]">
                    Hasta {{ maxPlazas() }} {{ maxPlazas() === 1 ? 'plaza' : 'plazas' }} (titular y acompañantes)
                  </span>
                </div>
                <ui-plazas-stepper
                  [value]="plazas()"
                  [max]="maxPlazas()"
                  [disabled]="!jornadaDisponible() || enviando()"
                  (valueChange)="actualizarPlazas($event)"
                />
              </div>

              <fieldset class="m-0 grid gap-3 border-0 p-0">
                <legend class="mb-2 text-[13px] font-semibold text-[var(--ink)]">
                  Cómo vas a entrar
                </legend>

                <label
                  [class]="claseModalidad('BONO')"
                >
                  <input
                    type="radio"
                    name="modalidad"
                    value="BONO"
                    class="mt-1 h-4 w-4 accent-[var(--primary)]"
                    [checked]="modalidad() === 'BONO'"
                    [disabled]="bonosActivos().length === 0 || enviando()"
                    data-testid="radio-modalidad-bono"
                    (change)="seleccionarModalidad('BONO')"
                  />
                  <div class="grid min-w-0 flex-1 gap-1.5">
                    <span class="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--ink)]">
                      <lucide-icon [img]="ticketIcon" [size]="15" [strokeWidth]="2" [absoluteStrokeWidth]="true" aria-hidden="true" />
                      <span>Usar bono activo</span>
                    </span>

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
                            <div class="flex flex-wrap items-center justify-between gap-1.5">
                              <span class="text-[13px] font-semibold text-[var(--ink)]">
                                {{ etiquetaTipoBono(bono.tipo) }}
                              </span>
                              @if (bono.id === bonoRecomendado()?.id) {
                                <ui-badge tone="info" data-testid="badge-bono-recomendado">Recomendado</ui-badge>
                              }
                            </div>
                            <span class="text-[12px] tabular-nums text-[var(--ink-muted)]">
                              {{ bono.usosRestantes }}/{{ bono.usosTotales }} usos · Caduca {{ formatearCaducidad(bono.fechaCaducidad) }}
                            </span>
                            @if (bono.usosRestantes < plazas()) {
                              <span class="text-[12px] font-medium text-[var(--warning)]">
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
                              class="font-semibold text-[var(--primary)] underline underline-offset-2"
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
                          class="font-semibold text-[var(--primary)] underline underline-offset-2"
                          data-testid="link-comprar-bono"
                        >
                          Comprar bono de 10 o 20 baños
                        </a>
                      </p>
                    }
                  </div>
                </label>

                <label
                  [class]="claseModalidad('TAQUILLA')"
                >
                  <input
                    type="radio"
                    name="modalidad"
                    value="TAQUILLA"
                    class="mt-1 h-4 w-4 accent-[var(--primary)]"
                    [checked]="modalidad() === 'TAQUILLA'"
                    [disabled]="enviando()"
                    data-testid="radio-modalidad-taquilla"
                    (change)="seleccionarModalidad('TAQUILLA')"
                  />
                  <div class="grid gap-0.5">
                    <span class="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--ink)]">
                      <lucide-icon [img]="creditCardIcon" [size]="15" [strokeWidth]="2" [absoluteStrokeWidth]="true" aria-hidden="true" />
                      <span>Pagar al llegar en taquilla</span>
                    </span>
                    <span class="text-[13px] text-[var(--ink-muted)]">
                      Reserva tu plaza ahora y págala en la entrada de la piscina.
                    </span>
                  </div>
                </label>
              </fieldset>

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

          <ul
            class="grid gap-2.5 rounded-[16px] border border-[var(--border)]/70 bg-[var(--surface-subtle)]/70 px-4 py-3.5 text-[13px] leading-[1.4] text-[var(--ink-muted)] sm:grid-cols-2"
            aria-label="Normas de la jornada"
          >
            <li class="flex items-start gap-2">
              <lucide-icon
                class="mt-0.5 shrink-0 text-[var(--primary)]"
                [img]="usersIcon"
                [size]="15"
                [strokeWidth]="1.75"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
              />
              <span><strong class="font-semibold text-[var(--ink)]">Máx. 4 plazas</strong> por reserva.</span>
            </li>
            <li class="flex items-start gap-2">
              <lucide-icon
                class="mt-0.5 shrink-0 text-[var(--primary)]"
                [img]="shieldCheckIcon"
                [size]="15"
                [strokeWidth]="1.75"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
              />
              <span><strong class="font-semibold text-[var(--ink)]">1 reserva activa</strong> por vecino y jornada.</span>
            </li>
            <li class="flex items-start gap-2">
              <lucide-icon
                class="mt-0.5 shrink-0 text-[var(--primary)]"
                [img]="clockIcon"
                [size]="15"
                [strokeWidth]="1.75"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
              />
              <span>Devolución del bono si cancelas <strong class="font-semibold text-[var(--ink)]">hasta 2 horas antes de la apertura de la jornada</strong>.</span>
            </li>
            <li class="flex items-start gap-2">
              <lucide-icon
                class="mt-0.5 shrink-0 text-[var(--primary)]"
                [img]="qrIcon"
                [size]="15"
                [strokeWidth]="1.75"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
              />
              <span><strong class="font-semibold text-[var(--ink)]">Pase QR inmediato</strong> para validar en puerta.</span>
            </li>
          </ul>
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

  readonly clockIcon = Clock;
  readonly creditCardIcon = CreditCard;
  readonly qrIcon = QrCode;
  readonly shieldCheckIcon = ShieldCheck;
  readonly ticketIcon = Ticket;
  readonly usersIcon = Users;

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
      'grid w-full gap-0.5 rounded-[10px] border px-3 py-2 text-left transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-60';
    const seleccionado =
      this.bonoSeleccionadoId() === bonoId
        ? 'border-[var(--primary)] bg-[var(--surface)] shadow-[0_1px_2px_rgba(11,93,115,0.08)]'
        : 'border-[var(--border)] bg-[var(--surface)]/70 hover:border-[var(--primary)]/50';
    return `${base} ${seleccionado}`;
  }

  etiquetaTipoBono(tipo: TipoBono): string {
    return tipo === 'DIEZ_BANOS' ? 'Bono 10 baños' : 'Bono 20 baños';
  }

  claseModalidad(opcion: ModalidadSeleccionada): string {
    const base =
      'flex cursor-pointer items-start gap-3 rounded-[12px] border p-3.5 transition-colors duration-150 ease-out';
    const estado =
      this.modalidad() === opcion
        ? 'border-[var(--primary)] bg-[var(--primary-soft)]/50'
        : 'border-[var(--border)] bg-[var(--surface)]';
    const opacidad = opcion === 'BONO' && this.bonosActivos().length === 0 ? 'opacity-65' : '';
    return `${base} ${estado} ${opacidad}`.trim();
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
