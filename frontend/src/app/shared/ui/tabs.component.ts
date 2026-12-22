import { Component, ElementRef, computed, effect, inject, input, output, signal } from '@angular/core';

export interface UiTabItem {
  id: string;
  label: string;
  badge?: number | string;
}

@Component({
  selector: 'ui-tabs',
  standalone: true,
  host: { class: 'block min-w-0 max-w-full' },
  template: `
    <div
      role="tablist"
      [class]="tablistClasses()"
      (keydown)="onKeydown($event)"
    >
      @for (item of items(); track item.id) {
        <button
          type="button"
          role="tab"
          [id]="'ui-tab-' + item.id"
          [attr.aria-selected]="item.id === currentId()"
          [attr.tabindex]="item.id === currentId() ? 0 : -1"
          [attr.data-tab-id]="item.id"
          [class]="tabClasses(item)"
          (click)="select(item.id)"
        >
          <span>{{ item.label }}</span>
          @if (item.badge !== undefined && item.badge !== null) {
            <span [class]="badgeClasses(item)">
              {{ item.badge }}
            </span>
          }
        </button>
      }
    </div>
  `,
})
export class TabsComponent {
  readonly items = input.required<UiTabItem[]>();
  readonly activeId = input.required<string>();
  readonly borderless = input(false);
  readonly tabChange = output<string>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly selected = signal<string | null>(null);

  readonly currentId = computed(() => this.selected() ?? this.activeId());

  readonly tablistClasses = computed(() => {
    const base = 'no-scrollbar flex items-end gap-6 overflow-x-auto sm:gap-7';
    return this.borderless() ? base : `${base} border-b border-[var(--border)]`;
  });

  constructor() {
    effect(() => this.selected.set(this.activeId()));
  }

  select(id: string): void {
    this.selected.set(id);
    this.tabChange.emit(id);
  }

  tabClasses(item: UiTabItem): string {
    const base =
      'inline-flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap border-b-2 pb-3 pt-2 font-sans text-[14px] leading-[1.25] transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2';

    return item.id === this.currentId()
      ? `${base} border-[var(--cobalt)] font-bold text-[var(--cobalt)]`
      : `${base} border-transparent font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]`;
  }

  badgeClasses(item: UiTabItem): string {
    const base = 'rounded-sm px-[7px] py-0.5 text-[12px] font-bold leading-4 tabular-nums';
    return item.id === this.currentId()
      ? `${base} bg-[var(--cobalt)] text-white`
      : `${base} bg-[var(--surface-subtle)] text-[var(--ink)]`;
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
      return;
    }

    const tablist = this.host.nativeElement.querySelector<HTMLElement>('[role="tablist"]');
    if (!tablist) {
      return;
    }

    const tabs = Array.from(tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    if (tabs.length === 0) {
      return;
    }

    const focusedIndex = tabs.indexOf(document.activeElement as HTMLButtonElement);
    const currentIndex = focusedIndex >= 0 ? focusedIndex : 0;
    const offset = event.key === 'ArrowRight' ? 1 : -1;
    const nextIndex = (currentIndex + offset + tabs.length) % tabs.length;

    event.preventDefault();
    tabs[nextIndex].focus();
    this.select(tabs[nextIndex].dataset['tabId'] ?? this.items()[nextIndex].id);
  }
}
