import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { JornadaResponse } from '../../jornadas/jornadas.models';
import { JornadaCardComponent } from './jornada-card.component';

function crearJornada(parcial: Partial<JornadaResponse> = {}): JornadaResponse {
  return {
    id: 1,
    fecha: '2026-07-15',
    horaInicio: '10:00:00',
    horaFin: '20:30:00',
    aforoMaximo: 100,
    plazasOcupadas: 40,
    plazasLibres: 60,
    estado: 'ABIERTO',
    precioEntradaCentimos: 300,
    ...parcial,
  };
}

@Component({
  standalone: true,
  imports: [JornadaCardComponent],
  template: `
    <app-jornada-card
      [jornada]="jornada()"
      [permitirDetalleCerrado]="permitirDetalleCerrado()"
      (seleccionar)="ultimoSeleccionado.set($event)"
    />
  `,
})
class JornadaCardHostComponent {
  readonly jornada = signal<JornadaResponse>(crearJornada());
  readonly permitirDetalleCerrado = signal(false);
  readonly ultimoSeleccionado = signal<JornadaResponse | null>(null);
}

describe('JornadaCardComponent', () => {
  let fixture: ComponentFixture<JornadaCardHostComponent>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [JornadaCardHostComponent],
    });
    fixture = TestBed.createComponent(JornadaCardHostComponent);
    fixture.detectChanges();
  });

  it('deberia_mostrar_badge_abierto_titulo_de_fecha_y_emitir_seleccionar', () => {
    const imagen = fixture.nativeElement.querySelector<HTMLImageElement>('img');
    const badge = fixture.nativeElement.querySelector<HTMLElement>('ui-badge span[data-tone]')!;
    const boton = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-jornada-cta]')!;
    const card = fixture.nativeElement.querySelector<HTMLElement>('[data-card]')!;

    expect(imagen).toBeNull();
    expect(card.dataset['padding']).toBe('md');
    expect(card.dataset['radius']).toBe('lg');
    expect(badge.dataset['tone']).toBe('open');
    expect(badge.textContent?.trim()).toBe('Abierto');
    expect(fixture.nativeElement.textContent).toContain('15');
    expect(fixture.nativeElement.textContent).toContain('JUL');
    expect(fixture.nativeElement.textContent).toContain('Miércoles');
    expect(fixture.nativeElement.textContent).toContain('10:00–20:30');
    expect(fixture.nativeElement.textContent).toContain('60 plazas libres');
    expect(fixture.nativeElement.textContent).toContain('40 / 100');
    expect(fixture.nativeElement.textContent).toContain('3,00');
    expect(boton.disabled).toBe(false);
    expect(boton.textContent?.trim()).toBe('Reservar');

    boton.click();
    expect(fixture.componentInstance.ultimoSeleccionado()?.id).toBe(1);
  });

  it('deberia_actualizar_el_bloque_de_calendario_al_cambiar_de_dia', () => {
    expect(fixture.nativeElement.textContent).toContain('15');
    expect(fixture.nativeElement.textContent).toContain('Miércoles');

    fixture.componentInstance.jornada.set(crearJornada({ fecha: '2026-07-16' }));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('16');
    expect(fixture.nativeElement.textContent).toContain('Jueves');
  });

  it('deberia_mostrar_badge_ultimas_plazas_cuando_queda_20_por_ciento_o_menos', () => {
    fixture.componentInstance.jornada.set(
      crearJornada({ plazasOcupadas: 80, plazasLibres: 20, aforoMaximo: 100 }),
    );
    fixture.detectChanges();

    const badge = fixture.nativeElement.querySelector<HTMLElement>('ui-badge span[data-tone]')!;
    const boton = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-jornada-cta]')!;

    expect(badge.dataset['tone']).toBe('warning');
    expect(badge.textContent?.trim()).toBe('Últimas plazas');
    expect(boton.disabled).toBe(false);
  });

  it('deberia_mostrar_badge_completo_y_deshabilitar_el_boton_cuando_no_hay_plazas_libres', () => {
    fixture.componentInstance.jornada.set(
      crearJornada({ plazasOcupadas: 100, plazasLibres: 0, aforoMaximo: 100, estado: 'ABIERTO' }),
    );
    fixture.detectChanges();

    const badge = fixture.nativeElement.querySelector<HTMLElement>('ui-badge span[data-tone]')!;
    const boton = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-jornada-cta]')!;

    expect(badge.dataset['tone']).toBe('closed');
    expect(badge.textContent?.trim()).toBe('Completo');
    expect(boton.disabled).toBe(true);

    boton.click();
    expect(fixture.componentInstance.ultimoSeleccionado()).toBeNull();
  });

  it('deberia_mostrar_badge_cerrado_y_deshabilitar_el_boton_cuando_el_estado_es_cerrado', () => {
    fixture.componentInstance.jornada.set(
      crearJornada({ plazasOcupadas: 20, plazasLibres: 80, aforoMaximo: 100, estado: 'CERRADO' }),
    );
    fixture.detectChanges();

    const badge = fixture.nativeElement.querySelector<HTMLElement>('ui-badge span[data-tone]')!;
    const boton = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-jornada-cta]')!;

    expect(badge.dataset['tone']).toBe('neutral');
    expect(badge.textContent?.trim()).toBe('Cerrado');
    expect(boton.disabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Jornada cerrada');
    expect(fixture.nativeElement.textContent).toContain('No disponible');
  });

  it('deberia_permitir_abrir_el_detalle_de_una_jornada_cerrada_cuando_se_habilita', () => {
    fixture.componentInstance.jornada.set(crearJornada({ estado: 'CERRADO' }));
    fixture.componentInstance.permitirDetalleCerrado.set(true);
    fixture.detectChanges();

    const boton = fixture.nativeElement.querySelector<HTMLButtonElement>('[data-jornada-cta]')!;
    expect(boton.disabled).toBe(false);
    expect(boton.textContent?.trim()).toBe('Ver detalle');

    boton.click();
    expect(fixture.componentInstance.ultimoSeleccionado()?.id).toBe(1);
  });
});
