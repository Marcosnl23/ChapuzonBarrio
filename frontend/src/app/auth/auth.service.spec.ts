import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthResponse, UsuarioResponse } from './auth.models';
import { AuthService } from './auth.service';

const TOKEN_KEY = 'chapuzonbarrio.token';

const USUARIO_VECINO: UsuarioResponse = {
  id: 1,
  email: 'vecino@demo.es',
  nombre: 'Vecino Demo',
  rol: 'VECINO',
};

const RESPUESTA_AUTH: AuthResponse = {
  token: 'jwt-de-prueba',
  usuario: USUARIO_VECINO,
};

describe('AuthService', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
  });

  afterEach(() => {
    http?.verify();
    sessionStorage.clear();
  });

  function inyectarServicio(): AuthService {
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(AuthService);
  }

  it('deberia_guardar_el_token_en_sessionStorage_y_actualizar_las_senales_al_hacer_login', () => {
    const service = inyectarServicio();

    service.login({ email: 'vecino@demo.es', password: 'Demo1234!' }).subscribe();

    const peticion = http.expectOne('/api/auth/login');
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ email: 'vecino@demo.es', password: 'Demo1234!' });
    peticion.flush(RESPUESTA_AUTH);

    expect(sessionStorage.getItem(TOKEN_KEY)).toBe('jwt-de-prueba');
    expect(service.token()).toBe('jwt-de-prueba');
    expect(service.usuario()).toEqual(USUARIO_VECINO);
    expect(service.estaAutenticado()).toBe(true);
  });

  it('deberia_guardar_el_token_y_el_rol_vecino_al_registrarse', () => {
    const service = inyectarServicio();

    service.register({ nombre: 'Nuevo Vecino', email: 'nuevo@demo.es', password: 'Demo1234!' }).subscribe();

    const peticion = http.expectOne('/api/auth/register');
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({
      nombre: 'Nuevo Vecino',
      email: 'nuevo@demo.es',
      password: 'Demo1234!',
    });
    peticion.flush(RESPUESTA_AUTH);

    expect(sessionStorage.getItem(TOKEN_KEY)).toBe('jwt-de-prueba');
    expect(service.token()).toBe('jwt-de-prueba');
    expect(service.usuario()?.rol).toBe('VECINO');
    expect(service.estaAutenticado()).toBe(true);
  });

  it('deberia_cargar_el_perfil_desde_el_endpoint_me_y_actualizar_el_usuario', () => {
    const service = inyectarServicio();

    service.cargarPerfil().subscribe();

    const peticion = http.expectOne('/api/auth/me');
    expect(peticion.request.method).toBe('GET');
    peticion.flush(USUARIO_VECINO);

    expect(service.usuario()).toEqual(USUARIO_VECINO);
  });

  it('deberia_limpiar_sessionStorage_y_las_senales_al_cerrar_sesion', () => {
    const service = inyectarServicio();
    localStorage.setItem('chapuzonbarrio.pases_activos.1', '[{"id":1}]');
    localStorage.setItem('chapuzonbarrio.pases_activos.2', '[{"id":2}]');
    service.login({ email: 'vecino@demo.es', password: 'Demo1234!' }).subscribe();
    http.expectOne('/api/auth/login').flush(RESPUESTA_AUTH);
    expect(service.estaAutenticado()).toBe(true);

    service.logout();

    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(service.token()).toBeNull();
    expect(service.usuario()).toBeNull();
    expect(service.estaAutenticado()).toBe(false);
    expect(localStorage.getItem('chapuzonbarrio.pases_activos.1')).toBeNull();
    expect(localStorage.getItem('chapuzonbarrio.pases_activos.2')).toBeNull();
  });

  it('deberia_restaurar_el_token_desde_sessionStorage_al_inicializar', () => {
    sessionStorage.setItem(TOKEN_KEY, 'token-persistido');

    const service = inyectarServicio();

    expect(service.token()).toBe('token-persistido');
    expect(service.estaAutenticado()).toBe(true);
  });
});
