import { Component, DestroyRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import {
  Calendar,
  Check,
  Copy,
  CreditCard,
  Download,
  LucideAngularModule,
  QrCode,
  Ticket,
  Users,
} from 'lucide-angular';
import * as QRCode from 'qrcode';
import {
  EstadoReserva,
  ReservaResponse,
  parsearFechaDesdeTokenQr,
} from '../../reservas/reservas.models';
import { BadgeComponent, ButtonDirective, SkeletonComponent, UiBadgeTone } from '../ui';

const ESTADO_BADGE: Record<EstadoReserva, { tone: UiBadgeTone; label: string }> = {
  ACTIVA: { tone: 'open', label: 'Activa' },
  VALIDADA: { tone: 'info', label: 'Validada' },
  CANCELADA: { tone: 'closed', label: 'Cancelada' },
};

const FORMATO_FECHA = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

function formatearFechaIsoLocal(fechaIso: string): string {
  const [anio, mes, dia] = fechaIso.split('-').map(Number);
  if (!anio || !mes || !dia) return fechaIso;
  return FORMATO_FECHA.format(new Date(anio, mes - 1, dia));
}

function formatearHora(hora: string | null | undefined): string | null {
  if (!hora) return null;
  return hora.length >= 5 ? hora.slice(0, 5) : hora;
}

@Component({
  selector: 'app-qr-pass-card',
  standalone: true,
  imports: [BadgeComponent, ButtonDirective, SkeletonComponent, LucideAngularModule],
  host: { class: 'block w-full min-w-0' },
  template: `
    <article
      class="flex w-full min-w-0 flex-col gap-4 rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5"
      aria-label="Pase de entrada con código QR"
    >
      <header class="flex flex-wrap items-start justify-between gap-2.5 border-b border-[var(--border)] pb-3">
        <div class="flex min-w-0 flex-1 items-center gap-2.5">
          <span
            class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]"
            aria-hidden="true"
          >
            <lucide-icon [img]="qrIcon" [size]="18" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
          </span>
          <div class="min-w-0">
            <p class="font-mono text-[13px] font-medium tabular-nums text-[var(--ink-muted)]">
              Reserva #{{ reserva().id }}
            </p>
            <h3 class="break-words text-[16px] font-bold leading-snug tracking-[-0.015em] tabular-nums text-[var(--ink)] sm:text-[17px]">
              {{ tituloJornada() }}
            </h3>
          </div>
        </div>

        <ui-badge class="shrink-0" [tone]="estadoBadge().tone" [dot]="true">{{ estadoBadge().label }}</ui-badge>
      </header>

      <div
        class="flex w-full min-w-0 flex-col items-center justify-center rounded-[16px] bg-[var(--surface-subtle)] p-4"
        data-testid="qr-visual-container"
      >
        @if (cargandoQr()) {
          <ui-skeleton variant="qr" />
        } @else if (qrDataUrl()) {
          <div class="rounded-[14px] border border-[var(--border)] bg-white p-2.5 shadow-[0_1px_2px_rgba(15,41,51,0.06)]">
            <img
              [src]="qrDataUrl()"
              [alt]="'Código QR de acceso para la reserva #' + reserva().id"
              width="208"
              height="208"
              class="h-48 w-48 max-w-full rounded-[8px] object-contain sm:h-52 sm:w-52"
              data-testid="qr-image"
            />
          </div>
        } @else if (qrSvg()) {
          <div class="rounded-[14px] border border-[var(--border)] bg-white p-2.5 shadow-[0_1px_2px_rgba(15,41,51,0.06)]">
            <div
              class="h-48 w-48 max-w-full rounded-[8px] sm:h-52 sm:w-52 [&>svg]:h-full [&>svg]:w-full"
              role="img"
              [attr.aria-label]="'Código QR de acceso para la reserva #' + reserva().id"
              [innerHTML]="qrSvg()"
              data-testid="qr-svg"
            ></div>
          </div>
        } @else {
          <div
            class="flex h-48 w-48 max-w-full flex-col items-center justify-center gap-2 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-4 text-center text-[var(--ink-muted)] sm:h-52 sm:w-52"
            data-testid="qr-fallback"
          >
            <lucide-icon [img]="qrIcon" [size]="40" [strokeWidth]="1.5" [absoluteStrokeWidth]="true" />
            <p class="text-[13px] font-medium">
              Muestra o dicta el código inferior en la puerta de acceso.
            </p>
          </div>
        }
      </div>

      <dl class="grid min-w-0 grid-cols-2 gap-x-4 gap-y-3 rounded-[14px] bg-[var(--surface-subtle)] p-3.5 text-[13px]">
        @if (fechaLegible()) {
          <div class="grid min-w-0 gap-0.5">
            <dt class="inline-flex items-center gap-1.5 font-medium text-[var(--ink-muted)]">
              <lucide-icon [img]="calendarIcon" [size]="14" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
              <span>Fecha</span>
            </dt>
            <dd class="break-words font-semibold tabular-nums text-[var(--ink)]">{{ fechaLegible() }}</dd>
          </div>
        }

        <div class="grid min-w-0 gap-0.5">
          <dt class="inline-flex items-center gap-1.5 font-medium text-[var(--ink-muted)]">
            <lucide-icon [img]="ticketIcon" [size]="14" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
            <span>Jornada</span>
          </dt>
          <dd class="break-words font-semibold tabular-nums text-[var(--ink)]">{{ etiquetaJornadaDetalle() }}</dd>
        </div>

        <div class="grid min-w-0 gap-0.5">
          <dt class="inline-flex items-center gap-1.5 font-medium text-[var(--ink-muted)]">
            <lucide-icon [img]="usersIcon" [size]="14" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
            <span>Entradas</span>
          </dt>
          <dd class="break-words font-semibold tabular-nums text-[var(--ink)]">
            {{ reserva().plazas }} {{ reserva().plazas === 1 ? 'plaza' : 'plazas' }}
          </dd>
        </div>

        <div class="grid min-w-0 gap-0.5">
          <dt class="inline-flex items-center gap-1.5 font-medium text-[var(--ink-muted)]">
            <lucide-icon [img]="creditCardIcon" [size]="14" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
            <span>Modalidad</span>
          </dt>
          <dd class="break-words font-semibold text-[var(--ink)]">{{ modalidadTexto() }}</dd>
        </div>
      </dl>

      <div class="flex min-w-0 flex-col gap-2.5">
        <button
          type="button"
          uiButton
          variant="secondary"
          size="md"
          class="w-full"
          data-testid="btn-descargar-qr"
          (click)="descargarPng()"
        >
          <lucide-icon [img]="downloadIcon" [size]="16" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
          <span>Guardar entrada (imagen)</span>
        </button>

        <details class="rounded-[12px] border border-[var(--border)] bg-[var(--surface-subtle)]/60 px-3 py-2">
          <summary class="cursor-pointer select-none text-[13px] font-semibold text-[var(--ink-muted)]">
            Ver código manual (por si no lee el QR)
          </summary>
          <div class="mt-2.5 flex min-w-0 flex-col gap-2">
            <code
              class="block w-full min-w-0 overflow-hidden text-ellipsis whitespace-nowrap rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono text-[13px] font-medium text-[var(--ink)] select-all"
              [title]="reserva().tokenQr"
              data-testid="qr-token"
            >
              {{ reserva().tokenQr }}
            </code>

            <button
              type="button"
              uiButton
              variant="secondary"
              size="sm"
              class="w-full"
              data-testid="btn-copiar-qr"
              (click)="copiarCodigo()"
            >
              <lucide-icon
                [img]="copiado() ? checkIcon : copyIcon"
                [size]="16"
                [strokeWidth]="2"
                [absoluteStrokeWidth]="true"
              />
              <span>{{ copiado() ? 'Copiado' : 'Copiar código' }}</span>
            </button>
          </div>
        </details>
      </div>

      @if (mostrarCancelar() && reserva().estado === 'ACTIVA') {
        <div class="flex min-w-0 flex-col gap-2.5 border-t border-[var(--border)] pt-3">
          <p class="text-[13px] text-[var(--ink-muted)]">
            Si cancelas con al menos 2 horas de antelación a la apertura de la jornada recuperarás el uso del bono y liberarás las plazas.
          </p>
          <button
            type="button"
            uiButton
            variant="destructive"
            size="md"
            class="w-full sm:w-auto sm:self-start"
            data-testid="btn-cancelar-desde-qr"
            (click)="cancelar.emit(reserva())"
          >
            Cancelar reserva
          </button>
        </div>
      }
    </article>
  `,
})
export class QrPassCardComponent {
  readonly reserva = input.required<ReservaResponse>();
  readonly mostrarCancelar = input(false);
  readonly cancelar = output<ReservaResponse>();

  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);

  readonly cargandoQr = signal(true);
  readonly qrDataUrl = signal<string | null>(null);
  readonly qrSvg = signal<SafeHtml | null>(null);
  readonly qrSvgRaw = signal<string | null>(null);
  readonly copiado = signal(false);

  readonly qrIcon = QrCode;
  readonly calendarIcon = Calendar;
  readonly ticketIcon = Ticket;
  readonly usersIcon = Users;
  readonly creditCardIcon = CreditCard;
  readonly copyIcon = Copy;
  readonly checkIcon = Check;
  readonly downloadIcon = Download;

  private temporizadorCopiado: ReturnType<typeof setTimeout> | null = null;

  readonly estadoBadge = computed(() => ESTADO_BADGE[this.reserva().estado]);

  readonly modalidadTexto = computed(() => {
    const actual = this.reserva();
    if (actual.modalidadPago === 'BONO' && actual.bonoId !== null) {
      return `Bono #${actual.bonoId}`;
    }
    return 'Pago en taquilla';
  });

  readonly fechaLegible = computed(() => {
    const fechaIso = this.reserva().fecha ?? parsearFechaDesdeTokenQr(this.reserva().tokenQr);
    if (!fechaIso) {
      return null;
    }
    return formatearFechaIsoLocal(fechaIso);
  });

  readonly horarioJornada = computed(() => {
    const inicio = formatearHora(this.reserva().horaInicio);
    const fin = formatearHora(this.reserva().horaFin);
    if (inicio && fin) return `${inicio}–${fin}`;
    if (inicio) return inicio;
    return null;
  });

  readonly tituloJornada = computed(() => {
    const fecha = this.fechaLegible();
    const horario = this.horarioJornada();
    if (fecha && horario) {
      return `Jornada · ${fecha} · ${horario}`;
    }
    if (fecha) {
      return `Jornada · ${fecha}`;
    }
    if (horario) {
      return `Jornada #${this.reserva().jornadaId} · ${horario}`;
    }
    return `Jornada #${this.reserva().jornadaId}`;
  });

  readonly etiquetaJornadaDetalle = computed(() => {
    const horario = this.horarioJornada();
    if (horario) {
      return `Jornada #${this.reserva().jornadaId} · ${horario}`;
    }
    return `Jornada #${this.reserva().jornadaId}`;
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.temporizadorCopiado !== null) {
        clearTimeout(this.temporizadorCopiado);
      }
    });

    effect((onCleanup) => {
      const token = this.reserva().tokenQr;
      let cancelado = false;
      onCleanup(() => {
        cancelado = true;
      });

      void this.generarQr(token, () => cancelado);
    });
  }

  async copiarCodigo(): Promise<void> {
    const token = this.reserva().tokenQr;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(token);
      }
    } catch {
      // En entornos sin permisos de portapapeles seguimos permitiendo seleccionar el código.
    }

    this.copiado.set(true);
    if (this.temporizadorCopiado !== null) {
      clearTimeout(this.temporizadorCopiado);
    }
    this.temporizadorCopiado = setTimeout(() => {
      this.copiado.set(false);
      this.temporizadorCopiado = null;
    }, 2000);
  }

  async descargarPng(): Promise<void> {
    const nombre = `chapuzonbarrio-pase-${this.reserva().id}.png`;
    let dataUrl = this.qrDataUrl();

    if (!dataUrl && this.qrSvgRaw()) {
      dataUrl = await this.svgADataUrl(this.qrSvgRaw()!);
    }
    if (!dataUrl) {
      // último intento: generar al vuelo
      try {
        dataUrl = await QRCode.toDataURL(this.reserva().tokenQr, {
          width: 480,
          margin: 2,
          color: { dark: '#0F2933', light: '#FFFFFF' },
        });
      } catch {
        return;
      }
    }

    const enlace = document.createElement('a');
    enlace.href = dataUrl;
    enlace.download = nombre;
    enlace.rel = 'noopener';
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
  }

  private svgADataUrl(svg: string): Promise<string | null> {
    return new Promise((resolve) => {
      try {
        const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = 480;
          canvas.height = 480;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(url);
            resolve(null);
            return;
          }
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, 480, 480);
          ctx.drawImage(img, 0, 0, 480, 480);
          URL.revokeObjectURL(url);
          resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          resolve(null);
        };
        img.src = url;
      } catch {
        resolve(null);
      }
    });
  }

  private async generarQr(token: string, estaCancelado: () => boolean): Promise<void> {
    this.cargandoQr.set(true);
    this.qrDataUrl.set(null);
    this.qrSvg.set(null);
    this.qrSvgRaw.set(null);

    if (!token) {
      this.cargandoQr.set(false);
      return;
    }

    const opciones = {
      width: 240,
      margin: 2,
      color: { dark: '#0F2933', light: '#FFFFFF' },
    };

    try {
      const dataUrl = await QRCode.toDataURL(token, opciones);
      if (!estaCancelado()) {
        this.qrDataUrl.set(dataUrl);
        this.cargandoQr.set(false);
      }
      return;
    } catch {
      // En jsdom/entornos sin canvas recurrimos a SVG puro.
    }

    try {
      const svg = await QRCode.toString(token, { ...opciones, type: 'svg' });
      if (!estaCancelado()) {
        this.qrSvgRaw.set(svg);
        this.qrSvg.set(this.sanitizer.bypassSecurityTrustHtml(svg));
        this.cargandoQr.set(false);
      }
    } catch {
      if (!estaCancelado()) {
        this.cargandoQr.set(false);
      }
    }
  }
}
