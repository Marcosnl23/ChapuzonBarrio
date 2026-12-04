import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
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

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    fixture = TestBed.createComponent(LoginComponent);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    fixture.detectChanges();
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
});
