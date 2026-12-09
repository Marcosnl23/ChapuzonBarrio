import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReservaResponse } from '../reservas/reservas.models';
import { TurnoResponse, formatearFechaIso } from '../turnos/turnos.models';
import { TaquilleroVentasTabComponent } from './taquillero-ventas-tab.component';

const HOY = formatearFechaIso(new Date());

const TURNO_ABIERTO: TurnoResponse = {
  id: 1,
  fecha: HOY,
  franja: 'MANANA',
  horaInicio: '10:00:00',
  horaFin: '14:30:00',
  aforoMaximo: 100,
  plazasOcupadas: 50,
  plazasLibres: 50,
  estado: 'ABIERTO',
};

const TURNO_CERRADO: TurnoResponse = {
  id: 2,
  fecha: HOY,
  franja: 'TARDE',
  horaInicio: '15:30:00',
  horaFin: '20:30:00',
  aforoMaximo: 100,
  plazasOcupadas: 10,
  plazasLibres: 90,
  estado: 'CERRADO',
};

describe('TaquilleroVentasTabComponent', () => {
  let fixture: ComponentFixture<TaquilleroVentasTabComponent>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [TaquilleroVentasTabComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(TaquilleroVentasTabComponent);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
  });

  function responderListado(turnos: TurnoResponse[] = [TURNO_ABIERTO, TURNO_CERRADO]): void {
    const req = http.expectOne(`/api/turnos?fecha=${HOY}`);
    req.flush(turnos);
    fixture.detectChanges();
  }

  it('deberia_seleccionar_solo_turnos_abiertos_con_plazas_y_deshabilitar_cerrados', () => {
    responderListado();

    const btnAbierto = fixture.nativeElement.querySelector<HTMLButtonElement>(
      '[data-testid="venta-turno-1"]',
    )!;
    const btnCerrado = fixture.nativeElement.querySelector<HTMLButtonElement>(
      '[data-testid="venta-turno-2"]',
    )!;

    expect(btnAbierto.disabled).toBe(false);
    expect(btnAbierto.getAttribute('aria-checked')).toBe('true');
    expect(btnCerrado.disabled).toBe(true);
    expect(btnCerrado.textContent).toContain('Cerrado');
  });

  it('deberia_registrar_venta_presencial_mostrar_pase_qr_y_recargar_aforo', async () => {
    responderListado();

    const botonSumar = fixture.nativeElement.querySelector<HTMLButtonElement>(
      'button[aria-label="Añadir una plaza"]',
    )!;
    botonSumar.click();
    fixture.detectChanges();

    fixture.nativeElement
      .querySelector<HTMLButtonElement>('[data-testid="venta-registrar-btn"]')!
      .click();
    fixture.detectChanges();

    const postReq = http.expectOne('/api/taquillero/ventas');
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({ turnoId: 1, plazas: 2 });

    const venta: ReservaResponse = {
      id: 99,
      turnoId: 1,
      usuarioId: null,
      bonoId: null,
      origen: 'TAQUILLA',
      modalidadPago: 'PAGADO_TAQUILLA',
      plazas: 2,
      estado: 'ACTIVA',
      tokenQr: 'djE6OTk6MToyMDI2LTA3LTE1OjI.firma-taquilla',
      creadoEn: '2026-07-15T10:05:00Z',
    };
    postReq.flush(venta, { status: 201, statusText: 'Created' });

    const recargaReq = http.expectOne(`/api/turnos?fecha=${HOY}`);
    recargaReq.flush([
      { ...TURNO_ABIERTO, plazasOcupadas: 52, plazasLibres: 48 },
      TURNO_CERRADO,
    ]);

    await new Promise((resolve) => setTimeout(resolve, 25));
    fixture.detectChanges();

    const dialogo = fixture.nativeElement.querySelector<HTMLElement>(
      '[data-testid="venta-qr-dialog"]',
    );
    expect(dialogo).not.toBeNull();
    expect(dialogo?.textContent).toContain('#99');
    expect(dialogo?.textContent).toContain('2 plazas');
    expect(fixture.nativeElement.querySelector('[data-testid="venta-qr-token"]')?.textContent).toContain(
      venta.tokenQr,
    );
    expect(fixture.nativeElement.querySelector('[data-testid="venta-qr-svg"] svg')).not.toBeNull();
  });

  it('deberia_mostrar_error_409_y_refrescar_turnos_cuando_no_quedan_plazas', () => {
    responderListado();

    fixture.nativeElement
      .querySelector<HTMLButtonElement>('[data-testid="venta-registrar-btn"]')!
      .click();
    fixture.detectChanges();

    http.expectOne('/api/taquillero/ventas').flush(
      { error: 'No quedan plazas suficientes para este turno' },
      { status: 409, statusText: 'Conflict' },
    );

    http.expectOne(`/api/turnos?fecha=${HOY}`).flush([
      { ...TURNO_ABIERTO, plazasOcupadas: 100, plazasLibres: 0 },
      TURNO_CERRADO,
    ]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="venta-error-alert"]')?.textContent).toContain(
      'No quedan plazas suficientes para este turno',
    );
    expect(fixture.nativeElement.querySelector('[data-testid="venta-qr-dialog"]')).toBeNull();
  });
});
