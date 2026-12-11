import { Component, computed, input } from '@angular/core';

export type UiCardPadding = 'none' | 'sm' | 'md' | 'lg';
export type UiCardRadius = 'lg' | 'xl' | '2xl';

const PADDING_CLASSES: Record<UiCardPadding, string> = {
  none: '',
  sm: 'p-2',
  md: 'p-4',
  lg: 'p-6',
};

const RADIUS_CLASSES: Record<UiCardRadius, string> = {
  lg: 'rounded-[16px]',
  xl: 'rounded-[20px]',
  '2xl': 'rounded-[28px]',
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
  readonly radius = input<UiCardRadius>('xl');

  readonly classes = computed(() => {
    const base =
      'block border border-transparent bg-[var(--surface)] shadow-[var(--shadow-card)] transition-[box-shadow,transform] duration-150 ease-out';
    const interaction = this.interactive()
      ? 'hover:shadow-[var(--shadow-card-hover)] hover:-translate-y-0.5'
      : '';

    return `${base} ${RADIUS_CLASSES[this.radius()]} ${PADDING_CLASSES[this.padding()]} ${interaction}`;
  });
}
