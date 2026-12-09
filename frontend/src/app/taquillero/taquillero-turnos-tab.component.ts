import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  Calendar,
  Clock,
  Lock,
  LockOpen,
  LucideAngularModule,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sun,
  Sunset,
  Users,
} from 'lucide-angular';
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
  SkeletonComponent,
  UiBadgeTone,
} from '../shared/ui';
import {
  CrearTurnoRequest,
  EstadoTurno,
  FranjaTurno,
  TurnoResponse,
  formatearFechaIso,
  sumarDias,
} from '../turnos/turnos.models';
import { TurnosService } from '../turnos/turnos.service';

@Component({
  selector: 'app-taquillero-turnos-tab',
  standalone: true,
  imports: [
    FormsModule,
    LucideAngularModule,
    AforoBarComponent,
    AlertComponent,
    BadgeComponent,
    ButtonDirective,
    CardComponent,
    DialogComponent,
    FieldComponent,
    InputDirective,
    SkeletonComponent,
  ],
  template: `
    <section class="grid gap-6" aria-labelledby="taquillero-turnos-titulo">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2
            id="taquillero-turnos-titulo"
            class="text-[20px] font-bold tracking-[-0.02em] text-[var(--ink)]"
          >
            Turnos y control de aforo
          </h2>
          <p class="mt-0.5 text-[15px] text-[var(--ink-muted)]">
            Publica franjas de mañana o tarde, ajusta el aforo máximo y abre o cierra la venta.
          </p>
        </div>

        <button
          type="button"
          uiButton
          variant="primary"
          size="md"
          (click)="abrirDialogoCrear()"
          data-testid="turnos-abrir-crear-btn"
        >
          <lucide-icon [img]="plusIcon" [size]="18" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
          <span>Crear turno</span>
        </button>
      </div>

      <ui-card padding="md" radius="xl">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <div class="flex flex-wrap items-end gap-3">
            <div class="w-48">
              <ui-field label="Fecha de consulta" forId="taquillero-turnos-fecha">
                <lucide-icon
                  uiFieldIcon
                  [img]="calendarIcon"
                  [size]="16"
                  [strokeWidth]="2"
                  [absoluteStrokeWidth]="true"
                />
                <input
                  id="taquillero-turnos-fecha"
                  type="date"
                  uiInput
                  class="pl-10 tabular-nums"
                  [value]="fecha()"
                  (input)="cambiarFecha($any($event.target).value)"
                  (change)="cambiarFecha($any($event.target).value)"
                  data-testid="turnos-fecha-input"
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
                data-testid="turnos-hoy-btn"
              >
                Hoy
              </button>
              <button
                type="button"
                uiButton
                size="md"
                [variant]="fecha() === manana ? 'primary' : 'secondary'"
                (click)="cambiarFecha(manana)"
                data-testid="turnos-manana-btn"
              >
                Mañana
              </button>
            </div>
          </div>

          <button
            type="button"
            uiButton
            variant="ghost"
            size="sm"
            [disabled]="cargando()"
            (click)="cargarTurnos()"
            data-testid="turnos-refrescar-btn"
          >
            <lucide-icon [img]="refreshIcon" [size]="16" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
            <span>Actualizar</span>
          </button>
        </div>
      </ui-card>

      @if (mensajeExito()) {
        <ui-alert tone="success" data-testid="turnos-exito-alert">
          {{ mensajeExito() }}
        </ui-alert>
      }

      @if (errorCarga()) {
        <ui-alert tone="error" title="No se pudieron cargar los turnos" data-testid="turnos-error-carga">
          {{ errorCarga() }}
        </ui-alert>
      }

      @if (cargando()) {
        <div class="grid grid-cols-1 gap-5 md:grid-cols-2" data-testid="turnos-skeletons">
          <ui-skeleton variant="card" />
          <ui-skeleton variant="card" />
        </div>
      } @else if (turnos().length === 0) {
        <ui-card padding="lg" radius="xl">
          <div class="grid justify-items-center gap-3 py-6 text-center" data-testid="turnos-vacio">
            <span
              class="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]"
              aria-hidden="true"
            >
              <lucide-icon [img]="calendarIcon" [size]="24" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
            </span>
            <h3 class="text-[17px] font-bold text-[var(--ink)]">
              No hay turnos publicados para esta fecha
            </h3>
            <p class="max-w-md text-[15px] text-[var(--ink-muted)]">
              Crea el turno de mañana o tarde para habilitar la reserva online y la venta en taquilla.
            </p>
            <button
              type="button"
              uiButton
              variant="primary"
              size="md"
              class="mt-1"
              (click)="abrirDialogoCrear()"
              data-testid="turnos-vacio-crear-btn"
            >
              <lucide-icon [img]="plusIcon" [size]="18" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
              <span>Crear turno para esta fecha</span>
            </button>
          </div>
        </ui-card>
      } @else {
        <div class="grid grid-cols-1 gap-5 md:grid-cols-2">
          @for (turno of turnos(); track turno.id) {
            <ui-card padding="lg" radius="xl" [attr.data-testid]="'turno-card-' + turno.id">
              <div class="grid gap-5">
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
                      <h3 class="text-[17px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                        {{ etiquetaFranja(turno.franja) }}
                      </h3>
                      <p class="mt-0.5 flex items-center gap-1.5 tabular-nums text-[14px] text-[var(--ink-muted)]">
                        <lucide-icon
                          [img]="clockIcon"
                          [size]="14"
                          [strokeWidth]="1.75"
                          [absoluteStrokeWidth]="true"
                        />
                        <span>{{ formatearHora(turno.horaInicio) }} – {{ formatearHora(turno.horaFin) }}</span>
                      </p>
                    </div>
                  </div>

                  <ui-badge [tone]="tonoBadge(turno)" [dot]="true">
                    {{ etiquetaBadge(turno) }}
                  </ui-badge>
                </div>

                <div class="grid gap-3 rounded-[12px] bg-[var(--surface-subtle)] p-4">
                  <div class="flex flex-wrap items-baseline justify-between gap-2">
                    <div class="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--ink-muted)]">
                      <lucide-icon [img]="usersIcon" [size]="15" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                      <span class="tabular-nums">
                        {{ turno.plazasOcupadas }} / {{ turno.aforoMaximo }} ocupadas
                      </span>
                    </div>
                    <p class="tabular-nums text-[20px] font-extrabold text-[var(--ink)]">
                      {{ turno.plazasLibres }}
                      <span class="text-[13px] font-semibold text-[var(--ink-muted)]">libres</span>
                    </p>
                  </div>

                  <ui-aforo-bar
                    [ocupadas]="turno.plazasOcupadas"
                    [maximo]="turno.aforoMaximo"
                    [estado]="turno.estado"
                  />
                </div>

                @if (errorPorTurno()[turno.id]) {
                  <ui-alert tone="error" [attr.data-testid]="'turno-error-' + turno.id">
                    {{ errorPorTurno()[turno.id] }}
                  </ui-alert>
                }

                @if (turnoEditandoAforoId() === turno.id) {
                  <form
                    class="grid gap-3 rounded-[12px] border border-[var(--border)] bg-[var(--background)] p-4"
                    (ngSubmit)="guardarAforo(turno)"
                    [attr.data-testid]="'form-aforo-' + turno.id"
                    novalidate
                  >
                    <ui-field
                      label="Nuevo aforo máximo"
                      [forId]="'aforo-input-' + turno.id"
                      [hint]="'Ocupación actual: ' + turno.plazasOcupadas + ' plazas.'"
                    >
                      <input
                        [id]="'aforo-input-' + turno.id"
                        type="number"
                        min="1"
                        uiInput
                        class="tabular-nums"
                        name="nuevoAforo"
                        [value]="nuevoAforo()"
                        (input)="nuevoAforo.set($any($event.target).value)"
                        [attr.data-testid]="'aforo-input-' + turno.id"
                      />
                    </ui-field>

                    <div class="flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        uiButton
                        variant="primary"
                        size="sm"
                        [loading]="guardandoAforoId() === turno.id"
                        [disabled]="guardandoAforoId() === turno.id"
                        [attr.data-testid]="'guardar-aforo-btn-' + turno.id"
                      >
                        Guardar aforo
                      </button>
                      <button
                        type="button"
                        uiButton
                        variant="secondary"
                        size="sm"
                        [disabled]="guardandoAforoId() === turno.id"
                        (click)="cancelarEdicionAforo()"
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                }

                <div class="grid gap-2.5 border-t border-[var(--border)] pt-4">
                  <div class="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      uiButton
                      variant="secondary"
                      size="sm"
                      (click)="iniciarEdicionAforo(turno)"
                      [attr.data-testid]="'editar-aforo-btn-' + turno.id"
                    >
                      <lucide-icon
                        [img]="slidersIcon"
                        [size]="15"
                        [strokeWidth]="2"
                        [absoluteStrokeWidth]="true"
                      />
                      <span>Ajustar aforo</span>
                    </button>

                    <button
                      type="button"
                      uiButton
                      size="sm"
                      [variant]="turno.estado === 'ABIERTO' ? 'outline' : 'primary'"
                      [loading]="cambiandoEstadoId() === turno.id"
                      [disabled]="cambiandoEstadoId() === turno.id"
                      (click)="alternarEstado(turno)"
                      [attr.data-testid]="'cambiar-estado-btn-' + turno.id"
                    >
                      <lucide-icon
                        [img]="turno.estado === 'ABIERTO' ? lockIcon : unlockIcon"
                        [size]="15"
                        [strokeWidth]="2"
                        [absoluteStrokeWidth]="true"
                      />
                      <span>{{ turno.estado === 'ABIERTO' ? 'Cerrar turno' : 'Reabrir turno' }}</span>
                    </button>
                  </div>

                  <p class="text-[12px] text-[var(--ink-muted)]">
                    Cerrar un turno bloquea nuevas reservas y ventas, pero mantiene válidas las entradas ya
                    emitidas.
                  </p>
                </div>
              </div>
            </ui-card>
          }
        </div>
      }

      <ui-dialog
        [open]="dialogoCrearAbierto()"
        title="Crear turno"
        description="Publica una franja con su aforo máximo. Si dejas el horario vacío se aplicará el predeterminado."
        (closed)="cerrarDialogoCrear()"
      >
        <form class="grid gap-4" (ngSubmit)="crearTurno()" data-testid="form-crear-turno" novalidate>
          @if (errorCrear()) {
            <ui-alert tone="error" data-testid="crear-turno-error">
              {{ errorCrear() }}
            </ui-alert>
          }

          <ui-field label="Fecha" forId="crear-turno-fecha">
            <input
              id="crear-turno-fecha"
              name="fecha"
              type="date"
              required
              uiInput
              class="tabular-nums"
              [value]="formFecha()"
              (input)="formFecha.set($any($event.target).value)"
              data-testid="crear-turno-fecha"
            />
          </ui-field>

          <ui-field label="Franja" forId="crear-turno-franja">
            <select
              id="crear-turno-franja"
              name="franja"
              uiInput
              [value]="formFranja()"
              (change)="formFranja.set($any($event.target).value)"
              data-testid="crear-turno-franja"
            >
              <option value="MANANA">Mañana (por defecto 10:00 – 14:30)</option>
              <option value="TARDE">Tarde (por defecto 15:30 – 20:30)</option>
            </select>
          </ui-field>

          <ui-field
            label="Aforo máximo"
            forId="crear-turno-aforo"
            hint="Número total de plazas disponibles para esta franja."
          >
            <input
              id="crear-turno-aforo"
              name="aforoMaximo"
              type="number"
              min="1"
              required
              uiInput
              class="tabular-nums"
              [value]="formAforoMaximo()"
              (input)="formAforoMaximo.set($any($event.target).value)"
              data-testid="crear-turno-aforo"
            />
          </ui-field>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ui-field
              label="Hora de inicio (opcional)"
              forId="crear-turno-inicio"
              [hint]="pistaHorarioDefecto()"
            >
              <input
                id="crear-turno-inicio"
                name="horaInicio"
                type="time"
                uiInput
                class="tabular-nums"
                [value]="formHoraInicio()"
                (input)="formHoraInicio.set($any($event.target).value)"
                data-testid="crear-turno-inicio"
              />
            </ui-field>

            <ui-field label="Hora de fin (opcional)" forId="crear-turno-fin">
              <input
                id="crear-turno-fin"
                name="horaFin"
                type="time"
                uiInput
                class="tabular-nums"
                [value]="formHoraFin()"
                (input)="formHoraFin.set($any($event.target).value)"
                data-testid="crear-turno-fin"
              />
            </ui-field>
          </div>

          <div class="mt-2 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              uiButton
              variant="secondary"
              size="md"
              [disabled]="creando()"
              (click)="cerrarDialogoCrear()"
            >
              Cancelar
            </button>
            <button
              type="submit"
              uiButton
              variant="primary"
              size="md"
              [loading]="creando()"
              [disabled]="creando()"
              data-testid="crear-turno-submit"
            >
              Publicar turno
            </button>
          </div>
        </form>
      </ui-dialog>
    </section>
  `,
})
export class TaquilleroTurnosTabComponent implements OnInit {
  private readonly turnosService = inject(TurnosService);

  readonly calendarIcon = Calendar;
  readonly clockIcon = Clock;
  readonly usersIcon = Users;
  readonly plusIcon = Plus;
  readonly slidersIcon = SlidersHorizontal;
  readonly lockIcon = Lock;
  readonly unlockIcon = LockOpen;
  readonly refreshIcon = RefreshCw;
  readonly sunIcon = Sun;
  readonly sunsetIcon = Sunset;

  readonly hoy = formatearFechaIso(new Date());
  readonly manana = sumarDias(this.hoy, 1);

  readonly fecha = signal(this.hoy);
  readonly turnos = signal<TurnoResponse[]>([]);
  readonly cargando = signal(false);
  readonly errorCarga = signal<string | null>(null);
  readonly mensajeExito = signal<string | null>(null);
  readonly errorPorTurno = signal<Record<number, string>>({});

  readonly dialogoCrearAbierto = signal(false);
  readonly formFecha = signal(this.hoy);
  readonly formFranja = signal<FranjaTurno>('MANANA');
  readonly formAforoMaximo = signal<number | string>(100);
  readonly formHoraInicio = signal('');
  readonly formHoraFin = signal('');
  readonly creando = signal(false);
  readonly errorCrear = signal<string | null>(null);

  readonly turnoEditandoAforoId = signal<number | null>(null);
  readonly nuevoAforo = signal<number | string>(100);
  readonly guardandoAforoId = signal<number | null>(null);
  readonly cambiandoEstadoId = signal<number | null>(null);

  readonly pistaHorarioDefecto = computed(() =>
    this.formFranja() === 'MANANA' ? 'Por defecto: 10:00 – 14:30' : 'Por defecto: 15:30 – 20:30',
  );

  ngOnInit(): void {
    this.cargarTurnos();
  }

  cambiarFecha(nuevaFecha: string): void {
    if (!nuevaFecha) {
      return;
    }
    this.fecha.set(nuevaFecha);
    this.mensajeExito.set(null);
    this.turnoEditandoAforoId.set(null);
    this.errorPorTurno.set({});
    this.cargarTurnos();
  }

  cargarTurnos(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);

    this.turnosService.listarPorFecha(this.fecha()).subscribe({
      next: (lista) => {
        this.turnos.set(lista);
        this.cargando.set(false);
      },
      error: (err: unknown) => {
        this.cargando.set(false);
        this.errorCarga.set(extraerMensajeError(err, 'No se han podido cargar los turnos del día.'));
      },
    });
  }

  abrirDialogoCrear(): void {
    this.formFecha.set(this.fecha());
    this.formFranja.set('MANANA');
    this.formAforoMaximo.set(100);
    this.formHoraInicio.set('');
    this.formHoraFin.set('');
    this.errorCrear.set(null);
    this.dialogoCrearAbierto.set(true);
  }

  cerrarDialogoCrear(): void {
    if (this.creando()) {
      return;
    }
    this.dialogoCrearAbierto.set(false);
    this.errorCrear.set(null);
  }

  crearTurno(): void {
    const fechaForm = this.formFecha().trim();
    const aforo = Number(this.formAforoMaximo());
    if (!fechaForm || !Number.isInteger(aforo) || aforo <= 0) {
      this.errorCrear.set('Indica una fecha válida y un aforo máximo mayor que 0.');
      return;
    }

    const horaInicio = this.formHoraInicio().trim();
    const horaFin = this.formHoraFin().trim();
    const payload: CrearTurnoRequest = {
      fecha: fechaForm,
      franja: this.formFranja(),
      aforoMaximo: aforo,
      ...(horaInicio ? { horaInicio } : {}),
      ...(horaFin ? { horaFin } : {}),
    };

    this.creando.set(true);
    this.errorCrear.set(null);

    this.turnosService.crear(payload).subscribe({
      next: (creado) => {
        this.creando.set(false);
        this.dialogoCrearAbierto.set(false);
        this.fecha.set(creado.fecha);
        this.mensajeExito.set(
          `${this.etiquetaFranja(creado.franja)} publicado para el ${creado.fecha} con ${creado.aforoMaximo} plazas.`,
        );
        this.cargarTurnos();
      },
      error: (err: unknown) => {
        this.creando.set(false);
        this.errorCrear.set(extraerMensajeError(err, 'No se ha podido crear el turno.'));
      },
    });
  }

  iniciarEdicionAforo(turno: TurnoResponse): void {
    this.limpiarErrorTurno(turno.id);
    this.turnoEditandoAforoId.set(turno.id);
    this.nuevoAforo.set(turno.aforoMaximo);
  }

  cancelarEdicionAforo(): void {
    this.turnoEditandoAforoId.set(null);
  }

  guardarAforo(turno: TurnoResponse): void {
    const valor = Number(this.nuevoAforo());
    if (!Number.isInteger(valor) || valor <= 0) {
      this.establecerErrorTurno(turno.id, 'El aforo máximo debe ser un número entero mayor que 0.');
      return;
    }

    this.limpiarErrorTurno(turno.id);
    this.guardandoAforoId.set(turno.id);

    this.turnosService.actualizarAforo(turno.id, valor).subscribe({
      next: (actualizado) => {
        this.guardandoAforoId.set(null);
        this.turnoEditandoAforoId.set(null);
        this.reemplazarTurno(actualizado);
        this.mensajeExito.set(
          `Aforo de ${this.etiquetaFranja(actualizado.franja).toLowerCase()} actualizado a ${actualizado.aforoMaximo} plazas.`,
        );
      },
      error: (err: unknown) => {
        this.guardandoAforoId.set(null);
        this.establecerErrorTurno(
          turno.id,
          extraerMensajeError(err, 'No se ha podido actualizar el aforo del turno.'),
        );
      },
    });
  }

  alternarEstado(turno: TurnoResponse): void {
    const nuevoEstado: EstadoTurno = turno.estado === 'ABIERTO' ? 'CERRADO' : 'ABIERTO';
    this.limpiarErrorTurno(turno.id);
    this.cambiandoEstadoId.set(turno.id);

    this.turnosService.cambiarEstado(turno.id, nuevoEstado).subscribe({
      next: (actualizado) => {
        this.cambiandoEstadoId.set(null);
        this.reemplazarTurno(actualizado);
        this.mensajeExito.set(
          actualizado.estado === 'CERRADO'
            ? `${this.etiquetaFranja(actualizado.franja)} cerrado. Las reservas previas siguen siendo válidas.`
            : `${this.etiquetaFranja(actualizado.franja)} reabierto para nuevas reservas y ventas.`,
        );
      },
      error: (err: unknown) => {
        this.cambiandoEstadoId.set(null);
        this.establecerErrorTurno(
          turno.id,
          extraerMensajeError(err, 'No se ha podido cambiar el estado del turno.'),
        );
      },
    });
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

  private reemplazarTurno(actualizado: TurnoResponse): void {
    this.turnos.update((lista) =>
      lista.map((item) => (item.id === actualizado.id ? actualizado : item)),
    );
  }

  private establecerErrorTurno(turnoId: number, mensaje: string): void {
    this.errorPorTurno.update((actual) => ({ ...actual, [turnoId]: mensaje }));
  }

  private limpiarErrorTurno(turnoId: number): void {
    this.errorPorTurno.update((actual) => {
      if (!(turnoId in actual)) {
        return actual;
      }
      const copia = { ...actual };
      delete copia[turnoId];
      return copia;
    });
  }
}
