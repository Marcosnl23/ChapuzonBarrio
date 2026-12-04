import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CanActivateFn, UrlTree, provideRouter } from '@angular/router';
import { authGuard, roleGuard } from './auth.guards';
import { AuthResponse, UsuarioResponse } from './auth.models';
import { AuthService } from './auth.service';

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
});
