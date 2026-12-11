import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CanActivateFn, UrlTree, provideRouter } from '@angular/router';
import { Observable, firstValueFrom } from 'rxjs';
import { authGuard, inicioRedirectGuard, roleGuard } from './auth.guards';
import { AuthResponse, UsuarioResponse } from './auth.models';
import { AuthService, TOKEN_STORAGE_KEY } from './auth.service';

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

describe('guards de autenticación', () => {
  let http: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });

  afterEach(() => {
    http?.verify();
    sessionStorage.clear();
  });

  function inyectar(): void {
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  }

  function iniciarSesion(usuario: UsuarioResponse): void {
    const respuesta: AuthResponse = { token: 'jwt-de-prueba', usuario };
    auth.login({ email: usuario.email, password: 'Demo1234!' }).subscribe();
    http.expectOne('/api/auth/login').flush(respuesta);
  }

  function ejecutarGuard(guard: CanActivateFn): boolean | UrlTree {
    return TestBed.runInInjectionContext(() => guard({} as never, {} as never)) as boolean | UrlTree;
  }

  function urlDe(resultado: boolean | UrlTree): string {
    return resultado instanceof UrlTree ? resultado.toString() : String(resultado);
  }

  it('deberia_bloquear_el_acceso_no_autenticado_en_authGuard', () => {
    inyectar();

    const resultado = ejecutarGuard(authGuard);

    expect(resultado instanceof UrlTree).toBe(true);
    expect(urlDe(resultado)).toBe('/login');
  });

  it('deberia_permitir_el_acceso_autenticado_en_authGuard', () => {
    inyectar();
    iniciarSesion(USUARIO_VECINO);

    expect(ejecutarGuard(authGuard)).toBe(true);
  });

  it('deberia_bloquear_el_acceso_no_autenticado_en_roleGuard', () => {
    inyectar();

    const resultado = ejecutarGuard(roleGuard('VECINO'));

    expect(resultado instanceof UrlTree).toBe(true);
    expect(urlDe(resultado)).toBe('/login');
  });

  it('deberia_bloquear_el_acceso_cuando_el_rol_no_coincide', () => {
    inyectar();
    iniciarSesion(USUARIO_VECINO);

    const resultado = ejecutarGuard(roleGuard('TAQUILLERO'));

    expect(resultado instanceof UrlTree).toBe(true);
    expect(urlDe(resultado)).toBe('/login');
  });

  it('deberia_permitir_el_acceso_cuando_el_rol_coincide', () => {
    inyectar();
    iniciarSesion(USUARIO_TAQUILLERO);

    expect(ejecutarGuard(roleGuard('TAQUILLERO'))).toBe(true);
  });

  it('deberia_hidratar_el_perfil_cuando_hay_token_sin_usuario_y_permitir_el_acceso', async () => {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, 'token-persistido');
    inyectar();

    const resultado = ejecutarGuard(roleGuard('VECINO')) as unknown as Observable<boolean | UrlTree>;
    const pendiente = firstValueFrom(resultado);
    const peticion = http.expectOne('/api/auth/me');
    expect(peticion.request.method).toBe('GET');
    peticion.flush(USUARIO_VECINO);

    await expect(pendiente).resolves.toBe(true);
    expect(auth.usuario()).toEqual(USUARIO_VECINO);
  });

  it('deberia_hacer_logout_y_redirigir_a_login_cuando_falla_la_hidratacion_del_perfil', async () => {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, 'token-expirado');
    inyectar();

    const resultado = ejecutarGuard(roleGuard('VECINO')) as unknown as Observable<boolean | UrlTree>;
    const pendiente = firstValueFrom(resultado);
    http.expectOne('/api/auth/me').flush(
      { error: 'No autorizado' },
      { status: 401, statusText: 'Unauthorized' },
    );

    const valor = await pendiente;
    expect(valor instanceof UrlTree).toBe(true);
    expect(urlDe(valor)).toBe('/login');
    expect(sessionStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    expect(auth.token()).toBeNull();
  });

  it('deberia_redirigir_a_jornadas_desde_inicioRedirectGuard_sin_sesion', () => {
    inyectar();

    const resultado = ejecutarGuard(inicioRedirectGuard);

    expect(resultado instanceof UrlTree).toBe(true);
    expect(urlDe(resultado)).toBe('/jornadas');
  });

  it('deberia_redirigir_al_panel_del_rol_desde_inicioRedirectGuard_con_sesion', () => {
    inyectar();
    iniciarSesion(USUARIO_VECINO);
    expect(urlDe(ejecutarGuard(inicioRedirectGuard))).toBe('/vecino');

    iniciarSesion(USUARIO_TAQUILLERO);
    expect(urlDe(ejecutarGuard(inicioRedirectGuard))).toBe('/taquillero');
  });

  it('deberia_hidratar_perfil_y_redirigir_desde_inicioRedirectGuard_con_token_persistido', async () => {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, 'token-persistido');
    inyectar();

    const resultado = ejecutarGuard(inicioRedirectGuard) as unknown as Observable<boolean | UrlTree>;
    const pendiente = firstValueFrom(resultado);
    http.expectOne('/api/auth/me').flush(USUARIO_TAQUILLERO);

    const valor = await pendiente;
    expect(valor instanceof UrlTree).toBe(true);
    expect(urlDe(valor)).toBe('/taquillero');
  });

  it('deberia_limpiar_sesion_y_redirigir_a_jornadas_si_falla_hidratacion_en_inicioRedirectGuard', async () => {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, 'token-caducado');
    inyectar();

    const resultado = ejecutarGuard(inicioRedirectGuard) as unknown as Observable<boolean | UrlTree>;
    const pendiente = firstValueFrom(resultado);
    http.expectOne('/api/auth/me').flush(
      { error: 'No autorizado' },
      { status: 401, statusText: 'Unauthorized' },
    );

    const valor = await pendiente;
    expect(valor instanceof UrlTree).toBe(true);
    expect(urlDe(valor)).toBe('/jornadas');
    expect(sessionStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    expect(auth.token()).toBeNull();
  });
});
