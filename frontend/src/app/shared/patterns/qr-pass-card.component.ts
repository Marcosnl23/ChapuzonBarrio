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

function etiquetaFranja(franja: ReservaResponse['franja']): string | null {
  if (franja === 'MANANA') return 'Turno de mañana';
  if (franja === 'TARDE') return 'Turno de tarde';
  return null;
}

function formatearHora(hora: string | null | undefined): string | null {
  if (!hora) return null;
  return hora.length >= 5 ? hora.slice(0, 5) : hora;
}

@Component({
  selector: 'app-qr-pass-card',
  standalone: true,
  imports: [BadgeComponent, ButtonDirective, SkeletonComponent, LucideAngularModule],
  template: `
    <article
      class="grid gap-4 rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5"
      aria-label="Pase de entrada con código QR"
    >
      <header class="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
        <div class="flex items-center gap-2">
          <span
            class="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]"
            aria-hidden="true"
          >
            <lucide-icon [img]="qrIcon" [size]="18" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
          </span>
          <div>
            <p class="font-mono text-[13px] font-medium tabular-nums text-[var(--ink-muted)]">
              Reserva #{{ reserva().id }}
            </p>
            <h3 class="text-[17px] font-bold leading-tight tracking-[-0.015em] text-[var(--ink)]">
              {{ tituloTurno() }}
            </h3>
            @if (subtituloTurno(); as sub) {
              <p class="mt-0.5 text-[13px] text-[var(--ink-muted)] tabular-nums">{{ sub }}</p>
            }
          </div>
        </div>

        <ui-badge [tone]="estadoBadge().tone" [dot]="true">{{ estadoBadge().label }}</ui-badge>
      </header>

      <div
        class="flex flex-col items-center justify-center rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-4"
        data-testid="qr-visual-container"
      >
        @if (cargandoQr()) {
          <ui-skeleton variant="qr" />
        } @else if (qrDataUrl()) {
          <img
            [src]="qrDataUrl()"
            [alt]="'Código QR de acceso para la reserva #' + reserva().id"
            width="224"
            height="224"
            class="h-56 w-56 max-w-full rounded-[8px] object-contain"
            data-testid="qr-image"
          />
        } @else if (qrSvg()) {
          <div
            class="h-56 w-56 max-w-full rounded-[8px] [&>svg]:h-full [&>svg]:w-full"
            role="img"
            [attr.aria-label]="'Código QR de acceso para la reserva #' + reserva().id"
            [innerHTML]="qrSvg()"
            data-testid="qr-svg"
          ></div>
        } @else {
          <div
            class="flex h-56 w-56 max-w-full flex-col items-center justify-center gap-2 rounded-[12px] bg-[var(--surface-subtle)] p-4 text-center text-[var(--ink-muted)]"
            data-testid="qr-fallback"
          >
            <lucide-icon [img]="qrIcon" [size]="40" [strokeWidth]="1.5" [absoluteStrokeWidth]="true" />
            <p class="text-[13px] font-medium">
              Muestra o dicta el código inferior en la puerta de acceso.
            </p>
          </div>
        }
      </div>

      <dl class="grid grid-cols-2 gap-3 rounded-[12px] bg-[var(--surface-subtle)] p-3.5 text-[13px]">
        @if (fechaLegible()) {
          <div class="grid gap-0.5">
            <dt class="inline-flex items-center gap-1.5 font-medium text-[var(--ink-muted)]">
              <lucide-icon [img]="calendarIcon" [size]="14" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
              <span>Fecha</span>
            </dt>
            <dd class="font-semibold tabular-nums text-[var(--ink)]">{{ fechaLegible() }}</dd>
          </div>
        }

        <div class="grid gap-0.5">
          <dt class="inline-flex items-center gap-1.5 font-medium text-[var(--ink-muted)]">
            <lucide-icon [img]="ticketIcon" [size]="14" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
            <span>Turno</span>
          </dt>
          <dd class="font-semibold text-[var(--ink)]">{{ tituloTurno() }}</dd>
        </div>

        <div class="grid gap-0.5">
          <dt class="inline-flex items-center gap-1.5 font-medium text-[var(--ink-muted)]">
            <lucide-icon [img]="usersIcon" [size]="14" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
            <span>Entradas</span>
          </dt>
          <dd class="font-semibold tabular-nums text-[var(--ink)]">
            {{ reserva().plazas }} {{ reserva().plazas === 1 ? 'plaza' : 'plazas' }}
          </dd>
        </div>

        <div class="grid gap-0.5">
          <dt class="inline-flex items-center gap-1.5 font-medium text-[var(--ink-muted)]">
            <lucide-icon [img]="creditCardIcon" [size]="14" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
            <span>Modalidad</span>
          </dt>
          <dd class="font-semibold text-[var(--ink)]">{{ modalidadTexto() }}</dd>
        </div>
      </dl>

      <div class="grid gap-2">
        <span class="text-[13px] font-semibold text-[var(--ink-muted)]">Código del pase</span>
        <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
          <code
            class="block min-w-0 flex-1 truncate rounded-[12px] border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2.5 font-mono text-[13px] font-medium text-[var(--ink)] select-all"
            [title]="reserva().tokenQr"
            data-testid="qr-token"
          >
            {{ reserva().tokenQr }}
          </code>

          <div class="flex shrink-0 items-center gap-2">
            <button
              type="button"
              uiButton
              variant="secondary"
              size="md"
              data-testid="btn-descargar-qr"
              (click)="descargarPng()"
            >
              <lucide-icon [img]="downloadIcon" [size]="16" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
              <span>Descargar PNG</span>
            </button>

            <button
              type="button"
              uiButton
              variant="secondary"
              size="md"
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
        </div>
      </div>

      @if (mostrarCancelar() && reserva().estado === 'ACTIVA') {
        <div class="grid gap-2 border-t border-[var(--border)] pt-3">
          <p class="text-[13px] text-[var(--ink-muted)]">
            Si cancelas con al menos 2 horas de antelación al inicio del turno recuperarás el uso del bono y liberarás las plazas.
          </p>
          <button
            type="button"
            uiButton
            variant="destructive"
            size="md"
            class="w-full sm:w-auto sm:justify-self-start"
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

  readonly tituloTurno = computed(() => {
    const franja = etiquetaFranja(this.reserva().franja);
    return franja ?? `Turno #${this.reserva().turnoId}`;
  });

  readonly subtituloTurno = computed(() => {
    const inicio = formatearHora(this.reserva().horaInicio);
    const fin = formatearHora(this.reserva().horaFin);
    if (inicio && fin) return `${inicio}–${fin}`;
    if (inicio) return inicio;
    return null;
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
