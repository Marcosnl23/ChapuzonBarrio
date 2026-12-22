import { Component, computed, input, output } from '@angular/core';
import { ArrowLeft, LucideAngularModule } from 'lucide-angular';
import { formatearEuros } from '../../bonos/bonos.models';
import { JornadaResponse } from '../../jornadas/jornadas.models';
import { BadgeComponent, UiBadgeTone } from '../ui';

const FORMATO_FECHA_LARGA = new Intl.DateTimeFormat('es-ES', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

function capitalizarPrimera(texto: string): string {
  return texto.length > 0 ? texto.charAt(0).toUpperCase() + texto.slice(1) : texto;
}

function parsearFechaLocal(fechaIso: string): Date {
  const [anio, mes, dia] = fechaIso.split('-').map(Number);
  return new Date(anio, mes - 1, dia);
}

function formatearHora(hora: string): string {
  return hora.slice(0, 5);
}

@Component({
  selector: 'app-jornada-detail-header',
  standalone: true,
  imports: [BadgeComponent, LucideAngularModule],
  template: `
    <header class="grid gap-4">
      <div>
        <button
          type="button"
          class="inline-flex cursor-pointer items-center gap-2 rounded-md py-1 text-[14px] font-semibold text-[var(--cobalt)] transition-opacity duration-150 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cobalt)]"
          data-testid="btn-volver-jornadas"
          (click)="volver.emit()"
        >
          <lucide-icon [img]="arrowLeftIcon" [size]="16" [strokeWidth]="2.2" [absoluteStrokeWidth]="true" />
          <span>Volver a días disponibles</span>
        </button>
      </div>

      <div
        class="flex flex-col justify-between gap-5 rounded-lg bg-[var(--cobalt)] px-5 py-5 text-white sm:flex-row sm:items-center sm:px-7 sm:py-6"
      >
        <div class="grid gap-2">
          <div class="flex flex-wrap items-center gap-2.5">
            <ui-badge [tone]="badgeTone()" [dot]="true">{{ estadoVisual().label }}</ui-badge>
            <span class="text-[13px] font-medium tabular-nums text-white/80">
              {{ horario() }} · Jornada diaria continua
            </span>
          </div>

          <h1 class="font-display text-[26px] font-extrabold leading-[1.12] tracking-[-0.03em] text-white sm:text-[32px]">
            {{ fechaLarga() }}
          </h1>
        </div>

        <div class="flex flex-wrap items-center gap-6 sm:gap-7" data-testid="jornada-kpi-plazas">
          <div class="flex flex-col gap-0.5 sm:items-end">
            <p class="font-display tabular-nums leading-none">
              <span class="text-[30px] font-extrabold text-white sm:text-[34px]">
                {{ jornada().plazasLibres }}
              </span>
              <span class="text-[18px] font-semibold text-white/70">
                / {{ jornada().aforoMaximo }}
              </span>
            </p>
            <span class="text-[13px] text-white/80">
              {{ jornada().plazasLibres === 1 ? 'plaza libre' : 'plazas libres' }}
            </span>
          </div>

          <div class="flex flex-col gap-0.5 border-l border-white/20 pl-6 sm:items-end">
            <span class="font-display text-[24px] font-bold leading-tight tabular-nums text-[var(--buoy)] sm:text-[26px]">
              {{ precioTexto() }}
            </span>
            <span class="text-[12px] text-white/75">por plaza</span>
          </div>
        </div>
      </div>
    </header>
  `,
})
export class JornadaDetailHeaderComponent {
  readonly jornada = input.required<JornadaResponse>();
  readonly volver = output<void>();

  readonly arrowLeftIcon = ArrowLeft;

  readonly fechaLarga = computed(() =>
    capitalizarPrimera(FORMATO_FECHA_LARGA.format(parsearFechaLocal(this.jornada().fecha))),
  );

  readonly horario = computed(
    () => `${formatearHora(this.jornada().horaInicio)}–${formatearHora(this.jornada().horaFin)}`,
  );

  readonly precioTexto = computed(() =>
    formatearEuros(this.jornada().precioEntradaCentimos ?? 0),
  );

  readonly estadoVisual = computed<{ tone: UiBadgeTone; label: string }>(() => {
    const actual = this.jornada();
    if (actual.estado === 'CERRADO') {
      return { tone: 'neutral', label: 'Cerrado' };
    }
    if (actual.plazasLibres === 0) {
      return { tone: 'closed', label: 'Completo' };
    }
    if (actual.aforoMaximo > 0 && actual.plazasLibres / actual.aforoMaximo <= 0.2) {
      return { tone: 'warning', label: 'Últimas plazas' };
    }
    return { tone: 'open', label: 'Abierto' };
  });

  readonly badgeTone = computed<UiBadgeTone>(() =>
    this.estadoVisual().tone === 'open' ? 'buoy' : this.estadoVisual().tone,
  );
}
