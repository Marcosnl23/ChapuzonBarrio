import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BonoResponse } from './bonos.models';
import { BonosService } from './bonos.service';

const BONO_ACTIVO: BonoResponse = {
  id: 5,
  usuarioId: 2,
  tipo: 'DIEZ_BANOS',
  usosTotales: 10,
  usosRestantes: 7,
  fechaCompra: '2026-07-01',
  fechaCaducidad: '2026-09-29',
  estado: 'ACTIVO',
  precioCentimos: 2000,
};

describe('BonosService', () => {
  let http: HttpTestingController;
  let service: BonosService;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(BonosService);
  });

  afterEach(() => {
    http.verify();
  });

  it('deberia_listar_los_bonos_propios_del_vecino_autenticado', () => {
    let resultado: BonoResponse[] | undefined;
    service.listarPropios().subscribe((bonos) => (resultado = bonos));

    const peticion = http.expectOne('/api/vecino/bonos');
    expect(peticion.request.method).toBe('GET');
    peticion.flush([BONO_ACTIVO]);

    expect(resultado).toEqual([BONO_ACTIVO]);
  });

  it('deberia_comprar_un_bono_enviando_solo_el_tipo', () => {
    service.comprar('VEINTE_BANOS').subscribe();

    const peticion = http.expectOne('/api/vecino/bonos');
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ tipo: 'VEINTE_BANOS' });
    peticion.flush({ ...BONO_ACTIVO, tipo: 'VEINTE_BANOS', usosTotales: 20, usosRestantes: 20 });
  });

  it('deberia_listar_los_bonos_de_un_vecino_por_email_en_taquillero', () => {
    service.listarVecino('vecino@demo.es').subscribe();

    const peticion = http.expectOne(
      (req) =>
        req.url === '/api/taquillero/bonos' && req.params.get('emailVecino') === 'vecino@demo.es',
    );
    expect(peticion.request.method).toBe('GET');
    peticion.flush([BONO_ACTIVO]);
  });

  it('deberia_emitir_un_bono_en_taquilla_con_email_y_tipo', () => {
    service.emitirEnTaquilla({ emailVecino: 'vecino@demo.es', tipo: 'DIEZ_BANOS' }).subscribe();

    const peticion = http.expectOne('/api/taquillero/bonos');
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({
      emailVecino: 'vecino@demo.es',
      tipo: 'DIEZ_BANOS',
    });
    peticion.flush(BONO_ACTIVO);
  });

  it('deberia_obtener_los_precios_configurados_desde_api', () => {
    let resultado: unknown;
    service.listarPrecios().subscribe((p) => (resultado = p));

    const peticion = http.expectOne('/api/precios');
    expect(peticion.request.method).toBe('GET');
    peticion.flush({
      entradaLaborableCentimos: 300,
      entradaFinDeSemanaCentimos: 450,
      bonoDiezCentimos: 2000,
      bonoVeinteCentimos: 3500,
    });

    expect(resultado).toEqual({
      entradaLaborableCentimos: 300,
      entradaFinDeSemanaCentimos: 450,
      bonoDiezCentimos: 2000,
      bonoVeinteCentimos: 3500,
    });
  });
});
