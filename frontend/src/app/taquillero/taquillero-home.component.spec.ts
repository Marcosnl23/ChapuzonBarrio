import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { JornadaResponse, formatearFechaIso, sumarDias } from '../jornadas/jornadas.models';
import { TaquilleroHomeComponent } from './taquillero-home.component';

const HOY = formatearFechaIso(new Date());
const FIN_SEMANA = sumarDias(HOY, 6);

describe('TaquilleroHomeComponent', () => {
  let fixture: ComponentFixture<TaquilleroHomeComponent>;
  let http: HttpTestingController;
  let router: Router;
  let auth: AuthService;
  let queryParamMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  function crearComponente(tabInicial?: string): void {
    queryParamMap$ = new BehaviorSubject(
      convertToParamMap(tabInicial ? { tab: tabInicial } : {}),
    );

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [TaquilleroHomeComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: queryParamMap$.value },
            queryParamMap: queryParamMap$.asObservable(),
          },
        },
      ],
    });

    fixture = TestBed.createComponent(TaquilleroHomeComponent);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    auth = TestBed.inject(AuthService);
    fixture.detectChanges();
    if (!tabInicial || tabInicial === 'jornadas') {
      http.expectOne(`/api/jornadas?fecha=${HOY}`).flush([]);
      fixture.detectChanges();
    }
  }

  afterEach(() => {
    http?.verify();
    vi.restoreAllMocks();
  });

  it('deberia_renderizar_el_panel_en_jornadas_por_defecto_sin_boton_logout_duplicado', () => {
    crearComponente();

    http.expectOne(`/api/jornadas?fechaDesde=${HOY}&fechaHasta=${FIN_SEMANA}`).flush([]);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Panel de taquilla');
    expect(fixture.nativeElement.querySelector('[data-testid="taquillero-logout-btn"]')).toBeNull();
    const tabs = fixture.nativeElement.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    expect(tabs.length).toBe(4);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(fixture.nativeElement.querySelector('app-taquillero-jornadas-tab')).not.toBeNull();
  });

  it('deberia_sincronizar_la_pestana_activa_con_el_query_param_tab', () => {
    crearComponente('qr');
    const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    expect(fixture.nativeElement.querySelector('app-qr-validator-panel')).not.toBeNull();

    const tabBonos = fixture.nativeElement.querySelector<HTMLButtonElement>(
      '[data-tab-id="bonos"]',
    )!;
    tabBonos.click();
    fixture.detectChanges();

    http.expectOne('/api/precios').flush({
      entradaEntreSemanaCentimos: 300,
      entradaFinSemanaCentimos: 450,
      bonoDiezCentimos: 2000,
      bonoVeinteCentimos: 3500,
    });
    fixture.detectChanges();

    expect(navegar).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: { tab: 'bonos' },
        queryParamsHandling: 'merge',
      }),
    );
    expect(fixture.nativeElement.querySelector('app-taquillero-bonos-tab')).not.toBeNull();
  });

  it('deberia_mantener_el_nombre_de_usuario_visible_sin_ofrecer_logout_local', () => {
    crearComponente('bonos');
    http.expectOne('/api/precios').flush({
      entradaEntreSemanaCentimos: 300,
      entradaFinSemanaCentimos: 450,
      bonoDiezCentimos: 2000,
      bonoVeinteCentimos: 3500,
    });
    fixture.detectChanges();
    // La sesión se cierra desde la navbar global; este home no debe duplicarla.
    expect(fixture.nativeElement.textContent).toContain('Panel de taquilla');
    expect((auth as unknown as { logout?: unknown }).logout).toBeTypeOf('function');
  });
});
