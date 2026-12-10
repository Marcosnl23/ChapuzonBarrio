import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { formatearFechaIso, sumarDias, TurnoResponse, TurnosLoteResponse } from './turnos.models';
import { TurnosService } from './turnos.service';

const TURNO_MANANA: TurnoResponse = {
  id: 1,
  fecha: '2026-07-15',
  franja: 'MANANA',
  horaInicio: '10:00:00',
  horaFin: '14:30:00',
  aforoMaximo: 100,
  plazasOcupadas: 58,
  plazasLibres: 42,
  estado: 'ABIERTO',
};

describe('TurnosService', () => {
  let http: HttpTestingController;
  let service: TurnosService;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(TurnosService);
  });

  afterEach(() => {
    http.verify();
  });

  it('deberia_listar_los_turnos_de_una_fecha_enviando_el_parametro_fecha', () => {
    let resultado: TurnoResponse[] | undefined;
    service.listarPorFecha('2026-07-15').subscribe((turnos) => (resultado = turnos));

    const peticion = http.expectOne('/api/turnos?fecha=2026-07-15');
    expect(peticion.request.method).toBe('GET');
    peticion.flush([TURNO_MANANA]);

    expect(resultado).toEqual([TURNO_MANANA]);
  });

  it('deberia_crear_un_turno_en_el_endpoint_de_taquillero', () => {
    service
      .crear({ fecha: '2026-07-15', franja: 'MANANA', aforoMaximo: 100 })
      .subscribe();

    const peticion = http.expectOne('/api/taquillero/turnos');
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({
      fecha: '2026-07-15',
      franja: 'MANANA',
      aforoMaximo: 100,
    });
    peticion.flush(TURNO_MANANA);
  });

  it('deberia_actualizar_el_aforo_de_un_turno_con_patch', () => {
    service.actualizarAforo(7, 120).subscribe();

    const peticion = http.expectOne('/api/taquillero/turnos/7/aforo');
    expect(peticion.request.method).toBe('PATCH');
    expect(peticion.request.body).toEqual({ aforoMaximo: 120 });
    peticion.flush({ ...TURNO_MANANA, aforoMaximo: 120 });
  });

  it('deberia_cambiar_el_estado_de_un_turno_con_patch', () => {
    service.cambiarEstado(7, 'CERRADO').subscribe();

    const peticion = http.expectOne('/api/taquillero/turnos/7/estado');
    expect(peticion.request.method).toBe('PATCH');
    expect(peticion.request.body).toEqual({ estado: 'CERRADO' });
    peticion.flush({ ...TURNO_MANANA, estado: 'CERRADO' });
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

  it('deberia_obtener_un_turno_por_id', () => {
    let resultado: TurnoResponse | undefined;
    service.obtenerPorId(7).subscribe((turno) => (resultado = turno));

    const peticion = http.expectOne('/api/turnos/7');
    expect(peticion.request.method).toBe('GET');
    peticion.flush({ ...TURNO_MANANA, id: 7 });

    expect(resultado?.id).toBe(7);
  });

  it('deberia_crear_turnos_en_lote_en_el_endpoint_de_taquillero', () => {
    const payload = {
      fechaDesde: '2026-07-15',
      fechaHasta: '2026-07-16',
      aforoManana: 100,
      aforoTarde: 80,
    };
    const respuestaEsperada: TurnosLoteResponse = {
      creados: [TURNO_MANANA],
      totalCreados: 1,
      totalOmitidos: 3,
    };

    let resultado: TurnosLoteResponse | undefined;
    service.crearLote(payload).subscribe((resp) => (resultado = resp));

    const peticion = http.expectOne('/api/taquillero/turnos/lote');
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual(payload);
    peticion.flush(respuestaEsperada);

    expect(resultado).toEqual(respuestaEsperada);
  });
});
