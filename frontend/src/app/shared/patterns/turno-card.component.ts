import { Component, computed, input, output, signal } from '@angular/core';
import { Clock, LucideAngularModule, Users } from 'lucide-angular';
import { TurnoResponse } from '../../turnos/turnos.models';
import { AforoBarComponent, BadgeComponent, ButtonDirective, CardComponent, UiBadgeTone } from '../ui';

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

interface EstadoVisualTurno {
  tone: UiBadgeTone;
  texto: string;
}

@Component({
  selector: 'app-turno-card',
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
              [src]="imagenSrc()"
              [alt]="imagenAlt()"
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
          <div class="flex items-baseline justify-between gap-2">
            <h3 class="text-[1.0625rem] font-bold leading-[1.3] tracking-[-0.015em] text-[var(--ink)]">
              {{ titulo() }}
            </h3>
            <span class="shrink-0 tabular-nums text-[13px] font-medium text-[var(--ink-muted)]">
              {{ fechaCorta() }}
            </span>
          </div>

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
                {{ turno().plazasOcupadas }} / {{ turno().aforoMaximo }} ocupadas
              </span>
            </li>
          </ul>

          <ui-aforo-bar
            [ocupadas]="turno().plazasOcupadas"
            [maximo]="turno().aforoMaximo"
            [estado]="turno().estado"
          />

          <div class="mt-auto flex items-center justify-between gap-3 border-t border-[var(--border)] pt-3">
            <p class="tabular-nums text-[0.9375rem] font-bold text-[var(--ink)]">
              @if (disponible()) {
                <span>{{ turno().plazasLibres }}</span>
                <span class="ml-1 font-medium text-[var(--ink-muted)]">
                  {{ turno().plazasLibres === 1 ? 'plaza libre' : 'plazas libres' }}
                </span>
              } @else {
                <span class="font-semibold text-[var(--ink-muted)]">
                  {{ turno().estado === 'CERRADO' ? 'Turno cerrado' : 'Sin plazas libres' }}
                </span>
              }
            </p>

            <button
              type="button"
              uiButton
              [variant]="disponible() ? 'primary' : 'secondary'"
              size="md"
              data-turno-cta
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
export class TurnoCardComponent {
  readonly turno = input.required<TurnoResponse>();
  readonly ctaLabel = input<string | null>(null);
  readonly permitirDetalleCerrado = input<boolean>(false);

  readonly seleccionar = output<TurnoResponse>();

  readonly iconoClock = Clock;
  readonly iconoUsers = Users;

  readonly fotoOculta = signal(false);

  readonly titulo = computed(() =>
    this.turno().franja === 'MANANA' ? 'Turno de mañana' : 'Turno de tarde',
  );

  readonly imagenSrc = computed(() =>
    this.turno().franja === 'MANANA'
      ? '/images/pool-turno-manana.jpg'
      : '/images/pool-turno-tarde.jpg',
  );

  readonly imagenAlt = computed(() =>
    this.turno().franja === 'MANANA'
      ? 'Piscina municipal luminosa en turno de mañana'
      : 'Piscina municipal soleada en turno de tarde',
  );

  readonly horario = computed(
    () => `${this.turno().horaInicio.slice(0, 5)} – ${this.turno().horaFin.slice(0, 5)}`,
  );

  readonly fechaCorta = computed(() => {
    const [, mes, dia] = this.turno().fecha.split('-').map(Number);
    if (!mes || !dia) {
      return this.turno().fecha;
    }
    return `${dia} ${MESES_CORTOS[mes - 1] ?? ''}`.trim();
  });

  readonly estadoVisual = computed<EstadoVisualTurno>(() => {
    const actual = this.turno();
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
    () => this.turno().estado === 'ABIERTO' && this.turno().plazasLibres > 0,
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
    return this.turno().estado === 'CERRADO' ? 'Cerrado' : 'Completo';
  });

  onSeleccionar(): void {
    if (!this.puedeSeleccionar()) {
      return;
    }
    this.seleccionar.emit(this.turno());
  }
}
