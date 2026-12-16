import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { BonoResponse } from '../bonos/bonos.models';
import { JornadaResponse } from '../jornadas/jornadas.models';
import { ReservaResponse } from '../reservas/reservas.models';
import { VecinoJornadaDetailComponent } from './vecino-jornada-detail.component';

const JORNADA_ABIERTA: JornadaResponse = {
  id: 7,
  fecha: '2026-07-15',
  horaInicio: '10:00',
  horaFin: '20:30',
  aforoMaximo: 100,
  plazasOcupadas: 58,
  plazasLibres: 42,
  estado: 'ABIERTO',
precioEntradaCentimos: 300,
};
const JORNADA_CERRADA: JornadaResponse = {
  ...JORNADA_ABIERTA,
  id: 8,
  estado: 'CERRADO',
  plazasLibres: 15,
};
const BONO_CADUCA_ANTES: BonoResponse = {
  id: 5,
  usuarioId: 10,
  tipo: 'DIEZ_BANOS',
  usosTotales: 10,
  usosRestantes: 7,
  fechaCompra: '2026-06-01',
  fechaCaducidad: '2026-08-01',
  estado: 'ACTIVO',
  precioCentimos: 2000,
};
const BONO_CADUCA_DESPUES: BonoResponse = {
  id: 9,
  usuarioId: 10,
  tipo: 'VEINTE_BANOS',
  usosTotales: 20,
  usosRestantes: 15,
  fechaCompra: '2026-06-01',
  fechaCaducidad: '2026-12-01',
  estado: 'ACTIVO',
  precioCentimos: 2000,
};
const RESERVA_CREADA: ReservaResponse = {
  id: 99,
  jornadaId: 7,
  usuarioId: 10,
  bonoId: 5,
  origen: 'VECINO',
  modalidadPago: 'BONO',
  plazas: 1,
  estado: 'ACTIVA',
  importeCentimos: 0,
  tokenQr: `${btoa('v1:99:7:2026-07-15:1').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.firma-demo`,
  creadoEn: '2026-07-14T10:00:00Z',
  fecha: '2026-07-15',
  horaInicio: '10:00',
  horaFin: '20:30',
};

describe('VecinoJornadaDetailComponent', () => {
  let fixture: ComponentFixture<VecinoJornadaDetailComponent>;
  let http: HttpTestingController;
  let router: Router;

  function configurar(id: string): void {
    const paramMap$ = new BehaviorSubject(convertToParamMap({ id }));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [VecinoJornadaDetailComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: paramMap$.value, queryParamMap: convertToParamMap({}) },
            paramMap: paramMap$.asObservable(),
            queryParamMap: new BehaviorSubject(convertToParamMap({})).asObservable(),
          },
        },
      ],
    });
    fixture = TestBed.createComponent(VecinoJornadaDetailComponent);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    fixture.detectChanges();
  }

  beforeEach(() => {
    history.replaceState(null, '');
  });

  afterEach(() => {
    http?.verify();
    history.replaceState(null, '');
    vi.restoreAllMocks();
  });

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  it('deberia_cargar_jornada_por_id_sin_depender_de_fecha_en_query', () => {
    configurar('7');
    http.expectOne('/api/jornadas/7').flush(JORNADA_ABIERTA);
    http.expectOne('/api/vecino/bonos').flush([BONO_CADUCA_ANTES]);
    http.expectOne({ method: 'GET', url: '/api/vecino/reservas' }).flush([]);
    fixture.detectChanges();
    expect(root().querySelector<HTMLElement>('[data-testid="jornada-kpi-plazas"]')!.textContent).toContain('42');
    expect(root().textContent).toContain('2 horas antes de la apertura de la jornada');
    const navegar = vi.spyOn(router, 'navigate');
    root().querySelector<HTMLButtonElement>('[data-testid="btn-volver-jornadas"]')!.click();
    expect(navegar).toHaveBeenCalledWith(['/vecino'], { queryParams: { tab: 'jornadas' } });
  });

  it('deberia_preseleccionar_bono_fefo_y_enviar_usarBonoAutomatico_true', () => {
    configurar('7');
    http.expectOne('/api/jornadas/7').flush(JORNADA_ABIERTA);
    // Orden inverso: FEFO debe elegir el de caducidad más próxima (id 5).
    http.expectOne('/api/vecino/bonos').flush([BONO_CADUCA_DESPUES, BONO_CADUCA_ANTES]);
    http.expectOne({ method: 'GET', url: '/api/vecino/reservas' }).flush([]);
    fixture.detectChanges();

    expect(root().querySelector('[data-testid="badge-bono-recomendado"]')?.textContent).toContain('Recomendado');

    root().querySelector<HTMLButtonElement>('[data-testid="btn-confirmar-reserva"]')!.click();
    fixture.detectChanges();

    expect(root().querySelector('[data-testid="confirmacion-compra"]')).not.toBeNull();
    http.expectNone('/api/vecino/reservas');
    root().querySelector<HTMLButtonElement>('[data-testid="btn-aceptar-confirmacion"]')!.click();
    fixture.detectChanges();

    const peticionReserva = http.expectOne('/api/vecino/reservas');
    expect(peticionReserva.request.body).toEqual({
      jornadaId: 7,
      plazas: 1,
      bonoId: 5,
      usarBonoAutomatico: true,
    });
    peticionReserva.flush(RESERVA_CREADA);
    http.expectOne('/api/jornadas/7').flush({ ...JORNADA_ABIERTA, plazasOcupadas: 59, plazasLibres: 41 });
    http.expectOne('/api/vecino/bonos').flush([{ ...BONO_CADUCA_ANTES, usosRestantes: 6 }, BONO_CADUCA_DESPUES]);
  });

  it('deberia_permitir_cambiar_bono_manualmente_sin_flag_automatico', () => {
    configurar('7');
    http.expectOne('/api/jornadas/7').flush(JORNADA_ABIERTA);
    http.expectOne('/api/vecino/bonos').flush([BONO_CADUCA_DESPUES, BONO_CADUCA_ANTES]);
    http.expectOne({ method: 'GET', url: '/api/vecino/reservas' }).flush([]);
    fixture.detectChanges();

    const opcionBono9 = root().querySelector<HTMLButtonElement>('[data-testid="opcion-bono"][data-bono-id="9"]')!;
    opcionBono9.click();
    fixture.detectChanges();

    root().querySelector<HTMLButtonElement>('[data-testid="btn-confirmar-reserva"]')!.click();
    fixture.detectChanges();

    expect(root().querySelector('[data-testid="confirmacion-compra"]')).not.toBeNull();
    http.expectNone('/api/vecino/reservas');
    root().querySelector<HTMLButtonElement>('[data-testid="btn-aceptar-confirmacion"]')!.click();
    fixture.detectChanges();

    const peticionReserva = http.expectOne('/api/vecino/reservas');
    expect(peticionReserva.request.body).toEqual({ jornadaId: 7, plazas: 1, bonoId: 9 });
    peticionReserva.flush({ ...RESERVA_CREADA, bonoId: 9, plazas: 1 });
    http.expectOne('/api/jornadas/7').flush(JORNADA_ABIERTA);
    http.expectOne('/api/vecino/bonos').flush([BONO_CADUCA_ANTES, { ...BONO_CADUCA_DESPUES, usosRestantes: 14 }]);
  });

  it('deberia_mostrar_cabecera_kpi_sin_foto_de_hotel', () => {
    configurar('7');
    http.expectOne('/api/jornadas/7').flush(JORNADA_ABIERTA);
    http.expectOne('/api/vecino/bonos').flush([BONO_CADUCA_ANTES]);
    http.expectOne({ method: 'GET', url: '/api/vecino/reservas' }).flush([]);
    fixture.detectChanges();

    const kpi = root().querySelector<HTMLElement>('[data-testid="jornada-kpi-plazas"]')!;
    expect(kpi.textContent).toContain('42');
    expect(kpi.textContent).toContain('/ 100');
    expect(root().querySelector('[data-testid="galeria-foto-principal"]')).toBeNull();
  });

  it('deberia_reservar_con_bono_activo_abrir_dialogo_qr_y_refrescar_aforo_y_bonos', () => {
    configurar('7');

    http.expectOne('/api/jornadas/7').flush(JORNADA_ABIERTA);
    http.expectOne('/api/vecino/bonos').flush([BONO_CADUCA_ANTES]);
    http.expectOne({ method: 'GET', url: '/api/vecino/reservas' }).flush([]);
    fixture.detectChanges();

    const botonMas = root().querySelector<HTMLButtonElement>('button[aria-label="Añadir una plaza"]')!;
    botonMas.click();
    fixture.detectChanges();

    const botonConfirmar = root().querySelector<HTMLButtonElement>('[data-testid="btn-confirmar-reserva"]')!;
    botonConfirmar.click();
    fixture.detectChanges();

    expect(root().querySelector('[data-testid="confirmacion-compra"]')).not.toBeNull();
    http.expectNone('/api/vecino/reservas');
    root().querySelector<HTMLButtonElement>('[data-testid="btn-aceptar-confirmacion"]')!.click();
    fixture.detectChanges();

    const peticionReserva = http.expectOne('/api/vecino/reservas');
    expect(peticionReserva.request.method).toBe('POST');
    expect(peticionReserva.request.body).toEqual({
      jornadaId: 7,
      plazas: 2,
      bonoId: 5,
      usarBonoAutomatico: true,
    });
    peticionReserva.flush({ ...RESERVA_CREADA, plazas: 2 });

    http.expectOne('/api/jornadas/7').flush({
      ...JORNADA_ABIERTA,
      plazasOcupadas: 60,
      plazasLibres: 40,
    });
    http.expectOne('/api/vecino/bonos').flush([{ ...BONO_CADUCA_ANTES, usosRestantes: 5 }]);
    fixture.detectChanges();

    const dialogo = root().querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialogo).not.toBeNull();
    expect(dialogo.querySelector('app-qr-pass-card')).not.toBeNull();
    expect(dialogo.textContent).toContain(RESERVA_CREADA.tokenQr);

    const kpi = root().querySelector<HTMLElement>('[data-testid="jornada-kpi-plazas"]')!;
    expect(kpi.textContent).toContain('40');
  });

  it('deberia_reservar_sin_bono_en_modalidad_pago_en_taquilla_cuando_no_hay_bonos_activos', () => {
    configurar('7');

    http.expectOne('/api/jornadas/7').flush(JORNADA_ABIERTA);
    http.expectOne('/api/vecino/bonos').flush([]);
    http.expectOne({ method: 'GET', url: '/api/vecino/reservas' }).flush([]);
    fixture.detectChanges();

    expect(root().querySelector('[data-testid="link-comprar-bono"]')).not.toBeNull();
    const radioTaquilla = root().querySelector<HTMLInputElement>('[data-testid="radio-modalidad-taquilla"]')!;
    expect(radioTaquilla.checked).toBe(true);

    root().querySelector<HTMLButtonElement>('[data-testid="btn-confirmar-reserva"]')!.click();
    fixture.detectChanges();

    expect(root().querySelector('[data-testid="confirmacion-compra"]')).not.toBeNull();
    http.expectNone('/api/vecino/reservas');
    root().querySelector<HTMLButtonElement>('[data-testid="btn-aceptar-confirmacion"]')!.click();
    fixture.detectChanges();

    const peticionReserva = http.expectOne('/api/vecino/reservas');
    expect(peticionReserva.request.body).toEqual({ jornadaId: 7, plazas: 1, bonoId: null });
    peticionReserva.flush({
      ...RESERVA_CREADA,
      bonoId: null,
      modalidadPago: 'PAGADO_TAQUILLA',
      plazas: 1,
    });

    http.expectOne('/api/jornadas/7').flush({
      ...JORNADA_ABIERTA,
      plazasOcupadas: 59,
      plazasLibres: 41,
    });
    http.expectOne('/api/vecino/bonos').flush([]);
    fixture.detectChanges();

    expect(root().querySelector('[role="dialog"] app-qr-pass-card')).not.toBeNull();
  });

  it('deberia_cancelar_la_confirmacion_sin_enviar_la_reserva', () => {
    configurar('7');

    http.expectOne('/api/jornadas/7').flush(JORNADA_ABIERTA);
    http.expectOne('/api/vecino/bonos').flush([BONO_CADUCA_ANTES]);
    http.expectOne({ method: 'GET', url: '/api/vecino/reservas' }).flush([]);
    fixture.detectChanges();

    root().querySelector<HTMLButtonElement>('[data-testid="btn-confirmar-reserva"]')!.click();
    fixture.detectChanges();

    expect(root().querySelector('[data-testid="confirmacion-compra"]')).not.toBeNull();
    root().querySelector<HTMLButtonElement>('[data-testid="btn-cancelar-confirmacion"]')!.click();
    fixture.detectChanges();

    http.expectNone('/api/vecino/reservas');
  });

  it('deberia_mostrar_alerta_en_conflicto_409_sin_perder_formulario_y_recargar_aforo', () => {
    configurar('7');

    http.expectOne('/api/jornadas/7').flush(JORNADA_ABIERTA);
    http.expectOne('/api/vecino/bonos').flush([BONO_CADUCA_ANTES]);
    http.expectOne({ method: 'GET', url: '/api/vecino/reservas' }).flush([]);
    fixture.detectChanges();

    root().querySelector<HTMLButtonElement>('[data-testid="btn-confirmar-reserva"]')!.click();
    fixture.detectChanges();

    expect(root().querySelector('[data-testid="confirmacion-compra"]')).not.toBeNull();
    http.expectNone('/api/vecino/reservas');
    root().querySelector<HTMLButtonElement>('[data-testid="btn-aceptar-confirmacion"]')!.click();
    fixture.detectChanges();

    http.expectOne('/api/vecino/reservas').flush(
      { error: 'Ya tienes una reserva activa en esta jornada' },
      { status: 409, statusText: 'Conflict' },
    );

    http.expectOne('/api/jornadas/7').flush({
      ...JORNADA_ABIERTA,
      plazasOcupadas: 95,
      plazasLibres: 5,
    });
    fixture.detectChanges();

    const alerta = root().querySelector<HTMLElement>('[data-testid="alerta-error-reserva"] [data-alert]')!;
    expect(alerta.dataset['tone']).toBe('error');
    expect(alerta.textContent).toContain('Ya tienes una reserva activa en esta jornada');
    expect(root().querySelector('[data-testid="btn-confirmar-reserva"]')).not.toBeNull();
    expect(root().querySelector<HTMLElement>('[data-testid="jornada-kpi-plazas"]')?.textContent).toContain('5');
  });

  it('deberia_deshabilitar_la_reserva_si_la_jornada_esta_cerrada', () => {
    history.replaceState({ jornada: JORNADA_CERRADA }, '');
    configurar('8');

    http.expectOne('/api/vecino/bonos').flush([BONO_CADUCA_ANTES]);
    http.expectOne({ method: 'GET', url: '/api/vecino/reservas' }).flush([]);
    fixture.detectChanges();

    const botonConfirmar = root().querySelector<HTMLButtonElement>('[data-testid="btn-confirmar-reserva"]')!;
    expect(botonConfirmar.disabled).toBe(true);
    expect(root().textContent).toContain('Jornada cerrada');
  });

  it('deberia_mostrar_banner_ya_tienes_reserva_con_acceso_directo_al_qr_y_bloquear_duplicado', () => {
    configurar('7');
    http.expectOne('/api/jornadas/7').flush(JORNADA_ABIERTA);
    http.expectOne('/api/vecino/bonos').flush([BONO_CADUCA_ANTES]);
    http.expectOne({ method: 'GET', url: '/api/vecino/reservas' }).flush([RESERVA_CREADA]);
    fixture.detectChanges();

    const banner = root().querySelector<HTMLElement>('[data-testid="banner-ya-tienes-reserva"]');
    expect(banner).not.toBeNull();
    expect(banner?.textContent).toContain('Ya tienes reserva');
    expect(root().querySelector<HTMLButtonElement>('[data-testid="btn-confirmar-reserva"]')!.disabled).toBe(true);

    const btnQr = banner!.querySelector<HTMLButtonElement>('[data-testid="btn-ver-qr-reserva-activa"]')!;
    btnQr.click();
    fixture.detectChanges();

    const dialogo = root().querySelector<HTMLElement>('[role="dialog"]');
    expect(dialogo).not.toBeNull();
    expect(dialogo?.textContent).toContain(RESERVA_CREADA.tokenQr);
  });
});
