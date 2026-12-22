import { Directive, ElementRef, Renderer2, effect, inject, input } from '@angular/core';

export type UiInputShape = 'default' | 'pill';

const BASE_CLASSES = [
  'w-full',
  'min-h-11',
  'border-[1.5px]',
  'border-[var(--border-strong)]',
  'bg-[var(--surface)]',
  'px-3.5',
  'py-2.5',
  'font-sans',
  'text-[15px]',
  'text-[var(--ink)]',
  'placeholder:text-[var(--ink-muted)]',
  'transition-[border-color,box-shadow]',
  'duration-150',
  'ease-out',
  'hover:border-[var(--primary)]',
  'focus:outline-none',
  'focus-visible:border-[var(--primary)]',
  'focus-visible:ring-[3px]',
  'focus-visible:ring-[var(--focus-ring)]',
  'aria-invalid:border-[var(--destructive)]',
  'disabled:cursor-not-allowed',
  'disabled:bg-[var(--surface-subtle)]',
  'disabled:text-[var(--ink-muted)]',
];

const SHAPE_CLASSES: Record<UiInputShape, string[]> = {
  default: ['rounded-md'],
  pill: ['rounded-md'],
};

@Directive({
  selector: 'input[uiInput], select[uiInput], textarea[uiInput]',
  standalone: true,
  host: {
    '[attr.data-shape]': 'shape()',
  },
})
export class InputDirective {
  readonly shape = input<UiInputShape>('default');

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly renderer = inject(Renderer2);
  private readonly applied = new Set<string>();

  constructor() {
    effect(() => this.applyClasses([...BASE_CLASSES, ...SHAPE_CLASSES[this.shape()]]));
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
}
