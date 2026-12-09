import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { formatearFechaIso } from '../turnos/turnos.models';
import { TaquilleroHomeComponent } from './taquillero-home.component';

const HOY = formatearFechaIso(new Date());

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
  }

  afterEach(() => {
    http?.verify();
    vi.restoreAllMocks();
  });

  it('deberia_renderizar_el_panel_en_la_pestana_turnos_por_defecto', () => {
    crearComponente();

    http.expectOne(`/api/turnos?fecha=${HOY}`).flush([]);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Panel de taquilla');
    const tabs = fixture.nativeElement.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    expect(tabs.length).toBe(4);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(fixture.nativeElement.querySelector('app-taquillero-turnos-tab')).not.toBeNull();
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

    expect(navegar).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: { tab: 'bonos' },
        queryParamsHandling: 'merge',
      }),
    );
    expect(fixture.nativeElement.querySelector('app-taquillero-bonos-tab')).not.toBeNull();
  });

  it('deberia_cerrar_sesion_y_redirigir_a_login', () => {
    crearComponente('bonos');
    const logoutSpy = vi.spyOn(auth, 'logout');
    const navegarSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture.nativeElement
      .querySelector<HTMLButtonElement>('[data-testid="taquillero-logout-btn"]')!
      .click();

    expect(logoutSpy).toHaveBeenCalledTimes(1);
    expect(navegarSpy).toHaveBeenCalledWith(['/login']);
  });
});
