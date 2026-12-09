import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TurnoResponse, formatearFechaIso } from '../turnos/turnos.models';
import { TaquilleroTurnosTabComponent } from './taquillero-turnos-tab.component';

const HOY = formatearFechaIso(new Date());

const TURNO_MANANA: TurnoResponse = {
  id: 1,
  fecha: HOY,
  franja: 'MANANA',
  horaInicio: '10:00:00',
  horaFin: '14:30:00',
  aforoMaximo: 100,
  plazasOcupadas: 40,
  plazasLibres: 60,
  estado: 'ABIERTO',
};

describe('TaquilleroTurnosTabComponent', () => {
  let fixture: ComponentFixture<TaquilleroTurnosTabComponent>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [TaquilleroTurnosTabComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(TaquilleroTurnosTabComponent);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
  });

  function responderListadoInicial(turnos: TurnoResponse[] = [TURNO_MANANA]): void {
    const req = http.expectOne(`/api/turnos?fecha=${HOY}`);
    expect(req.request.method).toBe('GET');
    req.flush(turnos);
    fixture.detectChanges();
  }

  it('deberia_cargar_los_turnos_de_la_fecha_actual_y_mostrar_aforo', () => {
    responderListadoInicial();

    const tarjeta = fixture.nativeElement.querySelector<HTMLElement>('[data-testid="turno-card-1"]');
    expect(tarjeta).not.toBeNull();
    expect(tarjeta?.textContent).toContain('Turno de mañana');
    expect(tarjeta?.textContent).toContain('10:00 – 14:30');
    expect(tarjeta?.textContent).toContain('40 / 100 ocupadas');
    expect(tarjeta?.textContent).toContain('60');
    expect(tarjeta?.textContent).toContain('Abierto');
  });

  it('deberia_crear_un_turno_desde_el_dialogo_y_recargar_el_listado', () => {
    responderListadoInicial([]);

    expect(fixture.nativeElement.querySelector('[data-testid="turnos-vacio"]')).not.toBeNull();

    fixture.nativeElement
      .querySelector<HTMLButtonElement>('[data-testid="turnos-abrir-crear-btn"]')!
      .click();
    fixture.detectChanges();

    const inputAforo = fixture.nativeElement.querySelector<HTMLInputElement>(
      '[data-testid="crear-turno-aforo"]',
    )!;
    inputAforo.value = '80';
    inputAforo.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector<HTMLFormElement>(
      '[data-testid="form-crear-turno"]',
    )!;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    const postReq = http.expectOne('/api/taquillero/turnos');
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({
      fecha: HOY,
      franja: 'MANANA',
      aforoMaximo: 80,
    });

    const creado: TurnoResponse = { ...TURNO_MANANA, aforoMaximo: 80, plazasOcupadas: 0, plazasLibres: 80 };
    postReq.flush(creado, { status: 201, statusText: 'Created' });
    fixture.detectChanges();

    http.expectOne(`/api/turnos?fecha=${HOY}`).flush([creado]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="turnos-exito-alert"]')?.textContent).toContain(
      '80 plazas',
    );
    expect(fixture.nativeElement.querySelector('[data-testid="turno-card-1"]')).not.toBeNull();
  });

  it('deberia_mostrar_error_409_en_el_dialogo_al_crear_turno_duplicado', () => {
    responderListadoInicial();

    fixture.nativeElement
      .querySelector<HTMLButtonElement>('[data-testid="turnos-abrir-crear-btn"]')!
      .click();
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector<HTMLFormElement>(
      '[data-testid="form-crear-turno"]',
    )!;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    http.expectOne('/api/taquillero/turnos').flush(
      { error: 'Ya existe un turno para esa fecha y franja' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="dialog"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="crear-turno-error"]')?.textContent).toContain(
      'Ya existe un turno para esa fecha y franja',
    );
  });

  it('deberia_mostrar_conflicto_409_al_reducir_aforo_por_debajo_de_ocupadas_y_permitir_ajuste_valido', () => {
    responderListadoInicial();

    fixture.nativeElement
      .querySelector<HTMLButtonElement>('[data-testid="editar-aforo-btn-1"]')!
      .click();
    fixture.detectChanges();

    const inputAforo = fixture.nativeElement.querySelector<HTMLInputElement>(
      '[data-testid="aforo-input-1"]',
    )!;
    inputAforo.value = '20';
    inputAforo.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector<HTMLFormElement>('[data-testid="form-aforo-1"]')!;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    const patchConflict = http.expectOne('/api/taquillero/turnos/1/aforo');
    expect(patchConflict.request.method).toBe('PATCH');
    expect(patchConflict.request.body).toEqual({ aforoMaximo: 20 });
    patchConflict.flush(
      { error: 'El aforo máximo no puede ser inferior a las plazas ya ocupadas' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="turno-error-1"]')?.textContent).toContain(
      'no puede ser inferior a las plazas ya ocupadas',
    );

    inputAforo.value = '120';
    inputAforo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    const patchOk = http.expectOne('/api/taquillero/turnos/1/aforo');
    expect(patchOk.request.body).toEqual({ aforoMaximo: 120 });
    patchOk.flush({ ...TURNO_MANANA, aforoMaximo: 120, plazasLibres: 80 });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="turno-card-1"]')?.textContent).toContain(
      '40 / 120 ocupadas',
    );
  });

  it('deberia_alternar_el_estado_del_turno_entre_abierto_y_cerrado', () => {
    responderListadoInicial();

    const botonEstado = fixture.nativeElement.querySelector<HTMLButtonElement>(
      '[data-testid="cambiar-estado-btn-1"]',
    )!;
    expect(botonEstado.textContent).toContain('Cerrar turno');

    botonEstado.click();
    fixture.detectChanges();

    const patchReq = http.expectOne('/api/taquillero/turnos/1/estado');
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body).toEqual({ estado: 'CERRADO' });
    patchReq.flush({ ...TURNO_MANANA, estado: 'CERRADO' });
    fixture.detectChanges();

    const tarjeta = fixture.nativeElement.querySelector<HTMLElement>('[data-testid="turno-card-1"]')!;
    expect(tarjeta.textContent).toContain('Cerrado');
    expect(tarjeta.textContent).toContain('Reabrir turno');
  });
});
