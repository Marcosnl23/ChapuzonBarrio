import { Component, computed, input, output } from '@angular/core';
import { Calendar, CalendarRange, Check, LucideAngularModule } from 'lucide-angular';
import { formatearFechaIso, sumarDias } from '../../jornadas/jornadas.models';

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
      aria-label="Filtros rápidos de semana y disponibilidad"
      class="rounded-md border border-[var(--border)] bg-[var(--surface)] p-3 sm:px-3.5 sm:py-2.5"
    >
      <div class="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div
          class="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Seleccionar semana"
        >
          <button
            type="button"
            data-testid="filtro-semana-actual"
            [attr.aria-pressed]="esSemanaActual()"
            (click)="seleccionarSemana(0)"
            [class]="clasesChipFecha(esSemanaActual())"
          >
            Esta semana
          </button>

          <button
            type="button"
            data-testid="filtro-semana-siguiente"
            [attr.aria-pressed]="esSemanaSiguiente()"
            (click)="seleccionarSemana(7)"
            [class]="clasesChipFecha(esSemanaSiguiente())"
          >
            Próx. semana
          </button>

          <div class="relative inline-flex min-w-[11.25rem] flex-1 items-center sm:flex-none" data-testid="filtro-fecha-wrap">
            <label class="sr-only" for="quick-filter-date">Elegir fecha de inicio</label>
            <span
              aria-hidden="true"
              class="pointer-events-none absolute left-3.5 z-10 inline-flex items-center transition-colors duration-150"
              [class.text-[var(--primary)]]="esFechaPersonalizada()"
              [class.text-[var(--ink-muted)]]="!esFechaPersonalizada()"
            >
              <lucide-icon [img]="iconoCalendar" [size]="16" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
            </span>
            <input
              id="quick-filter-date"
              type="date"
              [value]="fechaBase()"
              (change)="alCambiarFechaInput($event)"
              aria-label="Elegir fecha de inicio"
              [class]="clasesInputFecha()"
            />
          </div>
        </div>

        <div
          class="flex flex-wrap items-center gap-2.5 sm:gap-3"
          role="group"
          aria-label="Filtrar por disponibilidad"
        >
          <span
            class="hidden min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm bg-[var(--surface-subtle)] px-3 tabular-nums text-[13px] font-semibold text-[var(--ink-muted)] sm:inline-flex"
            data-testid="filtro-rango"
          >
            <lucide-icon
              [img]="iconoRango"
              [size]="15"
              [strokeWidth]="2"
              [absoluteStrokeWidth]="true"
              aria-hidden="true"
            />
            <span>{{ etiquetaRango() }}</span>
          </span>

          <div class="hidden h-[22px] w-px shrink-0 bg-[var(--border)] sm:block" aria-hidden="true"></div>

          <button
            type="button"
            data-filtro-plazas
            [attr.aria-pressed]="soloConPlazas()"
            (click)="soloConPlazasChange.emit(!soloConPlazas())"
            [class]="clasesChipFiltro(soloConPlazas())"
          >
            <span
              aria-hidden="true"
              [class]="
                soloConPlazas()
                  ? 'inline-flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-[3px] border-[1.5px] border-[var(--cobalt)] bg-[var(--cobalt)] text-white'
                  : 'inline-flex h-[15px] w-[15px] shrink-0 rounded-[3px] border-[1.5px] border-[var(--border-strong)] bg-[var(--surface)]'
              "
            >
              @if (soloConPlazas()) {
                <lucide-icon
                  [img]="iconoCheck"
                  [size]="11"
                  [strokeWidth]="3"
                  [absoluteStrokeWidth]="true"
                />
              }
            </span>
            <span>Con plazas</span>
          </button>
        </div>
      </div>
    </section>
  `,
})
export class QuickFilterStripComponent {
  readonly fechaBase = input<string>(formatearFechaIso(new Date()));
  readonly soloConPlazas = input<boolean>(false);

  readonly fechaBaseChange = output<string>();
  readonly soloConPlazasChange = output<boolean>();

  readonly iconoCalendar = Calendar;
  readonly iconoRango = CalendarRange;
  readonly iconoCheck = Check;

  private readonly hoy = formatearFechaIso(new Date());

  readonly esSemanaActual = computed(() => this.fechaBase() === this.hoy);

  readonly esSemanaSiguiente = computed(() => this.fechaBase() === sumarDias(this.hoy, 7));

  readonly esFechaPersonalizada = computed(() => !this.esSemanaActual() && !this.esSemanaSiguiente());

  readonly etiquetaRango = computed(() => {
    const desde = parsearFechaLocal(this.fechaBase());
    const hasta = parsearFechaLocal(sumarDias(this.fechaBase(), 6));
    const inicio = `${desde.getDate()} ${MESES_CORTOS[desde.getMonth()]}`;
    const fin = `${hasta.getDate()} ${MESES_CORTOS[hasta.getMonth()]}`;
    const anio = desde.getFullYear() === hasta.getFullYear() ? '' : ` ${hasta.getFullYear()}`;
    return `${inicio} – ${fin}${anio}`;
  });

  seleccionarSemana(offset: number): void {
    const iso = offset === 0 ? this.hoy : sumarDias(this.hoy, offset);
    if (iso !== this.fechaBase()) {
      this.fechaBaseChange.emit(iso);
    }
  }

  alCambiarFechaInput(event: Event): void {
    const valor = (event.target as HTMLInputElement).value;
    if (/^\d{4}-\d{2}-\d{2}$/.test(valor) && valor !== this.fechaBase()) {
      this.fechaBaseChange.emit(valor);
    }
  }

  clasesInputFecha(): string {
    const base =
      'ui-date-input relative min-h-10 w-full min-w-[11.25rem] cursor-pointer rounded-md border pl-10 pr-3 text-[13px] font-semibold tabular-nums transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]';
    return this.esFechaPersonalizada()
      ? `${base} border-[var(--primary)] bg-[var(--surface-subtle)] text-[var(--primary)]`
      : `${base} border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--primary)]`;
  }

  clasesChipFecha(activo: boolean): string {
    const base =
      'inline-flex min-h-10 flex-1 shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md border px-3.5 text-[13px] font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] sm:flex-none';
    return activo
      ? `${base} border-[var(--cobalt)] bg-[var(--cobalt)] text-white`
      : `${base} border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--ink)] hover:border-[var(--border-strong)]`;
  }

  clasesChipFiltro(activo: boolean): string {
    const base =
      'inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-md border px-3.5 text-[13px] font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]';
    return activo
      ? `${base} border-[var(--cobalt)] bg-[var(--surface-subtle)] text-[var(--cobalt)]`
      : `${base} border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-subtle)]`;
  }
}
