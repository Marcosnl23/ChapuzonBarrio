import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { UsuarioResponse } from '../auth/auth.models';
import { AuthService } from '../auth/auth.service';
import { PublicTurnosComponent } from './public-turnos.component';
import { TurnoResponse, sumarDias } from './turnos.models';

const TURNO_MANANA: TurnoResponse = {
  id: 11,
  fecha: '2026-07-15',
  franja: 'MANANA',
  horaInicio: '10:00:00',
  horaFin: '14:30:00',
  aforoMaximo: 100,
  plazasOcupadas: 40,
  plazasLibres: 60,
  estado: 'ABIERTO',
};

const TURNO_TARDE_COMPLETO: TurnoResponse = {
  id: 12,
  fecha: '2026-07-15',
  franja: 'TARDE',
  horaInicio: '15:30:00',
  horaFin: '20:30:00',
  aforoMaximo: 100,
  plazasOcupadas: 100,
  plazasLibres: 0,
  estado: 'ABIERTO',
};

const USUARIO_VECINO: UsuarioResponse = {
  id: 1,
  email: 'vecino@demo.es',
  nombre: 'Vecino Demo',
  rol: 'VECINO',
};

describe('PublicTurnosComponent', () => {
  let fixture: ComponentFixture<PublicTurnosComponent>;
  let http: HttpTestingController;
  let router: Router;
  let usuarioSignal: ReturnType<typeof signal<UsuarioResponse | null>>;
  let estaAutenticadoSignal: ReturnType<typeof signal<boolean>>;

  function configurar(queryParams: Record<string, string> = { fecha: '2026-07-15' }): void {
    usuarioSignal = signal<UsuarioResponse | null>(null);
    estaAutenticadoSignal = signal<boolean>(false);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [PublicTurnosComponent],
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

    fixture = TestBed.createComponent(PublicTurnosComponent);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    fixture.detectChanges();
  }

  afterEach(() => {
    http?.verify();
    vi.restoreAllMocks();
  });

  it('deberia_cargar_turnos_publicos_por_fecha_sin_authorization_y_renderizar_tarjetas', () => {
    configurar({ fecha: '2026-07-15' });

    expect(fixture.nativeElement.querySelectorAll('ui-skeleton').length).toBe(2);

    const req = http.expectOne('/api/turnos?fecha=2026-07-15');
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush([TURNO_MANANA, TURNO_TARDE_COMPLETO]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('ui-skeleton').length).toBe(0);
    expect(fixture.nativeElement.querySelectorAll('app-turno-card').length).toBe(2);
  });

  it('deberia_mostrar_estado_vacio_y_permitir_avanzar_al_dia_siguiente', () => {
    configurar({ fecha: '2026-07-15' });

    http.expectOne('/api/turnos?fecha=2026-07-15').flush([]);
    fixture.detectChanges();

    const vacio = fixture.nativeElement.querySelector<HTMLElement>('[data-empty-turnos]');
    expect(vacio?.textContent).toContain('No hay turnos publicados para esta fecha');

    const botonSiguiente = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-action-siguiente]')!;
    botonSiguiente.click();
    fixture.detectChanges();

    const fechaSiguiente = sumarDias('2026-07-15', 1);
    const reqSiguiente = http.expectOne(`/api/turnos?fecha=${fechaSiguiente}`);
    reqSiguiente.flush([
      { ...TURNO_MANANA, id: 21, fecha: fechaSiguiente },
    ]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('app-turno-card').length).toBe(1);
  });

  it('deberia_filtrar_por_franja_y_solo_con_plazas', () => {
    configurar({ fecha: '2026-07-15' });

    http.expectOne('/api/turnos?fecha=2026-07-15').flush([TURNO_MANANA, TURNO_TARDE_COMPLETO]);
    fixture.detectChanges();

    const filtroTarde = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-franja="TARDE"]')!;
    filtroTarde.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('app-turno-card').length).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('Turno de tarde');

    const filtroConPlazas = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-filtro-plazas]')!;
    filtroConPlazas.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('app-turno-card').length).toBe(0);
    expect(fixture.nativeElement.querySelector('[data-empty-filtros]')).not.toBeNull();
  });

  it('deberia_mostrar_alerta_de_error_y_permitir_reintentar_si_falla_el_backend', () => {
    configurar({ fecha: '2026-07-15' });

    http
      .expectOne('/api/turnos?fecha=2026-07-15')
      .flush({ error: 'Servicio temporalmente no disponible' }, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();

    const alerta = fixture.nativeElement.querySelector<HTMLElement>('[role="alert"]');
    expect(alerta?.textContent).toContain('Servicio temporalmente no disponible');

    const botonReintentar = Array.from<HTMLButtonElement>(
      fixture.nativeElement.querySelectorAll('button'),
    ).find((b) => b.textContent?.includes('Reintentar'))!;
    botonReintentar.click();
    fixture.detectChanges();

    http.expectOne('/api/turnos?fecha=2026-07-15').flush([TURNO_MANANA]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('app-turno-card').length).toBe(1);
  });

  it('deberia_recargar_turnos_al_seleccionar_una_fecha_desde_el_selector_de_fecha', () => {
    configurar({ fecha: '2026-07-15' });
    http.expectOne('/api/turnos?fecha=2026-07-15').flush([TURNO_MANANA]);
    fixture.detectChanges();

    const inputFecha = fixture.nativeElement.querySelector<HTMLInputElement>('input[type="date"]')!;
    inputFecha.value = '2026-07-20';
    inputFecha.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const req = http.expectOne('/api/turnos?fecha=2026-07-20');
    req.flush([{ ...TURNO_MANANA, id: 30, fecha: '2026-07-20' }]);
    fixture.detectChanges();

    expect(fixture.componentInstance.fecha()).toBe('2026-07-20');
    expect(fixture.nativeElement.querySelectorAll('app-turno-card').length).toBe(1);
  });

  it('deberia_redirigir_a_login_con_returnUrl_al_pulsar_reservar_sin_sesion', () => {
    configurar({ fecha: '2026-07-15' });
    http.expectOne('/api/turnos?fecha=2026-07-15').flush([TURNO_MANANA]);
    fixture.detectChanges();

    const navegar = vi.spyOn(router, 'navigate');
    const botonReservar = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-turno-cta]')!;
    botonReservar.click();

    expect(navegar).toHaveBeenCalledWith(['/login'], {
      queryParams: { returnUrl: '/vecino/turnos/11?fecha=2026-07-15' },
    });
  });

  it('deberia_navegar_a_detalle_vecino_con_fecha_y_state_si_es_vecino_autenticado', () => {
    configurar({ fecha: '2026-07-15' });
    usuarioSignal.set(USUARIO_VECINO);
    estaAutenticadoSignal.set(true);
    http.expectOne('/api/turnos?fecha=2026-07-15').flush([TURNO_MANANA]);
    fixture.detectChanges();

    const navegar = vi.spyOn(router, 'navigate');
    const botonReservar = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-turno-cta]')!;
    botonReservar.click();

    expect(navegar).toHaveBeenCalledWith(['/vecino/turnos', 11], {
      queryParams: { fecha: '2026-07-15' },
      state: { turno: TURNO_MANANA },
    });
  });
});
