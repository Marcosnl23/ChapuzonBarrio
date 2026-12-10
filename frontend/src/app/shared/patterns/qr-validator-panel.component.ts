import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  Camera,
  CameraOff,
  CircleCheck,
  CircleX,
  LucideAngularModule,
  QrCode,
  RotateCcw,
  ScanLine,
} from 'lucide-angular';
import { ValidacionQrResponse } from '../../reservas/reservas.models';
import { ReservasService } from '../../reservas/reservas.service';
import { extraerMensajeError } from '../api-error.util';
import {
  AlertComponent,
  BadgeComponent,
  ButtonDirective,
  CardComponent,
  FieldComponent,
  InputDirective,
} from '../ui';

interface BarcodeDetectionResult {
  rawValue?: string;
}

interface BarcodeDetectorInstance {
  detect(source: ImageBitmapSource): Promise<BarcodeDetectionResult[]>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorInstance;
}

type WindowConBarcodeDetector = Window & {
  BarcodeDetector?: BarcodeDetectorConstructor;
};

type VeredictoValidacion =
  | { tipo: 'permitido'; datos: ValidacionQrResponse }
  | { tipo: 'denegado'; mensaje: string; codigoHttp: number | null };

function etiquetaFranja(franja: ValidacionQrResponse['franja']): string | null {
  if (franja === 'MANANA') return 'Turno de mañana';
  if (franja === 'TARDE') return 'Turno de tarde';
  return null;
}

function formatearHora(hora: string | null | undefined): string | null {
  if (!hora) return null;
  return hora.length >= 5 ? hora.slice(0, 5) : hora;
}

@Component({
  selector: 'app-qr-validator-panel',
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
  ],
  template: `
    <section class="grid gap-6" aria-labelledby="qr-validator-titulo">
      <ui-card padding="lg" radius="xl">
        <div class="grid gap-5">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="flex items-start gap-3">
              <span
                class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[var(--primary-soft)] text-[var(--primary)]"
                aria-hidden="true"
              >
                <lucide-icon [img]="qrIcon" [size]="22" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
              </span>
              <div>
                <h2
                  id="qr-validator-titulo"
                  class="text-[20px] font-bold tracking-[-0.02em] text-[var(--ink)]"
                >
                  Control de acceso en puerta
                </h2>
                <p class="mt-0.5 text-[15px] text-[var(--ink-muted)]">
                  Escanea con lector USB, pega el código del pase o abre la cámara del dispositivo.
                </p>
              </div>
            </div>

            <ui-badge tone="info" [dot]="true">Validación sin estado</ui-badge>
          </div>

          <form class="grid gap-4" (ngSubmit)="validarAcceso()" novalidate>
            <ui-field
              label="Código QR del pase"
              forId="qr-token-input"
              hint="Admite lectura directa con pistola USB (pulsa Intro para validar al instante)."
              [error]="errorCampo()"
            >
              <lucide-icon
                uiFieldIcon
                [img]="scanIcon"
                [size]="18"
                [strokeWidth]="2"
                [absoluteStrokeWidth]="true"
              />
              <input
                #tokenInput
                id="qr-token-input"
                name="tokenQr"
                type="text"
                uiInput
                shape="pill"
                class="pl-11 font-mono text-[14px]"
                autocomplete="off"
                spellcheck="false"
                placeholder="Pega o escanea el token QR..."
                [value]="tokenQr()"
                (input)="alCambiarToken($any($event.target).value)"
                [attr.aria-invalid]="errorCampo() ? 'true' : null"
              />
            </ui-field>

            <div class="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                uiButton
                variant="primary"
                size="lg"
                class="flex-1 sm:flex-none"
                [loading]="validando()"
                [disabled]="validando() || !tokenLimpio()"
                data-testid="qr-validar-btn"
              >
                <lucide-icon [img]="scanIcon" [size]="18" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                <span>Validar acceso</span>
              </button>

              @if (!camaraActiva()) {
                <button
                  type="button"
                  uiButton
                  variant="secondary"
                  size="lg"
                  [loading]="iniciandoCamara()"
                  [disabled]="iniciandoCamara() || validando()"
                  (click)="activarCamara()"
                  data-testid="qr-camara-btn"
                >
                  <lucide-icon [img]="cameraIcon" [size]="18" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                  <span>Escanear con cámara</span>
                </button>
              } @else {
                <button
                  type="button"
                  uiButton
                  variant="destructive"
                  size="lg"
                  (click)="detenerCamara()"
                  data-testid="qr-detener-camara-btn"
                >
                  <lucide-icon
                    [img]="cameraOffIcon"
                    [size]="18"
                    [strokeWidth]="2"
                    [absoluteStrokeWidth]="true"
                  />
                  <span>Detener cámara</span>
                </button>
              }
            </div>
          </form>

          @if (avisoCamara()) {
            <ui-alert [tone]="tonoAvisoCamara()" title="Escaneo por cámara" data-testid="qr-aviso-camara">
              {{ avisoCamara() }}
            </ui-alert>
          }

          @if (camaraActiva()) {
            <div
              class="grid gap-3 rounded-[16px] border border-[var(--border-strong)] bg-[var(--surface-subtle)] p-4"
              data-testid="qr-camara-vista"
            >
              <div class="flex items-center justify-between gap-2">
                <p class="text-[13px] font-semibold text-[var(--ink)]">
                  Apunta la cámara al código QR del vecino
                </p>
                <ui-badge tone="open" [dot]="true">Cámara activa</ui-badge>
              </div>
              <div
                class="relative mx-auto w-full max-w-md overflow-hidden rounded-[12px] bg-[#0F2933] aspect-video"
              >
                <video
                  #videoElement
                  class="h-full w-full object-cover"
                  playsinline
                  muted
                  autoplay
                ></video>
                <div
                  class="pointer-events-none absolute inset-6 rounded-[12px] border-2 border-white/80"
                  aria-hidden="true"
                ></div>
              </div>
            </div>
          }
        </div>
      </ui-card>

      <div aria-live="assertive" aria-atomic="true">
        @if (veredicto(); as resultado) {
          @if (resultado.tipo === 'permitido') {
            <div
              role="status"
              data-testid="qr-veredicto-permitido"
              class="grid gap-5 rounded-[20px] border-2 border-[var(--success)] bg-[var(--success-soft)] p-6 text-[var(--ink)] shadow-[var(--shadow-card)]"
            >
              <div class="flex flex-wrap items-start justify-between gap-4">
                <div class="flex items-start gap-3.5">
                  <span class="shrink-0 text-[var(--success)]" aria-hidden="true">
                    <lucide-icon
                      [img]="checkIcon"
                      [size]="36"
                      [strokeWidth]="2.5"
                      [absoluteStrokeWidth]="true"
                    />
                  </span>
                  <div>
                    <p class="text-[13px] font-semibold text-[var(--success)]">
                      Pase verificado correctamente
                    </p>
                    <h3 class="mt-0.5 text-[24px] font-extrabold tracking-[-0.025em] text-[var(--ink)]">
                      Acceso permitido
                    </h3>
                    <p class="mt-1 text-[15px] text-[var(--ink-muted)]" data-testid="qr-veredicto-contexto">
                      {{ contextoTurno(resultado.datos) }}
                    </p>
                    @if (resultado.datos.emailVecino) {
                      <p class="mt-0.5 text-[14px] text-[var(--ink-muted)]" data-testid="qr-veredicto-email">
                        {{ resultado.datos.emailVecino }}
                      </p>
                    }
                  </div>
                </div>

                <div
                  class="rounded-[16px] bg-white px-4 py-2.5 text-right shadow-[var(--shadow-card)]"
                >
                  <p class="text-[12px] font-semibold text-[var(--ink-muted)]">Plazas autorizadas</p>
                  <p class="tabular-nums text-[28px] font-extrabold leading-tight text-[var(--success)]">
                    {{ resultado.datos.plazas }}
                    <span class="text-[15px] font-semibold text-[var(--ink)]">
                      {{ resultado.datos.plazas === 1 ? 'plaza' : 'plazas' }}
                    </span>
                  </p>
                </div>
              </div>

              <dl class="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div class="rounded-[12px] bg-white/90 px-4 py-3">
                  <dt class="text-[12px] font-semibold text-[var(--ink-muted)]">Reserva</dt>
                  <dd class="mt-0.5 font-mono text-[15px] font-semibold text-[var(--ink)]">
                    #{{ resultado.datos.reservaId }}
                  </dd>
                </div>
                <div class="rounded-[12px] bg-white/90 px-4 py-3">
                  <dt class="text-[12px] font-semibold text-[var(--ink-muted)]">Turno</dt>
                  <dd class="mt-0.5 tabular-nums text-[15px] font-semibold text-[var(--ink)]">
                    {{ etiquetaTurnoCorta(resultado.datos) }}
                  </dd>
                </div>
                <div class="rounded-[12px] bg-white/90 px-4 py-3">
                  <dt class="text-[12px] font-semibold text-[var(--ink-muted)]">Hora de validación</dt>
                  <dd class="mt-0.5 tabular-nums text-[15px] font-semibold text-[var(--ink)]">
                    {{ formatearHoraValidacion(resultado.datos.validadaEn) }}
                  </dd>
                </div>
              </dl>

              <div class="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  uiButton
                  variant="secondary"
                  size="md"
                  (click)="limpiarYEnfocar()"
                  data-testid="qr-limpiar-btn"
                >
                  <lucide-icon [img]="resetIcon" [size]="16" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                  <span>Limpiar y escanear siguiente</span>
                </button>
              </div>
            </div>
          } @else {
            <div
              role="alert"
              data-testid="qr-veredicto-denegado"
              class="grid gap-5 rounded-[20px] border-2 border-[var(--destructive)] bg-[var(--destructive-soft)] p-6 text-[var(--ink)] shadow-[var(--shadow-card)]"
            >
              <div class="flex items-start gap-3.5">
                <span class="shrink-0 text-[var(--destructive)]" aria-hidden="true">
                  <lucide-icon
                    [img]="errorIcon"
                    [size]="36"
                    [strokeWidth]="2.5"
                    [absoluteStrokeWidth]="true"
                  />
                </span>
                <div class="min-w-0">
                  <p class="text-[13px] font-semibold text-[var(--destructive)]">
                    No se puede autorizar la entrada
                  </p>
                  <h3 class="mt-0.5 text-[24px] font-extrabold tracking-[-0.025em] text-[var(--ink)]">
                    Acceso denegado
                  </h3>
                  <p class="mt-2 text-[16px] font-medium text-[var(--ink)]">
                    {{ resultado.mensaje }}
                  </p>
                </div>
              </div>

              <div class="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  uiButton
                  variant="secondary"
                  size="md"
                  (click)="limpiarYEnfocar()"
                  data-testid="qr-limpiar-btn"
                >
                  <lucide-icon [img]="resetIcon" [size]="16" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
                  <span>Limpiar y escanear siguiente</span>
                </button>
              </div>
            </div>
          }
        }
      </div>
    </section>
  `,
})
export class QrValidatorPanelComponent implements AfterViewInit, OnDestroy {
  private readonly reservasService = inject(ReservasService);

  private readonly tokenInput = viewChild<ElementRef<HTMLInputElement>>('tokenInput');
  private readonly videoElement = viewChild<ElementRef<HTMLVideoElement>>('videoElement');

  readonly qrIcon = QrCode;
  readonly scanIcon = ScanLine;
  readonly cameraIcon = Camera;
  readonly cameraOffIcon = CameraOff;
  readonly checkIcon = CircleCheck;
  readonly errorIcon = CircleX;
  readonly resetIcon = RotateCcw;

  readonly tokenQr = signal('');
  readonly errorCampo = signal<string | null>(null);
  readonly validando = signal(false);
  readonly veredicto = signal<VeredictoValidacion | null>(null);

  readonly camaraActiva = signal(false);
  readonly iniciandoCamara = signal(false);
  readonly avisoCamara = signal<string | null>(null);
  readonly tonoAvisoCamara = signal<'info' | 'warning'>('info');

  readonly tokenLimpio = computed(() => this.tokenQr().trim());

  private mediaStream: MediaStream | null = null;
  private detector: BarcodeDetectorInstance | null = null;
  private intervaloEscaneo: ReturnType<typeof setInterval> | null = null;
  private detectandoFrame = false;
  private destruido = false;

  constructor() {
    effect(() => {
      const video = this.videoElement()?.nativeElement;
      if (this.camaraActiva() && video && this.mediaStream) {
        video.srcObject = this.mediaStream;
        try {
          const playPromise = video.play?.();
          if (playPromise && typeof playPromise.catch === 'function') {
            void playPromise.catch(() => undefined);
          }
        } catch {
          // Entornos sin reproducción multimedia ignoran play().
        }
      }
    });
  }

  ngAfterViewInit(): void {
    this.tokenInput()?.nativeElement.focus();
  }

  ngOnDestroy(): void {
    this.destruido = true;
    this.detenerCamara();
  }

  alCambiarToken(valor: string): void {
    this.tokenQr.set(valor);
    if (this.errorCampo()) {
      this.errorCampo.set(null);
    }
  }

  validarAcceso(): void {
    const token = this.tokenLimpio();
    if (!token) {
      this.errorCampo.set('Introduce o escanea un código QR antes de validar.');
      return;
    }

    this.errorCampo.set(null);
    this.validando.set(true);

    this.reservasService.validarQr(token).subscribe({
      next: (datos) => {
        this.validando.set(false);
        this.veredicto.set({ tipo: 'permitido', datos });
      },
      error: (err: unknown) => {
        this.validando.set(false);
        const status =
          typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
            ? err.status
            : null;
        this.veredicto.set({
          tipo: 'denegado',
          mensaje: extraerMensajeError(err, 'No se ha podido validar el código QR.'),
          codigoHttp: status,
        });
      },
    });
  }

  async activarCamara(): Promise<void> {
    this.avisoCamara.set(null);

    if (!this.soportaCamaraNativa()) {
      this.tonoAvisoCamara.set('info');
      this.avisoCamara.set(
        'Tu navegador no soporta escaneo nativo por cámara. Pega el código o usa un lector USB.',
      );
      return;
    }

    this.iniciandoCamara.set(true);

    try {
      const BarcodeDetectorCtor = (window as WindowConBarcodeDetector).BarcodeDetector!;
      const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });

      if (this.destruido) {
        this.liberarStream(stream);
        return;
      }

      this.detector = detector;
      this.mediaStream = stream;
      this.camaraActiva.set(true);
      this.iniciandoCamara.set(false);
      this.iniciarBucleDeteccion();
    } catch {
      this.detenerCamara();
      this.tonoAvisoCamara.set('warning');
      this.avisoCamara.set(
        'No se ha podido acceder a la cámara. Comprueba los permisos del navegador o introduce el código manualmente.',
      );
    }
  }

  detenerCamara(): void {
    if (this.intervaloEscaneo !== null) {
      clearInterval(this.intervaloEscaneo);
      this.intervaloEscaneo = null;
    }

    this.detectandoFrame = false;
    this.detector = null;

    if (this.mediaStream) {
      this.liberarStream(this.mediaStream);
      this.mediaStream = null;
    }

    const video = this.videoElement()?.nativeElement;
    if (video) {
      video.srcObject = null;
    }

    this.camaraActiva.set(false);
    this.iniciandoCamara.set(false);
  }

  limpiarYEnfocar(): void {
    this.tokenQr.set('');
    this.errorCampo.set(null);
    this.veredicto.set(null);
    this.avisoCamara.set(null);
    this.tokenInput()?.nativeElement.focus();
  }

  formatearHoraValidacion(iso: string): string {
    if (!iso) {
      return '—';
    }
    const fecha = new Date(iso);
    if (Number.isNaN(fecha.getTime())) {
      return iso;
    }
    return new Intl.DateTimeFormat('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(fecha);
  }

  contextoTurno(datos: ValidacionQrResponse): string {
    const franja = etiquetaFranja(datos.franja);
    const inicio = formatearHora(datos.horaInicio);
    const fin = formatearHora(datos.horaFin);
    const partes: string[] = [];
    if (franja) partes.push(franja);
    if (inicio && fin) partes.push(`${inicio}–${fin}`);
    if (datos.fecha) partes.push(datos.fecha);
    if (partes.length === 0) return `Turno #${datos.turnoId}`;
    return partes.join(' · ');
  }

  etiquetaTurnoCorta(datos: ValidacionQrResponse): string {
    const franja = etiquetaFranja(datos.franja);
    const inicio = formatearHora(datos.horaInicio);
    const fin = formatearHora(datos.horaFin);
    if (franja && inicio && fin) return `${franja} ${inicio}–${fin}`;
    if (franja) return franja;
    return `Turno #${datos.turnoId}`;
  }

  private soportaCamaraNativa(): boolean {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') {
      return false;
    }
    const win = window as WindowConBarcodeDetector;
    return (
      'BarcodeDetector' in window &&
      typeof win.BarcodeDetector === 'function' &&
      typeof navigator.mediaDevices?.getUserMedia === 'function'
    );
  }

  private iniciarBucleDeteccion(): void {
    this.intervaloEscaneo = setInterval(() => {
      void this.escanearFrameActual();
    }, 250);
  }

  private async escanearFrameActual(): Promise<void> {
    if (!this.camaraActiva() || this.detectandoFrame || !this.detector) {
      return;
    }

    const video = this.videoElement()?.nativeElement;
    if (!video) {
      return;
    }

    this.detectandoFrame = true;
    try {
      const codigos = await this.detector.detect(video);
      const detectado = codigos.find(
        (item) => typeof item.rawValue === 'string' && item.rawValue.trim().length > 0,
      );
      if (detectado?.rawValue) {
        this.tokenQr.set(detectado.rawValue.trim());
        this.detenerCamara();
        this.validarAcceso();
      }
    } catch {
      // Un frame todavía sin dimensiones listas se descarta sin interrumpir el escaneo.
    } finally {
      this.detectandoFrame = false;
    }
  }

  private liberarStream(stream: MediaStream): void {
    for (const track of stream.getTracks()) {
      track.stop();
    }
  }
}
