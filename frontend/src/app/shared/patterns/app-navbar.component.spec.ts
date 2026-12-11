import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { UsuarioResponse } from '../../auth/auth.models';
import { AuthService } from '../../auth/auth.service';
import { AppNavbarComponent } from './app-navbar.component';

const VECINO: UsuarioResponse = {
  id: 1,
  email: 'vecino@demo.es',
  nombre: 'Lucía Martín',
  rol: 'VECINO',
};

const TAQUILLERO: UsuarioResponse = {
  id: 2,
  email: 'taquillero@demo.es',
  nombre: 'Carlos Taquilla',
  rol: 'TAQUILLERO',
};

describe('AppNavbarComponent', () => {
  let fixture: ComponentFixture<AppNavbarComponent>;
  let router: Router;
  let usuarioSignal: ReturnType<typeof signal<UsuarioResponse | null>>;
  let estaAutenticadoSignal: ReturnType<typeof signal<boolean>>;
  let logoutSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    usuarioSignal = signal<UsuarioResponse | null>(null);
    estaAutenticadoSignal = signal<boolean>(false);
    logoutSpy = vi.fn(() => {
      usuarioSignal.set(null);
      estaAutenticadoSignal.set(false);
    });

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [AppNavbarComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            usuario: usuarioSignal.asReadonly(),
            estaAutenticado: estaAutenticadoSignal.asReadonly(),
            logout: logoutSpy,
          },
        },
      ],
    });

    fixture = TestBed.createComponent(AppNavbarComponent);
    router = TestBed.inject(Router);
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('deberia_mostrar_accesos_publicos_cuando_no_hay_sesion', () => {
    const marca = fixture.nativeElement.querySelector<HTMLAnchorElement>('[data-nav-brand]')!;
    const enlaces = Array.from<HTMLAnchorElement>(fixture.nativeElement.querySelectorAll('a')).map((a) =>
      a.getAttribute('href'),
    );

    expect(marca.getAttribute('href')).toBe('/jornadas');
    expect(enlaces).toContain('/jornadas');
    expect(enlaces).toContain('/login');
    expect(enlaces).toContain('/register');
    expect(fixture.nativeElement.querySelector('[data-logout]')).toBeNull();
  });

  it('deberia_mostrar_accesos_de_vecino_y_chip_con_iniciales_cuando_esta_autenticado', () => {
    usuarioSignal.set(VECINO);
    estaAutenticadoSignal.set(true);
    fixture.detectChanges();

    const marca = fixture.nativeElement.querySelector<HTMLAnchorElement>('[data-nav-brand]')!;
    const hrefs = Array.from<HTMLAnchorElement>(fixture.nativeElement.querySelectorAll('a')).map((a) =>
      a.getAttribute('href'),
    );
    const chip = fixture.nativeElement.querySelector<HTMLElement>('[data-user-chip]')!;

    expect(marca.getAttribute('href')).toBe('/vecino');
    expect(hrefs).toContain('/vecino?tab=jornadas');
    expect(hrefs).toContain('/vecino?tab=reservas');
    expect(hrefs).toContain('/vecino?tab=bonos');
    expect(chip.textContent).toContain('LM');
    expect(chip.textContent).toContain('Lucía Martín');
  });

  it('deberia_mostrar_accesos_de_taquillero_y_badge_taquilla', () => {
    usuarioSignal.set(TAQUILLERO);
    estaAutenticadoSignal.set(true);
    fixture.detectChanges();

    const marca = fixture.nativeElement.querySelector<HTMLAnchorElement>('[data-nav-brand]')!;
    const hrefs = Array.from<HTMLAnchorElement>(fixture.nativeElement.querySelectorAll('a')).map((a) =>
      a.getAttribute('href'),
    );
    const chip = fixture.nativeElement.querySelector<HTMLElement>('[data-user-chip]')!;

    expect(marca.getAttribute('href')).toBe('/taquillero');
    expect(hrefs).toContain('/taquillero?tab=jornadas');
    expect(hrefs).toContain('/taquillero?tab=taquilla');
    expect(hrefs).toContain('/taquillero?tab=qr');
    expect(hrefs).toContain('/taquillero?tab=bonos');
    expect(chip.textContent).toContain('Taquilla');
  });

  it('deberia_cerrar_sesion_y_navegar_a_login_al_pulsar_cerrar_sesion', () => {
    usuarioSignal.set(VECINO);
    estaAutenticadoSignal.set(true);
    fixture.detectChanges();

    const navegar = vi.spyOn(router, 'navigate');
    const botonSalir = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-logout]')!;
    botonSalir.click();

    expect(logoutSpy).toHaveBeenCalledTimes(1);
    expect(navegar).toHaveBeenCalledWith(['/login']);
  });
});
