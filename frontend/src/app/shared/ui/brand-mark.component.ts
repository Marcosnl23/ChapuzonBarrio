import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'ui-brand-mark',
  standalone: true,
  host: { class: 'inline-flex shrink-0' },
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 36 36"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      class="block shrink-0"
    >
      <rect width="36" height="36" rx="6" [attr.fill]="fondo()" />
      <line x1="7" y1="12" x2="29" y2="12" [attr.stroke]="linea()" stroke-width="2.5" stroke-linecap="round" />
      <line x1="7" y1="18" x2="29" y2="18" [attr.stroke]="linea()" stroke-width="2.5" stroke-linecap="round" />
      <line x1="7" y1="24" x2="29" y2="24" [attr.stroke]="linea()" stroke-width="2.5" stroke-linecap="round" />
      <circle cx="24" cy="18" r="3.2" fill="#DEC27D" stroke="#1E3448" stroke-width="1.5" />
    </svg>
  `,
})
export class BrandMarkComponent {
  readonly variant = input<'dark' | 'light'>('dark');
  readonly size = input(34);

  readonly fondo = computed(() => (this.variant() === 'dark' ? '#1E3448' : '#FFFFFF'));
  readonly linea = computed(() => (this.variant() === 'dark' ? '#FFFFFF' : '#1E3448'));
}
