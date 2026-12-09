import { Component, DestroyRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import {
  Calendar,
  Check,
  Copy,
  CreditCard,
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
              Turno #{{ reserva().turnoId }}
            </h3>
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
          <dd class="font-semibold tabular-nums text-[var(--ink)]">Turno #{{ reserva().turnoId }}</dd>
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

          <button
            type="button"
            uiButton
            variant="secondary"
            size="md"
            class="shrink-0"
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
  readonly copiado = signal(false);

  readonly qrIcon = QrCode;
  readonly calendarIcon = Calendar;
  readonly ticketIcon = Ticket;
  readonly usersIcon = Users;
  readonly creditCardIcon = CreditCard;
  readonly copyIcon = Copy;
  readonly checkIcon = Check;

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
    const fechaIso = parsearFechaDesdeTokenQr(this.reserva().tokenQr);
    if (!fechaIso) {
      return null;
    }
    const [anio, mes, dia] = fechaIso.split('-').map(Number);
    return FORMATO_FECHA.format(new Date(anio, mes - 1, dia));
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

  private async generarQr(token: string, estaCancelado: () => boolean): Promise<void> {
    this.cargandoQr.set(true);
    this.qrDataUrl.set(null);
    this.qrSvg.set(null);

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
