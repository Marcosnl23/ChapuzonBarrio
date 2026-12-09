import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { BonoResponse } from '../bonos/bonos.models';
import { ReservaResponse } from '../reservas/reservas.models';
import { TurnoResponse } from '../turnos/turnos.models';
import { VecinoTurnoDetailComponent } from './vecino-turno-detail.component';

const TURNO_MANANA: TurnoResponse = {
  id: 7,
  fecha: '2026-07-15',
  franja: 'MANANA',
  horaInicio: '10:00',
  horaFin: '14:30',
  aforoMaximo: 100,
  plazasOcupadas: 58,
  plazasLibres: 42,
  estado: 'ABIERTO',
};

const TURNO_CERRADO: TurnoResponse = {
  ...TURNO_MANANA,
  id: 8,
  estado: 'CERRADO',
  plazasLibres: 15,
};

const BONO_ACTIVO: BonoResponse = {
  id: 5,
  usuarioId: 10,
  tipo: 'DIEZ_BANOS',
  usosTotales: 10,
  usosRestantes: 7,
  fechaCompra: '2026-06-01',
  fechaCaducidad: '2026-08-30',
  estado: 'ACTIVO',
};

const RESERVA_CREADA: ReservaResponse = {
  id: 99,
  turnoId: 7,
  usuarioId: 10,
  bonoId: 5,
  origen: 'VECINO',
  modalidadPago: 'BONO',
  plazas: 2,
  estado: 'ACTIVA',
  tokenQr: `${btoa('v1:99:7:2026-07-15:2')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')}.firma-demo`,
  creadoEn: '2026-07-14T10:00:00Z',
};

describe('VecinoTurnoDetailComponent', () => {
  let fixture: ComponentFixture<VecinoTurnoDetailComponent>;
  let http: HttpTestingController;
  let router: Router;

  function configurarModulo(id: string, fecha: string | null = '2026-07-15'): void {
    const paramMap$ = new BehaviorSubject(convertToParamMap({ id }));
    const queryParamMap$ = new BehaviorSubject(convertToParamMap(fecha ? { fecha } : {}));

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [VecinoTurnoDetailComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: paramMap$.value,
              queryParamMap: queryParamMap$.value,
            },
            paramMap: paramMap$.asObservable(),
            queryParamMap: queryParamMap$.asObservable(),
          },
        },
      ],
    });

    fixture = TestBed.createComponent(VecinoTurnoDetailComponent);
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

  it('deberia_cargar_el_turno_por_fecha_mostrar_cabecera_kpi_y_cambiar_miniaturas', () => {
    configurarModulo('7', '2026-07-15');

    const peticionTurnos = http.expectOne('/api/turnos?fecha=2026-07-15');
    expect(peticionTurnos.request.method).toBe('GET');
    peticionTurnos.flush([TURNO_MANANA]);

    http.expectOne('/api/vecino/bonos').flush([BONO_ACTIVO]);
    fixture.detectChanges();

    const kpi = root().querySelector<HTMLElement>('[data-testid="turno-kpi-plazas"]')!;
    expect(kpi.textContent).toContain('42');
    expect(kpi.textContent).toContain('/ 100');

    const miniaturas = root().querySelectorAll<HTMLButtonElement>('[data-testid="galeria-miniatura"]');
    expect(miniaturas.length).toBe(4);
    miniaturas[2].click();
    fixture.detectChanges();

    const fotoPrincipal = root().querySelector<HTMLImageElement>('[data-testid="galeria-foto-principal"]')!;
    expect(fotoPrincipal.getAttribute('src')).toBe('/images/pool-gallery-2.jpg');

    const navegar = vi.spyOn(router, 'navigate');
    root().querySelector<HTMLButtonElement>('[data-testid="btn-volver-turnos"]')!.click();
    expect(navegar).toHaveBeenCalledWith(['/vecino'], { queryParams: { tab: 'turnos' } });
  });

  it('deberia_reservar_con_bono_activo_abrir_dialogo_qr_y_refrescar_aforo_y_bonos', () => {
    configurarModulo('7', '2026-07-15');

    http.expectOne('/api/turnos?fecha=2026-07-15').flush([TURNO_MANANA]);
    http.expectOne('/api/vecino/bonos').flush([BONO_ACTIVO]);
    fixture.detectChanges();

    const botonMas = root().querySelector<HTMLButtonElement>('button[aria-label="Añadir una plaza"]')!;
    botonMas.click();
    fixture.detectChanges();

    const botonConfirmar = root().querySelector<HTMLButtonElement>('[data-testid="btn-confirmar-reserva"]')!;
    botonConfirmar.click();
    fixture.detectChanges();

    const peticionReserva = http.expectOne('/api/vecino/reservas');
    expect(peticionReserva.request.method).toBe('POST');
    expect(peticionReserva.request.body).toEqual({ turnoId: 7, plazas: 2, bonoId: 5 });
    peticionReserva.flush(RESERVA_CREADA);

    http.expectOne('/api/turnos?fecha=2026-07-15').flush([
      { ...TURNO_MANANA, plazasOcupadas: 60, plazasLibres: 40 },
    ]);
    http.expectOne('/api/vecino/bonos').flush([{ ...BONO_ACTIVO, usosRestantes: 5 }]);
    fixture.detectChanges();

    const dialogo = root().querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialogo).not.toBeNull();
    expect(dialogo.querySelector('app-qr-pass-card')).not.toBeNull();
    expect(dialogo.textContent).toContain(RESERVA_CREADA.tokenQr);

    const kpi = root().querySelector<HTMLElement>('[data-testid="turno-kpi-plazas"]')!;
    expect(kpi.textContent).toContain('40');
  });

  it('deberia_reservar_sin_bono_en_modalidad_pago_en_taquilla_cuando_no_hay_bonos_activos', () => {
    configurarModulo('7', '2026-07-15');

    http.expectOne('/api/turnos?fecha=2026-07-15').flush([TURNO_MANANA]);
    http.expectOne('/api/vecino/bonos').flush([]);
    fixture.detectChanges();

    expect(root().querySelector('[data-testid="link-comprar-bono"]')).not.toBeNull();
    const radioTaquilla = root().querySelector<HTMLInputElement>('[data-testid="radio-modalidad-taquilla"]')!;
    expect(radioTaquilla.checked).toBe(true);

    root().querySelector<HTMLButtonElement>('[data-testid="btn-confirmar-reserva"]')!.click();
    fixture.detectChanges();

    const peticionReserva = http.expectOne('/api/vecino/reservas');
    expect(peticionReserva.request.body).toEqual({ turnoId: 7, plazas: 1, bonoId: null });
    peticionReserva.flush({
      ...RESERVA_CREADA,
      bonoId: null,
      modalidadPago: 'PAGADO_TAQUILLA',
      plazas: 1,
    });

    http.expectOne('/api/turnos?fecha=2026-07-15').flush([
      { ...TURNO_MANANA, plazasOcupadas: 59, plazasLibres: 41 },
    ]);
    http.expectOne('/api/vecino/bonos').flush([]);
    fixture.detectChanges();

    expect(root().querySelector('[role="dialog"] app-qr-pass-card')).not.toBeNull();
  });

  it('deberia_mostrar_alerta_en_conflicto_409_sin_perder_formulario_y_recargar_aforo', () => {
    configurarModulo('7', '2026-07-15');

    http.expectOne('/api/turnos?fecha=2026-07-15').flush([TURNO_MANANA]);
    http.expectOne('/api/vecino/bonos').flush([BONO_ACTIVO]);
    fixture.detectChanges();

    root().querySelector<HTMLButtonElement>('[data-testid="btn-confirmar-reserva"]')!.click();
    fixture.detectChanges();

    http.expectOne('/api/vecino/reservas').flush(
      { error: 'Ya tienes una reserva activa en este turno' },
      { status: 409, statusText: 'Conflict' },
    );

    http.expectOne('/api/turnos?fecha=2026-07-15').flush([
      { ...TURNO_MANANA, plazasOcupadas: 95, plazasLibres: 5 },
    ]);
    fixture.detectChanges();

    const alerta = root().querySelector<HTMLElement>('[data-testid="alerta-error-reserva"] [data-alert]')!;
    expect(alerta.dataset['tone']).toBe('error');
    expect(alerta.textContent).toContain('Ya tienes una reserva activa en este turno');
    expect(root().querySelector('[data-testid="btn-confirmar-reserva"]')).not.toBeNull();
    expect(root().querySelector<HTMLElement>('[data-testid="turno-kpi-plazas"]')?.textContent).toContain('5');
  });

  it('deberia_deshabilitar_la_reserva_si_el_turno_esta_cerrado', () => {
    history.replaceState({ turno: TURNO_CERRADO }, '');
    configurarModulo('8', '2026-07-15');

    http.expectOne('/api/vecino/bonos').flush([BONO_ACTIVO]);
    fixture.detectChanges();

    const botonConfirmar = root().querySelector<HTMLButtonElement>('[data-testid="btn-confirmar-reserva"]')!;
    expect(botonConfirmar.disabled).toBe(true);
    expect(root().textContent).toContain('Turno cerrado');
  });
});
