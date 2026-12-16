import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { formatearFechaIso, sumarDias, JornadaResponse, JornadasLoteResponse } from './jornadas.models';
import { JornadasService } from './jornadas.service';

const JORNADA: JornadaResponse = {
  id: 1,
  fecha: '2026-07-15',
  horaInicio: '10:00:00',
  horaFin: '20:30:00',
  aforoMaximo: 100,
  plazasOcupadas: 58,
  plazasLibres: 42,
  estado: 'ABIERTO',
precioEntradaCentimos: 300,
};

describe('JornadasService', () => {
  let http: HttpTestingController;
  let service: JornadasService;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(JornadasService);
  });

  afterEach(() => {
    http.verify();
  });

  it('deberia_listar_las_jornadas_de_una_fecha_enviando_el_parametro_fecha', () => {
    let resultado: JornadaResponse[] | undefined;
    service.listarPorFecha('2026-07-15').subscribe((jornadas) => (resultado = jornadas));

    const peticion = http.expectOne('/api/jornadas?fecha=2026-07-15');
    expect(peticion.request.method).toBe('GET');
    peticion.flush([JORNADA]);

    expect(resultado).toEqual([JORNADA]);
  });

  it('deberia_listar_las_jornadas_de_un_rango_de_7_dias_ambos_inclusive', () => {
    let resultado: JornadaResponse[] | undefined;
    service
      .listarPorRango('2026-07-15', '2026-07-21')
      .subscribe((jornadas) => (resultado = jornadas));

    const peticion = http.expectOne(
      '/api/jornadas?fechaDesde=2026-07-15&fechaHasta=2026-07-21',
    );
    expect(peticion.request.method).toBe('GET');
    peticion.flush([JORNADA]);

    expect(resultado).toEqual([JORNADA]);
  });

  it('deberia_crear_una_jornada_en_el_endpoint_de_taquillero', () => {
    service.crear({ fecha: '2026-07-15', aforoMaximo: 100 }).subscribe();

    const peticion = http.expectOne('/api/taquillero/jornadas');
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({
      fecha: '2026-07-15',
      aforoMaximo: 100,
    });
    peticion.flush(JORNADA);
  });

  it('deberia_actualizar_el_aforo_de_una_jornada_con_patch', () => {
    service.actualizarAforo(7, 120).subscribe();

    const peticion = http.expectOne('/api/taquillero/jornadas/7/aforo');
    expect(peticion.request.method).toBe('PATCH');
    expect(peticion.request.body).toEqual({ aforoMaximo: 120 });
    peticion.flush({ ...JORNADA, aforoMaximo: 120 });
  });

  it('deberia_cambiar_el_estado_de_una_jornada_con_patch', () => {
    service.cambiarEstado(7, 'CERRADO').subscribe();

    const peticion = http.expectOne('/api/taquillero/jornadas/7/estado');
    expect(peticion.request.method).toBe('PATCH');
    expect(peticion.request.body).toEqual({ estado: 'CERRADO' });
    peticion.flush({ ...JORNADA, estado: 'CERRADO' });
  });

  it('deberia_formatear_la_fecha_con_los_componentes_locales_sin_desplazamiento_utc', () => {
    const fechaLocal = new Date(2026, 6, 15, 0, 30);

    expect(formatearFechaIso(fechaLocal)).toBe('2026-07-15');
    expect(formatearFechaIso(new Date(2026, 0, 1, 23, 59))).toBe('2026-01-01');
  });

  it('deberia_sumar_dias_a_una_fecha_iso_cruzando_el_fin_de_mes_y_de_ano', () => {
    expect(sumarDias('2026-01-31', 1)).toBe('2026-02-01');
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('deberia_obtener_una_jornada_por_id', () => {
    let resultado: JornadaResponse | undefined;
    service.obtenerPorId(7).subscribe((jornada) => (resultado = jornada));

    const peticion = http.expectOne('/api/jornadas/7');
    expect(peticion.request.method).toBe('GET');
    peticion.flush({ ...JORNADA, id: 7 });

    expect(resultado?.id).toBe(7);
  });

  it('deberia_crear_jornadas_en_lote_con_un_unico_aforo_e_informar_las_omitidas', () => {
    const payload = {
      fechaDesde: '2026-07-15',
      fechaHasta: '2026-07-16',
      aforoMaximo: 100,
    };
    const respuestaEsperada: JornadasLoteResponse = {
      creadas: [JORNADA],
      totalCreados: 1,
      totalOmitidas: 3,
    };

    let resultado: JornadasLoteResponse | undefined;
    service.crearLote(payload).subscribe((resp) => (resultado = resp));

    const peticion = http.expectOne('/api/taquillero/jornadas/lote');
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual(payload);
    peticion.flush(respuestaEsperada);

    expect(resultado).toEqual(respuestaEsperada);
  });
});
