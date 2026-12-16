import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { JornadaResponse, formatearFechaIso } from '../jornadas/jornadas.models';
import { TaquilleroResumenHoyComponent } from './taquillero-resumen-hoy.component';

const HOY = formatearFechaIso(new Date());

function jornada(ocupadas: number, maximo = 100): JornadaResponse {
  return {
    id: 1,
    fecha: HOY,
    horaInicio: '10:00:00',
    horaFin: '20:30:00',
    aforoMaximo: maximo,
    plazasOcupadas: ocupadas,
    plazasLibres: maximo - ocupadas,
    estado: 'ABIERTO',
  precioEntradaCentimos: 300,
  };
}

describe('TaquilleroResumenHoyComponent', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TaquilleroResumenHoyComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('deberia_mostrar_kpis_de_hoy_y_alerta_de_aforo_critico_al_85_por_ciento', () => {
    const fixture = TestBed.createComponent(TaquilleroResumenHoyComponent);
    fixture.detectChanges();

    http.expectOne(`/api/jornadas?fecha=${HOY}`).flush([jornada(85, 100)]);
    http.expectOne('/api/taquillero/jornadas/1/asistentes').flush({
      jornadaId: 1,
      aforoMaximo: 100,
      plazasOcupadas: 85,
      plazasLibres: 15,
      plazasYaValidadas: 40,
      plazasPendientesLlegar: 45,
      plazasVentaTaquilla: 10,
      reservas: [],
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="resumen-hoy-aforo-critico"]')?.textContent)
      .toContain('Aforo crítico');
    expect(fixture.nativeElement.querySelector('[data-testid="resumen-hoy-dentro"]')?.textContent).toContain('40');
    expect(fixture.nativeElement.querySelector('[data-testid="resumen-hoy-pendientes"]')?.textContent).toContain('45');
    expect(fixture.nativeElement.querySelector('[data-testid="resumen-hoy-taquilla"]')?.textContent).toContain('10');
    expect(fixture.nativeElement.querySelector('[data-testid="resumen-hoy-libres"]')?.textContent).toContain('15');
  });

  it('deberia_mostrar_aforo_completo_al_100_por_ciento', () => {
    const fixture = TestBed.createComponent(TaquilleroResumenHoyComponent);
    fixture.detectChanges();

    http.expectOne(`/api/jornadas?fecha=${HOY}`).flush([jornada(100, 100)]);
    http.expectOne('/api/taquillero/jornadas/1/asistentes').flush({
      jornadaId: 1,
      aforoMaximo: 100,
      plazasOcupadas: 100,
      plazasLibres: 0,
      plazasYaValidadas: 60,
      plazasPendientesLlegar: 40,
      plazasVentaTaquilla: 20,
      reservas: [],
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="resumen-hoy-aforo-completo"]')?.textContent)
      .toContain('Aforo completo');
  });

  it('deberia_mostrar_estado_vacio_si_no_hay_jornada_hoy', () => {
    const fixture = TestBed.createComponent(TaquilleroResumenHoyComponent);
    fixture.detectChanges();

    http.expectOne(`/api/jornadas?fecha=${HOY}`).flush([]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="resumen-hoy-vacio"]')?.textContent)
      .toContain('No hay ninguna jornada publicada para hoy');
    expect(fixture.nativeElement.querySelector('[data-testid="resumen-hoy-actualizado"]')?.textContent)
      .toContain('Actualizado');
  });

  it('deberia_emitir_navegarTab_al_pulsar_accesos_rapidos', () => {
    const fixture = TestBed.createComponent(TaquilleroResumenHoyComponent);
    const emitidos: string[] = [];
    fixture.componentInstance.navegarTab.subscribe((tab) => emitidos.push(tab));
    fixture.detectChanges();

    http.expectOne(`/api/jornadas?fecha=${HOY}`).flush([]);
    fixture.detectChanges();

    fixture.nativeElement.querySelector<HTMLButtonElement>('[data-testid="resumen-hoy-ir-taquilla"]')!.click();
    fixture.nativeElement.querySelector<HTMLButtonElement>('[data-testid="resumen-hoy-ir-qr"]')!.click();

    expect(emitidos).toEqual(['taquilla', 'qr']);
  });
});
