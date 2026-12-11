import { Component, computed, input, output } from '@angular/core';
import { Clock, LucideAngularModule } from 'lucide-angular';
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
      radius="xl"
      class="group block h-full transition-transform duration-150 ease-out"
      [class.cursor-pointer]="puedeSeleccionar()"
      [class.hover:-translate-y-0.5]="puedeSeleccionar()"
      (click)="onSeleccionar()"
    >
      <article class="flex h-full flex-col gap-4" [attr.aria-label]="titulo()">
        <header class="flex items-start justify-between gap-3">
          <div class="flex items-center gap-3.5 min-w-0">
            <div
              [class]="clasesCalendario()"
              aria-hidden="true"
            >
              <span class="text-[1.25rem] font-extrabold leading-none tracking-[-0.02em]">
                {{ diaNumero() }}
              </span>
              <span class="mt-0.5 text-[0.6875rem] font-bold uppercase tracking-[0.06em]">
                {{ mesCorto() }}
              </span>
            </div>

            <div class="min-w-0">
              <h3 class="truncate text-[1.0625rem] font-bold leading-[1.25] tracking-[-0.015em] text-[var(--ink)]">
                {{ diaSemana() }}
              </h3>
              <p class="sr-only">{{ titulo() }}</p>
              <p class="mt-1 flex items-center gap-1.5 text-[0.875rem] text-[var(--ink-muted)]">
                <lucide-icon
                  [img]="iconoClock"
                  [size]="14"
                  [strokeWidth]="1.75"
                  [absoluteStrokeWidth]="true"
                  aria-hidden="true"
                  class="shrink-0 text-[var(--ink-muted)]"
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

        <ui-aforo-bar
          [ocupadas]="jornada().plazasOcupadas"
          [maximo]="jornada().aforoMaximo"
          [estado]="jornada().estado"
        />

        <div class="mt-auto flex items-center justify-between gap-3 border-t border-[var(--border)] pt-3.5">
          <p class="text-[0.875rem] font-medium text-[var(--ink-muted)]">
            @if (disponible()) {
              <span>Jornada única</span>
            } @else {
              <span class="font-semibold">
                {{ jornada().estado === 'CERRADO' ? 'Jornada cerrada' : 'Sin plazas libres' }}
              </span>
            }
          </p>

          <button
            type="button"
            uiButton
            [variant]="disponible() ? 'primary' : 'secondary'"
            size="md"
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
    () => `${this.jornada().horaInicio.slice(0, 5)} – ${this.jornada().horaFin.slice(0, 5)}`,
  );

  readonly estadoVisual = computed<EstadoVisualJornada>(() => {
    const actual = this.jornada();
    if (actual.estado === 'CERRADO') {
      return { tone: 'closed', texto: 'Cerrado' };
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
    this.disponible()
      ? 'flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-[14px] border border-[#0B5D73]/20 bg-[#0B5D73]/8 text-[#0B5D73] tabular-nums transition-colors'
      : 'flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-[14px] border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--ink-muted)] tabular-nums transition-colors',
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
