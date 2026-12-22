import { Directive, ElementRef, Renderer2, effect, inject, input } from '@angular/core';

export type UiButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'destructive'
  | 'destructive-outline'
  | 'inverted';
export type UiButtonSize = 'sm' | 'md' | 'lg' | 'icon';

const BASE_CLASSES = [
  'inline-flex',
  'items-center',
  'justify-center',
  'gap-2',
  'rounded-md',
  'border',
  'font-sans',
  'text-[13px]',
  'font-semibold',
  'leading-none',
  'whitespace-nowrap',
  'cursor-pointer',
  'select-none',
  'transition-[background-color,border-color,color,transform]',
  'duration-150',
  'ease-out',
  'active:scale-[0.99]',
  'focus-visible:outline-none',
  'focus-visible:ring-2',
  'focus-visible:ring-[var(--primary)]',
  'focus-visible:ring-offset-2',
  'focus-visible:ring-offset-[var(--surface)]',
  'disabled:cursor-not-allowed',
  'disabled:opacity-60',
  'aria-disabled:cursor-not-allowed',
  'aria-disabled:opacity-60',
];

const SIZE_CLASSES: Record<UiButtonSize, string[]> = {
  sm: ['min-h-9', 'px-3.5', 'text-[13px]'],
  md: ['min-h-11', 'px-4', 'text-[13px]'],
  lg: ['min-h-12', 'px-5', 'text-[15px]'],
  icon: ['h-11', 'w-11', 'min-h-11', 'min-w-11', 'p-0'],
};

const VARIANT_CLASSES: Record<UiButtonVariant, string[]> = {
  primary: [
    'border-transparent',
    'bg-[var(--primary)]',
    'text-white',
    'hover:bg-[var(--primary-hover)]',
  ],
  secondary: [
    'border-[var(--border-strong)]',
    'bg-[var(--surface)]',
    'text-[var(--ink)]',
    'hover:bg-[var(--surface-subtle)]',
  ],
  outline: [
    'border-[var(--primary)]',
    'bg-transparent',
    'text-[var(--primary)]',
    'hover:bg-[var(--surface-subtle)]',
  ],
  ghost: [
    'border-transparent',
    'bg-transparent',
    'text-[var(--ink-muted)]',
    'hover:bg-[var(--surface-subtle)]',
    'hover:text-[var(--ink)]',
  ],
  destructive: [
    'border-transparent',
    'bg-[var(--destructive)]',
    'text-white',
    'hover:brightness-95',
  ],
  'destructive-outline': [
    'border-[var(--destructive)]',
    'bg-[var(--surface)]',
    'text-[var(--destructive)]',
    'hover:bg-[var(--destructive-soft)]',
  ],
  inverted: [
    'border-transparent',
    'bg-white',
    'text-[var(--cobalt)]',
    'font-bold',
    'hover:bg-[#F4F6F8]',
  ],
};

/**
 * Botón estandarizado del sistema Pizarra Serena (radio 6px, bordes estructurales).
 * Se aplica sobre `button` o `a` y conserva las clases que añada el consumidor.
 */
@Directive({
  selector: 'button[uiButton], a[uiButton]',
  standalone: true,
  host: {
    '[attr.data-variant]': 'variant()',
    '[attr.data-size]': 'size()',
    '[attr.aria-busy]': 'loading() ? "true" : null',
  },
})
export class ButtonDirective {
  readonly variant = input<UiButtonVariant>('primary');
  readonly size = input<UiButtonSize>('md');
  readonly loading = input(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly renderer = inject(Renderer2);
  private readonly applied = new Set<string>();
  private spinner: HTMLElement | null = null;

  constructor() {
    effect(() => {
      this.applyClasses([...BASE_CLASSES, ...SIZE_CLASSES[this.size()], ...VARIANT_CLASSES[this.variant()]]);
      this.syncSpinner(this.loading());
    });
  }

  private applyClasses(desired: string[]): void {
    const element = this.host.nativeElement;
    const next = new Set(desired);

    for (const className of this.applied) {
      if (!next.has(className)) {
        this.renderer.removeClass(element, className);
        this.applied.delete(className);
      }
    }

    for (const className of next) {
      if (!this.applied.has(className)) {
        this.renderer.addClass(element, className);
        this.applied.add(className);
      }
    }
  }

  private syncSpinner(loading: boolean): void {
    const element = this.host.nativeElement;

    if (loading && !this.spinner) {
      const spinner = this.renderer.createElement('span');
      this.renderer.addClass(spinner, 'ui-spinner');
      this.renderer.setAttribute(spinner, 'aria-hidden', 'true');
      this.renderer.insertBefore(element, spinner, element.firstChild);
      this.spinner = spinner;
    }

    if (!loading && this.spinner) {
      this.renderer.removeChild(element, this.spinner);
      this.spinner = null;
    }
  }
}
