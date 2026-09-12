import { Component, output } from '@angular/core';

@Component({
  selector: 'app-modal',
  standalone: true,
  template: `
    <div class="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-on-surface/40 backdrop-blur-sm" (click)="closeEvent.emit()"></div>
      <div class="relative bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-md flex flex-col overflow-hidden">
        <div class="h-1 w-full bg-primary"></div>
        <div class="p-space-xl flex flex-col gap-space-lg">
          <ng-content />
        </div>
      </div>
    </div>
  `
})
export class ModalComponent {
  closeEvent = output<void>();
}