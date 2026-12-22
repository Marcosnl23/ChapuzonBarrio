import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  Calendar,
  Clock,
  DoorOpen,
  Download,
  Lock,
  LockOpen,
  LucideAngularModule,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Users,
} from 'lucide-angular';
import { formatearEuros } from '../bonos/bonos.models';
import {
  CrearJornadaRequest,
  CrearJornadasLoteRequest,
  EstadoJornada,
  JornadaResponse,
  JornadasLoteResponse,
  formatearFechaIso,
  sumarDias,
} from '../jornadas/jornadas.models';
import { JornadasService } from '../jornadas/jornadas.service';
import { AsistenteReservaItem, AsistentesJornadaResponse } from '../reservas/reservas.models';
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
  SkeletonComponent,
  UiBadgeTone,
} from '../shared/ui';

const FORMATO_FECHA_LARGA = new Intl.DateTimeFormat('es-ES', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const FORMATO_FECHA_CORTA = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
});

function parsearFechaLocal(fechaIso: string): Date {
  const [anio, mes, dia] = fechaIso.split('-').map(Number);
  return new Date(anio, mes - 1, dia);
}

function capitalizarPrimera(texto: string): string {
  return texto.length > 0 ? texto.charAt(0).toUpperCase() + texto.slice(1) : texto;
}

@Component({
  selector: 'app-taquillero-jornadas-tab',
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
    <section class="grid min-w-0 gap-5" aria-labelledby="taquillero-jornadas-titulo">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2
            id="taquillero-jornadas-titulo"
            class="font-display text-[22px] font-extrabold leading-tight tracking-[-0.02em] text-[var(--ink)]"
          >
            Jornadas y control de aforo
          </h2>
          <p class="mt-0.5 text-[14px] text-[var(--ink-muted)]">
            Calendario, aforo y control de puerta.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            uiButton
            variant="secondary"
            size="md"
            (click)="abrirDialogoLote()"
            data-testid="jornadas-abrir-lote-btn"
          >
            <lucide-icon [img]="calendarIcon" [size]="16" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
            <span>Programar calendario</span>
          </button>
          <button
            type="button"
            uiButton
            variant="primary"
            size="md"
            (click)="abrirDialogoCrear()"
            data-testid="jornadas-abrir-crear-btn"
          >
            <lucide-icon [img]="plusIcon" [size]="16" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
            <span>+ Crear jornada</span>
          </button>
        </div>
      </div>

      <div class="rounded-md border border-[var(--border)] bg-[var(--surface)] p-3">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div class="flex flex-wrap items-end gap-3">
            <div class="w-full sm:w-48">
              <ui-field label="Fecha de inicio (7 días)" forId="taquillero-jornadas-fecha">
                <lucide-icon
                  uiFieldIcon
                  [img]="calendarIcon"
                  [size]="16"
                  [strokeWidth]="2"
                  [absoluteStrokeWidth]="true"
                />
                <input
                  id="taquillero-jornadas-fecha"
                  type="date"
                  uiInput
                  class="ui-date-input relative pl-10 tabular-nums"
                  [value]="fecha()"
                  (input)="cambiarFecha(($any($event.target)).value)"
                  (change)="cambiarFecha(($any($event.target)).value)"
                  data-testid="jornadas-fecha-input"
                />
              </ui-field>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <button
                type="button"
                uiButton
                size="md"
                [variant]="fecha() === hoy ? 'primary' : 'secondary'"
                (click)="cambiarFecha(hoy)"
                data-testid="jornadas-semana-actual-btn"
              >
                Esta semana
              </button>
              <button
                type="button"
                uiButton
                size="md"
                [variant]="fecha() === proximaSemana ? 'primary' : 'secondary'"
                (click)="cambiarFecha(proximaSemana)"
                data-testid="jornadas-semana-siguiente-btn"
              >
                Próx. semana
              </button>
              <span
                class="inline-flex min-h-11 items-center rounded-md bg-[var(--surface-subtle)] px-3.5 text-[13px] font-semibold tabular-nums text-[var(--ink-muted)]"
                data-testid="jornadas-rango-texto"
              >
                {{ rangoTexto() }}
              </span>
            </div>
          </div>

          <button
            type="button"
            uiButton
            variant="ghost"
            size="sm"
            [disabled]="cargando()"
            (click)="cargarJornadas()"
            data-testid="jornadas-refrescar-btn"
          >
            <lucide-icon [img]="refreshIcon" [size]="16" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
            <span>Actualizar</span>
          </button>
        </div>
      </div>

      @if (mensajeExito()) {
        <ui-alert tone="success" data-testid="jornadas-exito-alert">
          {{ mensajeExito() }}
        </ui-alert>
      }

      @if (errorCarga()) {
        <ui-alert tone="error" title="No se pudieron cargar las jornadas" data-testid="jornadas-error-carga">
          {{ errorCarga() }}
        </ui-alert>
      }

      @if (cargando()) {
        <div class="grid grid-cols-1 gap-5 md:grid-cols-2" data-testid="jornadas-skeletons">
          <ui-skeleton variant="card" />
          <ui-skeleton variant="card" />
        </div>
      } @else if (jornadasOrdenadas().length === 0) {
        <ui-card padding="lg" radius="lg">
          <div class="grid justify-items-center gap-3 py-6 text-center" data-testid="jornadas-vacio">
            <span
              class="inline-flex h-12 w-12 items-center justify-center rounded-md bg-[var(--neutral-soft)] text-[var(--cobalt)]"
              aria-hidden="true"
            >
              <lucide-icon [img]="calendarIcon" [size]="24" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
            </span>
            <h3 class="font-display text-[18px] font-bold text-[var(--ink)]">
              No hay jornadas publicadas para esta semana
            </h3>
            <p class="max-w-md text-[14px] text-[var(--ink-muted)]">
              Crea una jornada diaria o programa el calendario para habilitar la reserva online y la venta en taquilla.
            </p>
            <div class="mt-1 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                uiButton
                variant="secondary"
                size="md"
                (click)="abrirDialogoLote()"
              >
                Programar calendario
              </button>
              <button
                type="button"
                uiButton
                variant="primary"
                size="md"
                (click)="abrirDialogoCrear()"
                data-testid="jornadas-vacio-crear-btn"
              >
                <lucide-icon [img]="plusIcon" [size]="16" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                <span>Crear jornada para esta fecha</span>
              </button>
            </div>
          </div>
        </ui-card>
      } @else {
        <div class="grid grid-cols-1 gap-5 md:grid-cols-2">
          @for (jornada of jornadasOrdenadas(); track jornada.id) {
            <article
              class="grid gap-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-[22px]"
              [attr.data-testid]="'jornada-card-' + jornada.id"
            >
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
                    <h3 class="font-display text-[18px] font-bold leading-snug tracking-[-0.015em] text-[var(--ink)]">
                      {{ tituloFecha(jornada.fecha) }}
                    </h3>
                    <p class="mt-0.5 flex flex-wrap items-center gap-1.5 tabular-nums text-[13px] text-[var(--ink-muted)]">
                      <lucide-icon
                        [img]="clockIcon"
                        [size]="13"
                        [strokeWidth]="1.75"
                        [absoluteStrokeWidth]="true"
                      />
                      <span>{{ formatearHora(jornada.horaInicio) }} – {{ formatearHora(jornada.horaFin) }} · {{ formatearEuros(jornada.precioEntradaCentimos) }} / plaza</span>
                    </p>
                  </div>
                </div>

                <div class="flex flex-wrap items-center gap-1.5">
                  @if (alertaAforo(jornada); as alerta) {
                    <ui-badge
                      [tone]="alerta.tono"
                      [dot]="true"
                      [attr.data-testid]="alerta.testId + '-' + jornada.id"
                    >
                      {{ alerta.etiqueta }}
                    </ui-badge>
                  }
                  <ui-badge [tone]="tonoBadge(jornada)" [dot]="true">
                    {{ etiquetaBadge(jornada) }}
                  </ui-badge>
                </div>
              </div>

              <div class="grid gap-2.5 rounded-md bg-[var(--surface-subtle)] p-3.5">
                <div class="flex flex-wrap items-baseline justify-between gap-2">
                  <div class="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--ink-muted)]">
                    <lucide-icon [img]="usersIcon" [size]="15" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                    <span class="tabular-nums">
                      {{ jornada.plazasOcupadas }} / {{ jornada.aforoMaximo }} ocupadas
                    </span>
                  </div>
                  <p class="font-display tabular-nums text-[20px] font-extrabold leading-none text-[var(--ink)]">
                    {{ jornada.plazasLibres }}
                    <span class="font-sans text-[13px] font-semibold text-[var(--ink-muted)]">libres</span>
                  </p>
                </div>

                <ui-aforo-bar
                  [ocupadas]="jornada.plazasOcupadas"
                  [maximo]="jornada.aforoMaximo"
                  [estado]="jornada.estado"
                  [mostrarTexto]="false"
                />
              </div>

              @if (errorPorJornada()[jornada.id]) {
                <ui-alert tone="error" [attr.data-testid]="'jornada-error-' + jornada.id">
                  {{ errorPorJornada()[jornada.id] }}
                </ui-alert>
              }

              @if (jornadaEditandoAforoId() === jornada.id) {
                <form
                  class="grid gap-3 rounded-md border border-[var(--border)] bg-[var(--background)] p-4"
                  (ngSubmit)="guardarAforo(jornada)"
                  [attr.data-testid]="'form-aforo-' + jornada.id"
                  novalidate
                >
                  <ui-field
                    label="Nuevo aforo máximo"
                    [forId]="'aforo-input-' + jornada.id"
                    [hint]="'Ocupación actual: ' + jornada.plazasOcupadas + ' plazas.'"
                  >
                    <input
                      [id]="'aforo-input-' + jornada.id"
                      type="number"
                      min="1"
                      uiInput
                      class="tabular-nums"
                      name="nuevoAforo"
                      [value]="nuevoAforo()"
                      (input)="nuevoAforo.set($any($event.target).value)"
                      [attr.data-testid]="'aforo-input-' + jornada.id"
                    />
                  </ui-field>

                  <div class="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      uiButton
                      variant="primary"
                      size="sm"
                      [loading]="guardandoAforoId() === jornada.id"
                      [disabled]="guardandoAforoId() === jornada.id"
                      [attr.data-testid]="'guardar-aforo-btn-' + jornada.id"
                    >
                      Guardar aforo
                    </button>
                    <button
                      type="button"
                      uiButton
                      variant="secondary"
                      size="sm"
                      [disabled]="guardandoAforoId() === jornada.id"
                      (click)="cancelarEdicionAforo()"
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              }

              <div class="grid gap-2.5 border-t border-[var(--border)] pt-3.5">
                <div class="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    uiButton
                    variant="secondary"
                    size="sm"
                    (click)="iniciarEdicionAforo(jornada)"
                    [attr.data-testid]="'editar-aforo-btn-' + jornada.id"
                  >
                    <lucide-icon [img]="slidersIcon" [size]="15" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                    <span>Ajustar aforo</span>
                  </button>

                  <button
                    type="button"
                    uiButton
                    variant="secondary"
                    size="sm"
                    (click)="abrirControlPuerta(jornada)"
                    [attr.data-testid]="'control-puerta-btn-' + jornada.id"
                  >
                    <lucide-icon [img]="doorIcon" [size]="15" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                    <span>Control de puerta</span>
                  </button>

                  <button
                    type="button"
                    uiButton
                    size="sm"
                    [variant]="jornada.estado === 'ABIERTO' ? 'outline' : 'primary'"
                    [loading]="cambiandoEstadoId() === jornada.id"
                    [disabled]="cambiandoEstadoId() === jornada.id"
                    (click)="alternarEstado(jornada)"
                    [attr.data-testid]="'cambiar-estado-btn-' + jornada.id"
                  >
                    <lucide-icon
                      [img]="jornada.estado === 'ABIERTO' ? lockIcon : unlockIcon"
                      [size]="15"
                      [strokeWidth]="2"
                      [absoluteStrokeWidth]="true"
                    />
                    <span>{{ jornada.estado === 'ABIERTO' ? 'Cerrar jornada' : 'Reabrir jornada' }}</span>
                  </button>
                </div>

                <p class="text-[12px] text-[var(--ink-muted)]">
                  Cerrar una jornada bloquea nuevas reservas y ventas, pero mantiene válidas las entradas ya emitidas.
                </p>
              </div>
            </article>
          }
        </div>
      }

      <ui-dialog
        [open]="dialogoCrearAbierto()"
        title="Crear jornada"
        description="Publica una jornada diaria con su aforo máximo. Si dejas el horario vacío se aplicará 10:00 – 20:30."
        (closed)="cerrarDialogoCrear()"
      >
        <form class="grid gap-4" (ngSubmit)="crearJornada()" data-testid="form-crear-jornada" novalidate>
          @if (errorCrear()) {
            <ui-alert tone="error" data-testid="crear-jornada-error">
              {{ errorCrear() }}
            </ui-alert>
          }

          <ui-field label="Fecha" forId="crear-jornada-fecha">
            <input
              id="crear-jornada-fecha"
              name="fecha"
              type="date"
              required
              uiInput
              class="tabular-nums"
              [value]="formFecha()"
              (input)="formFecha.set($any($event.target).value)"
              data-testid="crear-jornada-fecha"
            />
          </ui-field>

          <ui-field
            label="Aforo máximo"
            forId="crear-jornada-aforo"
            hint="Número total de plazas disponibles para esta jornada."
          >
            <input
              id="crear-jornada-aforo"
              name="aforoMaximo"
              type="number"
              min="1"
              required
              uiInput
              class="tabular-nums"
              [value]="formAforoMaximo()"
              (input)="formAforoMaximo.set($any($event.target).value)"
              data-testid="crear-jornada-aforo"
            />
          </ui-field>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ui-field
              label="Hora de inicio (opcional)"
              forId="crear-jornada-inicio"
              hint="Por defecto: 10:00 - 20:30"
            >
              <input
                id="crear-jornada-inicio"
                name="horaInicio"
                type="time"
                uiInput
                class="tabular-nums"
                [value]="formHoraInicio()"
                (input)="formHoraInicio.set($any($event.target).value)"
                data-testid="crear-jornada-inicio"
              />
            </ui-field>

            <ui-field label="Hora de fin (opcional)" forId="crear-jornada-fin">
              <input
                id="crear-jornada-fin"
                name="horaFin"
                type="time"
                uiInput
                class="tabular-nums"
                [value]="formHoraFin()"
                (input)="formHoraFin.set($any($event.target).value)"
                data-testid="crear-jornada-fin"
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
              data-testid="crear-jornada-submit"
            >
              Publicar jornada
            </button>
          </div>
        </form>
      </ui-dialog>

      <ui-dialog
        [open]="dialogoLoteAbierto()"
        title="Programar calendario"
        description="Crea jornadas diarias en un rango de hasta 31 días con un único aforo. Las fechas ya existentes se omiten."
        (closed)="cerrarDialogoLote()"
      >
        <form class="grid gap-4" (ngSubmit)="crearLote()" data-testid="form-crear-lote" novalidate>
          @if (errorLote()) {
            <ui-alert tone="error" data-testid="crear-lote-error">
              {{ errorLote() }}
            </ui-alert>
          }

          <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Atajos de duración">
            <span class="text-[13px] font-semibold text-[var(--ink-muted)]">Atajos rápidos:</span>
            <button
              type="button"
              uiButton
              variant="secondary"
              size="sm"
              (click)="aplicarAtajoLote(7)"
              data-testid="lote-atajo-7"
            >
              7 días
            </button>
            <button
              type="button"
              uiButton
              variant="secondary"
              size="sm"
              (click)="aplicarAtajoLote(30)"
              data-testid="lote-atajo-30"
            >
              30 días
            </button>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ui-field label="Fecha desde" forId="lote-fecha-desde">
              <input
                id="lote-fecha-desde"
                name="fechaDesde"
                type="date"
                required
                uiInput
                class="tabular-nums"
                [value]="loteFechaDesde()"
                (input)="loteFechaDesde.set($any($event.target).value)"
                data-testid="lote-fecha-desde"
              />
            </ui-field>
            <ui-field label="Fecha hasta" forId="lote-fecha-hasta" hint="Máximo 31 días de rango.">
              <input
                id="lote-fecha-hasta"
                name="fechaHasta"
                type="date"
                required
                uiInput
                class="tabular-nums"
                [value]="loteFechaHasta()"
                (input)="loteFechaHasta.set($any($event.target).value)"
                data-testid="lote-fecha-hasta"
              />
            </ui-field>
          </div>

          <ui-field
            label="Aforo máximo por jornada"
            forId="lote-aforo-maximo"
            hint="Se aplicará este aforo único a todas las jornadas creadas."
          >
            <input
              id="lote-aforo-maximo"
              name="aforoMaximo"
              type="number"
              min="1"
              required
              uiInput
              class="tabular-nums"
              [value]="loteAforoMaximo()"
              (input)="loteAforoMaximo.set($any($event.target).value)"
              data-testid="lote-aforo-maximo"
            />
          </ui-field>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ui-field
              label="Hora de inicio (opcional)"
              forId="lote-hora-inicio"
              hint="Por defecto: 10:00 - 20:30"
            >
              <input
                id="lote-hora-inicio"
                name="loteHoraInicio"
                type="time"
                uiInput
                class="tabular-nums"
                [value]="loteHoraInicio()"
                (input)="loteHoraInicio.set($any($event.target).value)"
                data-testid="lote-hora-inicio"
              />
            </ui-field>
            <ui-field label="Hora de fin (opcional)" forId="lote-hora-fin">
              <input
                id="lote-hora-fin"
                name="loteHoraFin"
                type="time"
                uiInput
                class="tabular-nums"
                [value]="loteHoraFin()"
                (input)="loteHoraFin.set($any($event.target).value)"
                data-testid="lote-hora-fin"
              />
            </ui-field>
          </div>

          <div class="mt-2 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              uiButton
              variant="secondary"
              size="md"
              [disabled]="creandoLote()"
              (click)="cerrarDialogoLote()"
            >
              Cancelar
            </button>
            <button
              type="submit"
              uiButton
              variant="primary"
              size="md"
              [loading]="creandoLote()"
              [disabled]="creandoLote()"
              data-testid="crear-lote-submit"
            >
              Programar calendario
            </button>
          </div>
        </form>
      </ui-dialog>

      <ui-dialog
        [open]="dialogoControlAbierto()"
        [title]="tituloControl()"
        description="Consulta asistentes y valida entradas manualmente cuando no sea posible escanear el QR."
        (closed)="cerrarControlPuerta()"
      >
        <div class="grid gap-4" data-testid="control-puerta-panel">
          @if (controlSoloLectura()) {
            <ui-alert tone="info" data-testid="control-puerta-solo-lectura">
              Solo lectura: la validación de acceso en puerta únicamente está disponible para la jornada de hoy.
            </ui-alert>
          }

          @if (errorControl()) {
            <ui-alert tone="error" data-testid="control-puerta-error">
              {{ errorControl() }}
            </ui-alert>
          }

          @if (cargandoControl()) {
            <ui-skeleton variant="card" />
          } @else {
            @if (asistentes(); as info) {
            <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div class="rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
                <p class="text-[12px] font-semibold text-[var(--ink-muted)]">Dentro (validadas)</p>
                <p class="font-display mt-1 tabular-nums text-[22px] font-extrabold text-[var(--ink)]" data-testid="kpi-validadas">{{ info.plazasYaValidadas }}</p>
              </div>
              <div class="rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
                <p class="text-[12px] font-semibold text-[var(--ink-muted)]">Por llegar (activas)</p>
                <p class="font-display mt-1 tabular-nums text-[22px] font-extrabold text-[var(--ink)]" data-testid="kpi-activas">{{ info.plazasPendientesLlegar }}</p>
              </div>
              <div class="rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
                <p class="text-[12px] font-semibold text-[var(--ink-muted)]">Ventas taquilla</p>
                <p class="font-display mt-1 tabular-nums text-[22px] font-extrabold text-[var(--ink)]" data-testid="kpi-taquilla">{{ info.plazasVentaTaquilla }}</p>
              </div>
              <div class="rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
                <p class="text-[12px] font-semibold text-[var(--ink-muted)]">Libres</p>
                <p class="font-display mt-1 tabular-nums text-[22px] font-extrabold text-[var(--ink)]" data-testid="kpi-libres">{{ info.plazasLibres }}</p>
              </div>
            </div>

            <div class="flex flex-wrap items-end gap-3">
              <div class="min-w-[200px] flex-1">
                <ui-field label="Buscar asistente" forId="control-busqueda" hint="Filtra por nombre o email en vivo.">
                  <lucide-icon uiFieldIcon [img]="searchIcon" [size]="16" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                  <input
                    id="control-busqueda"
                    type="search"
                    uiInput
                    class="pl-10"
                    [value]="busquedaAsistente()"
                    (input)="busquedaAsistente.set($any($event.target).value)"
                    placeholder="Nombre o email..."
                    data-testid="control-busqueda"
                  />
                </ui-field>
              </div>
              <button
                type="button"
                uiButton
                variant="outline"
                size="sm"
                [loading]="exportandoCsv()"
                [disabled]="exportandoCsv() || info.reservas.length === 0"
                (click)="exportarCsv()"
                data-testid="exportar-csv-btn"
              >
                <lucide-icon [img]="downloadIcon" [size]="15" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                <span>Exportar CSV</span>
              </button>
            </div>

            @if (asistentesFiltrados().length === 0) {
              <p class="text-[14px] text-[var(--ink-muted)]" data-testid="control-sin-resultados">
                No hay asistentes que coincidan con la búsqueda.
              </p>
            } @else {
              <div class="overflow-x-auto rounded-md border border-[var(--border)]">
                <table class="min-w-full border-collapse text-left text-[14px]">
                  <thead class="bg-[var(--surface-subtle)] text-[12px] font-semibold text-[var(--ink-muted)]">
                    <tr>
                      <th class="px-3 py-2">Reserva</th>
                      <th class="px-3 py-2">Asistente</th>
                      <th class="px-3 py-2">Plazas</th>
                      <th class="px-3 py-2">Estado</th>
                      <th class="px-3 py-2">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (item of asistentesFiltrados(); track item.reservaId) {
                      <tr class="border-t border-[var(--border)]" [attr.data-testid]="'asistente-row-' + item.reservaId">
                        <td class="px-3 py-2 tabular-nums font-mono text-[13px]">#{{ item.reservaId }}</td>
                        <td class="px-3 py-2">
                          <div class="font-medium text-[var(--ink)]">{{ nombreAsistente(item) }}</div>
                          @if (item.emailVecino) {
                            <div class="text-[12px] text-[var(--ink-muted)]">{{ item.emailVecino }}</div>
                          }
                        </td>
                        <td class="px-3 py-2 tabular-nums">{{ item.plazas }}</td>
                        <td class="px-3 py-2">
                          <ui-badge [tone]="tonoEstadoReserva(item.estado)" [dot]="true">{{ etiquetaEstadoReserva(item.estado) }}</ui-badge>
                        </td>
                        <td class="px-3 py-2">
                          @if (item.estado === 'ACTIVA' && !controlSoloLectura()) {
                            <button
                              type="button"
                              uiButton
                              variant="secondary"
                              size="sm"
                              [loading]="validandoReservaId() === item.reservaId"
                              [disabled]="validandoReservaId() === item.reservaId"
                              (click)="validarSinQr(item)"
                              [attr.data-testid]="'validar-sin-qr-' + item.reservaId"
                            >
                              Validar sin QR
                            </button>
                          } @else {
                            <span class="text-[12px] text-[var(--ink-muted)]">—</span>
                          }
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          }
          }
        </div>
      </ui-dialog>
    </section>
  `,
})
export class TaquilleroJornadasTabComponent implements OnInit {
  private readonly jornadasService = inject(JornadasService);
  private readonly reservasService = inject(ReservasService);

  readonly calendarIcon = Calendar;
  readonly clockIcon = Clock;
  readonly usersIcon = Users;
  readonly plusIcon = Plus;
  readonly slidersIcon = SlidersHorizontal;
  readonly lockIcon = Lock;
  readonly unlockIcon = LockOpen;
  readonly refreshIcon = RefreshCw;
  readonly doorIcon = DoorOpen;
  readonly downloadIcon = Download;
  readonly searchIcon = Search;
  protected readonly formatearEuros = formatearEuros;

  readonly hoy = formatearFechaIso(new Date());
  readonly proximaSemana = sumarDias(this.hoy, 7);

  readonly fecha = signal(this.hoy);
  readonly jornadas = signal<JornadaResponse[]>([]);
  readonly cargando = signal(false);
  readonly errorCarga = signal<string | null>(null);
  readonly mensajeExito = signal<string | null>(null);
  readonly errorPorJornada = signal<Record<number, string>>({});

  readonly dialogoCrearAbierto = signal(false);
  readonly formFecha = signal(this.hoy);
  readonly formAforoMaximo = signal<number | string>(180);
  readonly formHoraInicio = signal('');
  readonly formHoraFin = signal('');
  readonly creando = signal(false);
  readonly errorCrear = signal<string | null>(null);

  readonly jornadaEditandoAforoId = signal<number | null>(null);
  readonly nuevoAforo = signal<number | string>(180);
  readonly guardandoAforoId = signal<number | null>(null);
  readonly cambiandoEstadoId = signal<number | null>(null);

  readonly dialogoLoteAbierto = signal(false);
  readonly loteFechaDesde = signal(this.hoy);
  readonly loteFechaHasta = signal(sumarDias(this.hoy, 6));
  readonly loteAforoMaximo = signal<number | string>(180);
  readonly loteHoraInicio = signal('');
  readonly loteHoraFin = signal('');
  readonly creandoLote = signal(false);
  readonly errorLote = signal<string | null>(null);

  readonly dialogoControlAbierto = signal(false);
  readonly jornadaControl = signal<JornadaResponse | null>(null);
  readonly asistentes = signal<AsistentesJornadaResponse | null>(null);
  readonly cargandoControl = signal(false);
  readonly errorControl = signal<string | null>(null);
  readonly busquedaAsistente = signal('');
  readonly validandoReservaId = signal<number | null>(null);
  readonly exportandoCsv = signal(false);

  readonly jornadasOrdenadas = computed(() =>
    [...this.jornadas()].sort((a, b) => a.fecha.localeCompare(b.fecha)),
  );

  readonly rangoTexto = computed(() => {
    const desde = parsearFechaLocal(this.fecha());
    const hasta = parsearFechaLocal(sumarDias(this.fecha(), 6));
    return `${FORMATO_FECHA_CORTA.format(desde)} – ${FORMATO_FECHA_CORTA.format(hasta)}`;
  });

  readonly tituloControl = computed(() => {
    const actual = this.jornadaControl();
    if (!actual) return 'Control de puerta';
    return `Control de puerta · Jornada · ${actual.fecha}`;
  });

  readonly controlSoloLectura = computed(() => {
    const actual = this.jornadaControl();
    return actual !== null && actual.fecha !== this.hoy;
  });

  readonly asistentesFiltrados = computed(() => {
    const lista = this.asistentes()?.reservas ?? [];
    const q = this.busquedaAsistente().trim().toLowerCase();
    if (!q) return lista;
    return lista.filter((r) => {
      const nombre = (r.nombreVecino ?? '').toLowerCase();
      const email = (r.emailVecino ?? '').toLowerCase();
      return nombre.includes(q) || email.includes(q);
    });
  });

  ngOnInit(): void {
    this.cargarJornadas();
  }

  cambiarFecha(nuevaFecha: string): void {
    if (!nuevaFecha) return;
    this.fecha.set(nuevaFecha);
    this.mensajeExito.set(null);
    this.jornadaEditandoAforoId.set(null);
    this.errorPorJornada.set({});
    this.cargarJornadas();
  }

  cargarJornadas(): void {
    const fechaDesde = this.fecha();
    const fechaHasta = sumarDias(fechaDesde, 6);
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.jornadasService.listarPorRango(fechaDesde, fechaHasta).subscribe({
      next: (lista) => {
        this.jornadas.set(lista);
        this.cargando.set(false);
      },
      error: (err: unknown) => {
        this.cargando.set(false);
        this.errorCarga.set(extraerMensajeError(err, 'No se han podido cargar las jornadas de la semana.'));
      },
    });
  }

  abrirDialogoCrear(): void {
    this.formFecha.set(this.fecha());
    this.formAforoMaximo.set(180);
    this.formHoraInicio.set('');
    this.formHoraFin.set('');
    this.errorCrear.set(null);
    this.dialogoCrearAbierto.set(true);
  }

  cerrarDialogoCrear(): void {
    if (this.creando()) return;
    this.dialogoCrearAbierto.set(false);
    this.errorCrear.set(null);
  }

  crearJornada(): void {
    const fechaForm = this.formFecha().trim();
    const aforo = Number(this.formAforoMaximo());
    if (!fechaForm || !Number.isInteger(aforo) || aforo <= 0) {
      this.errorCrear.set('Indica una fecha válida y un aforo máximo mayor que 0.');
      return;
    }
    const horaInicio = this.formHoraInicio().trim();
    const horaFin = this.formHoraFin().trim();
    const payload: CrearJornadaRequest = {
      fecha: fechaForm,
      aforoMaximo: aforo,
      ...(horaInicio ? { horaInicio } : {}),
      ...(horaFin ? { horaFin } : {}),
    };
    this.creando.set(true);
    this.errorCrear.set(null);
    this.jornadasService.crear(payload).subscribe({
      next: (creado) => {
        this.creando.set(false);
        this.dialogoCrearAbierto.set(false);
        this.fecha.set(creado.fecha);
        this.mensajeExito.set(
          `Jornada publicada para el ${creado.fecha} con ${creado.aforoMaximo} plazas.`,
        );
        this.cargarJornadas();
      },
      error: (err: unknown) => {
        this.creando.set(false);
        this.errorCrear.set(extraerMensajeError(err, 'No se ha podido crear la jornada.'));
      },
    });
  }

  abrirDialogoLote(): void {
    this.loteFechaDesde.set(this.fecha());
    this.loteFechaHasta.set(sumarDias(this.fecha(), 6));
    this.loteAforoMaximo.set(180);
    this.loteHoraInicio.set('');
    this.loteHoraFin.set('');
    this.errorLote.set(null);
    this.dialogoLoteAbierto.set(true);
  }

  cerrarDialogoLote(): void {
    if (this.creandoLote()) return;
    this.dialogoLoteAbierto.set(false);
    this.errorLote.set(null);
  }

  aplicarAtajoLote(dias: 7 | 30): void {
    const base = this.loteFechaDesde().trim() || this.fecha();
    this.loteFechaDesde.set(base);
    this.loteFechaHasta.set(sumarDias(base, dias - 1));
    this.errorLote.set(null);
  }

  crearLote(): void {
    const desde = this.loteFechaDesde().trim();
    const hasta = this.loteFechaHasta().trim();
    const aforoMaximo = Number(this.loteAforoMaximo());
    if (!desde || !hasta || !Number.isInteger(aforoMaximo) || aforoMaximo <= 0) {
      this.errorLote.set('Indica un rango de fechas válido y un aforo máximo mayor que 0.');
      return;
    }
    const horaInicio = this.loteHoraInicio().trim();
    const horaFin = this.loteHoraFin().trim();
    const payload: CrearJornadasLoteRequest = {
      fechaDesde: desde,
      fechaHasta: hasta,
      aforoMaximo,
      ...(horaInicio ? { horaInicio } : {}),
      ...(horaFin ? { horaFin } : {}),
    };
    this.creandoLote.set(true);
    this.errorLote.set(null);
    this.jornadasService.crearLote(payload).subscribe({
      next: (resp: JornadasLoteResponse) => {
        this.creandoLote.set(false);
        this.dialogoLoteAbierto.set(false);
        this.mensajeExito.set(
          `${resp.totalCreados} ${resp.totalCreados === 1 ? 'jornada creada' : 'jornadas creadas'} · ${resp.totalOmitidas} ya existentes omitidas.`,
        );
        this.cargarJornadas();
      },
      error: (err: unknown) => {
        this.creandoLote.set(false);
        this.errorLote.set(extraerMensajeError(err, 'No se ha podido programar el calendario de jornadas.'));
      },
    });
  }

  abrirControlPuerta(jornada: JornadaResponse): void {
    this.jornadaControl.set(jornada);
    this.asistentes.set(null);
    this.busquedaAsistente.set('');
    this.errorControl.set(null);
    this.dialogoControlAbierto.set(true);
    this.cargarAsistentes(jornada.id);
  }

  cerrarControlPuerta(): void {
    this.dialogoControlAbierto.set(false);
    this.jornadaControl.set(null);
    this.asistentes.set(null);
    this.errorControl.set(null);
    this.busquedaAsistente.set('');
    this.exportandoCsv.set(false);
  }

  exportarCsv(): void {
    const actual = this.jornadaControl();
    if (!actual || this.exportandoCsv() || (this.asistentes()?.reservas.length ?? 0) === 0) return;
    this.exportandoCsv.set(true);
    this.errorControl.set(null);

    this.reservasService.exportarAsistentesJornadaCsv(actual.id).subscribe({
      next: (blob) => {
        this.exportandoCsv.set(false);
        const url = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = `asistentes-jornada-${actual.fecha}.csv`;
        enlace.click();
        URL.revokeObjectURL(url);
      },
      error: (err) => {
        this.exportandoCsv.set(false);
        this.errorControl.set(extraerMensajeError(err, 'No se ha podido exportar el CSV de asistentes.'));
      },
    });
  }

  alertaAforo(
    jornada: JornadaResponse,
  ): { tono: 'warning' | 'closed'; etiqueta: string; testId: string } | null {
    if (jornada.aforoMaximo <= 0) return null;
    const ratio = jornada.plazasOcupadas / jornada.aforoMaximo;
    if (ratio >= 1) {
      return { tono: 'closed', etiqueta: 'Aforo completo', testId: 'aforo-completo-badge' };
    }
    if (ratio >= 0.85) {
      return { tono: 'warning', etiqueta: 'Aforo crítico', testId: 'aforo-critico-badge' };
    }
    return null;
  }

  private cargarAsistentes(jornadaId: number): void {
    this.cargandoControl.set(true);
    this.errorControl.set(null);
    this.reservasService.listarAsistentesJornada(jornadaId).subscribe({
      next: (resp) => {
        this.asistentes.set(resp);
        this.cargandoControl.set(false);
      },
      error: (err: unknown) => {
        this.cargandoControl.set(false);
        this.errorControl.set(extraerMensajeError(err, 'No se han podido cargar los asistentes de la jornada.'));
      },
    });
  }

  nombreAsistente(item: AsistenteReservaItem): string {
    return item.nombreVecino?.trim() || item.emailVecino?.trim() || 'Reserva presencial';
  }

  etiquetaEstadoReserva(estado: string): string {
    if (estado === 'ACTIVA') return 'Activa';
    if (estado === 'VALIDADA') return 'Validada';
    if (estado === 'CANCELADA') return 'Cancelada';
    return estado;
  }

  tonoEstadoReserva(estado: string): UiBadgeTone {
    if (estado === 'ACTIVA') return 'open';
    if (estado === 'VALIDADA') return 'info';
    return 'closed';
  }

  validarSinQr(item: AsistenteReservaItem): void {
    if (item.estado !== 'ACTIVA' || this.validandoReservaId() !== null) return;
    this.validandoReservaId.set(item.reservaId);
    this.errorControl.set(null);
    this.reservasService.validarContingencia(item.reservaId).subscribe({
      next: () => {
        this.validandoReservaId.set(null);
        this.asistentes.update((actual) => {
          if (!actual) return actual;
          const reservas = actual.reservas.map((r) =>
            r.reservaId === item.reservaId ? { ...r, estado: 'VALIDADA' as const } : r,
          );
          const plazasValidadas = reservas.filter((r) => r.estado === 'VALIDADA').reduce((acc, r) => acc + r.plazas, 0);
          const plazasActivas = reservas.filter((r) => r.estado === 'ACTIVA').reduce((acc, r) => acc + r.plazas, 0);
          return {
            ...actual,
            reservas,
            plazasYaValidadas: plazasValidadas,
            plazasPendientesLlegar: plazasActivas,
          };
        });
        this.cargarJornadas();
      },
      error: (err: unknown) => {
        this.validandoReservaId.set(null);
        const msg = err instanceof HttpErrorResponse && err.status === 409
          ? extraerMensajeError(err, 'La reserva ya no puede validarse (conflicto).')
          : extraerMensajeError(err, 'No se ha podido validar la reserva.');
        this.errorControl.set(msg);
      },
    });
  }

  iniciarEdicionAforo(jornada: JornadaResponse): void {
    this.limpiarErrorJornada(jornada.id);
    this.jornadaEditandoAforoId.set(jornada.id);
    this.nuevoAforo.set(jornada.aforoMaximo);
  }

  cancelarEdicionAforo(): void {
    this.jornadaEditandoAforoId.set(null);
  }

  guardarAforo(jornada: JornadaResponse): void {
    const valor = Number(this.nuevoAforo());
    if (!Number.isInteger(valor) || valor <= 0) {
      this.establecerErrorJornada(jornada.id, 'El aforo máximo debe ser un número entero mayor que 0.');
      return;
    }
    this.limpiarErrorJornada(jornada.id);
    this.guardandoAforoId.set(jornada.id);
    this.jornadasService.actualizarAforo(jornada.id, valor).subscribe({
      next: (actualizado) => {
        this.guardandoAforoId.set(null);
        this.jornadaEditandoAforoId.set(null);
        this.reemplazarJornada(actualizado);
        this.mensajeExito.set(
          `Aforo de la jornada del ${actualizado.fecha} actualizado a ${actualizado.aforoMaximo} plazas.`,
        );
      },
      error: (err: unknown) => {
        this.guardandoAforoId.set(null);
        this.establecerErrorJornada(
          jornada.id,
          extraerMensajeError(err, 'No se ha podido actualizar el aforo de la jornada.'),
        );
      },
    });
  }

  alternarEstado(jornada: JornadaResponse): void {
    const nuevoEstado: EstadoJornada = jornada.estado === 'ABIERTO' ? 'CERRADO' : 'ABIERTO';
    this.limpiarErrorJornada(jornada.id);
    this.cambiandoEstadoId.set(jornada.id);
    this.jornadasService.cambiarEstado(jornada.id, nuevoEstado).subscribe({
      next: (actualizado) => {
        this.cambiandoEstadoId.set(null);
        this.reemplazarJornada(actualizado);
        this.mensajeExito.set(
          actualizado.estado === 'CERRADO'
            ? `Jornada del ${actualizado.fecha} cerrada. Las reservas previas siguen siendo válidas.`
            : `Jornada del ${actualizado.fecha} reabierta para nuevas reservas y ventas.`,
        );
      },
      error: (err: unknown) => {
        this.cambiandoEstadoId.set(null);
        this.establecerErrorJornada(
          jornada.id,
          extraerMensajeError(err, 'No se ha podido cambiar el estado de la jornada.'),
        );
      },
    });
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
    if (jornada.estado === 'CERRADO' || jornada.plazasLibres === 0) return 'closed';
    const ratioLibre = jornada.aforoMaximo > 0 ? jornada.plazasLibres / jornada.aforoMaximo : 0;
    return ratioLibre <= 0.2 ? 'warning' : 'open';
  }

  etiquetaBadge(jornada: JornadaResponse): string {
    if (jornada.estado === 'CERRADO') return 'Cerrado';
    if (jornada.plazasLibres === 0) return 'Completo';
    const ratioLibre = jornada.aforoMaximo > 0 ? jornada.plazasLibres / jornada.aforoMaximo : 0;
    return ratioLibre <= 0.2 ? 'Últimas plazas' : 'Abierto';
  }

  private reemplazarJornada(actualizado: JornadaResponse): void {
    this.jornadas.update((lista) => lista.map((item) => (item.id === actualizado.id ? actualizado : item)));
  }

  private establecerErrorJornada(jornadaId: number, mensaje: string): void {
    this.errorPorJornada.update((actual) => ({ ...actual, [jornadaId]: mensaje }));
  }

  private limpiarErrorJornada(jornadaId: number): void {
    this.errorPorJornada.update((actual) => {
      if (!(jornadaId in actual)) return actual;
      const copia = { ...actual };
      delete copia[jornadaId];
      return copia;
    });
  }
}
