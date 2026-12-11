import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RegisterComponent } from './register.component';

describe('RegisterComponent', () => {
  let fixture: ComponentFixture<RegisterComponent>;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [RegisterComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    fixture = TestBed.createComponent(RegisterComponent);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    fixture.detectChanges();
  });

  afterEach(() => {
    http?.verify();
    vi.restoreAllMocks();
    sessionStorage.clear();
  });

  function rellenarFormulario(nombre: string, email: string, password: string): void {
    const campoNombre = fixture.nativeElement.querySelector<HTMLInputElement>(
      'input[type="text"], input:not([type="email"]):not([type="password"])',
    )!;
    const campoEmail = fixture.nativeElement.querySelector<HTMLInputElement>('input[type="email"]')!;
    const campoPassword = fixture.nativeElement.querySelector<HTMLInputElement>('input[type="password"]')!;
    campoNombre.value = nombre;
    campoNombre.dispatchEvent(new Event('input'));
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

  it('deberia_enviar_el_registro_sin_rol_y_navegar_a_vecino_tras_un_201', async () => {
    const navegar = vi.spyOn(router, 'navigate');
    rellenarFormulario('Nuevo Vecino', 'nuevo@demo.es', 'Demo1234!');

    enviarFormulario();

    const peticion = http.expectOne('/api/auth/register');
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({
      nombre: 'Nuevo Vecino',
      email: 'nuevo@demo.es',
      password: 'Demo1234!',
    });
    expect('rol' in peticion.request.body).toBe(false);
    peticion.flush({
      token: 'jwt-nuevo',
      usuario: { id: 10, email: 'nuevo@demo.es', nombre: 'Nuevo Vecino', rol: 'VECINO' },
    });
    await fixture.whenStable();

    expect(navegar).toHaveBeenCalledWith(['/vecino']);
  });

  it('deberia_mostrar_el_error_409_sin_navegar', async () => {
    const navegar = vi.spyOn(router, 'navigate');
    rellenarFormulario('Vecino Demo', 'vecino@demo.es', 'Demo1234!');

    enviarFormulario();

    http.expectOne('/api/auth/register').flush(
      { error: 'El email ya está registrado' },
      { status: 409, statusText: 'Conflict' },
    );
    await fixture.whenStable();
    fixture.detectChanges();

    const alerta = fixture.nativeElement.querySelector<HTMLElement>('[role="alert"]');
    expect(alerta?.textContent).toContain('El email ya está registrado');
    expect(navegar).not.toHaveBeenCalled();
  });

  it('deberia_renderizar_split_card_con_pista_de_contrasena_sin_oauth_ni_checkbox_legal', () => {
    const tarjeta = fixture.nativeElement.querySelector<HTMLElement>('section[aria-labelledby="register-titulo"]')!;
    const fotoPanel = tarjeta.querySelector<HTMLElement>('.img-outline')!;

    expect(tarjeta.classList.contains('rounded-[28px]')).toBe(true);
    expect(tarjeta.classList.contains('p-3')).toBe(true);
    expect(fotoPanel.classList.contains('rounded-[16px]')).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Mínimo 8 caracteres');
    expect(fixture.nativeElement.querySelector('input[type="checkbox"]')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toMatch(/google/i);
    expect(fixture.nativeElement.querySelector('a[href="/jornadas"]')).not.toBeNull();
  });
});
