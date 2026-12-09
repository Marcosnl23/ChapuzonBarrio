import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TurnoResponse } from '../../turnos/turnos.models';
import { TurnoCardComponent } from './turno-card.component';

function crearTurno(parcial: Partial<TurnoResponse> = {}): TurnoResponse {
  return {
    id: 1,
    fecha: '2026-07-15',
    franja: 'MANANA',
    horaInicio: '10:00:00',
    horaFin: '14:30:00',
    aforoMaximo: 100,
    plazasOcupadas: 40,
    plazasLibres: 60,
    estado: 'ABIERTO',
    ...parcial,
  };
}

@Component({
  standalone: true,
  imports: [TurnoCardComponent],
  template: `
    <app-turno-card
      [turno]="turno()"
      (seleccionar)="ultimoSeleccionado.set($event)"
    />
  `,
})
class TurnoCardHostComponent {
  readonly turno = signal<TurnoResponse>(crearTurno());
  readonly ultimoSeleccionado = signal<TurnoResponse | null>(null);
}

describe('TurnoCardComponent', () => {
  let fixture: ComponentFixture<TurnoCardHostComponent>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [TurnoCardHostComponent],
    });
    fixture = TestBed.createComponent(TurnoCardHostComponent);
    fixture.detectChanges();
  });

  it('deberia_mostrar_badge_abierto_foto_manana_y_emitir_seleccionar_al_pulsar_reservar', () => {
    const imagen = fixture.nativeElement.querySelector<HTMLImageElement>('img')!;
    const badge = fixture.nativeElement.querySelector<HTMLElement>('ui-badge span[data-tone]')!;
    const boton = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-turno-cta]')!;
    const card = fixture.nativeElement.querySelector<HTMLElement>('[data-card]')!;

    expect(card.dataset['padding']).toBe('sm');
    expect(card.dataset['radius']).toBe('xl');
    expect(imagen.getAttribute('src')).toBe('/images/pool-turno-manana.jpg');
    expect(badge.dataset['tone']).toBe('open');
    expect(badge.textContent?.trim()).toBe('Abierto');
    expect(fixture.nativeElement.textContent).toContain('Turno de mañana');
    expect(fixture.nativeElement.textContent).toContain('10:00 – 14:30');
    expect(fixture.nativeElement.textContent).toContain('40 / 100 ocupadas');
    expect(boton.disabled).toBe(false);
    expect(boton.textContent?.trim()).toBe('Reservar');

    boton.click();
    expect(fixture.componentInstance.ultimoSeleccionado()?.id).toBe(1);
  });

  it('deberia_mostrar_badge_ultimas_plazas_cuando_queda_20_por_ciento_o_menos', () => {
    fixture.componentInstance.turno.set(
      crearTurno({ plazasOcupadas: 80, plazasLibres: 20, aforoMaximo: 100 }),
    );
    fixture.detectChanges();

    const badge = fixture.nativeElement.querySelector<HTMLElement>('ui-badge span[data-tone]')!;
    const boton = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-turno-cta]')!;

    expect(badge.dataset['tone']).toBe('warning');
    expect(badge.textContent?.trim()).toBe('Últimas plazas');
    expect(boton.disabled).toBe(false);
  });

  it('deberia_mostrar_badge_completo_y_deshabilitar_el_boton_cuando_no_hay_plazas_libres', () => {
    fixture.componentInstance.turno.set(
      crearTurno({ plazasOcupadas: 100, plazasLibres: 0, aforoMaximo: 100, estado: 'ABIERTO' }),
    );
    fixture.detectChanges();

    const badge = fixture.nativeElement.querySelector<HTMLElement>('ui-badge span[data-tone]')!;
    const boton = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-turno-cta]')!;

    expect(badge.dataset['tone']).toBe('closed');
    expect(badge.textContent?.trim()).toBe('Completo');
    expect(boton.disabled).toBe(true);

    boton.click();
    expect(fixture.componentInstance.ultimoSeleccionado()).toBeNull();
  });

  it('deberia_mostrar_badge_cerrado_y_deshabilitar_el_boton_cuando_el_estado_es_cerrado', () => {
    fixture.componentInstance.turno.set(
      crearTurno({ plazasOcupadas: 20, plazasLibres: 80, aforoMaximo: 100, estado: 'CERRADO' }),
    );
    fixture.detectChanges();

    const badge = fixture.nativeElement.querySelector<HTMLElement>('ui-badge span[data-tone]')!;
    const boton = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-turno-cta]')!;

    expect(badge.dataset['tone']).toBe('closed');
    expect(badge.textContent?.trim()).toBe('Cerrado');
    expect(boton.disabled).toBe(true);
  });

  it('deberia_usar_foto_de_tarde_y_titulo_correspondiente_para_franja_tarde', () => {
    fixture.componentInstance.turno.set(
      crearTurno({
        id: 2,
        franja: 'TARDE',
        horaInicio: '15:30:00',
        horaFin: '20:30:00',
      }),
    );
    fixture.detectChanges();

    const imagen = fixture.nativeElement.querySelector<HTMLImageElement>('img')!;
    expect(imagen.getAttribute('src')).toBe('/images/pool-turno-tarde.jpg');
    expect(fixture.nativeElement.textContent).toContain('Turno de tarde');
    expect(fixture.nativeElement.textContent).toContain('15:30 – 20:30');
  });
});
