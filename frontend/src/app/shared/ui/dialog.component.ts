import {
  Component,
  ElementRef,
  HostListener,
  effect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { LucideAngularModule, X } from 'lucide-angular';

let nextDialogId = 0;

@Component({
  selector: 'ui-dialog',
  standalone: true,
  imports: [LucideAngularModule],
  host: { '[attr.title]': 'null' },
  template: `
    @if (open()) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center bg-[#13202C]/50 p-4 backdrop-blur-[2px]"
        data-testid="ui-dialog-backdrop"
        (click)="onBackdrop($event)"
      >
        <div
          #dialog
          role="dialog"
          aria-modal="true"
          tabindex="-1"
          [attr.aria-labelledby]="titleId"
          [attr.aria-describedby]="description() ? descriptionId : null"
          class="relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-modal)] outline-none"
          (click)="$event.stopPropagation()"
        >
          <button
            #closeButton
            type="button"
            aria-label="Cerrar diálogo"
            class="absolute right-3 top-3 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-md text-[var(--ink-muted)] transition-colors duration-150 ease-out hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            (click)="close()"
          >
            <lucide-icon [img]="closeIcon" [size]="20" [strokeWidth]="2" [absoluteStrokeWidth]="true" />
          </button>

          <div class="shrink-0 px-5 pb-2 pt-5 pr-14 sm:px-6 sm:pt-6 sm:pr-16">
            <h2 [id]="titleId" class="font-display text-[19px] font-bold leading-6 tracking-[-0.015em] text-[var(--ink)]">
              {{ title() }}
            </h2>
            @if (description()) {
              <p [id]="descriptionId" class="mt-1.5 text-[14px] text-[var(--ink-muted)]">
                {{ description() }}
              </p>
            }
          </div>

          <div
            data-testid="ui-dialog-body"
            class="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-5 pb-5 pt-3 sm:px-6 sm:pb-6"
          >
            <ng-content />
          </div>
        </div>
      </div>
    }
  `,
})
export class DialogComponent {
  readonly open = input(false);
  readonly title = input.required<string>();
  readonly description = input<string | null>(null);
  readonly closed = output<void>();

  readonly titleId = `ui-dialog-title-${++nextDialogId}`;
  readonly descriptionId = `${this.titleId}-description`;
  readonly closeIcon = X;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly dialogElement = viewChild<ElementRef<HTMLElement>>('dialog');

  constructor() {
    effect(() => {
      const dialog = this.dialogElement()?.nativeElement;
      if (this.open() && dialog) {
        dialog.focus();
      }
    });
  }

  close(): void {
    this.closed.emit();
  }

  onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close();
    }
  }

  @HostListener('document:keydown', ['$event'])
  onDocumentKeydown(event: KeyboardEvent): void {
    if (!this.open()) {
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
      return;
    }

    if (event.key === 'Tab') {
      this.trapFocus(event);
    }
  }

  private trapFocus(event: KeyboardEvent): void {
    const dialog = this.dialogElement()?.nativeElement;
    if (!dialog) {
      return;
    }

    const focusable = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    );
    if (focusable.length === 0) {
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;

    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }
}
