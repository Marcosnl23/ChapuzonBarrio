import { Component, computed, input } from '@angular/core';

export type UiAforoEstado = 'ABIERTO' | 'CERRADO';
export type UiAforoTone = 'success' | 'warning' | 'destructive';

const FILL_CLASSES: Record<UiAforoTone, string> = {
  success: 'bg-[var(--success)]',
  warning: 'bg-[var(--warning)]',
  destructive: 'bg-[var(--destructive)]',
};

@Component({
  selector: 'ui-aforo-bar',
  standalone: true,
  template: `
    <div class="grid gap-2" [attr.data-tone]="tone()">
      <div
        role="progressbar"
        aria-valuemin="0"
        [attr.aria-valuenow]="ocupadas()"
        [attr.aria-valuemax]="maximo()"
        [attr.aria-label]="'Ocupación: ' + ocupadas() + ' de ' + maximo() + ' plazas'"
        class="h-[7px] w-full overflow-hidden rounded-sm bg-[var(--surface-subtle)]"
      >
        @if (estado() !== 'CERRADO') {
          <div
            class="h-full rounded-sm transition-[width] duration-200 ease-out"
            [class]="fillClasses()"
            [style.width.%]="ocupacionPorcentaje()"
          ></div>
        }
      </div>

      @if (mostrarTexto()) {
        <p class="tabular-nums text-[13px] font-medium text-[var(--ink-muted)]">
          {{ plazasLibres() }} de {{ maximo() }} plazas libres
        </p>
      }
    </div>
  `,
})
export class AforoBarComponent {
  readonly ocupadas = input.required<number>();
  readonly maximo = input.required<number>();
  readonly estado = input<UiAforoEstado>('ABIERTO');
  readonly mostrarTexto = input(true);

  readonly plazasLibres = computed(() => Math.max(0, this.maximo() - this.ocupadas()));
  readonly ocupacionPorcentaje = computed(() => {
    if (this.maximo() <= 0) {
      return 0;
    }
    return Math.min(100, Math.max(0, (this.ocupadas() / this.maximo()) * 100));
  });

  readonly tone = computed<UiAforoTone>(() => {
    if (this.estado() === 'CERRADO' || this.plazasLibres() === 0) {
      return 'destructive';
    }

    const ratioLibre = this.maximo() > 0 ? this.plazasLibres() / this.maximo() : 0;
    return ratioLibre <= 0.2 ? 'warning' : 'success';
  });

  readonly fillClasses = computed(() => FILL_CLASSES[this.tone()]);
}
