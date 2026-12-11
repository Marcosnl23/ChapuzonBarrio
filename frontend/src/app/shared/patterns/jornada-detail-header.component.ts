import { Component, computed, input, output } from '@angular/core';
import { ArrowLeft, Clock, LucideAngularModule } from 'lucide-angular';
import { JornadaResponse } from '../../jornadas/jornadas.models';
import { AforoBarComponent, BadgeComponent, ButtonDirective, UiBadgeTone } from '../ui';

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
  imports: [AforoBarComponent, BadgeComponent, ButtonDirective, LucideAngularModule],
  template: `
    <header class="grid gap-4">
      <div>
        <button
          type="button"
          uiButton
          variant="ghost"
          size="sm"
          class="-ms-2"
          data-testid="btn-volver-jornadas"
          (click)="volver.emit()"
        >
          <lucide-icon [img]="arrowLeftIcon" [size]="16" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
          <span>Volver a jornadas</span>
        </button>
      </div>

      <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div class="grid gap-2">
          <h1 class="text-[clamp(1.625rem,3vw,2.125rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-[var(--ink)]">
            {{ fechaLarga() }}
          </h1>

          <div class="flex flex-wrap items-center gap-3">
            <ui-badge [tone]="estadoVisual().tone" [dot]="true">{{ estadoVisual().label }}</ui-badge>
            <span class="inline-flex items-center gap-1.5 text-[15px] font-medium tabular-nums text-[var(--ink-muted)]">
              <lucide-icon [img]="clockIcon" [size]="16" [strokeWidth]="1.5" [absoluteStrokeWidth]="true" />
              <span>{{ horario() }}</span>
            </span>
          </div>
        </div>

        <div
          class="grid min-w-[220px] gap-2 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 shadow-[var(--shadow-card)]"
          data-testid="jornada-kpi-plazas"
        >
          <div class="flex items-baseline justify-between gap-3">
            <p class="tabular-nums leading-none">
              <span class="text-[1.5rem] font-extrabold tracking-[-0.03em] text-[var(--ink)]">
                {{ jornada().plazasLibres }}
              </span>
              <span class="text-[0.9375rem] font-semibold text-[var(--ink-muted)]">
                / {{ jornada().aforoMaximo }}
              </span>
            </p>
            <span class="text-[12px] font-semibold text-[var(--ink-muted)]">
              {{ jornada().plazasLibres === 1 ? 'plaza libre' : 'plazas libres' }}
            </span>
          </div>

          <ui-aforo-bar
            [ocupadas]="jornada().plazasOcupadas"
            [maximo]="jornada().aforoMaximo"
            [estado]="jornada().estado"
            [mostrarTexto]="false"
          />
        </div>
      </div>
    </header>
  `,
})
export class JornadaDetailHeaderComponent {
  readonly jornada = input.required<JornadaResponse>();
  readonly volver = output<void>();

  readonly arrowLeftIcon = ArrowLeft;
  readonly clockIcon = Clock;

  readonly fechaLarga = computed(() =>
    capitalizarPrimera(FORMATO_FECHA_LARGA.format(parsearFechaLocal(this.jornada().fecha))),
  );

  readonly horario = computed(
    () => `${formatearHora(this.jornada().horaInicio)} – ${formatearHora(this.jornada().horaFin)}`,
  );

  readonly estadoVisual = computed<{ tone: UiBadgeTone; label: string }>(() => {
    const actual = this.jornada();
    if (actual.estado === 'CERRADO') {
      return { tone: 'closed', label: 'Cerrado' };
    }
    if (actual.plazasLibres === 0) {
      return { tone: 'closed', label: 'Completo' };
    }
    if (actual.aforoMaximo > 0 && actual.plazasLibres / actual.aforoMaximo <= 0.2) {
      return { tone: 'warning', label: 'Últimas plazas' };
    }
    return { tone: 'open', label: 'Abierto' };
  });
}
