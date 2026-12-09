import { Component, computed, input, output } from '@angular/core';
import { LucideAngularModule, Minus, Plus } from 'lucide-angular';

@Component({
  selector: 'ui-plazas-stepper',
  standalone: true,
  imports: [LucideAngularModule],
  template: `
    <div class="inline-flex items-center gap-2">
      <button
        type="button"
        aria-label="Quitar una plaza"
        class="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] transition-colors duration-150 ease-out hover:bg-[var(--surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-40"
        [disabled]="!puedeRestar()"
        (click)="restar()"
      >
        <lucide-icon [img]="minusIcon" [size]="18" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
      </button>

      <output
        class="tabular-nums min-w-10 text-center text-[17px] font-bold text-[var(--ink)]"
        aria-live="polite"
      >
        {{ value() }}
      </output>

      <button
        type="button"
        aria-label="Añadir una plaza"
        class="inline-flex h-11 w-11 items-center justify-center rounded-full border border-transparent bg-[var(--primary)] text-white transition-colors duration-150 ease-out hover:bg-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-40"
        [disabled]="!puedeSumar()"
        (click)="sumar()"
      >
        <lucide-icon [img]="plusIcon" [size]="18" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
      </button>
    </div>
  `,
})
export class PlazasStepperComponent {
  readonly value = input<number>(1);
  readonly max = input<number>(4);
  readonly disabled = input(false);
  readonly valueChange = output<number>();

  readonly minusIcon = Minus;
  readonly plusIcon = Plus;

  readonly limite = computed(() => Math.max(1, Math.min(4, this.max())));
  readonly puedeRestar = computed(() => !this.disabled() && this.value() > 1);
  readonly puedeSumar = computed(() => !this.disabled() && this.value() < this.limite());

  restar(): void {
    if (this.puedeRestar()) {
      this.valueChange.emit(this.value() - 1);
    }
  }

  sumar(): void {
    if (this.puedeSumar()) {
      this.valueChange.emit(this.value() + 1);
    }
  }
}
