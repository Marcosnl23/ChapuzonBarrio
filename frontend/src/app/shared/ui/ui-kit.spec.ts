import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AforoBarComponent } from './aforo-bar.component';
import { AlertComponent } from './alert.component';
import { BadgeComponent } from './badge.component';
import { BrandMarkComponent } from './brand-mark.component';
import { ButtonDirective } from './button.directive';
import { CardComponent } from './card.component';
import { DialogComponent } from './dialog.component';
import { FieldComponent } from './field.component';
import { InputDirective } from './input.directive';
import { PlazasStepperComponent } from './plazas-stepper.component';
import { SkeletonComponent } from './skeleton.component';
import { TabsComponent } from './tabs.component';
import { UiTabItem } from './tabs.component';

@Component({
  standalone: true,
  imports: [ButtonDirective],
  template: `
    <button uiButton variant="primary" size="md" [loading]="cargando()">Reservar plazas</button>
    <a uiButton variant="destructive" size="icon" href="#" aria-label="Cancelar reserva">x</a>
  `,
})
class BotonHostComponent {
  readonly cargando = signal(false);
}

describe('uiButton', () => {
  let fixture: ComponentFixture<BotonHostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [BotonHostComponent] }).compileComponents();
    fixture = TestBed.createComponent(BotonHostComponent);
    fixture.detectChanges();
  });

  it('deberia_aplicar_variante_primaria_y_tamano_md_al_boton', () => {
    const boton = fixture.nativeElement.querySelector<HTMLButtonElement>('button')!;

    expect(boton.dataset['variant']).toBe('primary');
    expect(boton.dataset['size']).toBe('md');
    expect(boton.classList.contains('rounded-md')).toBe(true);
    expect(boton.classList.contains('min-h-11')).toBe(true);
    expect(boton.classList.contains('bg-[var(--primary)]')).toBe(true);
  });

  it('deberia_aplicar_variante_destructiva_y_tamano_icon_al_enlace', () => {
    const enlace = fixture.nativeElement.querySelector<HTMLAnchorElement>('a')!;

    expect(enlace.dataset['variant']).toBe('destructive');
    expect(enlace.classList.contains('h-11')).toBe(true);
    expect(enlace.classList.contains('w-11')).toBe(true);
    expect(enlace.classList.contains('bg-[var(--destructive)]')).toBe(true);
  });

  it('deberia_marcar_aria_busy_y_mostrar_spinner_en_loading', () => {
    fixture.componentInstance.cargando.set(true);
    fixture.detectChanges();

    const boton = fixture.nativeElement.querySelector<HTMLButtonElement>('button')!;
    expect(boton.getAttribute('aria-busy')).toBe('true');
    expect(boton.querySelector('.ui-spinner')).not.toBeNull();
  });
});

@Component({
  standalone: true,
  imports: [InputDirective],
  template: `<input uiInput shape="pill" aria-invalid="true" />`,
})
class InputHostComponent {}

describe('uiInput', () => {
  it('deberia_aplicar_forma_rounded_md_y_altura_minima_de_44px', async () => {
    await TestBed.configureTestingModule({ imports: [InputHostComponent] }).compileComponents();
    const fixture = TestBed.createComponent(InputHostComponent);
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector<HTMLInputElement>('input')!;
    expect(input.classList.contains('rounded-md')).toBe(true);
    expect(input.classList.contains('min-h-11')).toBe(true);
    expect(input.classList.contains('border-[var(--border-strong)]')).toBe(true);
  });
});

@Component({
  standalone: true,
  imports: [FieldComponent],
  template: `
    <ui-field label="Correo electrónico" hint="Usa tu correo de vecino" [error]="error()" forId="email">
      <input id="email" />
    </ui-field>
  `,
})
class FieldHostComponent {
  readonly error = signal<string | null>(null);
}

describe('uiField', () => {
  it('deberia_mostrar_el_error_con_role_alert_y_id_enlazable', async () => {
    await TestBed.configureTestingModule({ imports: [FieldHostComponent] }).compileComponents();
    const fixture = TestBed.createComponent(FieldHostComponent);
    fixture.componentInstance.error.set('El correo no es válido');
    fixture.detectChanges();

    const alerta = fixture.nativeElement.querySelector<HTMLElement>('[role="alert"]')!;
    const label = fixture.nativeElement.querySelector<HTMLLabelElement>('label')!;
    expect(alerta.textContent).toContain('El correo no es válido');
    expect(alerta.id).toBe('email-message');
    expect(label.getAttribute('for')).toBe('email');
  });
});

@Component({
  standalone: true,
  imports: [BadgeComponent],
  template: `
    <ui-badge tone="open" [dot]="true">Abierto</ui-badge>
    <ui-badge tone="closed" [overlay]="true">Completo</ui-badge>
  `,
})
class BadgeHostComponent {}

describe('uiBadge', () => {
  it('deberia_renderizar_tono_punto_y_estado_overlay', async () => {
    await TestBed.configureTestingModule({ imports: [BadgeHostComponent] }).compileComponents();
    const fixture = TestBed.createComponent(BadgeHostComponent);
    fixture.detectChanges();

    const badges = fixture.nativeElement.querySelectorAll<HTMLElement>('ui-badge [data-tone]');
    expect(badges[0].dataset['tone']).toBe('open');
    expect(badges[0].querySelector('[data-dot]')).not.toBeNull();
    expect(badges[1].dataset['tone']).toBe('closed');
    expect(badges[1].classList.contains('bg-white/95')).toBe(true);
  });
});

@Component({
  standalone: true,
  imports: [CardComponent],
  template: `
    <ui-card interactive="true" padding="md" radius="xl"><p>Contenido</p></ui-card>
  `,
})
class CardHostComponent {}

describe('uiCard', () => {
  it('deberia_aplicar_borde_y_hover_solo_si_es_interactiva', async () => {
    await TestBed.configureTestingModule({ imports: [CardHostComponent] }).compileComponents();
    const fixture = TestBed.createComponent(CardHostComponent);
    fixture.detectChanges();

    const card = fixture.nativeElement.querySelector<HTMLElement>('ui-card [data-card]')!;
    expect(card.classList.contains('border-[var(--border)]')).toBe(true);
    expect(card.classList.contains('hover:border-[var(--border-strong)]')).toBe(true);
    expect(card.dataset['padding']).toBe('md');
    expect(card.dataset['radius']).toBe('xl');
  });
});

@Component({
  standalone: true,
  imports: [BrandMarkComponent],
  template: `
    <ui-brand-mark variant="dark" [size]="34" />
    <ui-brand-mark variant="light" [size]="28" />
  `,
})
class BrandMarkHostComponent {}

describe('uiBrandMark', () => {
  it('deberia_renderizar_el_isotipo_en_variantes_dark_y_light', async () => {
    await TestBed.configureTestingModule({ imports: [BrandMarkHostComponent] }).compileComponents();
    const fixture = TestBed.createComponent(BrandMarkHostComponent);
    fixture.detectChanges();

    const svgs = fixture.nativeElement.querySelectorAll<SVGElement>('ui-brand-mark svg');
    expect(svgs.length).toBe(2);
    expect(svgs[0].getAttribute('width')).toBe('34');
    expect(svgs[0].querySelector('rect')?.getAttribute('fill')).toBe('#1E3448');
    expect(svgs[0].querySelector('circle')?.getAttribute('fill')).toBe('#DEC27D');
    expect(svgs[1].getAttribute('width')).toBe('28');
    expect(svgs[1].querySelector('rect')?.getAttribute('fill')).toBe('#FFFFFF');
  });
});

@Component({
  standalone: true,
  imports: [TabsComponent],
  template: `
    <ui-tabs [items]="items" [activeId]="activo()" (tabChange)="cambio($event)" />
  `,
})
class TabsHostComponent {
  readonly activo = signal('jornadas');
  readonly ultimoCambio = signal<string | null>(null);
  readonly items: UiTabItem[] = [
    { id: 'jornadas', label: 'Jornadas' },
    { id: 'reservas', label: 'Mis reservas', badge: 2 },
    { id: 'bonos', label: 'Mis bonos' },
  ];

  cambio(id: string): void {
    this.ultimoCambio.set(id);
    this.activo.set(id);
  }
}

describe('uiTabs', () => {
  let fixture: ComponentFixture<TabsHostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [TabsHostComponent] }).compileComponents();
    fixture = TestBed.createComponent(TabsHostComponent);
    fixture.detectChanges();
  });

  it('deberia_cambiar_de_pestana_activa_al_pulsar', () => {
    const tabs = fixture.nativeElement.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    tabs[1].click();
    fixture.detectChanges();

    expect(fixture.componentInstance.ultimoCambio()).toBe('reservas');
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(tabs[0].getAttribute('aria-selected')).toBe('false');
  });

  it('deberia_navegar_con_flechas_y_activar_la_pestana_siguiente', () => {
    const tablist = fixture.nativeElement.querySelector<HTMLElement>('[role="tablist"]')!;
    const tabs = fixture.nativeElement.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    tabs[0].focus();

    tablist.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    fixture.detectChanges();

    expect(fixture.componentInstance.ultimoCambio()).toBe('reservas');
    expect(document.activeElement).toBe(tabs[1]);
  });
});

@Component({
  standalone: true,
  imports: [DialogComponent],
  template: `
    <ui-dialog [open]="abierto()" title="Cancelar reserva" description="Esta acción no se puede deshacer" (closed)="abierto.set(false)">
      <p>Contenido del diálogo</p>
    </ui-dialog>
  `,
})
class DialogHostComponent {
  readonly abierto = signal(true);
}

describe('uiDialog', () => {
  let fixture: ComponentFixture<DialogHostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [DialogHostComponent] }).compileComponents();
    fixture = TestBed.createComponent(DialogHostComponent);
    fixture.detectChanges();
  });

  it('deberia_abrir_con_role_dialog_y_titulo_accesible', () => {
    const dialogo = fixture.nativeElement.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialogo).not.toBeNull();
    expect(dialogo.getAttribute('aria-modal')).toBe('true');
    expect(fixture.nativeElement.textContent).toContain('Cancelar reserva');
  });

  it('deberia_cerrarse_al_pulsar_escape', async () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.abierto()).toBe(false);
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });

  it('deberia_cerrarse_al_pulsar_el_backdrop', () => {
    const backdrop = fixture.nativeElement.querySelector<HTMLElement>('[data-testid="ui-dialog-backdrop"]')!;
    backdrop.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.abierto()).toBe(false);
  });

  it('deberia_evitar_desbordamiento_horizontal_y_ocultar_tooltip_nativo_del_host', () => {
    const host = fixture.nativeElement.querySelector<HTMLElement>('ui-dialog')!;
    const dialogo = fixture.nativeElement.querySelector<HTMLElement>('[role="dialog"]')!;
    const titulo = dialogo.querySelector<HTMLElement>('h2')!;
    const cuerpo = fixture.nativeElement.querySelector<HTMLElement>('[data-testid="ui-dialog-body"]')!;

    expect(host.getAttribute('title')).toBeNull();
    expect(titulo.textContent).toContain('Cancelar reserva');
    expect(dialogo.classList.contains('overflow-hidden')).toBe(true);
    expect(cuerpo).not.toBeNull();
    expect(cuerpo.classList.contains('min-w-0')).toBe(true);
    expect(cuerpo.classList.contains('overflow-x-hidden')).toBe(true);
  });
});

@Component({
  standalone: true,
  imports: [AlertComponent],
  template: `
    <ui-alert tone="error" title="No hay plazas">La jornada se ha completado.</ui-alert>
    <ui-alert tone="success">Acceso permitido.</ui-alert>
  `,
})
class AlertHostComponent {}

describe('uiAlert', () => {
  it('deberia_usar_role_alert_en_error_y_role_status_en_success', async () => {
    await TestBed.configureTestingModule({ imports: [AlertHostComponent] }).compileComponents();
    const fixture = TestBed.createComponent(AlertHostComponent);
    fixture.detectChanges();

    const alertas = fixture.nativeElement.querySelectorAll<HTMLElement>('ui-alert [data-alert]');
    expect(alertas[0].getAttribute('role')).toBe('alert');
    expect(alertas[0].textContent).toContain('No hay plazas');
    expect(alertas[1].getAttribute('role')).toBe('status');
    expect(alertas[0].querySelector('svg')).not.toBeNull();
  });
});

@Component({
  standalone: true,
  imports: [AforoBarComponent],
  template: `
    <ui-aforo-bar [ocupadas]="50" [maximo]="100" estado="ABIERTO" />
    <ui-aforo-bar [ocupadas]="100" [maximo]="100" estado="ABIERTO" />
    <ui-aforo-bar [ocupadas]="10" [maximo]="100" estado="CERRADO" />
  `,
})
class AforoHostComponent {}

@Component({
  standalone: true,
  imports: [AforoBarComponent],
  template: `<ui-aforo-bar [ocupadas]="85" [maximo]="100" estado="ABIERTO" />`,
})
class AforoWarningHostComponent {}

describe('uiAforoBar', () => {
  it('deberia_colorear_segun_plazas_libres_y_exponer_aria_progressbar', async () => {
    await TestBed.configureTestingModule({ imports: [AforoHostComponent] }).compileComponents();
    const fixture = TestBed.createComponent(AforoHostComponent);
    fixture.detectChanges();

    const barras = fixture.nativeElement.querySelectorAll<HTMLElement>('ui-aforo-bar [data-tone]');
    expect(barras[0].dataset['tone']).toBe('success');
    expect(barras[1].dataset['tone']).toBe('destructive');
    expect(barras[2].dataset['tone']).toBe('destructive');

    const progreso = fixture.nativeElement.querySelector<HTMLElement>('[role="progressbar"]')!;
    expect(progreso.getAttribute('aria-valuenow')).toBe('50');
    expect(progreso.getAttribute('aria-valuemax')).toBe('100');
  });

  it('deberia_marcar_warning_cuando_quedan_20_por_ciento_o_menos_de_plazas', async () => {
    await TestBed.resetTestingModule();
    await TestBed.configureTestingModule({ imports: [AforoWarningHostComponent] }).compileComponents();
    const fixture = TestBed.createComponent(AforoWarningHostComponent);
    fixture.detectChanges();

    const tono = fixture.nativeElement.querySelector<HTMLElement>('ui-aforo-bar [data-tone]');
    expect(tono.dataset['tone']).toBe('warning');
  });
});

@Component({
  standalone: true,
  imports: [PlazasStepperComponent],
  template: `
    <ui-plazas-stepper [value]="valor()" [max]="3" (valueChange)="valor.set($event)" />
  `,
})
class StepperHostComponent {
  readonly valor = signal(1);
}

describe('uiPlazasStepper', () => {
  let fixture: ComponentFixture<StepperHostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [StepperHostComponent] }).compileComponents();
    fixture = TestBed.createComponent(StepperHostComponent);
    fixture.detectChanges();
  });

  it('deberia_incrementar_y_decrementar_dentro_del_rango_permitido', () => {
    const [menos, mas] = fixture.nativeElement.querySelectorAll<HTMLButtonElement>('button');
    mas.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.valor()).toBe(2);

    menos.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.valor()).toBe(1);
    expect(menos.disabled).toBe(true);
  });

  it('deberia_respetar_el_tope_de_4_y_el_max_recibido', () => {
    fixture.componentInstance.valor.set(3);
    fixture.detectChanges();

    const [, mas] = fixture.nativeElement.querySelectorAll<HTMLButtonElement>('button');
    expect(mas.disabled).toBe(true);
  });
});

@Component({
  standalone: true,
  imports: [SkeletonComponent],
  template: `<ui-skeleton variant="qr" />`,
})
class SkeletonHostComponent {}

describe('uiSkeleton', () => {
  it('deberia_ser_aria_hidden_y_respetar_la_variante', async () => {
    await TestBed.configureTestingModule({ imports: [SkeletonHostComponent] }).compileComponents();
    const fixture = TestBed.createComponent(SkeletonHostComponent);
    fixture.detectChanges();

    const skeleton = fixture.nativeElement.querySelector<HTMLElement>('ui-skeleton [data-skeleton]')!;
    expect(skeleton.getAttribute('aria-hidden')).toBe('true');
    expect(skeleton.dataset['variant']).toBe('qr');
  });
});
