import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { BonoResponse } from '../bonos/bonos.models';
import { ReservaResponse } from '../reservas/reservas.models';
import { TurnoResponse, formatearFechaIso, sumarDias } from '../turnos/turnos.models';
import { VecinoHomeComponent } from './vecino-home.component';

const HOY = formatearFechaIso(new Date());
const MANANA = sumarDias(HOY, 1);

const TURNO_MANANA: TurnoResponse = {
  id: 10,
  fecha: HOY,
  franja: 'MANANA',
  horaInicio: '10:00',
  horaFin: '14:30',
  aforoMaximo: 100,
  plazasOcupadas: 58,
  plazasLibres: 42,
  estado: 'ABIERTO',
};

const TURNO_TARDE: TurnoResponse = {
  id: 11,
  fecha: HOY,
  franja: 'TARDE',
  horaInicio: '15:30',
  horaFin: '20:30',
  aforoMaximo: 100,
  plazasOcupadas: 88,
  plazasLibres: 12,
  estado: 'ABIERTO',
};

const RESERVAS_DEMO: ReservaResponse[] = [
  {
    id: 1,
    turnoId: 10,
    usuarioId: 2,
    bonoId: 5,
    origen: 'VECINO',
    modalidadPago: 'BONO',
    plazas: 2,
    estado: 'ACTIVA',
    tokenQr: 'djE6MToxMDoyMDI2LTA3LTE1OjI=.firma',
    creadoEn: '2026-07-14T10:00:00Z',
  },
  {
    id: 2,
    turnoId: 9,
    usuarioId: 2,
    bonoId: null,
    origen: 'VECINO',
    modalidadPago: 'PAGADO_TAQUILLA',
    plazas: 1,
    estado: 'VALIDADA',
    tokenQr: 'djE6Mjo5OjIwMjYtMDctMTQ6MQ==.firma',
    creadoEn: '2026-07-13T10:00:00Z',
  },
];

const BONOS_DEMO: BonoResponse[] = [
  {
    id: 5,
    usuarioId: 2,
    tipo: 'DIEZ_BANOS',
    usosTotales: 10,
    usosRestantes: 8,
    fechaCompra: '2026-06-01',
    fechaCaducidad: '2026-08-30',
    estado: 'ACTIVO',
  },
];

describe('VecinoHomeComponent', () => {
  let fixture: ComponentFixture<VecinoHomeComponent>;
  let http: HttpTestingController;
  let router: Router;
  let queryParamMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  function montar(tabInicial?: string): void {
    queryParamMap$ = new BehaviorSubject(convertToParamMap(tabInicial ? { tab: tabInicial } : {}));

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [VecinoHomeComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: queryParamMap$.value,
            },
            queryParamMap: queryParamMap$.asObservable(),
          },
        },
      ],
    });

    fixture = TestBed.createComponent(VecinoHomeComponent);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    fixture.detectChanges();
  }

  afterEach(() => {
    http?.verify();
    vi.restoreAllMocks();
  });

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  it('deberia_cargar_turnos_de_hoy_mostrar_badges_y_reutilizar_componentes_shared_sin_logout_duplicado', () => {
    montar();

    http.expectOne('/api/vecino/reservas').flush(RESERVAS_DEMO);
    http.expectOne('/api/vecino/bonos').flush(BONOS_DEMO);
    http.expectOne(`/api/turnos?fecha=${HOY}`).flush([TURNO_MANANA, TURNO_TARDE]);
    fixture.detectChanges();

    expect(root().querySelector('app-quick-filter-strip')).not.toBeNull();
    expect(root().querySelectorAll('app-turno-card').length).toBe(2);
    expect(root().querySelector('[data-testid="btn-cerrar-sesion"]')).toBeNull();

    const tarjetas = root().querySelectorAll('[data-testid="tarjeta-turno-vecino"]');
    expect(tarjetas[0].textContent).toContain('Turno de mañana');
    expect(tarjetas[0].textContent).toContain('Abierto');
    expect(tarjetas[1].textContent).toContain('Turno de tarde');
    expect(tarjetas[1].textContent).toContain('Últimas plazas');

    const tabs = root().querySelectorAll<HTMLButtonElement>('[role="tab"]');
    expect(tabs[1].textContent).toContain('Mis reservas');
    expect(tabs[1].textContent).toContain('1');
    expect(tabs[2].textContent).toContain('Mis bonos');
    expect(tabs[2].textContent).toContain('8');
  });

  it('deberia_filtrar_por_franja_y_navegar_al_detalle_con_fecha_y_estado', () => {
    montar();

    http.expectOne('/api/vecino/reservas').flush([]);
    http.expectOne('/api/vecino/bonos').flush([]);
    http.expectOne(`/api/turnos?fecha=${HOY}`).flush([TURNO_MANANA, TURNO_TARDE]);
    fixture.detectChanges();

    root().querySelector<HTMLButtonElement>('[data-franja="TARDE"]')!.click();
    fixture.detectChanges();

    const tarjetas = root().querySelectorAll('[data-testid="tarjeta-turno-vecino"]');
    expect(tarjetas.length).toBe(1);
    expect(tarjetas[0].textContent).toContain('Turno de tarde');

    const navegar = vi.spyOn(router, 'navigate');
    root().querySelector<HTMLButtonElement>('[data-turno-cta]')!.click();

    expect(navegar).toHaveBeenCalledWith(['/vecino/turnos', 11], {
      queryParams: { fecha: HOY },
      state: { turno: TURNO_TARDE },
    });
  });

  it('deberia_cambiar_de_dia_y_mostrar_estado_vacio_si_no_hay_turnos_publicados', () => {
    montar();

    http.expectOne('/api/vecino/reservas').flush([]);
    http.expectOne('/api/vecino/bonos').flush([]);
    http.expectOne(`/api/turnos?fecha=${HOY}`).flush([TURNO_MANANA]);
    fixture.detectChanges();

    const chipManana = root().querySelector<HTMLButtonElement>(`[data-fecha="${MANANA}"]`)!;
    chipManana.click();
    fixture.detectChanges();

    http.expectOne(`/api/turnos?fecha=${MANANA}`).flush([]);
    fixture.detectChanges();

    const vacio = root().querySelector<HTMLElement>('[data-testid="turnos-estado-vacio"]')!;
    expect(vacio.textContent).toContain('No hay turnos publicados para esta fecha');
  });

  it('deberia_sincronizar_la_pestana_activa_con_query_param_tab_y_montar_subcomponentes', () => {
    montar('bonos');

    http.expectOne('/api/vecino/reservas').flush(RESERVAS_DEMO);
    http.expectOne('/api/vecino/bonos').flush(BONOS_DEMO);
    fixture.detectChanges();

    expect(root().querySelector('app-vecino-bonos-tab')).not.toBeNull();

    const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const tabReservas = root().querySelector<HTMLButtonElement>('[data-tab-id="reservas"]')!;
    tabReservas.click();
    fixture.detectChanges();

    http.expectOne('/api/vecino/reservas').flush(RESERVAS_DEMO);
    fixture.detectChanges();

    expect(navegar).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { tab: 'reservas' } }));
    expect(root().querySelector('app-vecino-reservas-tab')).not.toBeNull();
  });
});
