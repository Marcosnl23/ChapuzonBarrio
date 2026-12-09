import { Component, computed, input, output } from '@angular/core';
import { Calendar, Check, LucideAngularModule, Sun, Sunset } from 'lucide-angular';
import { FranjaTurno, formatearFechaIso, sumarDias } from '../../turnos/turnos.models';

export type FiltroFranja = 'TODAS' | FranjaTurno;

interface DiaRapido {
  iso: string;
  etiqueta: string;
  detalle: string;
}

const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function parsearFechaLocal(fechaIso: string): Date {
  const [anio, mes, dia] = fechaIso.split('-').map(Number);
  return new Date(anio, mes - 1, dia);
}

@Component({
  selector: 'app-quick-filter-strip',
  standalone: true,
  imports: [LucideAngularModule],
  template: `
    <section
      aria-label="Filtros rápidos de fecha y franja"
      class="rounded-[20px] border border-transparent bg-[var(--surface)] p-3 shadow-[var(--shadow-card)]"
    >
      <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          class="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none]"
          role="group"
          aria-label="Seleccionar día"
        >
          @for (dia of diasRapidos(); track dia.iso) {
            <button
              type="button"
              [attr.data-fecha]="dia.iso"
              [attr.aria-pressed]="fecha() === dia.iso"
              (click)="seleccionarFecha(dia.iso)"
              [class]="clasesChipFecha(fecha() === dia.iso)"
            >
              <span class="font-semibold">{{ dia.etiqueta }}</span>
              <span
                [class]="
                  fecha() === dia.iso
                    ? 'tabular-nums text-[12px] text-white/85'
                    : 'tabular-nums text-[12px] text-[var(--ink-muted)]'
                "
              >
                {{ dia.detalle }}
              </span>
            </button>
          }

          <div class="relative shrink-0">
            <label class="sr-only" for="quick-filter-date">Elegir otra fecha</label>
            <lucide-icon
              [img]="iconoCalendar"
              [size]="16"
              [strokeWidth]="2"
              [absoluteStrokeWidth]="true"
              aria-hidden="true"
              class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]"
            />
            <input
              id="quick-filter-date"
              type="date"
              [value]="fecha()"
              (change)="alCambiarFechaInput($event)"
              aria-label="Elegir otra fecha"
              class="min-h-11 cursor-pointer rounded-full border border-[var(--border-strong)] bg-[var(--surface)] pl-9 pr-3.5 text-[13px] font-semibold text-[var(--ink)] tabular-nums transition-colors duration-150 hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            />
          </div>
        </div>

        <div class="hidden h-7 w-px shrink-0 bg-[var(--border)] lg:block" aria-hidden="true"></div>

        <div
          class="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none]"
          role="group"
          aria-label="Filtrar por franja y disponibilidad"
        >
          <button
            type="button"
            data-franja="TODAS"
            [attr.aria-pressed]="franja() === 'TODAS'"
            (click)="franjaChange.emit('TODAS')"
            [class]="clasesChipFiltro(franja() === 'TODAS')"
          >
            Todas
          </button>

          <button
            type="button"
            data-franja="MANANA"
            [attr.aria-pressed]="franja() === 'MANANA'"
            (click)="franjaChange.emit('MANANA')"
            [class]="clasesChipFiltro(franja() === 'MANANA')"
          >
            <lucide-icon
              [img]="iconoSun"
              [size]="16"
              [strokeWidth]="2"
              [absoluteStrokeWidth]="true"
              aria-hidden="true"
            />
            <span>Mañana</span>
          </button>

          <button
            type="button"
            data-franja="TARDE"
            [attr.aria-pressed]="franja() === 'TARDE'"
            (click)="franjaChange.emit('TARDE')"
            [class]="clasesChipFiltro(franja() === 'TARDE')"
          >
            <lucide-icon
              [img]="iconoSunset"
              [size]="16"
              [strokeWidth]="2"
              [absoluteStrokeWidth]="true"
              aria-hidden="true"
            />
            <span>Tarde</span>
          </button>

          <button
            type="button"
            data-filtro-plazas
            [attr.aria-pressed]="soloConPlazas()"
            (click)="soloConPlazasChange.emit(!soloConPlazas())"
            [class]="clasesChipFiltro(soloConPlazas())"
          >
            @if (soloConPlazas()) {
              <lucide-icon
                [img]="iconoCheck"
                [size]="15"
                [strokeWidth]="2.5"
                [absoluteStrokeWidth]="true"
                aria-hidden="true"
              />
            }
            <span>Con plazas</span>
          </button>
        </div>
      </div>
    </section>
  `,
})
export class QuickFilterStripComponent {
  readonly fecha = input.required<string>();
  readonly franja = input<FiltroFranja>('TODAS');
  readonly soloConPlazas = input<boolean>(false);
  readonly fechaBase = input<string>(formatearFechaIso(new Date()));

  readonly fechaChange = output<string>();
  readonly franjaChange = output<FiltroFranja>();
  readonly soloConPlazasChange = output<boolean>();

  readonly iconoCalendar = Calendar;
  readonly iconoSun = Sun;
  readonly iconoSunset = Sunset;
  readonly iconoCheck = Check;

  readonly diasRapidos = computed<DiaRapido[]>(() => {
    const base = this.fechaBase();
    return [0, 1, 2, 3, 4, 5].map((offset) => {
      const iso = sumarDias(base, offset);
      const fechaDate = parsearFechaLocal(iso);
      const etiqueta =
        offset === 0 ? 'Hoy' : offset === 1 ? 'Mañana' : DIAS_CORTOS[fechaDate.getDay()];
      const detalle = `${fechaDate.getDate()} ${MESES_CORTOS[fechaDate.getMonth()]}`;
      return { iso, etiqueta, detalle };
    });
  });

  seleccionarFecha(iso: string): void {
    if (iso !== this.fecha()) {
      this.fechaChange.emit(iso);
    }
  }

  alCambiarFechaInput(event: Event): void {
    const valor = (event.target as HTMLInputElement).value;
    if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
      this.fechaChange.emit(valor);
    }
  }

  clasesChipFecha(activo: boolean): string {
    const base =
      'inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[13px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]';
    return activo
      ? `${base} border-[var(--primary)] bg-[var(--primary)] text-white`
      : `${base} border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--ink)] hover:border-[var(--border-strong)] hover:bg-[var(--primary-soft)]`;
  }

  clasesChipFiltro(activo: boolean): string {
    const base =
      'inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]';
    return activo
      ? `${base} border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]`
      : `${base} border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]`;
  }
}
