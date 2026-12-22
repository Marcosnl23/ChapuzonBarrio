import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReservaResponse } from '../../reservas/reservas.models';
import { QrPassCardComponent } from './qr-pass-card.component';

const TOKEN_VALIDO = `${btoa('v1:42:7:2026-07-15:2')
  .replace(/\+/g, '-')
  .replace(/\//g, '_')
  .replace(/=+$/, '')}.firma-hmac-demo`;

const RESERVA_BONO: ReservaResponse = {
  id: 42,
  jornadaId: 7,
  usuarioId: 3,
  bonoId: 9,
  origen: 'VECINO',
  modalidadPago: 'BONO',
  plazas: 2,
  estado: 'ACTIVA',
  importeCentimos: 0,
  tokenQr: TOKEN_VALIDO,
  creadoEn: '2026-07-14T11:00:00Z',
  fecha: '2026-07-15',
  horaInicio: '10:00:00',
  horaFin: '20:30:00',
};

const RESERVA_TAQUILLA: ReservaResponse = {
  ...RESERVA_BONO,
  id: 43,
  bonoId: null,
  modalidadPago: 'PAGADO_TAQUILLA',
  plazas: 1,
  estado: 'VALIDADA',
  importeCentimos: 0,
};

async function esperarQr(fixture: ComponentFixture<QrPassCardComponent>): Promise<void> {
  for (let intento = 0; intento < 20; intento++) {
    fixture.detectChanges();
    if (!fixture.componentInstance.cargandoQr()) {
      fixture.detectChanges();
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  fixture.detectChanges();
}

describe('QrPassCardComponent', () => {
  let fixture: ComponentFixture<QrPassCardComponent>;

  beforeEach(async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [QrPassCardComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(QrPassCardComponent);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('deberia_mostrar_jornada_horario_y_fecha_en_el_pase', async () => {
    fixture.componentRef.setInput('reserva', RESERVA_BONO);
    await esperarQr(fixture);

    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('Jornada ·');
    expect(texto).toContain('10:00–20:30');
    expect(texto).toContain('2026');
    expect(texto).toContain('Reserva #42');
    expect(texto).toContain('2 plazas');
    expect(texto).toContain('Bono #9');
  });

  it('deberia_mostrar_fallback_de_fecha_desde_token_cuando_no_hay_fecha_en_reserva', async () => {
    fixture.componentRef.setInput('reserva', {
      ...RESERVA_BONO,
      fecha: null,
      horaInicio: null,
      horaFin: null,
    });
    await esperarQr(fixture);

    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('2026');
    expect(texto).toContain('Jornada #7');
  });

  it('deberia_descargar_el_pase_como_png_con_nombre_esperado', async () => {
    fixture.componentRef.setInput('reserva', RESERVA_BONO);
    await esperarQr(fixture);
    (fixture.componentInstance as any).qrDataUrl.set('data:image/png;base64,AAA');
    fixture.detectChanges();

    const click = vi.fn();
    const anchor = { click, href: '', download: '', rel: '' } as unknown as HTMLAnchorElement;
    vi.spyOn(document, 'createElement').mockReturnValue(anchor);
    vi.spyOn(document.body, 'appendChild').mockImplementation((n) => n);
    vi.spyOn(document.body, 'removeChild').mockImplementation((n) => n);

    await fixture.componentInstance.descargarPng();

    expect(anchor.download).toBe('chapuzonbarrio-pase-42.png');
    expect(anchor.href).toContain('data:image/png');
    expect(click).toHaveBeenCalled();
  });

  it('deberia_mostrar_los_datos_del_pase_y_renderizar_el_codigo_qr', async () => {
    fixture.componentRef.setInput('reserva', RESERVA_BONO);
    await esperarQr(fixture);

    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('Reserva #42');
    expect(texto).toContain('Jornada ·');
    expect(texto).toContain('10:00–20:30');
    expect(texto).toContain('2 plazas');
    expect(texto).toContain('Bono #9');
    expect(texto).toContain('Activa');
    expect(texto).toContain('2026');

    const img = fixture.nativeElement.querySelector('[data-testid="qr-image"]');
    const svg = fixture.nativeElement.querySelector('[data-testid="qr-svg"] svg');
    expect(img !== null || svg !== null).toBe(true);

    const root = fixture.nativeElement as HTMLElement;
    const codigo = root.querySelector<HTMLElement>('[data-testid="qr-token"]')!;
    expect(codigo.textContent?.trim()).toBe(TOKEN_VALIDO);
  });

  it('deberia_mostrar_modalidad_pago_en_taquilla_cuando_no_usa_bono', async () => {
    fixture.componentRef.setInput('reserva', RESERVA_TAQUILLA);
    await esperarQr(fixture);

    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('Pago en taquilla');
    expect(texto).toContain('1 plaza');
    expect(texto).toContain('Validada');
  });

  it('deberia_copiar_el_token_qr_al_portapapeles_y_mostrar_confirmacion', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    fixture.componentRef.setInput('reserva', RESERVA_BONO);
    await esperarQr(fixture);

    vi.useFakeTimers();
    const root = fixture.nativeElement as HTMLElement;
    const botonCopiar = root.querySelector<HTMLButtonElement>('[data-testid="btn-copiar-qr"]')!;
    botonCopiar.click();
    await Promise.resolve();
    fixture.detectChanges();

    expect(writeText).toHaveBeenCalledWith(TOKEN_VALIDO);
    expect(botonCopiar.textContent).toContain('Copiado');

    vi.advanceTimersByTime(2000);
    fixture.detectChanges();
    expect(botonCopiar.textContent).toContain('Copiar código');
  });

  it('deberia_emitir_cancelacion_solo_si_mostrar_cancelar_y_estado_activa', async () => {
    const emitidas: ReservaResponse[] = [];
    fixture.componentInstance.cancelar.subscribe((reserva) => emitidas.push(reserva));

    fixture.componentRef.setInput('reserva', RESERVA_BONO);
    fixture.componentRef.setInput('mostrarCancelar', true);
    await esperarQr(fixture);

    const root = fixture.nativeElement as HTMLElement;
    const botonCancelar = root.querySelector<HTMLButtonElement>('[data-testid="btn-cancelar-desde-qr"]')!;
    expect(botonCancelar).not.toBeNull();
    botonCancelar.click();
    expect(emitidas).toEqual([RESERVA_BONO]);

    fixture.componentRef.setInput('reserva', RESERVA_TAQUILLA);
    await esperarQr(fixture);
    expect(fixture.nativeElement.querySelector('[data-testid="btn-cancelar-desde-qr"]')).toBeNull();
  });

  it('deberia_mostrar_fallback_seguro_cuando_el_token_qr_esta_vacio', async () => {
    fixture.componentRef.setInput('reserva', { ...RESERVA_BONO, tokenQr: '' });
    await esperarQr(fixture);

    expect(fixture.nativeElement.querySelector('[data-testid="qr-fallback"]')).not.toBeNull();
  });

  it('deberia_contener_el_token_largo_sin_desbordamiento_horizontal', async () => {
    const tokenLargo =
      'v1:42:7:2026-07-15:4.abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    fixture.componentRef.setInput('reserva', { ...RESERVA_BONO, tokenQr: tokenLargo });
    await esperarQr(fixture);

    const root = fixture.nativeElement as HTMLElement;
    const articulo = root.querySelector<HTMLElement>('article')!;
    const codigo = root.querySelector<HTMLElement>('[data-testid="qr-token"]')!;
    const btnDescargar = root.querySelector<HTMLElement>('[data-testid="btn-descargar-qr"]')!;
    const btnCopiar = root.querySelector<HTMLElement>('[data-testid="btn-copiar-qr"]')!;

    expect(articulo.classList.contains('min-w-0')).toBe(true);
    expect(articulo.classList.contains('flex-col')).toBe(true);
    expect(articulo.classList.contains('grid')).toBe(false);

    expect(codigo.classList.contains('min-w-0')).toBe(true);
    expect(codigo.classList.contains('overflow-hidden')).toBe(true);
    expect(codigo.classList.contains('text-ellipsis')).toBe(true);
    expect(codigo.classList.contains('whitespace-nowrap')).toBe(true);

    expect(btnDescargar.classList.contains('w-full')).toBe(true);
    expect(btnCopiar.classList.contains('shrink-0')).toBe(true);
  });
});
