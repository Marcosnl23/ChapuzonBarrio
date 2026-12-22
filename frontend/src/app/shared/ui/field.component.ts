import { Component, computed, input } from '@angular/core';

let nextFieldId = 0;

/**
 * Envoltorio de campo: etiqueta visible, icono líder opcional, pista y error
 * inline enlazable mediante `aria-describedby` (`describedBy()`).
 */
@Component({
  selector: 'ui-field',
  standalone: true,
  template: `
    <div class="grid gap-1.5">
      <label [attr.for]="controlId()" class="text-[13px] font-semibold leading-5 text-[var(--ink)]">
        {{ label() }}
      </label>

      <div class="relative flex items-center">
        <span class="pointer-events-none absolute left-3.5 z-10 flex items-center text-[var(--ink-muted)]">
          <ng-content select="[uiFieldIcon]" />
        </span>
        <div class="w-full">
          <ng-content />
        </div>
      </div>

      @if (error()) {
        <p [id]="messageId()" role="alert" class="text-[13px] font-medium text-[var(--destructive)]">
          {{ error() }}
        </p>
      } @else if (hint()) {
        <p [id]="messageId()" class="text-[13px] text-[var(--ink-muted)]">{{ hint() }}</p>
      }
    </div>
  `,
})
export class FieldComponent {
  readonly label = input.required<string>();
  readonly forId = input<string | null>(null);
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);

  private readonly uid = `ui-field-${++nextFieldId}`;

  readonly controlId = computed(() => this.forId() ?? this.uid);
  readonly messageId = computed(() => `${this.controlId()}-message`);
  readonly describedBy = computed(() =>
    this.error() || this.hint() ? this.messageId() : null,
  );
}
