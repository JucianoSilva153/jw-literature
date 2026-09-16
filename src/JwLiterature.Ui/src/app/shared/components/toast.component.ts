import { Component, inject } from '@angular/core';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-toast',
  standalone: true,
  template: `
    <div class="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 items-end w-max max-w-[calc(100vw-2rem)]">
      @for (toast of notification.toasts(); track toast.id) {
        <div
          class="flex items-center gap-2.5 px-4 py-3 rounded-lg shadow-sm text-body-sm font-body-sm animate-[slideIn_0.2s_ease-out] w-fit max-w-full"
          [class]="toast.type === 'error'
            ? 'bg-error-container text-on-error-container'
            : toast.type === 'success'
              ? 'bg-primary-container text-on-primary-container'
              : 'bg-surface-container-high text-on-surface'">
          <span class="material-symbols-outlined text-[18px]">
            {{ toast.type === 'error' ? 'error' : toast.type === 'success' ? 'check_circle' : 'info' }}
          </span>
          <span>{{ toast.message }}</span>
          <button (click)="notification.dismiss(toast.id)" class="ml-2 opacity-70 hover:opacity-100">
            <span class="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      }
    </div>
  `
})
export class ToastComponent {
  notification = inject(NotificationService);
}
