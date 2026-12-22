import { Component, computed, input } from '@angular/core';
import {
  CircleAlert,
  CircleCheck,
  Info,
  LucideAngularModule,
  TriangleAlert,
} from 'lucide-angular';
import type { LucideIconData } from 'lucide-angular';

export type UiAlertTone = 'error' | 'warning' | 'success' | 'info';

const TONE_CLASSES: Record<UiAlertTone, string> = {
  error: 'border border-[var(--destructive)]/40 bg-[var(--destructive-soft)] text-[var(--destructive)]',
  warning: 'border border-[var(--warning)]/40 bg-[var(--warning-soft)] text-[var(--warning)]',
  success: 'border border-[var(--success)]/40 bg-[var(--success-soft)] text-[var(--success)]',
  info: 'border border-[var(--border)] border-l-[3px] border-l-[var(--cobalt)] bg-[var(--surface-subtle)] text-[var(--ink)]',
};

const TONE_ICONS: Record<UiAlertTone, LucideIconData> = {
  error: CircleAlert,
  warning: TriangleAlert,
  success: CircleCheck,
  info: Info,
};

@Component({
  selector: 'ui-alert',
  standalone: true,
  imports: [LucideAngularModule],
  template: `
    <div
      data-alert
      [attr.data-tone]="tone()"
      [attr.role]="role()"
      [class]="classes()"
    >
      <lucide-icon
        class="mt-0.5 shrink-0"
        [img]="icon()"
        [size]="18"
        [strokeWidth]="2"
        [absoluteStrokeWidth]="true"
      />
      <div class="min-w-0">
        @if (title()) {
          <p class="text-[13px] font-semibold leading-snug">{{ title() }}</p>
        }
        <div class="text-[14px] leading-snug" [class.mt-0.5]="title()">
          <ng-content />
        </div>
      </div>
    </div>
  `,
})
export class AlertComponent {
  readonly tone = input<UiAlertTone>('info');
  readonly title = input<string | null>(null);

  readonly role = computed(() =>
    this.tone() === 'error' || this.tone() === 'warning' ? 'alert' : 'status',
  );
  readonly icon = computed(() => TONE_ICONS[this.tone()]);
  readonly classes = computed(
    () => `flex items-start gap-2.5 rounded-md p-3.5 ${TONE_CLASSES[this.tone()]}`,
  );
}
