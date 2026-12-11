import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { UsuarioAuth } from '../../auth/auth.models';
import { AuthService } from '../../auth/auth.service';
import { AppBottomNavComponent } from './app-bottom-nav.component';

function crearAuthStub(usuarioInicial: UsuarioAuth | null) {
  const usuario = signal<UsuarioAuth | null>(usuarioInicial);
  return { usuario };
}

describe('AppBottomNavComponent', () => {
  it('deberia_mostrar_tres_accesos_con_texto_para_vecino', () => {
    TestBed.configureTestingModule({
      imports: [AppBottomNavComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: crearAuthStub({
            id: 1,
            nombre: 'María',
            email: 'maria@ejemplo.es',
            rol: 'VECINO',
          }),
        },
      ],
    });

    const fixture = TestBed.createComponent(AppBottomNavComponent);
    fixture.detectChanges();

    const nav = fixture.nativeElement.querySelector('[data-testid="bottom-nav-vecino"]');
    expect(nav).not.toBeNull();
    expect(nav.textContent).toContain('Reservar');
    expect(nav.textContent).toContain('Mis entradas');
    expect(nav.textContent).toContain('Bonos');
  });

  it('deberia_mostrar_cuatro_accesos_con_texto_para_taquillero', () => {
    TestBed.configureTestingModule({
      imports: [AppBottomNavComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: crearAuthStub({
            id: 2,
            nombre: 'Carlos',
            email: 'carlos@ejemplo.es',
            rol: 'TAQUILLERO',
          }),
        },
      ],
    });

    const fixture = TestBed.createComponent(AppBottomNavComponent);
    fixture.detectChanges();

    const nav = fixture.nativeElement.querySelector('[data-testid="bottom-nav-taquillero"]');
    expect(nav).not.toBeNull();
    expect(nav.textContent).toContain('Jornadas');
    expect(nav.textContent).toContain('Taquilla');
    expect(nav.textContent).toContain('Validar QR');
    expect(nav.textContent).toContain('Bonos');
  });

  it('deberia_no_renderizar_nada_sin_sesion', () => {
    TestBed.configureTestingModule({
      imports: [AppBottomNavComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: crearAuthStub(null) },
      ],
    });

    const fixture = TestBed.createComponent(AppBottomNavComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('nav')).toBeNull();
  });
});
