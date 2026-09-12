import { Component, inject, input } from '@angular/core';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-loading-spinner',
  standalone: true,
  template: `
    <div class="flex items-center justify-center py-8">
      <span class="material-symbols-outlined animate-spin text-primary text-3xl">progress_activity</span>
    </div>
  `
})
export class LoadingSpinnerComponent {}