import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { parsearFechaDesdeTokenQr, ReservaResponse } from './reservas.models';
import { ReservasService } from './reservas.service';

const RESERVA: ReservaResponse = {
  id: 12,
  turnoId: 3,
  usuarioId: 2,
  bonoId: 5,
  origen: 'VECINO',
  modalidadPago: 'BONO',
  plazas: 2,
  estado: 'ACTIVA',
  tokenQr: 'djE6MTI6MzoyMDI2LTA3LTE1OjI=.firma-simulada',
  creadoEn: '2026-07-12T09:30:00Z',
};

describe('ReservasService', () => {
  let http: HttpTestingController;
  let service: ReservasService;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(ReservasService);
  });

  afterEach(() => {
    http.verify();
  });

  it('deberia_listar_las_reservas_propias_del_vecino', () => {
    let resultado: ReservaResponse[] | undefined;
    service.listarPropias().subscribe((reservas) => (resultado = reservas));

    const peticion = http.expectOne('/api/vecino/reservas');
    expect(peticion.request.method).toBe('GET');
    peticion.flush([RESERVA]);

    expect(resultado).toEqual([RESERVA]);
  });

  it('deberia_crear_una_reserva_de_vecino_con_turno_plazas_y_bono', () => {
    service.reservar({ turnoId: 3, plazas: 2, bonoId: 5 }).subscribe();

    const peticion = http.expectOne('/api/vecino/reservas');
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ turnoId: 3, plazas: 2, bonoId: 5 });
    peticion.flush(RESERVA);
  });

  it('deberia_cancelar_una_reserva_con_body_vacio_y_devolver_el_reembolso', () => {
    let reembolsado: boolean | undefined;
    service.cancelar(12).subscribe((respuesta) => (reembolsado = respuesta.reembolsado));

    const peticion = http.expectOne('/api/vecino/reservas/12/cancelar');
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({});
    peticion.flush({ reservaId: 12, estado: 'CANCELADA', reembolsado: true });

    expect(reembolsado).toBe(true);
  });

  it('deberia_registrar_una_venta_presencial_en_taquilla', () => {
    service.venderEnTaquilla({ turnoId: 3, plazas: 3 }).subscribe();

    const peticion = http.expectOne('/api/taquillero/ventas');
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ turnoId: 3, plazas: 3 });
    peticion.flush({
      ...RESERVA,
      id: 13,
      usuarioId: null,
      bonoId: null,
      origen: 'TAQUILLA',
      modalidadPago: 'PAGADO_TAQUILLA',
      plazas: 3,
    });
  });

  it('deberia_validar_un_token_qr_en_el_endpoint_de_accesos', () => {
    let plazas: number | undefined;
    service.validarQr(RESERVA.tokenQr).subscribe((respuesta) => (plazas = respuesta.plazas));

    const peticion = http.expectOne('/api/taquillero/accesos/validar');
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ tokenQr: RESERVA.tokenQr });
    peticion.flush({
      reservaId: 12,
      turnoId: 3,
      plazas: 2,
      estado: 'VALIDADA',
      validadaEn: '2026-07-15T10:12:00Z',
    });

    expect(plazas).toBe(2);
  });

  it('deberia_parsear_la_fecha_del_payload_base64url_del_token_qr', () => {
    const payload = btoa('v1:12:3:2026-07-15:2')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    expect(parsearFechaDesdeTokenQr(`${payload}.firma-simulada`)).toBe('2026-07-15');
  });

  it('deberia_devolver_null_si_el_token_qr_no_tiene_payload_valido', () => {
    expect(parsearFechaDesdeTokenQr('')).toBeNull();
    expect(parsearFechaDesdeTokenQr('texto-sin-punto')).toBeNull();
    expect(parsearFechaDesdeTokenQr('no-es-base64url!!.firma')).toBeNull();

    const payloadInvalido = btoa('v2:12:3:2026-07-15:2').replace(/=+$/, '');
    expect(parsearFechaDesdeTokenQr(`${payloadInvalido}.firma`)).toBeNull();
  });
});
