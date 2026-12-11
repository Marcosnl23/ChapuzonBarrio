import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { JornadaResponse, formatearFechaIso, sumarDias } from '../jornadas/jornadas.models';
import { TaquilleroJornadasTabComponent } from './taquillero-jornadas-tab.component';

const HOY = formatearFechaIso(new Date());
const FIN_SEMANA = sumarDias(HOY, 6);

const JORNADA_HOY: JornadaResponse = {
  id: 1,
  fecha: HOY,
  horaInicio: '10:00:00',
  horaFin: '20:30:00',
  aforoMaximo: 100,
  plazasOcupadas: 40,
  plazasLibres: 60,
  estado: 'ABIERTO',
};

describe('TaquilleroJornadasTabComponent', () => {
  let fixture: ComponentFixture<TaquilleroJornadasTabComponent>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [TaquilleroJornadasTabComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(TaquilleroJornadasTabComponent);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
  });

  function responderListadoInicial(jornadas: JornadaResponse[] = [JORNADA_HOY]): void {
    const req = http.expectOne(`/api/jornadas?fechaDesde=${HOY}&fechaHasta=${FIN_SEMANA}`);
    expect(req.request.method).toBe('GET');
    req.flush(jornadas);
    fixture.detectChanges();
  }

  it('deberia_cargar_las_jornadas_de_la_semana_actual_y_mostrar_aforo', () => {
    responderListadoInicial();
    const tarjeta = fixture.nativeElement.querySelector<HTMLElement>('[data-testid="jornada-card-1"]');
    expect(tarjeta).not.toBeNull();
    expect(tarjeta?.textContent).toContain('10:00');
    expect(tarjeta?.textContent).toContain('20:30');
    expect(tarjeta?.textContent).toContain('40 / 100 ocupadas');
    expect(tarjeta?.textContent).toContain('60');
    expect(tarjeta?.textContent).toContain('Abierto');
  });

  it('deberia_crear_una_jornada_desde_el_dialogo_y_recargar_el_listado', () => {
    responderListadoInicial([]);
    fixture.nativeElement.querySelector<HTMLButtonElement>('[data-testid="jornadas-abrir-crear-btn"]')!.click();
    fixture.detectChanges();
    const inputAforo = fixture.nativeElement.querySelector<HTMLInputElement>('[data-testid="crear-jornada-aforo"]')!;
    inputAforo.value = '80';
    inputAforo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const form = fixture.nativeElement.querySelector<HTMLFormElement>('[data-testid="form-crear-jornada"]')!;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    const postReq = http.expectOne('/api/taquillero/jornadas');
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({ fecha: HOY, aforoMaximo: 80 });
    const creada: JornadaResponse = { ...JORNADA_HOY, aforoMaximo: 80, plazasOcupadas: 0, plazasLibres: 80 };
    postReq.flush(creada, { status: 201, statusText: 'Created' });
    fixture.detectChanges();
    http.expectOne(`/api/jornadas?fechaDesde=${HOY}&fechaHasta=${FIN_SEMANA}`).flush([creada]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="jornadas-exito-alert"]')?.textContent).toContain('80 plazas');
  });

  it('deberia_mostrar_conflicto_409_en_el_dialogo_al_crear_jornada_duplicada', () => {
    responderListadoInicial();
    fixture.nativeElement.querySelector<HTMLButtonElement>('[data-testid="jornadas-abrir-crear-btn"]')!.click();
    fixture.detectChanges();
    const form = fixture.nativeElement.querySelector<HTMLFormElement>('[data-testid="form-crear-jornada"]')!;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    http.expectOne('/api/taquillero/jornadas').flush(
      { error: 'Ya existe una jornada para esa fecha' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="crear-jornada-error"]')?.textContent).toContain('Ya existe una jornada para esa fecha');
  });

  it('deberia_mostrar_conflicto_409_al_reducir_aforo_por_debajo_de_ocupadas_y_permitir_ajuste_valido', () => {
    responderListadoInicial();
    fixture.nativeElement.querySelector<HTMLButtonElement>('[data-testid="editar-aforo-btn-1"]')!.click();
    fixture.detectChanges();
    const inputAforo = fixture.nativeElement.querySelector<HTMLInputElement>('[data-testid="aforo-input-1"]')!;
    inputAforo.value = '20';
    inputAforo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const form = fixture.nativeElement.querySelector<HTMLFormElement>('[data-testid="form-aforo-1"]')!;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    const patchConflict = http.expectOne('/api/taquillero/jornadas/1/aforo');
    expect(patchConflict.request.method).toBe('PATCH');
    patchConflict.flush({ error: 'El aforo máximo no puede ser inferior a las plazas ya ocupadas' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="jornada-error-1"]')?.textContent).toContain('no puede ser inferior a las plazas ya ocupadas');
    inputAforo.value = '120';
    inputAforo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    http.expectOne('/api/taquillero/jornadas/1/aforo').flush({ ...JORNADA_HOY, aforoMaximo: 120, plazasLibres: 80 });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="jornada-card-1"]')?.textContent).toContain('40 / 120 ocupadas');
  });

  it('deberia_alternar_el_estado_de_la_jornada_entre_abierto_y_cerrado', () => {
    responderListadoInicial();
    const botonEstado = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-testid="cambiar-estado-btn-1"]')!;
    expect(botonEstado.textContent).toContain('Cerrar jornada');
    botonEstado.click();
    fixture.detectChanges();
    const patchReq = http.expectOne('/api/taquillero/jornadas/1/estado');
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body).toEqual({ estado: 'CERRADO' });
    patchReq.flush({ ...JORNADA_HOY, estado: 'CERRADO' });
    fixture.detectChanges();
    const tarjeta = fixture.nativeElement.querySelector<HTMLElement>('[data-testid="jornada-card-1"]')!;
    expect(tarjeta.textContent).toContain('Cerrado');
    expect(tarjeta.textContent).toContain('Reabrir jornada');
  });

  it('deberia_programar_calendario_en_lote_con_atajo_30_dias_y_aforo_unico', () => {
    responderListadoInicial([]);
    fixture.nativeElement.querySelector<HTMLButtonElement>('[data-testid="jornadas-abrir-lote-btn"]')!.click();
    fixture.detectChanges();

    fixture.nativeElement.querySelector<HTMLButtonElement>('[data-testid="lote-atajo-30"]')!.click();
    fixture.detectChanges();

    const hasta = fixture.nativeElement.querySelector<HTMLInputElement>('[data-testid="lote-fecha-hasta"]')!;
    expect(hasta.value).toBe(sumarDias(HOY, 29));

    const inputAforo = fixture.nativeElement.querySelector<HTMLInputElement>('[data-testid="lote-aforo-maximo"]')!;
    inputAforo.value = '150';
    inputAforo.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector<HTMLFormElement>('[data-testid="form-crear-lote"]')!;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    const post = http.expectOne('/api/taquillero/jornadas/lote');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({
      fechaDesde: HOY,
      fechaHasta: sumarDias(HOY, 29),
      aforoMaximo: 150,
    });
    post.flush({ creadas: [JORNADA_HOY], totalCreados: 27, totalOmitidas: 3 });
    fixture.detectChanges();

    http.expectOne(`/api/jornadas?fechaDesde=${HOY}&fechaHasta=${FIN_SEMANA}`).flush([JORNADA_HOY]);
    fixture.detectChanges();

    const alerta = fixture.nativeElement.querySelector('[data-testid="jornadas-exito-alert"]')?.textContent;
    expect(alerta).toContain('27 jornadas creadas');
    expect(alerta).toContain('3 ya existentes omitidas');
  });

  it('deberia_mostrar_control_de_puerta_y_validar_sin_qr_actualizando_kpis', () => {
    responderListadoInicial();
    fixture.nativeElement.querySelector<HTMLButtonElement>('[data-testid="control-puerta-btn-1"]')!.click();
    fixture.detectChanges();

    const get = http.expectOne('/api/taquillero/jornadas/1/asistentes');
    expect(get.request.method).toBe('GET');
    get.flush({
      jornadaId: 1,
      aforoMaximo: 100,
      plazasOcupadas: 5,
      plazasLibres: 95,
      plazasYaValidadas: 2,
      plazasPendientesLlegar: 3,
      plazasVentaTaquilla: 1,
      reservas: [
        { reservaId: 20, plazas: 2, estado: 'VALIDADA', origen: 'VECINO', modalidadPago: 'BONO', nombreVecino: 'Ana', emailVecino: 'ana@demo.es' },
        { reservaId: 21, plazas: 3, estado: 'ACTIVA', origen: 'VECINO', modalidadPago: 'PAGADO_TAQUILLA', nombreVecino: 'Luis', emailVecino: 'luis@demo.es' },
      ],
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="kpi-validadas"]')?.textContent).toContain('2');
    expect(fixture.nativeElement.querySelector('[data-testid="kpi-activas"]')?.textContent).toContain('3');

    const search = fixture.nativeElement.querySelector<HTMLInputElement>('[data-testid="control-busqueda"]')!;
    search.value = 'luis';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="asistente-row-20"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="asistente-row-21"]')).not.toBeNull();

    search.value = '';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    fixture.nativeElement.querySelector<HTMLButtonElement>('[data-testid="validar-sin-qr-21"]')!.click();
    fixture.detectChanges();
    const post = http.expectOne('/api/taquillero/reservas/21/validar-contingencia');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({});
    post.flush({ reservaId: 21, jornadaId: 1, plazas: 3, estado: 'VALIDADA', validadaEn: '2026-07-15T10:00:00Z' });
    fixture.detectChanges();
    http.expectOne(`/api/jornadas?fechaDesde=${HOY}&fechaHasta=${FIN_SEMANA}`).flush([JORNADA_HOY]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="kpi-validadas"]')?.textContent).toContain('5');
    expect(fixture.nativeElement.querySelector('[data-testid="kpi-activas"]')?.textContent).toContain('0');
    expect(fixture.nativeElement.querySelector('[data-testid="validar-sin-qr-21"]')).toBeNull();
  });
});
