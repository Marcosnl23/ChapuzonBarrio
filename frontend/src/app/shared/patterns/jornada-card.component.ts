import { Component, computed, input, output } from '@angular/core';
import { Clock, LucideAngularModule } from 'lucide-angular';
import { formatearEuros } from '../../bonos/bonos.models';
import { JornadaResponse } from '../../jornadas/jornadas.models';
import { AforoBarComponent, BadgeComponent, ButtonDirective, CardComponent, UiBadgeTone } from '../ui';

const FORMATO_FECHA_CARD = new Intl.DateTimeFormat('es-ES', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const FORMATO_DIA_SEMANA = new Intl.DateTimeFormat('es-ES', {
  weekday: 'long',
});

const FORMATO_MES_CORTO = new Intl.DateTimeFormat('es-ES', {
  month: 'short',
});

interface EstadoVisualJornada {
  tone: UiBadgeTone;
  texto: string;
}

function capitalizarPrimera(texto: string): string {
  return texto.length > 0 ? texto.charAt(0).toUpperCase() + texto.slice(1) : texto;
}

function parsearFechaLocal(fechaIso: string): Date {
  const [anio, mes, dia] = fechaIso.split('-').map(Number);
  return new Date(anio, mes - 1, dia);
}

@Component({
  selector: 'app-jornada-card',
  standalone: true,
  imports: [
    LucideAngularModule,
    AforoBarComponent,
    BadgeComponent,
    ButtonDirective,
    CardComponent,
  ],
  template: `
    <ui-card
      [interactive]="puedeSeleccionar()"
      padding="md"
      radius="lg"
      class="group block h-full"
      [class.cursor-pointer]="puedeSeleccionar()"
      (click)="onSeleccionar()"
    >
      <article class="flex h-full flex-col gap-4" [attr.aria-label]="titulo()">
        <header class="flex items-start justify-between gap-2.5">
          <div class="flex min-w-0 items-center gap-3">
            <div [class]="clasesCalendario()" aria-hidden="true">
              <span
                class="font-display text-[19px] font-extrabold leading-[1.15]"
                [class.text-[var(--ink)]]="disponible()"
                [class.text-[var(--ink-muted)]]="!disponible()"
              >
                {{ diaNumero() }}
              </span>
              <span class="text-[10px] font-bold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                {{ mesCorto() }}
              </span>
            </div>

            <div class="min-w-0">
              <h3
                class="font-display truncate text-[18px] font-bold leading-[1.2] tracking-[-0.015em]"
                [class.text-[var(--ink)]]="jornada().estado !== 'CERRADO'"
                [class.text-[var(--ink-muted)]]="jornada().estado === 'CERRADO'"
              >
                {{ diaSemana() }}
              </h3>
              <p class="sr-only">{{ titulo() }}</p>
              <p class="mt-0.5 flex items-center gap-1.5 text-[13px] text-[var(--ink-muted)]">
                <lucide-icon
                  [img]="iconoClock"
                  [size]="14"
                  [strokeWidth]="1.8"
                  [absoluteStrokeWidth]="true"
                  aria-hidden="true"
                  class="shrink-0"
                />
                <span class="tabular-nums">{{ horario() }}</span>
              </p>
            </div>
          </div>

          <ui-badge
            class="shrink-0"
            [tone]="estadoVisual().tone"
            [dot]="true"
          >
            {{ estadoVisual().texto }}
          </ui-badge>
        </header>

        <div class="flex flex-col gap-2">
          <div class="flex items-baseline justify-between gap-2">
            @if (jornada().estado === 'CERRADO') {
              <span class="text-[13px] font-semibold text-[var(--ink-muted)]">Jornada cerrada</span>
            } @else if (jornada().plazasLibres <= 0) {
              <span class="text-[13px] font-bold tabular-nums text-[var(--destructive)]">0 plazas libres</span>
            } @else {
              <span class="text-[13px] font-bold tabular-nums text-[var(--ink)]">
                {{ jornada().plazasLibres }} {{ jornada().plazasLibres === 1 ? 'plaza libre' : 'plazas libres' }}
              </span>
            }
            <span class="text-[13px] font-medium tabular-nums text-[var(--ink-muted)]">
              {{ jornada().plazasOcupadas }} / {{ jornada().aforoMaximo }}
            </span>
          </div>

          <ui-aforo-bar
            [ocupadas]="jornada().plazasOcupadas"
            [maximo]="jornada().aforoMaximo"
            [estado]="jornada().estado"
            [mostrarTexto]="false"
          />
        </div>

        <div class="mt-auto flex items-center justify-between gap-3 border-t border-[var(--border)] pt-3.5">
          @if (jornada().estado === 'CERRADO') {
            <p class="text-[13px] font-medium text-[var(--ink-muted)]">No disponible</p>
          } @else {
            <p class="flex items-baseline gap-1 tabular-nums">
              <span
                class="font-display text-[18px] font-bold leading-5.5"
                [class.text-[var(--ink)]]="disponible()"
                [class.text-[var(--ink-muted)]]="!disponible()"
              >
                {{ precioFormateado() }}
              </span>
              <span class="text-[12px] text-[var(--ink-muted)]">/ plaza</span>
            </p>
          }

          <button
            type="button"
            uiButton
            [variant]="disponible() ? 'primary' : 'secondary'"
            size="sm"
            class="min-h-10 !px-4"
            [class.!border-[var(--border)]]="!puedeSeleccionar()"
            [class.!bg-[var(--surface-subtle)]]="!puedeSeleccionar()"
            [class.!text-[var(--ink-muted)]]="!puedeSeleccionar()"
            data-jornada-cta
            [disabled]="!puedeSeleccionar()"
            (click)="$event.stopPropagation(); onSeleccionar()"
          >
            {{ etiquetaBoton() }}
          </button>
        </div>
      </article>
    </ui-card>
  `,
})
export class JornadaCardComponent {
  readonly jornada = input.required<JornadaResponse>();
  readonly ctaLabel = input<string | null>(null);
  readonly permitirDetalleCerrado = input<boolean>(false);

  readonly seleccionar = output<JornadaResponse>();

  readonly iconoClock = Clock;

  private readonly fechaLocal = computed(() => parsearFechaLocal(this.jornada().fecha));

  readonly titulo = computed(() => {
    const fecha = this.fechaLocal();
    if (Number.isNaN(fecha.getTime())) {
      return 'Jornada';
    }
    return capitalizarPrimera(FORMATO_FECHA_CARD.format(fecha));
  });

  readonly diaSemana = computed(() => {
    const fecha = this.fechaLocal();
    if (Number.isNaN(fecha.getTime())) {
      return 'Jornada';
    }
    return capitalizarPrimera(FORMATO_DIA_SEMANA.format(fecha));
  });

  readonly diaNumero = computed(() => {
    const fecha = this.fechaLocal();
    if (Number.isNaN(fecha.getTime())) {
      return '--';
    }
    return String(fecha.getDate());
  });

  readonly mesCorto = computed(() => {
    const fecha = this.fechaLocal();
    if (Number.isNaN(fecha.getTime())) {
      return '';
    }
    return FORMATO_MES_CORTO.format(fecha).replace(/\.$/, '').toUpperCase();
  });

  readonly horario = computed(
    () => `${this.jornada().horaInicio.slice(0, 5)}–${this.jornada().horaFin.slice(0, 5)}`,
  );

  readonly precioFormateado = computed(() =>
    formatearEuros(this.jornada().precioEntradaCentimos ?? 0),
  );

  readonly estadoVisual = computed<EstadoVisualJornada>(() => {
    const actual = this.jornada();
    if (actual.estado === 'CERRADO') {
      return { tone: 'neutral', texto: 'Cerrado' };
    }
    if (actual.plazasLibres <= 0) {
      return { tone: 'closed', texto: 'Completo' };
    }
    const ratio = actual.aforoMaximo > 0 ? actual.plazasLibres / actual.aforoMaximo : 0;
    if (ratio <= 0.2) {
      return { tone: 'warning', texto: 'Últimas plazas' };
    }
    return { tone: 'open', texto: 'Abierto' };
  });

  readonly disponible = computed(
    () => this.jornada().estado === 'ABIERTO' && this.jornada().plazasLibres > 0,
  );

  readonly clasesCalendario = computed(() =>
    this.jornada().estado === 'CERRADO'
      ? 'flex h-[50px] w-12 shrink-0 flex-col items-center justify-center rounded-md border border-[var(--border)] bg-[var(--neutral-soft)] tabular-nums'
      : 'flex h-[50px] w-12 shrink-0 flex-col items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] tabular-nums',
  );

  readonly puedeSeleccionar = computed(
    () => this.disponible() || this.permitirDetalleCerrado(),
  );

  readonly etiquetaBoton = computed(() => {
    const personalizada = this.ctaLabel();
    if (personalizada) {
      return personalizada;
    }
    if (this.disponible()) {
      return 'Reservar';
    }
    if (this.permitirDetalleCerrado()) {
      return 'Ver detalle';
    }
    return this.jornada().estado === 'CERRADO' ? 'Cerrada' : 'Completo';
  });

  onSeleccionar(): void {
    if (!this.puedeSeleccionar()) {
      return;
    }
    this.seleccionar.emit(this.jornada());
  }
}
