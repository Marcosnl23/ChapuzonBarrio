import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import {
  AlertTriangle,
  Clock,
  LucideAngularModule,
  QrCode,
  RefreshCw,
  Ticket,
  UserCheck,
  Users,
} from 'lucide-angular';
import { JornadaResponse } from '../jornadas/jornadas.models';
import { JornadasService } from '../jornadas/jornadas.service';
import { AsistentesJornadaResponse } from '../reservas/reservas.models';
import { ReservasService } from '../reservas/reservas.service';
import { extraerMensajeError } from '../shared/api-error.util';
import { AlertComponent } from '../shared/ui';

function formatearFechaIso(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

function formatearHoraActual(fecha: Date): string {
  const horas = String(fecha.getHours()).padStart(2, '0');
  const minutos = String(fecha.getMinutes()).padStart(2, '0');
  return `${horas}:${minutos}`;
}

@Component({
  selector: 'app-taquillero-resumen-hoy',
  standalone: true,
  imports: [LucideAngularModule, AlertComponent],
  template: `
    <section
      class="rounded-lg bg-[var(--cobalt)] p-5 text-white sm:px-7 sm:py-6"
      aria-labelledby="resumen-hoy-titulo"
      data-testid="taquillero-resumen-hoy"
    >
      <div class="grid gap-5">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="grid gap-2">
            <div class="flex flex-wrap items-center gap-2">
              @if (jornadaHoy(); as j) {
                <span
                  class="inline-flex items-center gap-1.5 rounded-sm bg-[var(--buoy)] px-2.5 py-1 text-[12px] font-bold text-[#142433] tabular-nums"
                  data-testid="resumen-hoy-horario"
                >
                  <lucide-icon [img]="clockIcon" [size]="13" [strokeWidth]="2.2" [absoluteStrokeWidth]="true" />
                  <span>{{ j.estado === 'ABIERTO' ? 'Abierta' : 'Cerrada' }} · {{ j.horaInicio.slice(0, 5) }}–{{ j.horaFin.slice(0, 5) }}</span>
                </span>
              }

              @if (ultimaActualizacion()) {
                <span
                  class="text-[12px] font-medium text-white/75 tabular-nums"
                  data-testid="resumen-hoy-actualizado"
                >
                  Actualizado {{ ultimaActualizacion() }}
                </span>
              }

              @if (alertaAforo(); as alerta) {
                <span
                  class="inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-[12px] font-bold"
                  [class]="alerta.clases"
                  [attr.data-testid]="alerta.testId"
                >
                  <lucide-icon [img]="alertIcon" [size]="13" [strokeWidth]="2.2" [absoluteStrokeWidth]="true" />
                  <span>{{ alerta.etiqueta }}</span>
                </span>
              }
            </div>

            <h2
              id="resumen-hoy-titulo"
              class="font-display text-[22px] font-extrabold leading-tight tracking-[-0.02em] text-white sm:text-[24px]"
            >
              Resumen operativo de hoy
            </h2>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              class="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md border border-white/28 bg-white/[0.08] px-3.5 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-white/[0.16] disabled:opacity-60"
              [disabled]="cargando()"
              (click)="cargar()"
              data-testid="resumen-hoy-refrescar"
            >
              <lucide-icon
                [img]="refreshIcon"
                [size]="14"
                [strokeWidth]="2.2"
                [absoluteStrokeWidth]="true"
                [class.animate-spin]="cargando()"
              />
              <span>Actualizar</span>
            </button>

            <button
              type="button"
              class="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md bg-white px-4 py-2 text-[13px] font-bold text-[var(--cobalt)] transition-colors hover:bg-white/90"
              (click)="navegarTab.emit('taquilla')"
              data-testid="resumen-hoy-ir-taquilla"
            >
              <lucide-icon [img]="ticketIcon" [size]="15" [strokeWidth]="2.2" [absoluteStrokeWidth]="true" />
              <span>Vender entrada</span>
            </button>

            <button
              type="button"
              class="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md border border-white/28 bg-white/[0.08] px-3.5 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-white/[0.16]"
              (click)="navegarTab.emit('qr')"
              data-testid="resumen-hoy-ir-qr"
            >
              <lucide-icon [img]="qrIcon" [size]="15" [strokeWidth]="2.2" [absoluteStrokeWidth]="true" />
              <span>Validar QR</span>
            </button>
          </div>
        </div>

        @if (error()) {
          <ui-alert tone="error" data-testid="resumen-hoy-error">{{ error() }}</ui-alert>
        } @else if (cargando() && !jornadaHoy()) {
          <div class="grid gap-4 animate-pulse" aria-hidden="true">
            <div class="grid gap-2">
              <div class="flex items-baseline justify-between">
                <div class="h-8 w-28 rounded-md bg-white/15"></div>
                <div class="h-4 w-28 rounded-sm bg-white/15"></div>
              </div>
              <div class="h-[9px] w-full rounded-sm bg-white/18"></div>
            </div>
            <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div class="h-[74px] rounded-md border border-white/14 bg-white/[0.08]"></div>
              <div class="h-[74px] rounded-md border border-white/14 bg-white/[0.08]"></div>
              <div class="h-[74px] rounded-md border border-white/14 bg-white/[0.08]"></div>
              <div class="h-[74px] rounded-md border border-white/14 bg-white/[0.08]"></div>
            </div>
          </div>
        } @else if (!jornadaHoy()) {
          <div
            class="rounded-md border border-white/14 bg-white/[0.08] px-4 py-3.5 text-[14px] text-white/90"
            data-testid="resumen-hoy-vacio"
          >
            No hay ninguna jornada publicada para hoy ({{ hoy }}). Créala desde «Jornadas y aforo».
          </div>
        } @else {
          @if (jornadaHoy(); as jornada) {
            <div class="grid gap-4">
              <div class="grid gap-2">
                <div class="flex flex-wrap items-baseline justify-between gap-2">
                  <div class="flex items-baseline gap-2.5">
                    <span
                      class="font-display tabular-nums text-[32px] font-extrabold leading-none tracking-[-0.03em] text-white sm:text-[34px]"
                      data-testid="resumen-hoy-porcentaje"
                    >
                      {{ porcentajeOcupacion() }}%
                    </span>
                    <span class="text-[14px] font-medium text-white/80">
                      ocupado
                    </span>
                  </div>
                  <span class="tabular-nums text-[14px] font-semibold text-white/90">
                    {{ jornada.plazasOcupadas }} / {{ jornada.aforoMaximo }} plazas
                  </span>
                </div>

                <div
                  class="h-[9px] w-full overflow-hidden rounded-sm bg-white/[0.18]"
                  role="progressbar"
                  [attr.aria-valuenow]="porcentajeOcupacion()"
                  aria-valuemin="0"
                  aria-valuemax="100"
                  aria-label="Ocupación de la jornada de hoy"
                >
                  <div
                    class="h-full rounded-sm transition-all duration-300"
                    [class]="claseBarraAforo()"
                    [style.width.%]="porcentajeOcupacion()"
                  ></div>
                </div>
              </div>

              @if (asistentesHoy(); as info) {
                <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div class="rounded-md border border-white/14 bg-white/[0.08] px-4 py-3">
                    <div class="flex items-center justify-between gap-2">
                      <p class="text-[12px] font-semibold text-white/80">Dentro (validadas)</p>
                      <lucide-icon [img]="userCheckIcon" [size]="15" [strokeWidth]="2" [absoluteStrokeWidth]="true" class="text-white/65" aria-hidden="true" />
                    </div>
                    <p class="font-display mt-1.5 tabular-nums text-[26px] font-extrabold leading-none text-white" data-testid="resumen-hoy-dentro">
                      {{ info.plazasYaValidadas }}
                    </p>
                  </div>

                  <div class="rounded-md border border-white/14 bg-white/[0.08] px-4 py-3">
                    <div class="flex items-center justify-between gap-2">
                      <p class="text-[12px] font-semibold text-white/80">Por llegar (activas)</p>
                      <lucide-icon [img]="clockIcon" [size]="15" [strokeWidth]="2" [absoluteStrokeWidth]="true" class="text-[var(--buoy)]/85" aria-hidden="true" />
                    </div>
                    <p class="font-display mt-1.5 tabular-nums text-[26px] font-extrabold leading-none text-[var(--buoy)]" data-testid="resumen-hoy-pendientes">
                      {{ info.plazasPendientesLlegar }}
                    </p>
                  </div>

                  <div class="rounded-md border border-white/14 bg-white/[0.08] px-4 py-3">
                    <div class="flex items-center justify-between gap-2">
                      <p class="text-[12px] font-semibold text-white/80">Ventas taquilla</p>
                      <lucide-icon [img]="ticketIcon" [size]="15" [strokeWidth]="2" [absoluteStrokeWidth]="true" class="text-white/65" aria-hidden="true" />
                    </div>
                    <p class="font-display mt-1.5 tabular-nums text-[26px] font-extrabold leading-none text-white" data-testid="resumen-hoy-taquilla">
                      {{ info.plazasVentaTaquilla }}
                    </p>
                  </div>

                  <div class="rounded-md border border-white/14 bg-white/[0.08] px-4 py-3">
                    <div class="flex items-center justify-between gap-2">
                      <p class="text-[12px] font-semibold text-white/80">Libres</p>
                      <lucide-icon [img]="usersIcon" [size]="15" [strokeWidth]="2" [absoluteStrokeWidth]="true" class="text-white/65" aria-hidden="true" />
                    </div>
                    <p class="font-display mt-1.5 tabular-nums text-[26px] font-extrabold leading-none text-white" data-testid="resumen-hoy-libres">
                      {{ info.plazasLibres }}
                    </p>
                  </div>
                </div>
              }
            </div>
          }
        }
      </div>
    </section>
  `,
})
export class TaquilleroResumenHoyComponent implements OnInit {
  private readonly jornadasService = inject(JornadasService);
  private readonly reservasService = inject(ReservasService);

  readonly navegarTab = output<'taquilla' | 'qr'>();

  readonly refreshIcon = RefreshCw;
  readonly alertIcon = AlertTriangle;
  readonly clockIcon = Clock;
  readonly ticketIcon = Ticket;
  readonly qrIcon = QrCode;
  readonly userCheckIcon = UserCheck;
  readonly usersIcon = Users;
  readonly hoy = formatearFechaIso(new Date());

  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly jornadaHoy = signal<JornadaResponse | null>(null);
  readonly asistentesHoy = signal<AsistentesJornadaResponse | null>(null);
  readonly ultimaActualizacion = signal<string | null>(null);

  readonly porcentajeOcupacion = computed(() => {
    const j = this.jornadaHoy();
    if (!j || j.aforoMaximo <= 0) return 0;
    return Math.min(100, Math.round((j.plazasOcupadas / j.aforoMaximo) * 100));
  });

  readonly claseBarraAforo = computed(() => {
    const j = this.jornadaHoy();
    if (!j || j.aforoMaximo <= 0) return 'bg-[var(--buoy)]';
    const ratio = j.plazasOcupadas / j.aforoMaximo;
    if (ratio >= 1) return 'bg-[#F87171]';
    return 'bg-[var(--buoy)]';
  });

  readonly alertaAforo = computed(() => {
    const j = this.jornadaHoy();
    if (!j || j.aforoMaximo <= 0) return null;
    const ratio = j.plazasOcupadas / j.aforoMaximo;
    if (ratio >= 1) {
      return {
        clases: 'bg-[#F87171]/25 text-white border border-[#F87171]/50',
        etiqueta: 'Aforo completo',
        testId: 'resumen-hoy-aforo-completo',
      };
    }
    if (ratio >= 0.85) {
      return {
        clases: 'bg-[var(--buoy)]/25 text-[var(--buoy)] border border-[var(--buoy)]/45',
        etiqueta: 'Aforo crítico',
        testId: 'resumen-hoy-aforo-critico',
      };
    }
    return null;
  });

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(null);

    this.jornadasService.listarPorFecha(this.hoy).subscribe({
      next: (lista) => {
        const hoyJornada = lista[0] ?? null;
        this.jornadaHoy.set(hoyJornada);
        if (!hoyJornada) {
          this.asistentesHoy.set(null);
          this.ultimaActualizacion.set(formatearHoraActual(new Date()));
          this.cargando.set(false);
          return;
        }
        this.reservasService.listarAsistentesJornada(hoyJornada.id).subscribe({
          next: (info) => {
            this.asistentesHoy.set(info);
            this.ultimaActualizacion.set(formatearHoraActual(new Date()));
            this.cargando.set(false);
          },
          error: (err) => {
            this.asistentesHoy.set(null);
            this.cargando.set(false);
            this.error.set(extraerMensajeError(err, 'No se pudo cargar el detalle operativo de hoy.'));
          },
        });
      },
      error: (err) => {
        this.jornadaHoy.set(null);
        this.asistentesHoy.set(null);
        this.cargando.set(false);
        this.error.set(extraerMensajeError(err, 'No se pudo consultar la jornada de hoy.'));
      },
    });
  }
}
