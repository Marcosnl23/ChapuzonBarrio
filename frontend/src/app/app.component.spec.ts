import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { AppComponent } from './app.component';
import { AuthResponse, UsuarioResponse } from './auth/auth.models';
import { AuthService } from './auth/auth.service';

const USUARIO_VECINO: UsuarioResponse = {
  id: 1,
  email: 'vecino@demo.es',
  nombre: 'Lucía Martín',
  rol: 'VECINO',
};

const USUARIO_TAQUILLERO: UsuarioResponse = {
  id: 2,
  email: 'taquillero@demo.es',
  nombre: 'Carlos Taquilla',
  rol: 'TAQUILLERO',
};

describe('AppComponent y enrutado principal', () => {
  let fixture: ComponentFixture<AppComponent>;
  let router: Router;
  let http: HttpTestingController;
  let auth: AuthService;

  beforeEach(async () => {
    sessionStorage.clear();
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(AppComponent);
    router = TestBed.inject(Router);
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    fixture.detectChanges();
  });

  afterEach(() => {
    http?.match(() => true).forEach((req) => {
      if (req.request.url === '/api/precios') {
        req.flush({
          entradaEntreSemanaCentimos: 300,
          entradaFinSemanaCentimos: 400,
          bonoDiezCentimos: 2500,
          bonoVeinteCentimos: 4500,
        });
      } else {
        req.flush([]);
      }
    });
    http?.verify();
    sessionStorage.clear();
  });

  function iniciarSesion(usuario: UsuarioResponse): void {
    const respuesta: AuthResponse = { token: 'jwt-shell-test', usuario };
    auth.login({ email: usuario.email, password: 'Demo1234!' }).subscribe();
    http.expectOne('/api/auth/login').flush(respuesta);
  }

  it('deberia_ocultar_navbar_y_footer_en_login', async () => {
    await router.navigateByUrl('/login?returnUrl=%2Fvecino%2Fjornadas%2F3');
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(router.url).toContain('/login');
    expect(root.querySelector('app-navbar')).toBeNull();
    expect(root.querySelector('footer')).toBeNull();
    expect(root.querySelector('main')?.classList.contains('min-h-screen')).toBe(true);
  });

  it('deberia_ocultar_navbar_y_footer_en_register', async () => {
    await router.navigateByUrl('/register');
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(router.url).toBe('/register');
    expect(root.querySelector('app-navbar')).toBeNull();
    expect(root.querySelector('footer')).toBeNull();
    expect(root.querySelector('main')?.classList.contains('min-h-screen')).toBe(true);
  });

  it('deberia_mostrar_navbar_y_footer_con_credito_unsplash_en_jornadas', async () => {
    await router.navigateByUrl('/jornadas');
    fixture.detectChanges();

    const peticionJornadas = http.expectOne((req) => req.url === '/api/jornadas');
    peticionJornadas.flush([]);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const footer = root.querySelector('footer');
    const main = root.querySelector('main');

    expect(router.url).toBe('/jornadas');
    expect(root.querySelector('app-navbar')).not.toBeNull();
    expect(main?.classList.contains('max-w-[1200px]')).toBe(true);
    expect(footer?.textContent?.trim()).toBe(
      'ChapuzónBarrio · Servicio municipal del barrio · Fotografías: Unsplash (licencia abierta)',
    );
  });

  it('deberia_redirigir_la_raiz_y_rutas_desconocidas_a_jornadas_sin_sesion', async () => {
    await router.navigateByUrl('/');
    fixture.detectChanges();
    http.match((req) => req.url === '/api/jornadas').forEach((req) => req.flush([]));
    expect(router.url).toBe('/jornadas');

    await router.navigateByUrl('/ruta-inexistente');
    fixture.detectChanges();
    http.match((req) => req.url === '/api/jornadas').forEach((req) => req.flush([]));
    expect(router.url).toBe('/jornadas');
  });

  it('deberia_redirigir_la_raiz_al_panel_del_rol_cuando_hay_sesion_activa', async () => {
    iniciarSesion(USUARIO_VECINO);

    await router.navigateByUrl('/');
    fixture.detectChanges();
    expect(router.url).toBe('/vecino');
    expect(fixture.nativeElement.querySelector('app-navbar')).not.toBeNull();

    iniciarSesion(USUARIO_TAQUILLERO);
    await router.navigateByUrl('/');
    fixture.detectChanges();
    expect(router.url).toBe('/taquillero');
    expect(fixture.nativeElement.querySelector('app-navbar')).not.toBeNull();
  });

  it('deberia_proteger_las_rutas_vecino_detalle_y_taquillero_con_roleGuard', async () => {
    await router.navigateByUrl('/vecino');
    expect(router.url).toBe('/login');

    await router.navigateByUrl('/vecino/jornadas/7?fecha=2026-07-15');
    expect(router.url).toBe('/login');

    await router.navigateByUrl('/taquillero');
    expect(router.url).toBe('/login');

    iniciarSesion(USUARIO_VECINO);
    await router.navigateByUrl('/taquillero');
    expect(router.url).toBe('/login');

    await router.navigateByUrl('/vecino/jornadas/7?fecha=2026-07-15');
    fixture.detectChanges();
    expect(router.url).toBe('/vecino/jornadas/7?fecha=2026-07-15');
    expect(fixture.nativeElement.querySelector('app-navbar')).not.toBeNull();
  });
});
