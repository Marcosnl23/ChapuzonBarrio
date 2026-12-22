import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AuthService } from '../auth/auth.service';
import { ReservaResponse } from '../reservas/reservas.models';
import { VecinoReservasTabComponent } from './vecino-reservas-tab.component';

function crearToken(id: number, jornadaId: number, fecha: string, plazas: number): string {
  const payload = btoa(`v1:${id}:${jornadaId}:${fecha}:${plazas}`)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `${payload}.firma-demo`;
}

const RESERVA_ACTIVA: ReservaResponse = {
  id: 12,
  jornadaId: 3,
  usuarioId: 2,
  bonoId: 5,
  origen: 'VECINO',
  modalidadPago: 'BONO',
  plazas: 2,
  estado: 'ACTIVA',
  importeCentimos: 0,
  tokenQr: crearToken(12, 3, '2026-07-15', 2),
  creadoEn: '2026-07-12T09:30:00Z',
  fecha: '2026-07-15',
  horaInicio: '10:00',
  horaFin: '20:30',
};

const RESERVA_VALIDADA: ReservaResponse = {
  id: 10,
  jornadaId: 1,
  usuarioId: 2,
  bonoId: null,
  origen: 'VECINO',
  modalidadPago: 'PAGADO_TAQUILLA',
  plazas: 1,
  estado: 'VALIDADA',
  importeCentimos: 0,
  tokenQr: crearToken(10, 1, '2026-07-10', 1),
  creadoEn: '2026-07-09T18:00:00Z',
  fecha: '2026-07-10',
  horaInicio: '10:00',
  horaFin: '20:30',
};

const RESERVA_CANCELADA: ReservaResponse = {
  ...RESERVA_ACTIVA,
  id: 12,
  estado: 'CANCELADA',
  importeCentimos: 0,
};

describe('VecinoReservasTabComponent', () => {
  let fixture: ComponentFixture<VecinoReservasTabComponent>;
  let http: HttpTestingController;
  let auth: AuthService;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [VecinoReservasTabComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(VecinoReservasTabComponent);
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    (auth as any)['usuarioSignal'].set({ id: 2, email: 'v@demo.es', nombre: 'Vecino', rol: 'VECINO' });
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  it('deberia_mostrar_jornada_y_horario_en_lugar_de_solo_jornada_id', () => {
    http.expectOne('/api/vecino/reservas').flush([RESERVA_ACTIVA, RESERVA_VALIDADA]);
    fixture.detectChanges();

    const texto = root().textContent ?? '';
    expect(texto).toContain('Jornada · 10:00–20:30');
    expect(texto).not.toContain('Jornada #3');
  });

  it('deberia_mostrar_aviso_orientativo_dentro_de_ventana_2h_en_cancelacion', () => {
    const ahora = new Date();
    const inicio = new Date(ahora.getTime() + 60 * 60 * 1000);
    const fecha = `${inicio.getFullYear()}-${String(inicio.getMonth() + 1).padStart(2, '0')}-${String(inicio.getDate()).padStart(2, '0')}`;
    const horaInicio = `${String(inicio.getHours()).padStart(2, '0')}:${String(inicio.getMinutes()).padStart(2, '0')}`;
    const reserva: ReservaResponse = { ...RESERVA_ACTIVA, fecha, horaInicio, horaFin: '23:59' };

    http.expectOne('/api/vecino/reservas').flush([reserva]);
    fixture.detectChanges();

    root().querySelector<HTMLButtonElement>('[data-testid="btn-cancelar-reserva"]')!.click();
    fixture.detectChanges();

    const aviso = root().querySelector<HTMLElement>('[data-testid="alerta-aviso-2h"]');
    expect(aviso?.textContent).toContain('menos de 2 horas');
    expect(aviso?.textContent).toContain('no se devolverán los usos del bono');
  });

  it('deberia_mostrar_aviso_orientativo_con_mas_de_2h_y_resultado_real_del_backend', () => {
    const ahora = new Date();
    const inicio = new Date(ahora.getTime() + 3 * 60 * 60 * 1000);
    const fecha = `${inicio.getFullYear()}-${String(inicio.getMonth() + 1).padStart(2, '0')}-${String(inicio.getDate()).padStart(2, '0')}`;
    const horaInicio = `${String(inicio.getHours()).padStart(2, '0')}:${String(inicio.getMinutes()).padStart(2, '0')}`;
    const reserva: ReservaResponse = { ...RESERVA_ACTIVA, fecha, horaInicio, horaFin: '23:59' };

    http.expectOne('/api/vecino/reservas').flush([reserva]);
    fixture.detectChanges();

    root().querySelector<HTMLButtonElement>('[data-testid="btn-cancelar-reserva"]')!.click();
    fixture.detectChanges();

    const aviso = root().querySelector<HTMLElement>('[data-testid="alerta-aviso-2h"]');
    expect(aviso?.textContent).toContain('s de 2 horas');

    root().querySelector<HTMLButtonElement>('[data-testid="btn-confirmar-cancelacion"]')!.click();
    fixture.detectChanges();
    http.expectOne('/api/vecino/reservas/12/cancelar').flush({ reservaId: 12, estado: 'CANCELADA', reembolsado: true });
    http.expectOne('/api/vecino/reservas').flush([{ ...reserva, estado: 'CANCELADA' }]);
    fixture.detectChanges();

    const alerta = root().querySelector<HTMLElement>('[data-testid="alerta-cancelacion"] [data-alert]')!;
    expect(alerta.dataset['tone']).toBe('success');
    expect(alerta.textContent).toContain('devuelto los usos del bono');
  });

  it('deberia_mostrar_cache_offline_cuando_falla_la_carga_por_red', () => {
    http.expectOne('/api/vecino/reservas').flush([]);

    localStorage.setItem('chapuzonbarrio.pases_activos.2', JSON.stringify([RESERVA_ACTIVA]));
    (auth as any)['usuarioSignal'].set({ id: 2, email: 'v@demo.es', nombre: 'Vecino', rol: 'VECINO' });

    fixture = TestBed.createComponent(VecinoReservasTabComponent);
    fixture.detectChanges();

    const req = http.expectOne('/api/vecino/reservas');
    req.error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Sin conexi');
    expect(fixture.nativeElement.textContent).toContain('Jornada · 10:00–20:30');
    expect(fixture.nativeElement.querySelectorAll('[data-testid="tarjeta-reserva"]').length).toBe(1);
  });

  it('deberia_guardar_pases_activos_en_cache_al_cargar_correctamente', () => {
    http.expectOne('/api/vecino/reservas').flush([RESERVA_ACTIVA, RESERVA_VALIDADA]);
    fixture.detectChanges();

    const raw = localStorage.getItem('chapuzonbarrio.pases_activos.2');
    expect(raw).not.toBeNull();
    const cache = JSON.parse(raw!) as ReservaResponse[];
    expect(cache).toHaveLength(1);
    expect(cache[0].id).toBe(12);
  });

  it('deberia_listar_reservas_separando_activas_e_historial_y_filtrar_por_estado', () => {
    http.expectOne('/api/vecino/reservas').flush([RESERVA_ACTIVA, RESERVA_VALIDADA]);
    fixture.detectChanges();

    expect(root().querySelector('[data-testid="seccion-reservas-activas"]')).not.toBeNull();
    expect(root().querySelector('[data-testid="seccion-reservas-historial"]')).not.toBeNull();
    expect(root().querySelectorAll('[data-testid="btn-cancelar-reserva"]').length).toBe(1);

    root().querySelector<HTMLButtonElement>('[data-testid="filtro-historial"]')!.click();
    fixture.detectChanges();

    const tarjetasHistorial = root().querySelectorAll('[data-testid="tarjeta-reserva"]');
    expect(tarjetasHistorial.length).toBe(1);
    expect(tarjetasHistorial[0].textContent).toContain('Pago en taquilla');
    expect(tarjetasHistorial[0].textContent).toContain('Validada');

    root().querySelector<HTMLButtonElement>('[data-testid="filtro-activas"]')!.click();
    fixture.detectChanges();

    const tarjetasActivas = root().querySelectorAll('[data-testid="tarjeta-reserva"]');
    expect(tarjetasActivas.length).toBe(1);
    expect(tarjetasActivas[0].textContent).toContain('Bono #5');
  });

  it('deberia_abrir_el_dialogo_con_el_pase_qr_al_pulsar_ver_codigo', () => {
    http.expectOne('/api/vecino/reservas').flush([RESERVA_ACTIVA]);
    fixture.detectChanges();

    root().querySelector<HTMLButtonElement>('[data-testid="btn-ver-qr"]')!.click();
    fixture.detectChanges();

    const dialogo = root().querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialogo).not.toBeNull();
    expect(dialogo.querySelector('app-qr-pass-card')).not.toBeNull();
    expect(dialogo.textContent).toContain(RESERVA_ACTIVA.tokenQr);
  });

  it('deberia_mostrar_panel_qr_inline_con_la_reserva_seleccionada', () => {
    http.expectOne('/api/vecino/reservas').flush([RESERVA_ACTIVA, RESERVA_VALIDADA]);
    fixture.detectChanges();

    const panel = root().querySelector<HTMLElement>('[data-testid="panel-qr-inline"]')!;
    expect(panel).not.toBeNull();
    expect(panel.querySelector('app-qr-pass-card')).not.toBeNull();
    expect(panel.textContent).toContain(RESERVA_ACTIVA.tokenQr);

    const tarjetas = root().querySelectorAll<HTMLElement>('[data-testid="tarjeta-reserva"]');
    tarjetas[1].click();
    fixture.detectChanges();

    expect(panel.textContent).toContain(RESERVA_VALIDADA.tokenQr);
  });

  it('deberia_cancelar_con_reembolsado_true_y_mostrar_alerta_success', () => {
    http.expectOne('/api/vecino/reservas').flush([RESERVA_ACTIVA]);
    fixture.detectChanges();

    root().querySelector<HTMLButtonElement>('[data-testid="btn-cancelar-reserva"]')!.click();
    fixture.detectChanges();

    const dialogo = root().querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialogo.textContent).toContain('2 horas');

    root().querySelector<HTMLButtonElement>('[data-testid="btn-confirmar-cancelacion"]')!.click();
    fixture.detectChanges();

    const peticionCancelar = http.expectOne('/api/vecino/reservas/12/cancelar');
    expect(peticionCancelar.request.method).toBe('POST');
    expect(peticionCancelar.request.body).toEqual({});
    peticionCancelar.flush({ reservaId: 12, estado: 'CANCELADA', reembolsado: true });

    const recarga = http.expectOne('/api/vecino/reservas');
    recarga.flush([RESERVA_CANCELADA]);
    fixture.detectChanges();

    const alerta = root().querySelector<HTMLElement>('[data-testid="alerta-cancelacion"] [data-alert]')!;
    expect(alerta.dataset['tone']).toBe('success');
    expect(alerta.textContent).toContain('Se han liberado las plazas y devuelto los usos del bono');
  });

  it('deberia_cancelar_con_reembolsado_false_y_mostrar_alerta_warning', () => {
    http.expectOne('/api/vecino/reservas').flush([RESERVA_ACTIVA]);
    fixture.detectChanges();

    root().querySelector<HTMLButtonElement>('[data-testid="btn-cancelar-reserva"]')!.click();
    fixture.detectChanges();
    root().querySelector<HTMLButtonElement>('[data-testid="btn-confirmar-cancelacion"]')!.click();
    fixture.detectChanges();

    http
      .expectOne('/api/vecino/reservas/12/cancelar')
      .flush({ reservaId: 12, estado: 'CANCELADA', reembolsado: false });

    http.expectOne('/api/vecino/reservas').flush([RESERVA_CANCELADA]);
    fixture.detectChanges();

    const alerta = root().querySelector<HTMLElement>('[data-testid="alerta-cancelacion"] [data-alert]')!;
    expect(alerta.dataset['tone']).toBe('warning');
    expect(alerta.textContent).toContain('fuera de la ventana de 2 horas');
  });

  it('deberia_mostrar_alerta_de_error_si_el_backend_rechaza_la_cancelacion', () => {
    http.expectOne('/api/vecino/reservas').flush([RESERVA_ACTIVA]);
    fixture.detectChanges();

    root().querySelector<HTMLButtonElement>('[data-testid="btn-cancelar-reserva"]')!.click();
    fixture.detectChanges();
    root().querySelector<HTMLButtonElement>('[data-testid="btn-confirmar-cancelacion"]')!.click();
    fixture.detectChanges();

    http.expectOne('/api/vecino/reservas/12/cancelar').flush(
      { error: 'La reserva ya fue validada en puerta' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    const alerta = root().querySelector<HTMLElement>('[role="alert"]')!;
    expect(alerta.textContent).toContain('La reserva ya fue validada en puerta');
  });
});
