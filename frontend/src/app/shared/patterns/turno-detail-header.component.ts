import { Component, computed, effect, input, output, signal } from '@angular/core';
import { ArrowLeft, ChevronRight, Clock, LucideAngularModule } from 'lucide-angular';
import { TurnoResponse } from '../../turnos/turnos.models';
import { BadgeComponent, ButtonDirective, UiBadgeTone } from '../ui';

interface FotoGaleria {
  src: string;
  alt: string;
}

const FORMATO_FECHA_LARGA = new Intl.DateTimeFormat('es-ES', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const FORMATO_FECHA_CORTA = new Intl.DateTimeFormat('es-ES', {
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

@Component({
  selector: 'app-turno-detail-header',
  standalone: true,
  imports: [BadgeComponent, ButtonDirective, LucideAngularModule],
  template: `
    <header class="grid gap-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          uiButton
          variant="ghost"
          size="sm"
          class="-ms-2"
          data-testid="btn-volver-turnos"
          (click)="volver.emit()"
        >
          <lucide-icon [img]="arrowLeftIcon" [size]="16" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
          <span>Volver a turnos</span>
        </button>

        <nav aria-label="Ruta de navegación" class="flex flex-wrap items-center gap-1.5 text-[13px] font-medium text-[var(--ink-muted)]">
          <span>Turnos</span>
          <lucide-icon [img]="chevronRightIcon" [size]="14" [strokeWidth]="2" [absoluteStrokeWidth]="true" aria-hidden="true" />
          <span>{{ fechaLarga() }}</span>
          <lucide-icon [img]="chevronRightIcon" [size]="14" [strokeWidth]="2" [absoluteStrokeWidth]="true" aria-hidden="true" />
          <span class="font-semibold text-[var(--ink)]">{{ tituloFranja() }}</span>
        </nav>
      </div>

      <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div class="grid gap-2">
          <h1 class="text-[clamp(1.625rem,3.2vw,2.25rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-[var(--ink)]">
            {{ tituloFranja() }} · {{ fechaCorta() }}
          </h1>

          <div class="flex flex-wrap items-center gap-3">
            <ui-badge [tone]="estadoVisual().tone" [dot]="true">{{ estadoVisual().label }}</ui-badge>
            <span class="inline-flex items-center gap-1.5 text-[15px] font-medium tabular-nums text-[var(--ink-muted)]">
              <lucide-icon [img]="clockIcon" [size]="16" [strokeWidth]="1.5" [absoluteStrokeWidth]="true" />
              <span>{{ turno().horaInicio }} – {{ turno().horaFin }}</span>
            </span>
          </div>
        </div>

        <div
          class="inline-flex flex-col items-start rounded-[16px] border border-[var(--border)] bg-[var(--surface)] px-5 py-3.5 shadow-[var(--shadow-card)] sm:items-end"
          data-testid="turno-kpi-plazas"
        >
          <p class="tabular-nums leading-none">
            <span class="text-[1.75rem] font-extrabold tracking-[-0.03em] text-[var(--ink)]">
              {{ turno().plazasLibres }}
            </span>
            <span class="text-[1.0625rem] font-semibold text-[var(--ink-muted)]">
              / {{ turno().aforoMaximo }}
            </span>
          </p>
          <span class="mt-1 text-[13px] font-semibold text-[var(--ink-muted)]">
            {{ turno().plazasLibres === 1 ? 'plaza libre' : 'plazas libres' }}
          </span>
        </div>
      </div>

      <div class="grid gap-3">
        <div
          class="relative aspect-[16/9] max-h-[380px] w-full overflow-hidden rounded-[16px] bg-gradient-to-br from-[#0B5D73]/15 via-[#E4F2F6] to-[#EDF3F6]"
        >
          @if (!imagenFallida(fotoActiva().src)) {
            <img
              [src]="fotoActiva().src"
              [alt]="fotoActiva().alt"
              fetchpriority="high"
              class="h-full w-full rounded-[16px] object-cover img-outline"
              data-testid="galeria-foto-principal"
              (error)="marcarImagenFallida(fotoActiva().src)"
            />
          } @else {
            <div class="flex h-full w-full items-center justify-center p-6 text-center text-[15px] font-semibold text-[var(--primary-hover)]">
              {{ tituloFranja() }} · Piscina municipal ChapuzónBarrio
            </div>
          }
        </div>

        <div class="grid grid-cols-4 gap-2.5 sm:gap-3" role="group" aria-label="Miniaturas de la piscina">
          @for (foto of fotos(); track foto.src) {
            <button
              type="button"
              class="relative aspect-[16/10] overflow-hidden rounded-[12px] bg-[var(--surface-subtle)] transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2"
              [class.ring-2]="fotoActivaIndex() === $index"
              [class.ring-[var(--primary)]]="fotoActivaIndex() === $index"
              [class.ring-offset-2]="fotoActivaIndex() === $index"
              [class.ring-offset-[var(--background)]]="fotoActivaIndex() === $index"
              [class.opacity-80]="fotoActivaIndex() !== $index"
              [class.hover:opacity-100]="fotoActivaIndex() !== $index"
              [attr.aria-label]="'Ver fotografía ' + ($index + 1) + ': ' + foto.alt"
              [attr.aria-pressed]="fotoActivaIndex() === $index"
              data-testid="galeria-miniatura"
              (click)="seleccionarFoto($index)"
            >
              @if (!imagenFallida(foto.src)) {
                <img
                  [src]="foto.src"
                  [alt]="foto.alt"
                  loading="lazy"
                  class="h-full w-full rounded-[12px] object-cover img-outline"
                  (error)="marcarImagenFallida(foto.src)"
                />
              } @else {
                <span class="block h-full w-full rounded-[12px] bg-gradient-to-br from-[#0B5D73]/20 to-[#E4F2F6]"></span>
              }
            </button>
          }
        </div>
      </div>
    </header>
  `,
})
export class TurnoDetailHeaderComponent {
  readonly turno = input.required<TurnoResponse>();
  readonly volver = output<void>();

  readonly fotoActivaIndex = signal(0);
  private readonly imagenesFallidas = signal<Set<string>>(new Set());

  readonly arrowLeftIcon = ArrowLeft;
  readonly chevronRightIcon = ChevronRight;
  readonly clockIcon = Clock;

  readonly tituloFranja = computed(() =>
    this.turno().franja === 'MANANA' ? 'Turno de mañana' : 'Turno de tarde',
  );

  readonly fechaLarga = computed(() =>
    capitalizarPrimera(FORMATO_FECHA_LARGA.format(parsearFechaLocal(this.turno().fecha))),
  );

  readonly fechaCorta = computed(() =>
    FORMATO_FECHA_CORTA.format(parsearFechaLocal(this.turno().fecha)),
  );

  readonly estadoVisual = computed<{ tone: UiBadgeTone; label: string }>(() => {
    const actual = this.turno();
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

  readonly fotos = computed<FotoGaleria[]>(() => {
    const esManana = this.turno().franja === 'MANANA';
    return [
      {
        src: esManana ? '/images/pool-turno-manana.jpg' : '/images/pool-turno-tarde.jpg',
        alt: esManana
          ? 'Piscina municipal iluminada durante el turno de mañana'
          : 'Piscina municipal con luz cálida de tarde',
      },
      {
        src: '/images/pool-gallery-1.jpg',
        alt: 'Vaso principal de la piscina municipal al aire libre',
      },
      {
        src: '/images/pool-gallery-2.jpg',
        alt: 'Zona de descanso y solárium junto al agua',
      },
      {
        src: '/images/pool-gallery-3.jpg',
        alt: 'Calles de nado con agua limpia y despejada',
      },
    ];
  });

  readonly fotoActiva = computed(() => this.fotos()[this.fotoActivaIndex()] ?? this.fotos()[0]);

  constructor() {
    effect(() => {
      this.turno().id;
      this.fotoActivaIndex.set(0);
    });
  }

  seleccionarFoto(indice: number): void {
    this.fotoActivaIndex.set(indice);
  }

  imagenFallida(src: string): boolean {
    return this.imagenesFallidas().has(src);
  }

  marcarImagenFallida(src: string): void {
    this.imagenesFallidas.update((actual) => {
      const siguiente = new Set(actual);
      siguiente.add(src);
      return siguiente;
    });
  }
}
