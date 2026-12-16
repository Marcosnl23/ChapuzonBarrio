import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BonoResponse } from '../bonos/bonos.models';
import { TaquilleroBonosTabComponent } from './taquillero-bonos-tab.component';

const PRECIOS = {
  entradaEntreSemanaCentimos: 300,
  entradaFinSemanaCentimos: 450,
  bonoDiezCentimos: 2000,
  bonoVeinteCentimos: 3500,
};

const BONO_ACTIVO: BonoResponse = {
  id: 11,
  usuarioId: 3,
  tipo: 'DIEZ_BANOS',
  usosTotales: 10,
  usosRestantes: 7,
  fechaCompra: '2026-07-01',
  fechaCaducidad: '2026-09-29',
  estado: 'ACTIVO',
  precioCentimos: 2000,
};

const BONO_CADUCADO: BonoResponse = {
  id: 12,
  usuarioId: 3,
  tipo: 'VEINTE_BANOS',
  usosTotales: 20,
  usosRestantes: 4,
  fechaCompra: '2026-01-01',
  fechaCaducidad: '2026-04-01',
  estado: 'CADUCADO',
  precioCentimos: 2000,
};

describe('TaquilleroBonosTabComponent', () => {
  let fixture: ComponentFixture<TaquilleroBonosTabComponent>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [TaquilleroBonosTabComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(TaquilleroBonosTabComponent);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/precios').flush(PRECIOS);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
  });

  function buscarPorEmail(email: string): void {
    const input = fixture.nativeElement.querySelector<HTMLInputElement>(
      '[data-testid="bonos-buscar-input"]',
    )!;
    input.value = email;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector<HTMLFormElement>(
      '[data-testid="form-buscar-bonos"]',
    )!;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  }

  it('deberia_consultar_los_bonos_de_un_vecino_y_mostrar_saldo_y_estados', () => {
    buscarPorEmail('vecino@demo.es');

    const req = http.expectOne('/api/taquillero/bonos?emailVecino=vecino@demo.es');
    expect(req.request.method).toBe('GET');
    req.flush([BONO_ACTIVO, BONO_CADUCADO]);
    fixture.detectChanges();

    const listado = fixture.nativeElement.querySelector<HTMLElement>(
      '[data-testid="bonos-resultados"]',
    );
    expect(listado).not.toBeNull();
    expect(listado?.textContent).toContain('Bono de 10 baños');
    expect(listado?.textContent).toContain('7 / 10');
    expect(listado?.textContent).toContain('Activo');
    expect(listado?.textContent).toContain('Caducado');
    expect(fixture.nativeElement.textContent).toContain('7 baños');
  });

  it('deberia_mostrar_alerta_404_cuando_el_vecino_consultado_no_existe', () => {
    buscarPorEmail('desconocido@demo.es');

    http.expectOne('/api/taquillero/bonos?emailVecino=desconocido@demo.es').flush(
      { error: 'No existe ningún usuario con el correo indicado' },
      { status: 404, statusText: 'Not Found' },
    );
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('[data-testid="bonos-error-busqueda"]')?.textContent,
    ).toContain('No existe ningún usuario con el correo indicado');
  });

  it('deberia_emitir_un_bono_presencial_y_actualizar_el_listado_del_vecino', () => {
    const inputEmision = fixture.nativeElement.querySelector<HTMLInputElement>(
      '[data-testid="bonos-emitir-email-input"]',
    )!;
    inputEmision.value = 'vecino@demo.es';
    inputEmision.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    fixture.nativeElement.querySelector<HTMLButtonElement>('[data-testid="bono-tipo-20"]')!.click();
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector<HTMLFormElement>(
      '[data-testid="form-emitir-bono"]',
    )!;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="confirmacion-compra"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('35,00');
    http.expectNone('/api/taquillero/bonos');

    fixture.nativeElement.querySelector<HTMLButtonElement>(
      '[data-testid="btn-aceptar-confirmacion"]',
    )!.click();
    fixture.detectChanges();

    const postReq = http.expectOne('/api/taquillero/bonos');
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({
      emailVecino: 'vecino@demo.es',
      tipo: 'VEINTE_BANOS',
    });

    const bonoNuevo: BonoResponse = {
      id: 25,
      usuarioId: 3,
      tipo: 'VEINTE_BANOS',
      usosTotales: 20,
      usosRestantes: 20,
      fechaCompra: '2026-07-15',
      fechaCaducidad: '2026-10-13',
      estado: 'ACTIVO',
      precioCentimos: 2000,
    };
    postReq.flush(bonoNuevo, { status: 201, statusText: 'Created' });

    const getReq = http.expectOne('/api/taquillero/bonos?emailVecino=vecino@demo.es');
    getReq.flush([BONO_ACTIVO, bonoNuevo]);
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('[data-testid="bonos-exito-emision"]')?.textContent,
    ).toContain('Bono de 20 baños (#25)');
    expect(fixture.nativeElement.querySelector('[data-testid="bono-item-25"]')).not.toBeNull();
  });

  it('deberia_cancelar_la_emision_sin_llamar_al_servicio', () => {
    const inputEmision = fixture.nativeElement.querySelector<HTMLInputElement>(
      '[data-testid="bonos-emitir-email-input"]',
    )!;
    inputEmision.value = 'vecino@demo.es';
    inputEmision.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector<HTMLFormElement>(
      '[data-testid="form-emitir-bono"]',
    )!;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="confirmacion-compra"]')).not.toBeNull();
    fixture.nativeElement.querySelector<HTMLButtonElement>(
      '[data-testid="btn-cancelar-confirmacion"]',
    )!.click();
    fixture.detectChanges();

    http.expectNone('/api/taquillero/bonos');
  });

  it('deberia_mostrar_error_409_al_emitir_bono_para_un_usuario_que_no_es_vecino', () => {
    const inputEmision = fixture.nativeElement.querySelector<HTMLInputElement>(
      '[data-testid="bonos-emitir-email-input"]',
    )!;
    inputEmision.value = 'taquillero@demo.es';
    inputEmision.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector<HTMLFormElement>(
      '[data-testid="form-emitir-bono"]',
    )!;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    fixture.nativeElement.querySelector<HTMLButtonElement>(
      '[data-testid="btn-aceptar-confirmacion"]',
    )!.click();
    fixture.detectChanges();

    http.expectOne('/api/taquillero/bonos').flush(
      { error: 'Solo se pueden emitir bonos para usuarios con rol VECINO' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('[data-testid="bonos-error-emision"]')?.textContent,
    ).toContain('Solo se pueden emitir bonos para usuarios con rol VECINO');
  });
});
