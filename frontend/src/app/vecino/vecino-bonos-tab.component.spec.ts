import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BonoResponse } from '../bonos/bonos.models';
import { VecinoBonosTabComponent } from './vecino-bonos-tab.component';

const BONOS_INICIALES: BonoResponse[] = [
  {
    id: 1,
    usuarioId: 10,
    tipo: 'DIEZ_BANOS',
    usosTotales: 10,
    usosRestantes: 7,
    fechaCompra: '2026-06-01',
    fechaCaducidad: '2026-08-30',
    estado: 'ACTIVO',
  },
  {
    id: 2,
    usuarioId: 10,
    tipo: 'VEINTE_BANOS',
    usosTotales: 20,
    usosRestantes: 0,
    fechaCompra: '2026-05-01',
    fechaCaducidad: '2026-07-30',
    estado: 'AGOTADO',
  },
  {
    id: 3,
    usuarioId: 10,
    tipo: 'DIEZ_BANOS',
    usosTotales: 10,
    usosRestantes: 4,
    fechaCompra: '2026-01-01',
    fechaCaducidad: '2026-04-01',
    estado: 'CADUCADO',
  },
];

describe('VecinoBonosTabComponent', () => {
  let fixture: ComponentFixture<VecinoBonosTabComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [VecinoBonosTabComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(VecinoBonosTabComponent);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
  });

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  it('deberia_cargar_los_bonos_y_sumar_solo_los_usos_de_bonos_activos', () => {
    const emitidos: BonoResponse[][] = [];
    fixture.componentInstance.bonosActualizados.subscribe((lista) => emitidos.push(lista));

    const req = http.expectOne('/api/vecino/bonos');
    expect(req.request.method).toBe('GET');
    req.flush(BONOS_INICIALES);
    fixture.detectChanges();

    const resumen = root().querySelector<HTMLElement>('[data-testid="resumen-usos-bonos"]')!;
    expect(resumen.textContent).toContain('7');
    expect(resumen.textContent).toContain('1 bono activo');

    const tarjetas = root().querySelectorAll('[data-testid="tarjeta-bono"]');
    expect(tarjetas.length).toBe(3);

    const texto = root().textContent ?? '';
    expect(texto).toContain('Activo');
    expect(texto).toContain('Agotado');
    expect(texto).toContain('Caducado');
    expect(texto).toContain('Validez de 90 días · Compra simulada sin cobro real');
    expect(emitidos).toEqual([BONOS_INICIALES]);
  });

  it('deberia_comprar_un_bono_de_10_banos_y_actualizar_la_lista_inmediatamente', () => {
    http.expectOne('/api/vecino/bonos').flush([BONOS_INICIALES[0]]);
    fixture.detectChanges();

    const emitidos: BonoResponse[][] = [];
    fixture.componentInstance.bonosActualizados.subscribe((lista) => emitidos.push(lista));

    const boton10 = root().querySelector<HTMLButtonElement>('[data-testid="btn-comprar-10"]')!;
    boton10.click();
    fixture.detectChanges();

    const peticionCompra = http.expectOne('/api/vecino/bonos');
    expect(peticionCompra.request.method).toBe('POST');
    expect(peticionCompra.request.body).toEqual({ tipo: 'DIEZ_BANOS' });

    const nuevoBono: BonoResponse = {
      id: 14,
      usuarioId: 10,
      tipo: 'DIEZ_BANOS',
      usosTotales: 10,
      usosRestantes: 10,
      fechaCompra: '2026-07-15',
      fechaCaducidad: '2026-10-13',
      estado: 'ACTIVO',
    };
    peticionCompra.flush(nuevoBono);
    fixture.detectChanges();

    const resumen = root().querySelector<HTMLElement>('[data-testid="resumen-usos-bonos"]')!;
    expect(resumen.textContent).toContain('17');
    expect(resumen.textContent).toContain('2 bonos activos');

    const alerta = root().querySelector<HTMLElement>('[data-testid="alerta-compra-bono"]')!;
    expect(alerta.textContent).toContain('Bono de 10 baños');
    expect(emitidos[0].length).toBe(2);
  });

  it('deberia_comprar_un_bono_de_20_banos_y_sumar_20_usos', () => {
    http.expectOne('/api/vecino/bonos').flush([]);
    fixture.detectChanges();

    const boton20 = root().querySelector<HTMLButtonElement>('[data-testid="btn-comprar-20"]')!;
    boton20.click();
    fixture.detectChanges();

    const peticionCompra = http.expectOne('/api/vecino/bonos');
    expect(peticionCompra.request.method).toBe('POST');
    expect(peticionCompra.request.body).toEqual({ tipo: 'VEINTE_BANOS' });

    peticionCompra.flush({
      id: 22,
      usuarioId: 10,
      tipo: 'VEINTE_BANOS',
      usosTotales: 20,
      usosRestantes: 20,
      fechaCompra: '2026-07-15',
      fechaCaducidad: '2026-10-13',
      estado: 'ACTIVO',
    });
    fixture.detectChanges();

    const resumen = root().querySelector<HTMLElement>('[data-testid="resumen-usos-bonos"]')!;
    expect(resumen.textContent).toContain('20');
    expect(root().querySelectorAll('[data-testid="tarjeta-bono"]').length).toBe(1);
  });

  it('deberia_mostrar_alerta_de_error_si_falla_la_compra_del_bono', () => {
    http.expectOne('/api/vecino/bonos').flush([]);
    fixture.detectChanges();

    root().querySelector<HTMLButtonElement>('[data-testid="btn-comprar-10"]')!.click();
    fixture.detectChanges();

    http.expectOne('/api/vecino/bonos').flush(
      { error: 'No se pudo emitir el bono en este momento' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    const alerta = root().querySelector<HTMLElement>('[role="alert"]')!;
    expect(alerta.textContent).toContain('No se pudo emitir el bono en este momento');
  });

  it('deberia_filtrar_bonos_por_estado_activo_agotado_caducado_y_todos', () => {
    http.expectOne('/api/vecino/bonos').flush(BONOS_INICIALES);
    fixture.detectChanges();

    const filtroTodos = root().querySelector<HTMLButtonElement>('[data-testid="filtro-bono-TODOS"]')!;
    const filtroActivos = root().querySelector<HTMLButtonElement>('[data-testid="filtro-bono-ACTIVO"]')!;
    const filtroAgotados = root().querySelector<HTMLButtonElement>('[data-testid="filtro-bono-AGOTADO"]')!;
    const filtroCaducados = root().querySelector<HTMLButtonElement>('[data-testid="filtro-bono-CADUCADO"]')!;

    expect(filtroTodos.getAttribute('aria-pressed')).toBe('true');
    expect(filtroActivos.textContent).toContain('Activos');
    expect(filtroActivos.textContent).toContain('1');
    expect(filtroAgotados.textContent).toContain('Agotados');
    expect(filtroAgotados.textContent).toContain('1');
    expect(filtroCaducados.textContent).toContain('Caducados');
    expect(filtroCaducados.textContent).toContain('1');

    filtroActivos.click();
    fixture.detectChanges();
    expect(filtroActivos.getAttribute('aria-pressed')).toBe('true');
    expect(filtroTodos.getAttribute('aria-pressed')).toBe('false');
    let tarjetas = root().querySelectorAll('[data-testid="tarjeta-bono"]');
    expect(tarjetas.length).toBe(1);
    expect(tarjetas[0].textContent).toContain('Bono #1');

    filtroAgotados.click();
    fixture.detectChanges();
    tarjetas = root().querySelectorAll('[data-testid="tarjeta-bono"]');
    expect(tarjetas.length).toBe(1);
    expect(tarjetas[0].textContent).toContain('Bono #2');

    filtroCaducados.click();
    fixture.detectChanges();
    tarjetas = root().querySelectorAll('[data-testid="tarjeta-bono"]');
    expect(tarjetas.length).toBe(1);
    expect(tarjetas[0].textContent).toContain('Bono #3');

    filtroTodos.click();
    fixture.detectChanges();
    expect(root().querySelectorAll('[data-testid="tarjeta-bono"]').length).toBe(3);
  });

  it('deberia_mostrar_estado_vacio_cuando_no_hay_bonos_para_el_filtro_seleccionado', () => {
    http.expectOne('/api/vecino/bonos').flush([BONOS_INICIALES[0]]);
    fixture.detectChanges();

    root().querySelector<HTMLButtonElement>('[data-testid="filtro-bono-CADUCADO"]')!.click();
    fixture.detectChanges();

    expect(root().querySelectorAll('[data-testid="tarjeta-bono"]').length).toBe(0);
    const vacio = root().querySelector<HTMLElement>('[data-testid="bonos-filtro-vacio"]')!;
    expect(vacio.textContent).toContain('caducados');
  });
});
