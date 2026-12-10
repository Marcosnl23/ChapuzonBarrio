import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ValidacionQrResponse } from '../../reservas/reservas.models';
import { QrValidatorPanelComponent } from './qr-validator-panel.component';

type WindowConBarcode = Window & { BarcodeDetector?: unknown };

describe('QrValidatorPanelComponent', () => {
  let fixture: ComponentFixture<QrValidatorPanelComponent>;
  let http: HttpTestingController;
  let originalBarcodeDetector: unknown;
  let originalMediaDevices: MediaDevices | undefined;

  beforeEach(() => {
    originalBarcodeDetector = (window as WindowConBarcode).BarcodeDetector;
    originalMediaDevices = navigator.mediaDevices;

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [QrValidatorPanelComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(QrValidatorPanelComponent);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    fixture.destroy();
    vi.restoreAllMocks();

    if (originalBarcodeDetector === undefined) {
      delete (window as WindowConBarcode).BarcodeDetector;
    } else {
      (window as WindowConBarcode).BarcodeDetector = originalBarcodeDetector;
    }

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: originalMediaDevices,
    });
  });

  function escribirTokenYValidar(token: string): void {
    const input = fixture.nativeElement.querySelector<HTMLInputElement>('#qr-token-input')!;
    input.value = token;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const form = fixture.nativeElement.querySelector<HTMLFormElement>('form')!;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  }

  it('deberia_mostrar_acceso_permitido_con_contexto_de_turno_y_email_vecino', () => {
    escribirTokenYValidar('v1-token-valido.firma');

    const req = http.expectOne('/api/taquillero/accesos/validar');
    expect(req.request.method).toBe('POST');
    const respuesta: ValidacionQrResponse = {
      reservaId: 42,
      turnoId: 7,
      plazas: 3,
      estado: 'VALIDADA',
      validadaEn: '2026-07-15T10:15:30Z',
      fecha: '2026-07-15',
      franja: 'MANANA',
      horaInicio: '10:00',
      horaFin: '14:30',
      emailVecino: 'vecino@demo.es',
    };
    req.flush(respuesta);
    fixture.detectChanges();

    const tarjeta = fixture.nativeElement.querySelector<HTMLElement>('[data-testid="qr-veredicto-permitido"]');
    expect(tarjeta).not.toBeNull();
    expect(tarjeta?.textContent).toContain('Acceso permitido');
    expect(tarjeta?.textContent).toContain('#42');
    expect(tarjeta?.textContent).toContain('3');

    const contexto = fixture.nativeElement.querySelector<HTMLElement>('[data-testid="qr-veredicto-contexto"]');
    expect(contexto?.textContent).toContain('Turno de ma');
    expect(contexto?.textContent).toContain('10:00');
    expect(contexto?.textContent).toContain('2026-07-15');

    const email = fixture.nativeElement.querySelector<HTMLElement>('[data-testid="qr-veredicto-email"]');
    expect(email?.textContent).toContain('vecino@demo.es');
  });

  it('deberia_mostrar_acceso_permitido_con_plazas_y_datos_tras_validacion_200', () => {
    escribirTokenYValidar('v1-token-valido.firma');

    const req = http.expectOne('/api/taquillero/accesos/validar');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ tokenQr: 'v1-token-valido.firma' });

    const respuesta: ValidacionQrResponse = {
      reservaId: 42,
      turnoId: 7,
      plazas: 3,
      estado: 'VALIDADA',
      validadaEn: '2026-07-15T10:15:30Z',
    };
    req.flush(respuesta);
    fixture.detectChanges();

    const tarjeta = fixture.nativeElement.querySelector<HTMLElement>(
      '[data-testid="qr-veredicto-permitido"]',
    );
    expect(tarjeta).not.toBeNull();
    expect(tarjeta?.textContent).toContain('Acceso permitido');
    expect(tarjeta?.textContent).toContain('#42');
    expect(tarjeta?.textContent).toContain('Turno #7');
    expect(tarjeta?.textContent).toContain('3');
    expect(tarjeta?.textContent).toContain('plazas');
  });

  it('deberia_mostrar_acceso_denegado_cuando_la_firma_es_invalida_400', () => {
    escribirTokenYValidar('token-manipulado');
    http.expectOne('/api/taquillero/accesos/validar').flush(
      { error: 'La firma del código QR no es válida' },
      { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();

    const tarjeta = fixture.nativeElement.querySelector<HTMLElement>('[data-testid="qr-veredicto-denegado"]');
    expect(tarjeta).not.toBeNull();
    expect(tarjeta?.textContent).toContain('Acceso denegado');
    expect(tarjeta?.textContent).toContain('La firma del código QR no es válida');
  });

  it('deberia_mostrar_acceso_denegado_cuando_la_reserva_ya_fue_validada_409', () => {
    escribirTokenYValidar('v1-token-repetido.firma');

    const req = http.expectOne('/api/taquillero/accesos/validar');
    req.flush(
      { error: 'La reserva ya fue validada anteriormente' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    const tarjeta = fixture.nativeElement.querySelector<HTMLElement>(
      '[data-testid="qr-veredicto-denegado"]',
    );
    expect(tarjeta).not.toBeNull();
    expect(tarjeta?.textContent).toContain('Acceso denegado');
    expect(tarjeta?.textContent).toContain('La reserva ya fue validada anteriormente');
  });

  it('deberia_mostrar_fallback_informativo_cuando_no_hay_soporte_de_barcode_detector', async () => {
    delete (window as WindowConBarcode).BarcodeDetector;

    const botonCamara = fixture.nativeElement.querySelector<HTMLButtonElement>(
      '[data-testid="qr-camara-btn"]',
    )!;
    botonCamara.click();
    await fixture.whenStable();
    fixture.detectChanges();

    const aviso = fixture.nativeElement.querySelector<HTMLElement>(
      '[data-testid="qr-aviso-camara"]',
    );
    expect(aviso).not.toBeNull();
    expect(aviso?.textContent).toContain('no soporta escaneo nativo por cámara');
    expect(fixture.nativeElement.querySelector('[data-testid="qr-camara-vista"]')).toBeNull();
  });

  it('deberia_detener_los_tracks_de_camara_al_destruir_el_componente', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const stopTrack = vi.fn();
    const mockStream = {
      getTracks: () => [{ stop: stopTrack }],
    } as unknown as MediaStream;

    class MockBarcodeDetector {
      detect(): Promise<Array<{ rawValue?: string }>> {
        return Promise.resolve([]);
      }
    }

    (window as WindowConBarcode).BarcodeDetector = MockBarcodeDetector;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue(mockStream),
      },
    });

    const botonCamara = fixture.nativeElement.querySelector<HTMLButtonElement>(
      '[data-testid="qr-camara-btn"]',
    )!;
    botonCamara.click();
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="qr-camara-vista"]')).not.toBeNull();

    fixture.destroy();
    expect(stopTrack).toHaveBeenCalledTimes(1);
  });

  it('deberia_limpiar_el_veredicto_y_el_campo_al_pulsar_limpiar_y_escanear_siguiente', () => {
    escribirTokenYValidar('v1-token-ok.firma');
    http.expectOne('/api/taquillero/accesos/validar').flush({
      reservaId: 10,
      turnoId: 3,
      plazas: 1,
      estado: 'VALIDADA',
      validadaEn: '2026-07-15T11:00:00Z',
    });
    fixture.detectChanges();

    fixture.nativeElement.querySelector<HTMLButtonElement>('[data-testid="qr-limpiar-btn"]')!.click();
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector<HTMLInputElement>('#qr-token-input')!;
    expect(input.value).toBe('');
    expect(fixture.nativeElement.querySelector('[data-testid="qr-veredicto-permitido"]')).toBeNull();
  });
});
