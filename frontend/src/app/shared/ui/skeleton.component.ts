import { Component, computed, input } from '@angular/core';

export type UiSkeletonVariant = 'card' | 'row' | 'kpi' | 'qr';

const VARIANT_CLASSES: Record<UiSkeletonVariant, string> = {
  card: 'h-48 w-full rounded-lg',
  row: 'h-12 w-full rounded-md',
  kpi: 'h-24 w-32 rounded-lg',
  qr: 'h-56 w-56 max-w-full rounded-md',
};

@Component({
  selector: 'ui-skeleton',
  standalone: true,
  host: { class: 'block', 'aria-hidden': 'true' },
  template: `
    <div
      data-skeleton
      aria-hidden="true"
      [attr.data-variant]="variant()"
      [class]="classes()"
    ></div>
  `,
})
export class SkeletonComponent {
  readonly variant = input<UiSkeletonVariant>('row');

  readonly classes = computed(
    () => `animate-pulse bg-[var(--neutral-soft)] ${VARIANT_CLASSES[this.variant()]}`,
  );
}
