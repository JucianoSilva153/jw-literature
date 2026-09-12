import { Component, input } from '@angular/core';

@Component({
  selector: 'app-kpi-card',
  standalone: true,
  template: `
    <div class="bg-surface-container-lowest rounded-xl shadow-sm p-space-lg flex flex-col gap-space-xs">
      <span class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">{{ label() }}</span>
      <span class="font-headline-xl text-headline-xl text-on-surface tracking-tight">{{ value() }}</span>
      @if (hint()) {
        <span class="font-body-sm text-body-sm text-outline">{{ hint() }}</span>
      }
    </div>
  `
})
export class KpiCardComponent {
  label = input.required<string>();
  value = input.required<string | number>();
  hint = input<string | null>(null);
}