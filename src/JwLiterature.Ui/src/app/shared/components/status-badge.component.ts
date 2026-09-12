import { Component, input } from '@angular/core';

export type BadgeVariant = 'success' | 'error' | 'warning' | 'info' | 'neutral' | 'primary';

@Component({
  selector: 'app-status-badge',
  standalone: true,
  template: `
    <span
      class="inline-flex items-center gap-1 px-space-md py-0.5 rounded-full font-caption text-caption font-medium"
      [class]="classFor(variant())">
      <span class="w-1.5 h-1.5 rounded-full" [class]="dotClass()"></span>
      <span>{{ text() }}</span>
    </span>
  `
})
export class StatusBadgeComponent {
  text = input.required<string>();
  variant = input<BadgeVariant>('neutral');

  classFor(v: BadgeVariant): string {
    switch (v) {
      case 'success': return 'bg-secondary-container text-on-secondary-container';
      case 'error': return 'bg-error-container text-on-error-container';
      case 'warning': return 'bg-tertiary-container text-on-tertiary-container';
      case 'info': return 'bg-surface-container-high text-on-surface-variant';
      case 'primary': return 'bg-primary-container text-on-primary-container';
      default: return 'bg-surface-container-high text-on-surface-variant';
    }
  }

  dotClass(): string {
    switch (this.variant()) {
      case 'success': return 'bg-secondary';
      case 'error': return 'bg-error';
      case 'warning': return 'bg-tertiary';
      case 'info': return 'bg-outline';
      case 'primary': return 'bg-primary';
      default: return 'bg-outline';
    }
  }
}