import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { BonoResponse } from '../bonos/bonos.models';
import { JornadaResponse, formatearFechaIso, sumarDias } from '../jornadas/jornadas.models';
import { ReservaResponse } from '../reservas/reservas.models';
import { VecinoHomeComponent } from './vecino-home.component';

const HOY = formatearFechaIso(new Date());
const FIN_SEMANA_ACTUAL = sumarDias(HOY, 6);
const SEMANA_SIGUIENTE = sumarDias(HOY, 7);
const FIN_SEMANA_SIGUIENTE = sumarDias(SEMANA_SIGUIENTE, 6);

const JORNADA_HOY: JornadaResponse = {
  id: 10,
  fecha: HOY,
  horaInicio: '10:00',
  horaFin: '20:30',
  aforoMaximo: 100,
  plazasOcupadas: 58,
  plazasLibres: 42,
  estado: 'ABIERTO',
precioEntradaCentimos: 300,
};

const JORNADA_ULTIMAS_PLAZAS: JornadaResponse = {
  id: 11,
  fecha: sumarDias(HOY, 1),
  horaInicio: '10:00',
  horaFin: '20:30',
  aforoMaximo: 100,
  plazasOcupadas: 88,
  plazasLibres: 12,
  estado: 'ABIERTO',
precioEntradaCentimos: 300,
};

const JORNADA_COMPLETA: JornadaResponse = {
  id: 12,
  fecha: sumarDias(HOY, 2),
  horaInicio: '10:00',
  horaFin: '20:30',
  aforoMaximo: 100,
  plazasOcupadas: 100,
  plazasLibres: 0,
  estado: 'ABIERTO',
precioEntradaCentimos: 300,
};

const RESERVAS_DEMO: ReservaResponse[] = [
  {
    id: 1,
    jornadaId: 10,
    usuarioId: 2,
    bonoId: 5,
    origen: 'VECINO',
    modalidadPago: 'BONO',
    plazas: 2,
    estado: 'ACTIVA',
    importeCentimos: 0,
    tokenQr: 'djE6MToxMDoyMDI2LTA3LTE1OjI=.firma',
    creadoEn: '2026-07-14T10:00:00Z',
  },
  {
    id: 2,
    jornadaId: 9,
    usuarioId: 2,
    bonoId: null,
    origen: 'VECINO',
    modalidadPago: 'PAGADO_TAQUILLA',
    plazas: 1,
    estado: 'VALIDADA',
    importeCentimos: 0,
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
    precioCentimos: 2000,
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

  it('deberia_cargar_jornadas_de_7_dias_mostrar_badges_y_reutilizar_componentes_shared_sin_logout_duplicado', () => {
    montar();

    http.expectOne('/api/vecino/reservas').flush(RESERVAS_DEMO);
    http.expectOne('/api/vecino/bonos').flush(BONOS_DEMO);
    http
      .expectOne(`/api/jornadas?fechaDesde=${HOY}&fechaHasta=${FIN_SEMANA_ACTUAL}`)
      .flush([JORNADA_HOY, JORNADA_ULTIMAS_PLAZAS]);
    fixture.detectChanges();

    expect(root().querySelector('app-quick-filter-strip')).not.toBeNull();
    expect(root().querySelectorAll('app-jornada-card').length).toBe(2);
    expect(root().querySelector('[data-testid="btn-cerrar-sesion"]')).toBeNull();

    const tarjetas = root().querySelectorAll('[data-testid="tarjeta-jornada-vecino"]');
    expect(tarjetas[0].textContent).toContain('Abierto');
    expect(tarjetas[1].textContent).toContain('Últimas plazas');

    const tabs = root().querySelectorAll<HTMLButtonElement>('[role="tab"]');
    expect(tabs[1].textContent).toContain('Mis entradas');
    expect(tabs[1].textContent).toContain('1');
    expect(tabs[2].textContent).toContain('Mis bonos');
    expect(tabs[2].textContent).toContain('8');
  });

  it('deberia_filtrar_con_plazas_y_navegar_al_detalle_con_fecha_y_estado', () => {
    montar();

    http.expectOne('/api/vecino/reservas').flush([]);
    http.expectOne('/api/vecino/bonos').flush([]);
    http
      .expectOne(`/api/jornadas?fechaDesde=${HOY}&fechaHasta=${FIN_SEMANA_ACTUAL}`)
      .flush([JORNADA_COMPLETA, JORNADA_ULTIMAS_PLAZAS]);
    fixture.detectChanges();

    root().querySelector<HTMLButtonElement>('[data-filtro-plazas]')!.click();
    fixture.detectChanges();

    const tarjetas = root().querySelectorAll('[data-testid="tarjeta-jornada-vecino"]');
    expect(tarjetas.length).toBe(1);
    expect(tarjetas[0].textContent).toContain('Últimas plazas');

    const navegar = vi.spyOn(router, 'navigate');
    root().querySelector<HTMLButtonElement>('[data-jornada-cta]')!.click();

    expect(navegar).toHaveBeenCalledWith(['/vecino/jornadas', 11], {
      queryParams: { fecha: JORNADA_ULTIMAS_PLAZAS.fecha },
      state: { jornada: JORNADA_ULTIMAS_PLAZAS },
    });
  });

  it('deberia_cambiar_de_semana_y_mostrar_estado_vacio_si_no_hay_jornadas_publicadas', () => {
    montar();

    http.expectOne('/api/vecino/reservas').flush([]);
    http.expectOne('/api/vecino/bonos').flush([]);
    http
      .expectOne(`/api/jornadas?fechaDesde=${HOY}&fechaHasta=${FIN_SEMANA_ACTUAL}`)
      .flush([JORNADA_HOY]);
    fixture.detectChanges();

    const chipProxima = root().querySelector<HTMLButtonElement>('[data-testid="filtro-semana-siguiente"]')!;
    chipProxima.click();
    fixture.detectChanges();

    http
      .expectOne(`/api/jornadas?fechaDesde=${SEMANA_SIGUIENTE}&fechaHasta=${FIN_SEMANA_SIGUIENTE}`)
      .flush([]);
    fixture.detectChanges();

    const vacio = root().querySelector<HTMLElement>('[data-testid="jornadas-estado-vacio"]')!;
    expect(vacio.textContent).toContain('No hay jornadas publicadas para esta semana');
  });

  it('deberia_sincronizar_la_pestana_activa_con_query_param_tab_y_montar_subcomponentes', () => {
    montar('bonos');

    http.expectOne('/api/vecino/reservas').flush(RESERVAS_DEMO);
    http.expectOne('/api/vecino/bonos').flush(BONOS_DEMO);
    http.expectOne('/api/precios').flush({
      entradaEntreSemanaCentimos: 300,
      entradaFinSemanaCentimos: 450,
      bonoDiezCentimos: 2000,
      bonoVeinteCentimos: 3500,
    });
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

  it('deberia_destacar_el_banner_tu_pase_de_hoy_cuando_hay_reserva_activa_hoy', () => {
    montar();
    const reservaHoy: ReservaResponse = {
      ...RESERVAS_DEMO[0],
      fecha: HOY,
      horaInicio: '10:00:00',
      horaFin: '20:30:00',
    };

    http.expectOne('/api/vecino/reservas').flush([reservaHoy]);
    http.expectOne('/api/vecino/bonos').flush(BONOS_DEMO);
    http.expectOne(`/api/jornadas?fechaDesde=${HOY}&fechaHasta=${FIN_SEMANA_ACTUAL}`).flush([JORNADA_HOY]);
    fixture.detectChanges();

    expect(root().querySelector('[data-testid="pase-de-hoy-badge"]')?.textContent)
      .toContain('Tu pase de hoy');
    const boton = root().querySelector<HTMLButtonElement>('[data-testid="btn-acceso-rapido-qr"]')!;
    boton.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.reservaQrRapido()?.id).toBe(reservaHoy.id);
  });
});
