import { Component, computed, input } from '@angular/core';

export type UiCardPadding = 'none' | 'sm' | 'md' | 'lg';
export type UiCardRadius = 'lg' | 'xl' | '2xl';

const PADDING_CLASSES: Record<UiCardPadding, string> = {
  none: '',
  sm: 'p-3.5',
  md: 'p-5',
  lg: 'p-6',
};

const RADIUS_CLASSES: Record<UiCardRadius, string> = {
  lg: 'rounded-lg',
  xl: 'rounded-lg',
  '2xl': 'rounded-lg',
};

@Component({
  selector: 'ui-card',
  standalone: true,
  host: { class: 'block min-w-0' },
  template: `
    <div
      [class]="classes()"
      [attr.data-card]="''"
      [attr.data-padding]="padding()"
      [attr.data-radius]="radius()"
    >
      <ng-content />
    </div>
  `,
})
export class CardComponent {
  readonly interactive = input(false);
  readonly padding = input<UiCardPadding>('md');
  readonly radius = input<UiCardRadius>('lg');

  readonly classes = computed(() => {
    const base =
      'block border border-[var(--border)] bg-[var(--surface)] transition-[border-color,transform] duration-150 ease-out';
    const interaction = this.interactive()
      ? 'hover:border-[var(--border-strong)] hover:-translate-y-0.5'
      : '';

    return `${base} ${RADIUS_CLASSES[this.radius()]} ${PADDING_CLASSES[this.padding()]} ${interaction}`;
  });
}
