import { Component, input, output } from '@angular/core';
import { ButtonDirective } from '../ui/button.directive';
import { DialogComponent } from '../ui/dialog.component';

export interface LineaResumenCompra {
  etiqueta: string;
  valor: string;
}

/**
 * Paso de confirmación previo a cualquier operación de compra/emisión/reserva.
 * Solo presenta los datos recibidos (precios de la API); no calcula tarifas.
 */
@Component({
  selector: 'app-confirm-purchase-dialog',
  standalone: true,
  imports: [ButtonDirective, DialogComponent],
  template: `
    <ui-dialog [open]="open()" [title]="title()" [description]="description()" (closed)="cancelar()">
      <div class="grid gap-5" data-testid="confirmacion-compra">
        <dl class="grid gap-0 overflow-hidden rounded-md border border-[var(--border)]">
          @for (linea of lineas(); track linea.etiqueta) {
            <div
              class="flex items-baseline justify-between gap-4 border-b border-[var(--border)] px-4 py-3 text-[14px] last:border-b-0"
            >
              <dt class="text-[var(--ink-muted)]">{{ linea.etiqueta }}</dt>
              <dd class="text-right font-semibold tabular-nums text-[var(--ink)]">{{ linea.valor }}</dd>
            </div>
          }
        </dl>

        <div
          class="flex items-end justify-between gap-4 rounded-md bg-[var(--cobalt)] px-4 py-3.5 text-white"
          data-testid="confirmacion-total"
        >
          <div class="grid gap-0.5">
            <span class="text-[13px] font-semibold text-white/90">{{ totalEtiqueta() }}</span>
            @if (nota()) {
              <span class="text-[12px] text-white/75">{{ nota() }}</span>
            }
          </div>
          <span class="font-display text-[26px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-[var(--buoy)]">
            {{ totalValor() }}
          </span>
        </div>

        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            uiButton
            variant="secondary"
            size="md"
            [disabled]="loading()"
            data-testid="btn-cancelar-confirmacion"
            (click)="cancelar()"
          >
            Cancelar
          </button>
          <button
            type="button"
            uiButton
            variant="primary"
            size="md"
            [loading]="loading()"
            [disabled]="loading()"
            data-testid="btn-aceptar-confirmacion"
            (click)="confirmed.emit()"
          >
            {{ confirmLabel() }}
          </button>
        </div>
      </div>
    </ui-dialog>
  `,
})
export class ConfirmPurchaseDialogComponent {
  readonly open = input(false);
  readonly title = input.required<string>();
  readonly description = input<string | null>(null);
  readonly lineas = input<LineaResumenCompra[]>([]);
  readonly totalEtiqueta = input('Total');
  readonly totalValor = input.required<string>();
  readonly nota = input<string | null>(null);
  readonly confirmLabel = input('Confirmar');
  readonly loading = input(false);

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  cancelar(): void {
    if (!this.loading()) {
      this.cancelled.emit();
    }
  }
}
