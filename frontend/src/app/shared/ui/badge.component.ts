import { Component, computed, input } from '@angular/core';

export type UiBadgeTone = 'open' | 'warning' | 'closed' | 'neutral' | 'info';

const TONE_TEXT: Record<UiBadgeTone, string> = {
  open: 'text-[var(--success)]',
  warning: 'text-[var(--warning)]',
  closed: 'text-[var(--destructive)]',
  neutral: 'text-[var(--ink-muted)]',
  info: 'text-[var(--primary-hover)]',
};

const TONE_BACKGROUND: Record<UiBadgeTone, string> = {
  open: 'bg-[var(--success-soft)]',
  warning: 'bg-[var(--warning-soft)]',
  closed: 'bg-[var(--destructive-soft)]',
  neutral: 'bg-[var(--surface-subtle)]',
  info: 'bg-[var(--primary-soft)]',
};

const TONE_DOT: Record<UiBadgeTone, string> = {
  open: 'bg-[var(--success)]',
  warning: 'bg-[var(--warning)]',
  closed: 'bg-[var(--destructive)]',
  neutral: 'bg-[var(--ink-muted)]',
  info: 'bg-[var(--primary)]',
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
      'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-semibold leading-[1.25]';
    const surface = this.overlay()
      ? 'border border-white/60 bg-white/95 text-[var(--ink)] shadow-[var(--shadow-card)] backdrop-blur-sm'
      : `${TONE_BACKGROUND[this.tone()]} ${TONE_TEXT[this.tone()]}`;

    return `${base} ${surface}`;
  });

  readonly dotClasses = computed(
    () => `h-2 w-2 shrink-0 rounded-full ${TONE_DOT[this.tone()]}`,
  );
}
