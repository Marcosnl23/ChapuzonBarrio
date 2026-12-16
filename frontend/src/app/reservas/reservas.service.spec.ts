import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  AsistentesJornadaResponse,
  claveCachePasesActivos,
  guardarPasesActivosCache,
  leerPasesActivosCache,
  limpiarPasesActivosCache,
  parsearFechaDesdeTokenQr,
  ReservaResponse,
} from './reservas.models';
import { ReservasService } from './reservas.service';

const RESERVA: ReservaResponse = {
  id: 12,
  jornadaId: 3,
  usuarioId: 2,
  bonoId: 5,
  origen: 'VECINO',
  modalidadPago: 'BONO',
  plazas: 2,
  estado: 'ACTIVA',
  importeCentimos: 0,
  tokenQr: 'djE6MTI6MzoyMDI2LTA3LTE1OjI=.firma-simulada',
  creadoEn: '2026-07-12T09:30:00Z',
};

describe('ReservasService', () => {
  let http: HttpTestingController;
  let service: ReservasService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(ReservasService);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('deberia_listar_las_reservas_propias_del_vecino', () => {
    let resultado: ReservaResponse[] | undefined;
    service.listarPropias().subscribe((reservas) => (resultado = reservas));

    const peticion = http.expectOne('/api/vecino/reservas');
    expect(peticion.request.method).toBe('GET');
    peticion.flush([RESERVA]);

    expect(resultado).toEqual([RESERVA]);
  });

  it('deberia_crear_una_reserva_de_vecino_con_jornada_plazas_y_bono', () => {
    service.reservar({ jornadaId: 3, plazas: 2, bonoId: 5 }).subscribe();

    const peticion = http.expectOne('/api/vecino/reservas');
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ jornadaId: 3, plazas: 2, bonoId: 5 });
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
    service.venderEnTaquilla({ jornadaId: 3, plazas: 3 }).subscribe();

    const peticion = http.expectOne('/api/taquillero/ventas');
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ jornadaId: 3, plazas: 3 });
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
      jornadaId: 3,
      plazas: 2,
      estado: 'VALIDADA',
      importeCentimos: 0,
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

  it('deberia_listar_asistentes_de_una_jornada_en_taquillero', () => {
    const esperado: AsistentesJornadaResponse = {
      jornadaId: 3,
      aforoMaximo: 100,
      plazasOcupadas: 5,
      plazasLibres: 95,
      plazasYaValidadas: 3,
      plazasPendientesLlegar: 2,
      plazasVentaTaquilla: 1,
      reservas: [
        {
          reservaId: 12,
          plazas: 2,
          estado: 'ACTIVA',
          importeCentimos: 0,
          origen: 'VECINO',
          modalidadPago: 'BONO',
          nombreVecino: 'Vecino Demo',
          emailVecino: 'vecino@demo.es',
        },
      ],
    };

    let resultado: AsistentesJornadaResponse | undefined;
    service.listarAsistentesJornada(3).subscribe((resp) => (resultado = resp));

    const peticion = http.expectOne('/api/taquillero/jornadas/3/asistentes');
    expect(peticion.request.method).toBe('GET');
    peticion.flush(esperado);

    expect(resultado).toEqual(esperado);
  });

  it('deberia_validar_en_contingencia_una_reserva_sin_qr', () => {
    let resultadoEstado: string | undefined;
    service.validarContingencia(12).subscribe((resp) => (resultadoEstado = resp.estado));

    const peticion = http.expectOne('/api/taquillero/reservas/12/validar-contingencia');
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({});
    peticion.flush({
      reservaId: 12,
      jornadaId: 3,
      plazas: 2,
      estado: 'VALIDADA',
      importeCentimos: 0,
      validadaEn: '2026-07-15T10:15:00Z',
    });

    expect(resultadoEstado).toBe('VALIDADA');
  });

  it('deberia_guardar_leer_y_limpiar_cache_de_pases_activos_por_usuario', () => {
    localStorage.setItem('otra.clave', 'conservar');

    const cancelada: ReservaResponse = { ...RESERVA, id: 13, estado: 'CANCELADA' };
    guardarPasesActivosCache(2, [RESERVA, cancelada]);

    expect(leerPasesActivosCache(2)).toEqual([RESERVA]);
    expect(leerPasesActivosCache(9)).toEqual([]);

    localStorage.setItem(claveCachePasesActivos(9), '{json-corrupto');
    expect(leerPasesActivosCache(9)).toEqual([]);

    limpiarPasesActivosCache();
    expect(leerPasesActivosCache(2)).toEqual([]);
    expect(localStorage.getItem('otra.clave')).toBe('conservar');
  });
});
