import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { UsuarioResponse } from './auth.models';
import { LoginComponent } from './login.component';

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

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let http: HttpTestingController;
  let router: Router;

  function configurar(queryParams: Record<string, string> = {}): void {
    sessionStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(queryParams) } },
        },
      ],
    });
    fixture = TestBed.createComponent(LoginComponent);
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
    fixture.detectChanges();
  }

  beforeEach(() => {
    configurar();
  });

  afterEach(() => {
    http?.verify();
    vi.restoreAllMocks();
    sessionStorage.clear();
  });

  function rellenarFormulario(email: string, password: string): void {
    const campoEmail = fixture.nativeElement.querySelector<HTMLInputElement>('input[type="email"]')!;
    const campoPassword = fixture.nativeElement.querySelector<HTMLInputElement>('input[type="password"]')!;
    campoEmail.value = email;
    campoEmail.dispatchEvent(new Event('input'));
    campoPassword.value = password;
    campoPassword.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function enviarFormulario(): void {
    const formulario = fixture.nativeElement.querySelector<HTMLFormElement>('form')!;
    formulario.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  }

  it('deberia_navegar_a_vecino_tras_login_exitoso_de_un_vecino', async () => {
    const navegar = vi.spyOn(router, 'navigate');
    rellenarFormulario('vecino@demo.es', 'Demo1234!');

    enviarFormulario();

    const peticion = http.expectOne('/api/auth/login');
    expect(peticion.request.body).toEqual({ email: 'vecino@demo.es', password: 'Demo1234!' });
    peticion.flush({ token: 'jwt-vecino', usuario: USUARIO_VECINO });
    await fixture.whenStable();

    expect(navegar).toHaveBeenCalledWith(['/vecino']);
  });

  it('deberia_navegar_a_taquillero_tras_login_exitoso_de_un_taquillero', async () => {
    const navegar = vi.spyOn(router, 'navigate');
    rellenarFormulario('taquillero@demo.es', 'Demo1234!');

    enviarFormulario();

    const peticion = http.expectOne('/api/auth/login');
    expect(peticion.request.body).toEqual({ email: 'taquillero@demo.es', password: 'Demo1234!' });
    peticion.flush({ token: 'jwt-taquillero', usuario: USUARIO_TAQUILLERO });
    await fixture.whenStable();

    expect(navegar).toHaveBeenCalledWith(['/taquillero']);
  });

  it('deberia_mostrar_el_error_401_sin_navegar', async () => {
    const navegar = vi.spyOn(router, 'navigate');
    rellenarFormulario('vecino@demo.es', 'incorrecta');

    enviarFormulario();

    http.expectOne('/api/auth/login').flush(
      { error: 'El email o la contraseña no son correctos' },
      { status: 401, statusText: 'Unauthorized' },
    );
    await fixture.whenStable();
    fixture.detectChanges();

    const alerta = fixture.nativeElement.querySelector<HTMLElement>('[role="alert"]');
    expect(alerta?.textContent).toContain('El email o la contraseña no son correctos');
    expect(navegar).not.toHaveBeenCalled();
  });

  it('deberia_rellenar_las_credenciales_demo_de_vecino_y_taquillero_sin_auto_login', () => {
    const botonVecino = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-demo="vecino"]')!;
    const botonTaquillero = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-demo="taquillero"]')!;

    botonVecino.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.formulario.getRawValue()).toEqual({
      email: 'vecino@demo.es',
      password: 'Demo1234!',
    });

    botonTaquillero.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.formulario.getRawValue()).toEqual({
      email: 'taquillero@demo.es',
      password: 'Demo1234!',
    });

    http.expectNone('/api/auth/login');
  });

  it('deberia_respetar_returnUrl_compatible_con_el_rol_tras_login_exitoso', async () => {
    configurar({ returnUrl: '/vecino/jornadas/7?fecha=2026-07-15' });
    const navegarPorUrl = vi.spyOn(router, 'navigateByUrl');
    rellenarFormulario('vecino@demo.es', 'Demo1234!');

    enviarFormulario();

    http.expectOne('/api/auth/login').flush({ token: 'jwt-vecino', usuario: USUARIO_VECINO });
    await fixture.whenStable();

    expect(navegarPorUrl).toHaveBeenCalledWith('/vecino/jornadas/7?fecha=2026-07-15');
  });

  it('deberia_ignorar_returnUrl_incompatible_con_el_rol_y_redirigir_a_su_panel', async () => {
    configurar({ returnUrl: '/vecino/jornadas/7?fecha=2026-07-15' });
    const navegar = vi.spyOn(router, 'navigate');
    const navegarPorUrl = vi.spyOn(router, 'navigateByUrl');
    rellenarFormulario('taquillero@demo.es', 'Demo1234!');

    enviarFormulario();

    http.expectOne('/api/auth/login').flush({ token: 'jwt-taquillero', usuario: USUARIO_TAQUILLERO });
    await fixture.whenStable();

    expect(navegarPorUrl).not.toHaveBeenCalledWith('/vecino/jornadas/7?fecha=2026-07-15');
    expect(navegar).toHaveBeenCalledWith(['/taquillero']);
  });

  it('deberia_renderizar_split_cobalto_con_tarifas_reales_sin_oauth_ni_checkbox_legal', () => {
    const aside = fixture.nativeElement.querySelector<HTMLElement>('aside')!;
    const seccion = fixture.nativeElement.querySelector<HTMLElement>('section[aria-labelledby="login-titulo"]')!;
    const tarifas = fixture.nativeElement.querySelector<HTMLElement>('[data-testid="login-tarifas-resumen"]')!;
    const enlaceJornadas = fixture.nativeElement.querySelector<HTMLAnchorElement>('a[href="/jornadas"]');

    expect(aside.classList.contains('bg-[var(--cobalt)]')).toBe(true);
    expect(seccion.classList.contains('bg-[var(--surface)]')).toBe(true);
    expect(tarifas.textContent).toContain('3,00');
    expect(tarifas.textContent).toContain('4,00');
    expect(fixture.nativeElement.querySelector('input[type="checkbox"]')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toMatch(/google/i);
    expect(enlaceJornadas).not.toBeNull();
  });
});
