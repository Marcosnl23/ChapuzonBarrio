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
      <ui-card padding="lg" radius="lg">
        <div class="grid gap-4.5">
          <div>
            <h2
              id="qr-validator-titulo"
              class="font-display text-[22px] font-extrabold leading-7 tracking-[-0.02em] text-[var(--ink)]"
            >
              Control de acceso en puerta
            </h2>
            <p class="mt-0.5 text-[14px] text-[var(--ink-muted)]">
              Escanea con lector USB, pega el código del pase o abre la cámara del dispositivo.
            </p>
          </div>

          <form class="grid gap-3" (ngSubmit)="validarAcceso()" novalidate>
            <div class="flex flex-col gap-3 lg:flex-row lg:items-end">
              <div class="min-w-0 flex-1">
                <ui-field
                  label="Código QR del pase"
                  forId="qr-token-input"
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
                    class="min-h-12 pl-11 font-mono text-[14px]"
                    autocomplete="off"
                    spellcheck="false"
                    placeholder="Pega o escanea el token QR..."
                    [value]="tokenQr()"
                    (input)="alCambiarToken($any($event.target).value)"
                    [attr.aria-invalid]="errorCampo() ? 'true' : null"
                  />
                </ui-field>
              </div>

              <div class="flex flex-wrap items-center gap-2.5 lg:shrink-0">
                <button
                  type="submit"
                  uiButton
                  variant="primary"
                  size="lg"
                  class="flex-1 lg:flex-none"
                  [loading]="validando()"
                  [disabled]="validando() || !tokenLimpio()"
                  data-testid="qr-validar-btn"
                >
                  Validar acceso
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
                    <lucide-icon [img]="cameraIcon" [size]="16" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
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
                      [size]="16"
                      [strokeWidth]="2"
                      [absoluteStrokeWidth]="true"
                    />
                    <span>Detener cámara</span>
                  </button>
                }
              </div>
            </div>

            <p class="text-[12px] text-[var(--ink-muted)]">
              Admite lectura directa con pistola USB (pulsa Intro para validar al instante).
            </p>
          </form>

          @if (avisoCamara()) {
            <ui-alert [tone]="tonoAvisoCamara()" title="Escaneo por cámara" data-testid="qr-aviso-camara">
              {{ avisoCamara() }}
            </ui-alert>
          }

          @if (camaraActiva()) {
            <div
              class="grid gap-3 rounded-md border border-[var(--border-strong)] bg-[var(--surface-subtle)] p-4"
              data-testid="qr-camara-vista"
            >
              <div class="flex items-center justify-between gap-2">
                <p class="text-[13px] font-semibold text-[var(--ink)]">
                  Apunta la cámara al código QR del vecino
                </p>
                <ui-badge tone="open" [dot]="true">Cámara activa</ui-badge>
              </div>
              <div class="relative mx-auto aspect-video w-full max-w-md overflow-hidden rounded-md bg-[var(--cobalt)]">
                <video
                  #videoElement
                  class="h-full w-full object-cover"
                  playsinline
                  muted
                  autoplay
                ></video>
                <div
                  class="pointer-events-none absolute inset-6 rounded-md border-2 border-white/80"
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
              class="grid gap-5 rounded-lg border-2 border-[var(--open)] bg-[var(--open-soft)] p-6 text-[var(--ink)]"
            >
              <div class="flex flex-wrap items-start justify-between gap-4">
                <div class="flex items-start gap-3">
                  <span class="shrink-0 text-[var(--open)]" aria-hidden="true">
                    <lucide-icon
                      [img]="checkIcon"
                      [size]="32"
                      [strokeWidth]="2.4"
                      [absoluteStrokeWidth]="true"
                    />
                  </span>
                  <div class="grid gap-0.5">
                    <p class="text-[12px] font-bold text-[var(--open)]">
                      Pase verificado · 200 OK
                    </p>
                    <h3 class="font-display text-[26px] font-extrabold leading-7 tracking-[-0.025em] text-[var(--ink)]">
                      Acceso permitido
                    </h3>
                    <p class="mt-0.5 text-[13px] text-[var(--ink-muted)]" data-testid="qr-veredicto-contexto">
                      {{ contextoJornada(resultado.datos) }}
                    </p>
                    @if (resultado.datos.emailVecino) {
                      <p class="text-[13px] text-[var(--ink-muted)]" data-testid="qr-veredicto-email">
                        {{ resultado.datos.emailVecino }}
                      </p>
                    }
                  </div>
                </div>

                <div class="rounded-md bg-white px-3.5 py-2 text-right">
                  <p class="text-[11px] font-semibold text-[var(--ink-muted)]">Autorizadas</p>
                  <p class="font-display tabular-nums text-[26px] font-extrabold leading-7 text-[var(--open)]">
                    {{ resultado.datos.plazas }} {{ resultado.datos.plazas === 1 ? 'plaza' : 'plazas' }}
                  </p>
                </div>
              </div>

              <dl class="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div class="rounded-md bg-white px-3 py-2.5">
                  <dt class="text-[11px] font-semibold text-[var(--ink-muted)]">Reserva</dt>
                  <dd class="mt-0.5 font-mono text-[14px] font-bold text-[var(--ink)]">
                    #RES-{{ resultado.datos.reservaId }}
                  </dd>
                </div>
                <div class="rounded-md bg-white px-3 py-2.5">
                  <dt class="text-[11px] font-semibold text-[var(--ink-muted)]">Jornada</dt>
                  <dd class="mt-0.5 tabular-nums text-[14px] font-bold text-[var(--ink)]">
                    {{ etiquetaJornadaCorta(resultado.datos) }}
                  </dd>
                </div>
                <div class="rounded-md bg-white px-3 py-2.5">
                  <dt class="text-[11px] font-semibold text-[var(--ink-muted)]">Validada</dt>
                  <dd class="mt-0.5 font-mono text-[14px] font-bold tabular-nums text-[var(--ink)]">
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
                  class="!border-[var(--open)] !bg-white !text-[var(--open)] hover:!bg-[var(--open-soft)]"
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
              class="grid gap-5 rounded-lg border-2 border-[var(--closed)] bg-[var(--closed-soft)] p-6 text-[var(--ink)]"
            >
              <div class="flex items-start gap-3">
                <span class="shrink-0 text-[var(--closed)]" aria-hidden="true">
                  <lucide-icon
                    [img]="errorIcon"
                    [size]="32"
                    [strokeWidth]="2.4"
                    [absoluteStrokeWidth]="true"
                  />
                </span>
                <div class="min-w-0">
                  <p class="text-[12px] font-bold text-[var(--closed)]">
                    No se autoriza la entrada{{ resultado.codigoHttp ? ' · ' + resultado.codigoHttp : '' }}
                  </p>
                  <h3 class="font-display mt-0.5 text-[26px] font-extrabold leading-7 tracking-[-0.025em] text-[var(--ink)]">
                    Acceso denegado
                  </h3>
                  <p class="mt-1.5 text-[15px] font-medium text-[var(--ink)]">
                    {{ resultado.mensaje }}
                  </p>
                </div>
              </div>

              <div class="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  uiButton
                  variant="destructive-outline"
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

  contextoJornada(datos: ValidacionQrResponse): string {
    const inicio = formatearHora(datos.horaInicio);
    const fin = formatearHora(datos.horaFin);
    const horario = inicio && fin ? `${inicio}–${fin}` : inicio;
    if (datos.fecha && horario) {
      return `Jornada · ${datos.fecha} · ${horario}`;
    }
    if (datos.fecha) {
      return `Jornada · ${datos.fecha}`;
    }
    if (horario) {
      return `Jornada · ${horario}`;
    }
    return `Jornada #${datos.jornadaId}`;
  }

  etiquetaJornadaCorta(datos: ValidacionQrResponse): string {
    const inicio = formatearHora(datos.horaInicio);
    const fin = formatearHora(datos.horaFin);
    if (datos.fecha && inicio && fin) return `${datos.fecha} · ${inicio}–${fin}`;
    if (inicio && fin) return `${inicio}–${fin}`;
    if (datos.fecha) return datos.fecha;
    return `Jornada #${datos.jornadaId}`;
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
