import { Component, computed, input } from '@angular/core';

export type UiBadgeTone = 'open' | 'warning' | 'closed' | 'neutral' | 'info' | 'buoy';

const TONE_CLASSES: Record<UiBadgeTone, string> = {
  open: 'bg-[var(--success-soft)] text-[var(--success)]',
  warning: 'bg-[var(--warning-soft)] text-[var(--warning)]',
  closed: 'bg-[var(--destructive-soft)] text-[var(--destructive)]',
  neutral: 'bg-[var(--neutral-soft)] text-[var(--ink-muted)]',
  info: 'bg-[var(--surface-subtle)] text-[var(--cobalt)]',
  buoy: 'border border-[#DEC27D73] bg-[#DEC27D29] text-[var(--buoy)]',
};

const TONE_DOT: Record<UiBadgeTone, string> = {
  open: 'bg-[var(--success)]',
  warning: 'bg-[var(--warning)]',
  closed: 'bg-[var(--destructive)]',
  neutral: 'bg-[var(--ink-muted)]',
  info: 'bg-[var(--cobalt)]',
  buoy: 'bg-[var(--buoy)]',
};

@Component({
  selector: 'ui-badge',
  standalone: true,
  host: { class: 'inline-flex' },
  template: `
    <span [class]="classes()" [attr.data-tone]="tone()">
      @if (dot()) {
        <span [class]="dotClasses()" data-dot aria-hidden="true"></span>
      }
      <ng-content />
    </span>
  `,
})
export class BadgeComponent {
  readonly tone = input<UiBadgeTone>('neutral');
  readonly overlay = input(false);
  readonly dot = input(false);

  readonly classes = computed(() => {
    const base =
      'inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm px-[9px] py-1 text-[12px] font-semibold leading-4';
    const surface = this.overlay()
      ? 'border border-[var(--border)] bg-white/95 text-[var(--ink)] backdrop-blur-sm'
      : TONE_CLASSES[this.tone()];

    return `${base} ${surface}`;
  });

  readonly dotClasses = computed(
    () => `h-1.5 w-1.5 shrink-0 rounded-full ${TONE_DOT[this.tone()]}`,
  );
}
