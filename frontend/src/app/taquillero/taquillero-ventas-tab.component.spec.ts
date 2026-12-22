import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { JornadaResponse, formatearFechaIso, sumarDias } from '../jornadas/jornadas.models';
import { ReservaResponse } from '../reservas/reservas.models';
import { TaquilleroVentasTabComponent } from './taquillero-ventas-tab.component';

const HOY = formatearFechaIso(new Date());
const DIA_SIGUIENTE = sumarDias(HOY, 1);

const JORNADA_ABIERTA: JornadaResponse = {
  id: 1,
  fecha: HOY,
  horaInicio: '10:00:00',
  horaFin: '20:30:00',
  aforoMaximo: 100,
  plazasOcupadas: 50,
  plazasLibres: 50,
  estado: 'ABIERTO',
precioEntradaCentimos: 300,
};

const JORNADA_CERRADA: JornadaResponse = {
  id: 2,
  fecha: HOY,
  horaInicio: '10:00:00',
  horaFin: '20:30:00',
  aforoMaximo: 100,
  plazasOcupadas: 10,
  plazasLibres: 90,
  estado: 'CERRADO',
precioEntradaCentimos: 300,
};

describe('TaquilleroVentasTabComponent', () => {
  let fixture: ComponentFixture<TaquilleroVentasTabComponent>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [TaquilleroVentasTabComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(TaquilleroVentasTabComponent);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
  });

  function responderListado(jornadas: JornadaResponse[] = [JORNADA_ABIERTA]): void {
    const req = http.expectOne(`/api/jornadas?fecha=${HOY}`);
    req.flush(jornadas);
    fixture.detectChanges();
  }

  it('deberia_cargar_directamente_la_jornada_del_dia_y_deshabilitar_venta_si_esta_cerrada', () => {
    responderListado([JORNADA_CERRADA]);

    const card = fixture.nativeElement.querySelector<HTMLElement>('[data-testid="venta-jornada-card"]')!;
    const alerta = fixture.nativeElement.querySelector<HTMLElement>('[data-testid="venta-no-disponible"]')!;
    const btnRegistrar = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-testid="venta-registrar-btn"]')!;

    expect(card.textContent).toContain('Cerrado');
    expect(alerta.textContent).toContain('cerrada');
    expect(btnRegistrar.disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('[role="radiogroup"]')).toBeNull();
  });

  it('deberia_cambiar_a_dia_siguiente_con_el_boton_y_consultar_su_jornada', () => {
    responderListado();

    const btnSiguiente = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-testid="ventas-siguiente-btn"]')!;
    expect(btnSiguiente.textContent?.trim()).toBe('Día siguiente');
    btnSiguiente.click();
    fixture.detectChanges();

    const req = http.expectOne(`/api/jornadas?fecha=${DIA_SIGUIENTE}`);
    req.flush([]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="ventas-sin-jornada"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector<HTMLButtonElement>('[data-testid="venta-registrar-btn"]')!.disabled).toBe(true);
  });

  it('deberia_mostrar_precio_y_confirmar_antes_de_registrar_venta_y_no_post_si_cancela', () => {
    responderListado();

    const botonSumar = fixture.nativeElement.querySelector<HTMLButtonElement>(
      'button[aria-label="Añadir una plaza"]',
    )!;
    botonSumar.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="venta-precio-resumen"]')?.textContent).toContain('6,00');

    fixture.nativeElement
      .querySelector<HTMLButtonElement>('[data-testid="venta-registrar-btn"]')!
      .click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="confirmacion-compra"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('6,00');
    http.expectNone('/api/taquillero/ventas');

    fixture.nativeElement.querySelector<HTMLButtonElement>('[data-testid="btn-cancelar-confirmacion"]')!.click();
    fixture.detectChanges();
    http.expectNone('/api/taquillero/ventas');
  });

  it('deberia_registrar_venta_presencial_mostrar_pase_qr_y_recargar_aforo', async () => {
    responderListado();

    const botonSumar = fixture.nativeElement.querySelector<HTMLButtonElement>(
      'button[aria-label="Añadir una plaza"]',
    )!;
    botonSumar.click();
    fixture.detectChanges();

    fixture.nativeElement
      .querySelector<HTMLButtonElement>('[data-testid="venta-registrar-btn"]')!
      .click();
    fixture.detectChanges();
    fixture.nativeElement.querySelector<HTMLButtonElement>('[data-testid="btn-aceptar-confirmacion"]')!.click();
    fixture.detectChanges();

    const postReq = http.expectOne('/api/taquillero/ventas');
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({ jornadaId: 1, plazas: 2 });

    const venta: ReservaResponse = {
      id: 99,
      jornadaId: 1,
      usuarioId: null,
      bonoId: null,
      origen: 'TAQUILLA',
      modalidadPago: 'PAGADO_TAQUILLA',
      plazas: 2,
      estado: 'ACTIVA',
      importeCentimos: 0,
      tokenQr: 'djE6OTk6MToyMDI2LTA3LTE1OjI.firma-taquilla',
      creadoEn: '2026-07-15T10:05:00Z',
    };
    postReq.flush(venta, { status: 201, statusText: 'Created' });

    const recargaReq = http.expectOne(`/api/jornadas?fecha=${HOY}`);
    recargaReq.flush([
      { ...JORNADA_ABIERTA, plazasOcupadas: 52, plazasLibres: 48 },
    ]);

    await new Promise((resolve) => setTimeout(resolve, 25));
    fixture.detectChanges();

    const dialogo = fixture.nativeElement.querySelector<HTMLElement>(
      '[data-testid="venta-qr-dialog"]',
    );
    expect(dialogo).not.toBeNull();
    expect(dialogo?.textContent).toContain('#99');
    expect(dialogo?.textContent).toContain('2 plazas');
    expect(fixture.nativeElement.querySelector('[data-testid="venta-qr-token"]')?.textContent).toContain(
      venta.tokenQr,
    );
    expect(fixture.nativeElement.querySelector('[data-testid="venta-qr-svg"] svg')).not.toBeNull();

    fixture.nativeElement.querySelector<HTMLButtonElement>('[data-testid="venta-cerrar-qr-btn"]')!.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="venta-qr-dialog"]')).toBeNull();
    const ultimoPase = fixture.nativeElement.querySelector<HTMLElement>('[data-testid="venta-ultimo-pase"]');
    expect(ultimoPase).not.toBeNull();
    expect(ultimoPase?.textContent).toContain('#RES-99');
    expect(ultimoPase?.textContent).toContain(venta.tokenQr);
  });

  it('deberia_mostrar_error_409_y_refrescar_jornada_cuando_no_quedan_plazas', () => {
    responderListado();

    fixture.nativeElement
      .querySelector<HTMLButtonElement>('[data-testid="venta-registrar-btn"]')!
      .click();
    fixture.detectChanges();

    fixture.nativeElement.querySelector<HTMLButtonElement>(
      '[data-testid="btn-aceptar-confirmacion"]',
    )!.click();
    fixture.detectChanges();

    http.expectOne('/api/taquillero/ventas').flush(
      { error: 'No quedan plazas suficientes para esta jornada' },
      { status: 409, statusText: 'Conflict' },
    );

    http.expectOne(`/api/jornadas?fecha=${HOY}`).flush([
      { ...JORNADA_ABIERTA, plazasOcupadas: 100, plazasLibres: 0 },
    ]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="venta-error-alert"]')?.textContent).toContain(
      'No quedan plazas suficientes para esta jornada',
    );
    expect(fixture.nativeElement.querySelector('[data-testid="venta-qr-dialog"]')).toBeNull();
  });

  it('deberia_no_mostrar_mensaje_sin_jornada_mientras_carga_la_lista', () => {
    expect(fixture.nativeElement.querySelector('[data-testid="venta-sin-seleccion"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="venta-cargando-jornada"]')).not.toBeNull();

    responderListado([]);
    expect(fixture.nativeElement.querySelector('[data-testid="venta-sin-seleccion"]')?.textContent).toContain(
      'No hay ninguna jornada publicada para esta fecha.',
    );
  });
});
