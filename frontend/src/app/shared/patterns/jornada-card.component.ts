import { Component, computed, input, output, signal } from '@angular/core';
import { Clock, LucideAngularModule, Users } from 'lucide-angular';
import { JornadaResponse } from '../../jornadas/jornadas.models';
import { fotoPrincipalJornada } from '../jornada-foto.util';
import { AforoBarComponent, BadgeComponent, ButtonDirective, CardComponent, UiBadgeTone } from '../ui';

const FORMATO_FECHA_CARD = new Intl.DateTimeFormat('es-ES', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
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
    <ui-card [interactive]="true" padding="sm" radius="xl" class="group h-full">
      <article class="flex h-full flex-col">
        <div class="relative aspect-[16/10] w-full overflow-hidden rounded-[12px] bg-gradient-to-br from-[#0B5D73] to-[#1D8AA4] img-outline">
          @if (!fotoOculta()) {
            <img
              [src]="foto().src"
              [alt]="foto().alt"
              loading="lazy"
              class="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.025]"
              (error)="fotoOculta.set(true)"
            />
          }

          <ui-badge
            class="absolute left-3 top-3"
            [tone]="estadoVisual().tone"
            [overlay]="true"
            [dot]="true"
          >
            {{ estadoVisual().texto }}
          </ui-badge>
        </div>

        <div class="flex flex-1 flex-col gap-3 px-2.5 pb-2.5 pt-3.5">
          <h3 class="text-[1.0625rem] font-bold leading-[1.3] tracking-[-0.015em] text-[var(--ink)]">
            {{ titulo() }}
          </h3>

          <ul class="grid gap-1.5 text-[0.9375rem] text-[var(--ink-muted)]">
            <li class="flex items-center gap-2">
              <lucide-icon
                [img]="iconoClock"
                [size]="16"
                [strokeWidth]="1.5"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
                class="shrink-0 text-[var(--ink-muted)]"
              />
              <span class="tabular-nums">{{ horario() }}</span>
            </li>
            <li class="flex items-center gap-2">
              <lucide-icon
                [img]="iconoUsers"
                [size]="16"
                [strokeWidth]="1.5"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
                class="shrink-0 text-[var(--ink-muted)]"
              />
              <span class="tabular-nums">
                {{ jornada().plazasOcupadas }} / {{ jornada().aforoMaximo }} ocupadas
              </span>
            </li>
          </ul>

          <ui-aforo-bar
            [ocupadas]="jornada().plazasOcupadas"
            [maximo]="jornada().aforoMaximo"
            [estado]="jornada().estado"
          />

          <div class="mt-auto flex items-center justify-between gap-3 border-t border-[var(--border)] pt-3">
            <p class="tabular-nums text-[0.9375rem] font-bold text-[var(--ink)]">
              @if (disponible()) {
                <span>{{ jornada().plazasLibres }}</span>
                <span class="ml-1 font-medium text-[var(--ink-muted)]">
                  {{ jornada().plazasLibres === 1 ? 'plaza libre' : 'plazas libres' }}
                </span>
              } @else {
                <span class="font-semibold text-[var(--ink-muted)]">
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
              (click)="onSeleccionar()"
            >
              {{ etiquetaBoton() }}
            </button>
          </div>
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
  readonly iconoUsers = Users;

  readonly fotoOculta = signal(false);

  readonly foto = computed(() => fotoPrincipalJornada(this.jornada().fecha));

  readonly titulo = computed(() => {
    const fecha = parsearFechaLocal(this.jornada().fecha);
    if (Number.isNaN(fecha.getTime())) {
      return 'Jornada';
    }
    return capitalizarPrimera(FORMATO_FECHA_CARD.format(fecha));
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
