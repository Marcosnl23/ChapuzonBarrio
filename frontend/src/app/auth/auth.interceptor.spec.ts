import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { authInterceptor } from './auth.interceptor';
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

describe('authInterceptor', () => {
  let cliente: HttpClient;
  let http: HttpTestingController;
  let auth: AuthService;
  let router: Router;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
  });

  afterEach(() => {
    http?.verify();
    sessionStorage.clear();
  });

  function inyectar(): void {
    cliente = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  }

  function iniciarSesion(): void {
    auth.login({ email: 'vecino@demo.es', password: 'Demo1234!' }).subscribe();
    http.expectOne('/api/auth/login').flush(RESPUESTA_AUTH);
  }

  it('deberia_anadir_la_cabecera_bearer_en_las_peticiones_a_la_api_cuando_hay_token', () => {
    inyectar();
    iniciarSesion();

    cliente.get('/api/jornadas').subscribe();

    const peticion = http.expectOne('/api/jornadas');
    expect(peticion.request.headers.get('Authorization')).toBe('Bearer jwt-de-prueba');
    peticion.flush({});
  });

  it('deberia_respetar_la_cabecera_authorization_si_la_peticion_ya_la_incluye', () => {
    inyectar();
    iniciarSesion();

    cliente.get('/api/jornadas', { headers: { Authorization: 'Bearer cabecera-propia' } }).subscribe();

    const peticion = http.expectOne('/api/jornadas');
    expect(peticion.request.headers.get('Authorization')).toBe('Bearer cabecera-propia');
    peticion.flush({});
  });

  it('deberia_limpiar_la_sesion_y_redirigir_al_login_cuando_una_peticion_a_la_api_devuelve_401', () => {
    inyectar();
    iniciarSesion();
    const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    cliente.get('/api/auth/me').subscribe({ error: () => undefined });
    const peticion = http.expectOne('/api/auth/me');
    peticion.flush({ error: 'No autorizado' }, { status: 401, statusText: 'Unauthorized' });

    expect(auth.token()).toBeNull();
    expect(auth.usuario()).toBeNull();
    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(navegar).toHaveBeenCalledWith(['/login']);
  });

  it('deberia_no_limpiar_la_sesion_cuando_el_login_devuelve_401', () => {
    inyectar();
    iniciarSesion();
    const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    cliente.post('/api/auth/login', { email: 'otro@demo.es', password: 'incorrecta' }).subscribe({ error: () => undefined });
    const peticion = http.expectOne('/api/auth/login');
    peticion.flush({ error: 'Credenciales inválidas' }, { status: 401, statusText: 'Unauthorized' });

    expect(auth.token()).toBe('jwt-de-prueba');
    expect(sessionStorage.getItem(TOKEN_KEY)).toBe('jwt-de-prueba');
    expect(navegar).not.toHaveBeenCalled();
  });
});
