import { Component, inject, input, output } from '@angular/core';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  template: `
    <div class="fixed inset-0 z-[95] flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-on-surface/40 backdrop-blur-sm" (click)="cancelClicked()"></div>
      <div class="relative bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-sm p-space-xl flex flex-col gap-space-md">
        <div class="flex items-start gap-space-md">
          <div class="w-11 h-11 rounded-full bg-error-container flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-error text-[22px]">delete</span>
          </div>
          <div class="flex flex-col gap-0.5 pt-0.5">
            <h3 class="font-headline-md text-headline-md text-on-surface">{{ titulo() }}</h3>
            <p class="font-body-md text-body-md text-on-surface-variant">
              {{ mensagem() }}
            </p>
          </div>
        </div>
        <div class="flex items-center justify-end gap-space-md mt-2">
          <button
            class="h-10 px-space-lg rounded-lg bg-surface-container-high text-on-surface font-headline-sm text-headline-sm hover:bg-surface-container-highest transition-colors"
            (click)="cancelClicked()">
            Cancelar
          </button>
          <button
            class="h-10 px-space-lg rounded-lg bg-error text-on-error font-headline-sm text-headline-sm hover:bg-on-error-container transition-colors"
            (click)="confirmClicked()">
            {{ confirmText() }}
          </button>
        </div>
      </div>
    </div>
  `
})
export class ConfirmDialogComponent {
  titulo = input('Confirmar eliminação');
  mensagem = input('Tem a certeza que pretende apagar este registo? Esta ação não pode ser desfeita.');
  confirmText = input('Apagar');

  confirm = output<void>();
  cancel = output<void>();

  confirmClicked() {
    this.confirm.emit();
  }

  cancelClicked() {
    this.cancel.emit();
  }
}