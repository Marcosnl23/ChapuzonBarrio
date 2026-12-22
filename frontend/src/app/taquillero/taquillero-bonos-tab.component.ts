import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BadgeCheck,
  Calendar,
  LucideAngularModule,
  Mail,
  Plus,
  Search,
  Ticket,
} from 'lucide-angular';
import { BonoResponse, EstadoBono, PreciosResponse, TipoBono, formatearEuros, precioBono } from '../bonos/bonos.models';
import { BonosService } from '../bonos/bonos.service';
import { extraerMensajeError } from '../shared/api-error.util';
import { ConfirmPurchaseDialogComponent, LineaResumenCompra } from '../shared/patterns/confirm-purchase-dialog.component';
import {
  AlertComponent,
  BadgeComponent,
  ButtonDirective,
  CardComponent,
  FieldComponent,
  InputDirective,
  SkeletonComponent,
  UiBadgeTone,
} from '../shared/ui';

@Component({
  selector: 'app-taquillero-bonos-tab',
  standalone: true,
  imports: [
    FormsModule,
    LucideAngularModule,
    AlertComponent,
    BadgeComponent,
    ButtonDirective,
    CardComponent,
    FieldComponent,
    InputDirective,
    SkeletonComponent,
    ConfirmPurchaseDialogComponent,
  ],
  template: `
    <section class="grid gap-5" aria-labelledby="taquillero-bonos-titulo">
      <div>
        <h2
          id="taquillero-bonos-titulo"
          class="font-display text-[22px] font-extrabold leading-tight tracking-[-0.02em] text-[var(--ink)]"
        >
          Gestión de bonos de vecinos
        </h2>
        <p class="mt-0.5 text-[14px] text-[var(--ink-muted)]">
          Consulta el saldo de baños por correo electrónico y emite nuevos bonos presenciales en taquilla.
        </p>
      </div>

      <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.2fr_0.85fr]">
        <ui-card padding="lg" radius="lg">
          <div class="grid gap-5">
            <div>
              <h3 class="font-display text-[18px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                Consultar bonos de vecino
              </h3>
              <p class="mt-0.5 text-[14px] text-[var(--ink-muted)]">
                Introduce el correo registrado del vecino para ver sus bonos activos, agotados o caducados.
              </p>
            </div>

            <form
              class="flex flex-col gap-3 sm:flex-row sm:items-end"
              (ngSubmit)="buscarBonos()"
              data-testid="form-buscar-bonos"
              novalidate
            >
              <div class="flex-1">
                <ui-field
                  label="Correo del vecino"
                  forId="bonos-email-consulta"
                  [error]="errorCampoBusqueda()"
                >
                  <lucide-icon
                    uiFieldIcon
                    [img]="mailIcon"
                    [size]="16"
                    [strokeWidth]="2"
                    [absoluteStrokeWidth]="true"
                  />
                  <input
                    id="bonos-email-consulta"
                    name="emailConsulta"
                    type="email"
                    uiInput
                    class="pl-10"
                    placeholder="vecino@demo.es"
                    [value]="emailConsulta()"
                    (input)="alCambiarEmailConsulta($any($event.target).value)"
                    [attr.aria-invalid]="errorCampoBusqueda() ? 'true' : null"
                    data-testid="bonos-buscar-input"
                  />
                </ui-field>
              </div>

              <button
                type="submit"
                uiButton
                variant="primary"
                size="md"
                [loading]="buscando()"
                [disabled]="buscando()"
                data-testid="bonos-buscar-btn"
              >
                <lucide-icon [img]="searchIcon" [size]="16" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                <span>Buscar</span>
              </button>
            </form>

            @if (errorBusqueda()) {
              <ui-alert tone="error" data-testid="bonos-error-busqueda">
                {{ errorBusqueda() }}
              </ui-alert>
            }

            @if (buscando()) {
              <div class="grid gap-3" data-testid="bonos-skeletons">
                <ui-skeleton variant="row" />
                <ui-skeleton variant="row" />
              </div>
            } @else if (emailConsultado() === null) {
              <div
                class="rounded-md border border-dashed border-[var(--border-strong)] bg-[var(--background)] px-5 py-6 text-center"
                data-testid="bonos-estado-inicial"
              >
                <p class="text-[14px] text-[var(--ink-muted)]">
                  Introduce un correo electrónico y pulsa «Buscar» para revisar el historial de bonos.
                </p>
              </div>
            } @else if (bonos().length === 0) {
              <div
                class="grid justify-items-center gap-2 rounded-md border border-dashed border-[var(--border-strong)] bg-[var(--background)] px-5 py-6 text-center"
                data-testid="bonos-lista-vacia"
              >
                <p class="font-display text-[16px] font-bold text-[var(--ink)]">
                  Sin bonos registrados para {{ emailConsultado() }}
                </p>
                <p class="text-[14px] text-[var(--ink-muted)]">
                  Puedes emitir un bono presencial de 10 o 20 baños desde el panel contiguo.
                </p>
              </div>
            } @else {
              <div class="grid gap-4">
                <div
                  class="flex flex-wrap items-center justify-between gap-2 rounded-md bg-[var(--cobalt)] px-[18px] py-3.5 text-white"
                >
                  <span class="text-[13px] font-semibold text-white/85">
                    Saldo disponible de {{ emailConsultado() }}
                  </span>
                  <span class="font-display tabular-nums text-[20px] font-extrabold text-[var(--buoy)]">
                    {{ totalUsosDisponibles() }}
                    {{ totalUsosDisponibles() === 1 ? 'baño' : 'baños' }}
                  </span>
                </div>

                <ul class="grid gap-3" data-testid="bonos-resultados">
                  @for (bono of bonos(); track bono.id) {
                    <li
                      class="grid gap-3 rounded-md border border-[var(--border)] bg-[var(--surface)] p-4"
                      [attr.data-testid]="'bono-item-' + bono.id"
                    >
                      <div class="flex flex-wrap items-start justify-between gap-2">
                        <div class="flex items-center gap-2.5">
                          <span
                            class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--neutral-soft)] text-[var(--cobalt)]"
                            aria-hidden="true"
                          >
                            <lucide-icon
                              [img]="ticketIcon"
                              [size]="18"
                              [strokeWidth]="2"
                              [absoluteStrokeWidth]="true"
                            />
                          </span>
                          <div>
                            <p class="font-display text-[15px] font-bold text-[var(--ink)]">
                              {{ etiquetaTipo(bono.tipo) }}
                            </p>
                            <p class="font-mono text-[12px] text-[var(--ink-muted)]">
                              Bono #{{ bono.id }}
                            </p>
                          </div>
                        </div>

                        <ui-badge [tone]="tonoEstado(bono.estado)" [dot]="true">
                          {{ etiquetaEstado(bono.estado) }}
                        </ui-badge>
                      </div>

                      <div class="grid gap-1.5">
                        <div class="flex items-center justify-between text-[13px]">
                          <span class="text-[var(--ink-muted)]">Usos restantes</span>
                          <span class="tabular-nums font-bold text-[var(--ink)]">
                            {{ bono.usosRestantes }} / {{ bono.usosTotales }}
                          </span>
                        </div>
                        <div
                          class="h-[7px] w-full overflow-hidden rounded-sm bg-[var(--neutral-soft)]"
                          aria-hidden="true"
                        >
                          <div
                            class="h-full rounded-sm transition-[width] duration-200 ease-out"
                            [class.bg-[var(--open)]]="bono.estado === 'ACTIVO'"
                            [class.bg-[var(--border-strong)]]="bono.estado === 'AGOTADO'"
                            [class.bg-[var(--closed)]]="bono.estado === 'CADUCADO'"
                            [style.width.%]="porcentajeRestante(bono)"
                          ></div>
                        </div>
                      </div>

                      <div
                        class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[var(--ink-muted)]"
                      >
                        <span class="inline-flex items-center gap-1 tabular-nums">
                          <lucide-icon
                            [img]="calendarIcon"
                            [size]="13"
                            [strokeWidth]="1.75"
                            [absoluteStrokeWidth]="true"
                          />
                          Compra: {{ bono.fechaCompra }}
                        </span>
                        <span class="tabular-nums">Caducidad: {{ bono.fechaCaducidad }}</span>
                      </div>
                    </li>
                  }
                </ul>
              </div>
            }
          </div>
        </ui-card>

        <ui-card padding="lg" radius="lg">
          <div class="grid gap-5">
            <div>
              <h3 class="font-display text-[18px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                Emitir bono presencial
              </h3>
              <p class="mt-0.5 text-[14px] text-[var(--ink-muted)]">
                Emisión directa en taquilla (simulada · validez de 90 días, sin cobro con tarjeta).
              </p>
            </div>

            @if (mensajeEmision()) {
              <ui-alert tone="success" data-testid="bonos-exito-emision">
                {{ mensajeEmision() }}
              </ui-alert>
            }

            @if (errorEmision()) {
              <ui-alert tone="error" data-testid="bonos-error-emision">
                {{ errorEmision() }}
              </ui-alert>
            }

            <form
              class="grid gap-4"
              (ngSubmit)="solicitarEmision()"
              data-testid="form-emitir-bono"
              novalidate
            >
              <ui-field
                label="Correo del vecino destinatario"
                forId="bonos-email-emision"
                hint="Debe corresponder a una cuenta con rol VECINO."
                [error]="errorCampoEmision()"
              >
                <lucide-icon
                  uiFieldIcon
                  [img]="mailIcon"
                  [size]="16"
                  [strokeWidth]="2"
                  [absoluteStrokeWidth]="true"
                />
                <input
                  id="bonos-email-emision"
                  name="emailEmision"
                  type="email"
                  uiInput
                  class="pl-10"
                  placeholder="vecino@demo.es"
                  [value]="emailEmision()"
                  (input)="alCambiarEmailEmision($any($event.target).value)"
                  [attr.aria-invalid]="errorCampoEmision() ? 'true' : null"
                  data-testid="bonos-emitir-email-input"
                />
              </ui-field>

              <div class="grid gap-2">
                <div class="flex items-baseline justify-between gap-2">
                  <span class="text-[13px] font-semibold text-[var(--ink)]">Modalidad del bono</span>
                  <span class="text-[13px] text-[var(--ink-muted)]">
                    Precio:
                    <span class="font-bold tabular-nums text-[var(--ink)]" data-testid="precio-emision-seleccionado">
                      {{ formatearEuros(totalEmisionCentimos()) }}
                    </span>
                  </span>
                </div>
                <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Tipo de bono">
                  <button
                    type="button"
                    role="radio"
                    [attr.aria-checked]="tipoEmision() === 'DIEZ_BANOS'"
                    (click)="tipoEmision.set('DIEZ_BANOS')"
                    data-testid="bono-tipo-10"
                    [class]="clasesOpcionTipo('DIEZ_BANOS')"
                  >
                    <span class="font-display tabular-nums text-[16px] font-extrabold text-[var(--ink)]">
                      10 baños
                    </span>
                    <span class="font-display tabular-nums text-[14px] font-bold text-[var(--cobalt)]">
                      {{ precioTipoTexto('DIEZ_BANOS') }}
                    </span>
                    <span class="text-[12px] text-[var(--ink-muted)]">Validez 90 días</span>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    [attr.aria-checked]="tipoEmision() === 'VEINTE_BANOS'"
                    (click)="tipoEmision.set('VEINTE_BANOS')"
                    data-testid="bono-tipo-20"
                    [class]="clasesOpcionTipo('VEINTE_BANOS')"
                  >
                    <span class="font-display tabular-nums text-[16px] font-extrabold text-[var(--ink)]">
                      20 baños
                    </span>
                    <span class="font-display tabular-nums text-[14px] font-bold text-[var(--cobalt)]">
                      {{ precioTipoTexto('VEINTE_BANOS') }}
                    </span>
                    <span class="text-[12px] text-[var(--ink-muted)]">Validez 90 días</span>
                  </button>
                </div>
              </div>

              <button
                type="submit"
                uiButton
                variant="primary"
                size="lg"
                class="mt-1 w-full"
                [loading]="emitiendo()"
                [disabled]="emitiendo()"
                data-testid="bonos-emitir-btn"
              >
                <lucide-icon [img]="emitIcon" [size]="18" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                <span>Emitir bono</span>
              </button>
            </form>
          </div>
        </ui-card>
      </div>
    </section>

    <app-confirm-purchase-dialog
      [open]="confirmacionAbierta()"
      title="Confirmar emisión de bono"
      description="Revisa los datos antes de emitir el bono. El cobro es simulado (taquilla)."
      [lineas]="lineasConfirmacionEmision()"
      totalEtiqueta="Total a cobrar"
      [totalValor]="formatearEuros(totalEmisionCentimos())"
      confirmLabel="Confirmar emisión"
      [loading]="emitiendo()"
      (confirmed)="emitirBono()"
      (cancelled)="cancelarEmision()"
    />
  `,
})
export class TaquilleroBonosTabComponent implements OnInit {
  private readonly bonosService = inject(BonosService);

  readonly mailIcon = Mail;
  readonly searchIcon = Search;
  readonly ticketIcon = Ticket;
  readonly calendarIcon = Calendar;
  readonly emitIcon = BadgeCheck;
  readonly plusIcon = Plus;

  readonly emailConsulta = signal('');
  readonly emailConsultado = signal<string | null>(null);
  readonly bonos = signal<BonoResponse[]>([]);
  readonly buscando = signal(false);
  readonly errorCampoBusqueda = signal<string | null>(null);
  readonly errorBusqueda = signal<string | null>(null);

  readonly emailEmision = signal('');
  readonly tipoEmision = signal<TipoBono>('DIEZ_BANOS');
  readonly emitiendo = signal(false);
  readonly errorCampoEmision = signal<string | null>(null);
  readonly errorEmision = signal<string | null>(null);
  readonly mensajeEmision = signal<string | null>(null);
  readonly precios = signal<PreciosResponse | null>(null);
  readonly confirmacionAbierta = signal(false);

  readonly totalUsosDisponibles = computed(() =>
    this.bonos()
      .filter((bono) => bono.estado === 'ACTIVO')
      .reduce((acumulado, bono) => acumulado + bono.usosRestantes, 0),
  );

  readonly totalEmisionCentimos = computed(() => precioBono(this.tipoEmision(), this.precios()) ?? 0);
  readonly lineasConfirmacionEmision = computed<LineaResumenCompra[]>(() => [
    { etiqueta: 'Vecino', valor: this.emailEmision().trim() || '—' },
    { etiqueta: 'Bono', valor: this.etiquetaTipo(this.tipoEmision()) },
    { etiqueta: 'Usos incluidos', valor: this.tipoEmision() === 'DIEZ_BANOS' ? '10 baños' : '20 baños' },
    { etiqueta: 'Validez', valor: '90 días' },
  ]);
  protected formatearEuros = formatearEuros;

  ngOnInit(): void {
    this.bonosService.listarPrecios().subscribe({ next: (p) => this.precios.set(p), error: () => undefined });
  }

  precioTipoTexto(tipo: TipoBono): string {
    const importe = precioBono(tipo, this.precios());
    return importe === null ? '—' : formatearEuros(importe);
  }

  alCambiarEmailConsulta(valor: string): void {
    this.emailConsulta.set(valor);
    if (this.errorCampoBusqueda()) {
      this.errorCampoBusqueda.set(null);
    }
  }

  alCambiarEmailEmision(valor: string): void {
    this.emailEmision.set(valor);
    if (this.errorCampoEmision()) {
      this.errorCampoEmision.set(null);
    }
  }

  buscarBonos(): void {
    const email = this.emailConsulta().trim();
    if (!email) {
      this.errorCampoBusqueda.set('Introduce el correo del vecino para consultar sus bonos.');
      return;
    }

    this.errorCampoBusqueda.set(null);
    this.errorBusqueda.set(null);
    this.emailEmision.set(email);
    this.consultarPorEmail(email);
  }

  solicitarEmision(): void {
    const email = this.emailEmision().trim();
    if (!email) {
      this.errorCampoEmision.set('Introduce el correo del vecino destinatario.');
      return;
    }
    this.errorCampoEmision.set(null);
    this.errorEmision.set(null);
    this.mensajeEmision.set(null);
    this.confirmacionAbierta.set(true);
  }

  cancelarEmision(): void {
    if (this.emitiendo()) return;
    this.confirmacionAbierta.set(false);
  }

  emitirBono(): void {
    const email = this.emailEmision().trim();
    if (!email) {
      this.errorCampoEmision.set('Introduce el correo del vecino destinatario.');
      return;
    }

    this.errorCampoEmision.set(null);
    this.errorEmision.set(null);
    this.mensajeEmision.set(null);
    this.emitiendo.set(true);

    this.bonosService.emitirEnTaquilla({ emailVecino: email, tipo: this.tipoEmision() }).subscribe({
      next: (emitido) => {
        this.emitiendo.set(false);
        this.confirmacionAbierta.set(false);
        this.mensajeEmision.set(`${this.etiquetaTipo(emitido.tipo)} (#${emitido.id}) emitido correctamente para ${email}.`);
        this.emailConsulta.set(email);
        this.consultarPorEmail(email);
      },
      error: (err: unknown) => {
        this.emitiendo.set(false);
        this.confirmacionAbierta.set(false);
        this.errorEmision.set(extraerMensajeError(err, 'No se ha podido emitir el bono presencial.'));
      },
    });
  }

  etiquetaTipo(tipo: TipoBono): string {
    return tipo === 'DIEZ_BANOS' ? 'Bono de 10 baños' : 'Bono de 20 baños';
  }

  etiquetaEstado(estado: EstadoBono): string {
    switch (estado) {
      case 'ACTIVO':
        return 'Activo';
      case 'AGOTADO':
        return 'Agotado';
      case 'CADUCADO':
        return 'Caducado';
    }
  }

  tonoEstado(estado: EstadoBono): UiBadgeTone {
    switch (estado) {
      case 'ACTIVO':
        return 'open';
      case 'AGOTADO':
        return 'neutral';
      case 'CADUCADO':
        return 'closed';
    }
  }

  porcentajeRestante(bono: BonoResponse): number {
    if (bono.usosTotales <= 0) {
      return 0;
    }
    return Math.min(100, Math.max(0, (bono.usosRestantes / bono.usosTotales) * 100));
  }

  clasesOpcionTipo(tipo: TipoBono): string {
    const base =
      'grid cursor-pointer gap-1 rounded-md border-2 p-3.5 text-left transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cobalt)]';
    return this.tipoEmision() === tipo
      ? `${base} border-[var(--cobalt)] bg-[var(--surface-subtle)]`
      : `${base} border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]`;
  }

  private consultarPorEmail(email: string): void {
    this.buscando.set(true);
    this.errorBusqueda.set(null);

    this.bonosService.listarVecino(email).subscribe({
      next: (lista) => {
        this.buscando.set(false);
        this.emailConsultado.set(email);
        this.bonos.set(lista);
      },
      error: (err: unknown) => {
        this.buscando.set(false);
        this.emailConsultado.set(null);
        this.bonos.set([]);
        this.errorBusqueda.set(extraerMensajeError(err, 'No se han podido consultar los bonos del vecino.'));
      },
    });
  }
}
