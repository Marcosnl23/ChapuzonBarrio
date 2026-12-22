import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { UsuarioResponse } from '../auth/auth.models';
import { AuthService } from '../auth/auth.service';
import { JornadaResponse, sumarDias } from './jornadas.models';
import { PublicJornadasComponent } from './public-jornadas.component';

const JORNADA_ABIERTA: JornadaResponse = {
  id: 11,
  fecha: '2026-07-15',
  horaInicio: '10:00:00',
  horaFin: '20:30:00',
  aforoMaximo: 100,
  plazasOcupadas: 40,
  plazasLibres: 60,
  estado: 'ABIERTO',
precioEntradaCentimos: 300,
};

const JORNADA_COMPLETA: JornadaResponse = {
  id: 12,
  fecha: '2026-07-16',
  horaInicio: '10:00:00',
  horaFin: '20:30:00',
  aforoMaximo: 100,
  plazasOcupadas: 100,
  plazasLibres: 0,
  estado: 'ABIERTO',
precioEntradaCentimos: 300,
};

const USUARIO_VECINO: UsuarioResponse = {
  id: 1,
  email: 'vecino@demo.es',
  nombre: 'Vecino Demo',
  rol: 'VECINO',
};

const USUARIO_TAQUILLERO: UsuarioResponse = {
  id: 2,
  email: 'taquillero@demo.es',
  nombre: 'Taquillero Demo',
  rol: 'TAQUILLERO',
};

describe('PublicJornadasComponent', () => {
  let fixture: ComponentFixture<PublicJornadasComponent>;
  let http: HttpTestingController;
  let router: Router;
  let usuarioSignal: ReturnType<typeof signal<UsuarioResponse | null>>;
  let estaAutenticadoSignal: ReturnType<typeof signal<boolean>>;

  function configurar(queryParams: Record<string, string> = { fecha: '2026-07-15' }): void {
    usuarioSignal = signal<UsuarioResponse | null>(null);
    estaAutenticadoSignal = signal<boolean>(false);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [PublicJornadasComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(queryParams) } },
        },
        {
          provide: AuthService,
          useValue: {
            usuario: usuarioSignal.asReadonly(),
            estaAutenticado: estaAutenticadoSignal.asReadonly(),
          },
        },
      ],
    });

    fixture = TestBed.createComponent(PublicJornadasComponent);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    fixture.detectChanges();
    http.match('/api/precios').forEach((req) =>
      req.flush({
        entradaEntreSemanaCentimos: 300,
        entradaFinSemanaCentimos: 400,
        bonoDiezCentimos: 2500,
        bonoVeinteCentimos: 4500,
      }),
    );
  }

  afterEach(() => {
    http?.verify();
    vi.restoreAllMocks();
  });

  it('deberia_cargar_jornadas_publicas_de_7_dias_sin_authorization_y_renderizar_tarjetas', () => {
    configurar({ fecha: '2026-07-15' });

    expect(fixture.nativeElement.querySelectorAll('ui-skeleton').length).toBe(3);
    expect(fixture.nativeElement.textContent).toContain('Cargando jornadas…');
    expect(fixture.nativeElement.querySelector('[role="status"]')).not.toBeNull();

    const req = http.expectOne('/api/jornadas?fechaDesde=2026-07-15&fechaHasta=2026-07-21');
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush([JORNADA_ABIERTA, JORNADA_COMPLETA]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('ui-skeleton').length).toBe(0);
    expect(fixture.nativeElement.textContent).not.toContain('Cargando jornadas…');
    expect(fixture.nativeElement.querySelectorAll('app-jornada-card').length).toBe(2);
    expect(fixture.nativeElement.querySelectorAll('app-quick-filter-strip button').length).toBe(3);
  });

  it('deberia_mostrar_estado_vacio_y_permitir_avanzar_a_la_proxima_semana', () => {
    configurar({ fecha: '2026-07-15' });

    http.expectOne('/api/jornadas?fechaDesde=2026-07-15&fechaHasta=2026-07-21').flush([]);
    fixture.detectChanges();

    const vacio = fixture.nativeElement.querySelector<HTMLElement>('[data-empty-jornadas]');
    expect(vacio?.textContent).toContain('No hay jornadas publicadas para esta semana');

    const botonSiguiente = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-action-siguiente]')!;
    botonSiguiente.click();
    fixture.detectChanges();

    const nuevaBase = sumarDias('2026-07-15', 7);
    const nuevoFin = sumarDias(nuevaBase, 6);
    const reqSiguiente = http.expectOne(
      `/api/jornadas?fechaDesde=${nuevaBase}&fechaHasta=${nuevoFin}`,
    );
    reqSiguiente.flush([{ ...JORNADA_ABIERTA, id: 21, fecha: nuevaBase }]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('app-jornada-card').length).toBe(1);
  });

  it('deberia_filtrar_solo_con_plazas_y_permitir_limpiar_filtros', () => {
    configurar({ fecha: '2026-07-15' });

    http
      .expectOne('/api/jornadas?fechaDesde=2026-07-15&fechaHasta=2026-07-21')
      .flush([JORNADA_ABIERTA, JORNADA_COMPLETA]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('app-jornada-card').length).toBe(2);

    const filtroConPlazas = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-filtro-plazas]')!;
    filtroConPlazas.click();
    fixture.detectChanges();

    const tarjetas = fixture.nativeElement.querySelectorAll('app-jornada-card');
    expect(tarjetas.length).toBe(1);
    expect(tarjetas[0].textContent).toContain('15 de julio');
    expect(tarjetas[0].textContent).not.toContain('16 de julio');

    filtroConPlazas.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('app-jornada-card').length).toBe(2);
  });

  it('deberia_mostrar_estado_vacio_de_filtro_cuando_todas_las_jornadas_estan_completas', () => {
    configurar({ fecha: '2026-07-15' });

    http
      .expectOne('/api/jornadas?fechaDesde=2026-07-15&fechaHasta=2026-07-21')
      .flush([JORNADA_COMPLETA]);
    fixture.detectChanges();

    fixture.nativeElement.querySelector<HTMLButtonElement>('[data-filtro-plazas]')!.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('app-jornada-card').length).toBe(0);
    expect(fixture.nativeElement.querySelector('[data-empty-filtros]')).not.toBeNull();
  });

  it('deberia_mostrar_alerta_de_error_y_permitir_reintentar_si_falla_el_backend', () => {
    configurar({ fecha: '2026-07-15' });

    http
      .expectOne('/api/jornadas?fechaDesde=2026-07-15&fechaHasta=2026-07-21')
      .flush({ error: 'Servicio temporalmente no disponible' }, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();

    const alerta = fixture.nativeElement.querySelector<HTMLElement>('[role="alert"]');
    expect(alerta?.textContent).toContain('Servicio temporalmente no disponible');

    const botonReintentar = Array.from<HTMLButtonElement>(
      fixture.nativeElement.querySelectorAll('button'),
    ).find((b) => b.textContent?.includes('Reintentar'))!;
    botonReintentar.click();
    fixture.detectChanges();

    http.expectOne('/api/jornadas?fechaDesde=2026-07-15&fechaHasta=2026-07-21').flush([JORNADA_ABIERTA]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('app-jornada-card').length).toBe(1);
  });

  it('deberia_recargar_rango_de_7_dias_al_seleccionar_una_fecha_desde_el_selector_de_fecha', () => {
    configurar({ fecha: '2026-07-15' });
    http
      .expectOne('/api/jornadas?fechaDesde=2026-07-15&fechaHasta=2026-07-21')
      .flush([JORNADA_ABIERTA]);
    fixture.detectChanges();

    const inputFecha = fixture.nativeElement.querySelector<HTMLInputElement>('input[type="date"]')!;
    inputFecha.value = '2026-07-20';
    inputFecha.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const req = http.expectOne('/api/jornadas?fechaDesde=2026-07-20&fechaHasta=2026-07-26');
    req.flush([{ ...JORNADA_ABIERTA, id: 30, fecha: '2026-07-20' }]);
    fixture.detectChanges();

    expect(fixture.componentInstance.fechaBase()).toBe('2026-07-20');
    expect(fixture.nativeElement.querySelectorAll('app-jornada-card').length).toBe(1);
  });

  it('deberia_redirigir_a_login_con_returnUrl_al_pulsar_reservar_sin_sesion', () => {
    configurar({ fecha: '2026-07-15' });
    http
      .expectOne('/api/jornadas?fechaDesde=2026-07-15&fechaHasta=2026-07-21')
      .flush([JORNADA_ABIERTA]);
    fixture.detectChanges();

    const navegar = vi.spyOn(router, 'navigate');
    const botonReservar = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-jornada-cta]')!;
    botonReservar.click();

    expect(navegar).toHaveBeenCalledWith(['/login'], {
      queryParams: { returnUrl: '/vecino/jornadas/11?fecha=2026-07-15' },
    });
  });

  it('deberia_navegar_a_detalle_vecino_con_fecha_y_state_si_es_vecino_autenticado', () => {
    configurar({ fecha: '2026-07-15' });
    usuarioSignal.set(USUARIO_VECINO);
    estaAutenticadoSignal.set(true);
    http
      .expectOne('/api/jornadas?fechaDesde=2026-07-15&fechaHasta=2026-07-21')
      .flush([JORNADA_ABIERTA]);
    fixture.detectChanges();

    const navegar = vi.spyOn(router, 'navigate');
    const botonReservar = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-jornada-cta]')!;
    botonReservar.click();

    expect(navegar).toHaveBeenCalledWith(['/vecino/jornadas', 11], {
      queryParams: { fecha: '2026-07-15' },
      state: { jornada: JORNADA_ABIERTA },
    });
  });

  it('deberia_navegar_a_taquilla_si_es_taquillero_autenticado', () => {
    configurar({ fecha: '2026-07-15' });
    usuarioSignal.set(USUARIO_TAQUILLERO);
    estaAutenticadoSignal.set(true);
    http
      .expectOne('/api/jornadas?fechaDesde=2026-07-15&fechaHasta=2026-07-21')
      .flush([JORNADA_ABIERTA]);
    fixture.detectChanges();

    const navegar = vi.spyOn(router, 'navigate');
    const botonReservar = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-jornada-cta]')!;
    botonReservar.click();

    expect(navegar).toHaveBeenCalledWith(['/taquillero'], {
      queryParams: { tab: 'taquilla', fecha: '2026-07-15' },
    });
  });

  it('deberia_renderizar_el_selector_de_fecha_sin_solapar_el_icono_y_resaltar_fecha_personalizada', () => {
    configurar({ fecha: '2026-07-15' });
    http
      .expectOne('/api/jornadas?fechaDesde=2026-07-15&fechaHasta=2026-07-21')
      .flush([JORNADA_ABIERTA]);
    fixture.detectChanges();

    const strip = fixture.nativeElement.querySelector<HTMLElement>('app-quick-filter-strip')!;
    const fechaWrap = strip.querySelector<HTMLElement>('[data-testid="filtro-fecha-wrap"]');
    expect(fechaWrap).not.toBeNull();

    const iconoSpan = fechaWrap!.querySelector<HTMLElement>('span');
    const lucideIcon = fechaWrap!.querySelector<HTMLElement>('lucide-icon');
    const inputFecha = fechaWrap!.querySelector<HTMLInputElement>('input#quick-filter-date')!;
    const contenedorPrincipal = strip.querySelector<HTMLElement>('section > div')!;

    expect(lucideIcon).not.toBeNull();
    expect(lucideIcon!.classList.contains('absolute')).toBe(false);
    expect(lucideIcon!.classList.contains('left-3.5')).toBe(false);

    expect(iconoSpan).not.toBeNull();
    expect(iconoSpan!.classList.contains('absolute')).toBe(true);
    expect(iconoSpan!.classList.contains('left-3.5')).toBe(true);
    expect(iconoSpan!.classList.contains('z-10')).toBe(true);
    expect(iconoSpan!.classList.contains('pointer-events-none')).toBe(true);

    expect(inputFecha.classList.contains('ui-date-input')).toBe(true);
    expect(inputFecha.classList.contains('relative')).toBe(true);
    expect(inputFecha.classList.contains('pl-10')).toBe(true);
    expect(inputFecha.classList.contains('border-[var(--primary)]')).toBe(true);

    expect(strip.querySelectorAll('button').length).toBe(3);
    expect(contenedorPrincipal.children.length).toBe(2);
  });

  it('deberia_mostrar_resumen_de_hoy_cuando_existe_jornada_actual', () => {
    configurar();
    const hoy = fixture.componentInstance.hoy;
    const req = http.expectOne((r) => r.url === '/api/jornadas');
    req.flush([{ ...JORNADA_ABIERTA, id: 99, fecha: hoy, plazasLibres: 42 }]);
    fixture.detectChanges();

    const resumen = fixture.nativeElement.querySelector<HTMLElement>('[data-testid="resumen-jornada-hoy"]');
    expect(resumen).not.toBeNull();
    expect(resumen?.textContent).toContain('Hoy abierta');
    expect(resumen?.textContent).toContain('42');
    expect(resumen?.textContent).toContain('plazas libres');

    const franja = fixture.nativeElement.querySelector<HTMLElement>('[data-testid="hero-franja-precios"]');
    expect(franja?.textContent).toContain('3,00');
    expect(franja?.textContent).toContain('4,00');
    expect(franja?.textContent).toContain('25,00');
    expect(franja?.textContent).toContain('45,00');

    const navegar = vi.spyOn(router, 'navigate');
    const btnHoy = resumen!.querySelector<HTMLButtonElement>('[data-testid="btn-reservar-hoy"]')!;
    btnHoy.click();

    expect(navegar).toHaveBeenCalledWith(['/login'], {
      queryParams: { returnUrl: `/vecino/jornadas/99?fecha=${hoy}` },
    });
  });

  it('deberia_mantener_ancho_minimo_en_selector_de_fecha_para_no_cortar_el_anio_en_movil', () => {
    configurar({ fecha: '2026-07-15' });
    http.expectOne('/api/jornadas?fechaDesde=2026-07-15&fechaHasta=2026-07-21').flush([JORNADA_ABIERTA]);
    fixture.detectChanges();

    const inputFecha = fixture.nativeElement.querySelector<HTMLInputElement>('#quick-filter-date')!;
    expect(inputFecha.className).toContain('min-w-[11.25rem]');
  });
});
