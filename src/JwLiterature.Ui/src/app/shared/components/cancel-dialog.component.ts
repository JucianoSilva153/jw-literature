import { Component, input, output, signal } from '@angular/core';
import { ModalComponent } from './modal.component';

@Component({
  selector: 'app-cancel-dialog',
  standalone: true,
  imports: [ModalComponent],
  template: `
    <app-modal (closeEvent)="cancel.emit()">
      <div class="flex items-start gap-space-md">
        <div class="w-11 h-11 rounded-full bg-error-container flex items-center justify-center shrink-0">
          <span class="material-symbols-outlined text-error text-[22px]">block</span>
        </div>
        <div class="flex flex-col gap-0.5 pt-0.5">
          <h3 class="font-headline-md text-headline-md text-on-surface">{{ titulo() }}</h3>
          <p class="font-body-md text-body-md text-on-surface-variant">{{ mensagem() }}</p>
        </div>
      </div>

      <div class="flex flex-col gap-1.5">
        <label class="font-body-sm text-body-sm text-on-surface" for="cancel-motivo">
          Motivo <span class="text-error">*</span>
        </label>
        <textarea
          id="cancel-motivo"
          [value]="motivo()"
          (input)="motivo.set(($any($event.target).value ?? ''))"
          rows="3"
          maxlength="500"
          class="w-full bg-surface-container-low text-on-surface font-body-md text-body-md rounded-lg p-3 outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 transition-all resize-none"
          placeholder="Explique por que este registo está a ser cancelado..."></textarea>
        @if (motivo().trim().length > 0 && motivo().trim().length < 3) {
          <span class="font-caption text-caption text-error">O motivo deve ter pelo menos 3 caracteres.</span>
        }
      </div>

      <div class="flex items-center justify-end gap-space-md pt-1">
        <button
          type="button"
          class="h-10 px-space-lg rounded-lg bg-surface-container-high text-on-surface font-headline-sm text-headline-sm hover:bg-surface-container-highest transition-colors"
          (click)="cancel.emit()">
          Voltar
        </button>
        <button
          type="button"
          class="h-10 px-space-lg rounded-lg bg-error text-on-error font-headline-sm text-headline-sm hover:bg-on-error-container transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          [disabled]="motivo().trim().length < 3"
          (click)="confirm.emit(motivo().trim())">
          {{ confirmText() }}
        </button>
      </div>
    </app-modal>
  `
})
export class CancelDialogComponent {
  titulo = input('Cancelar registo');
  mensagem = input('O registo mantém-se no histórico, mas deixa de contar para o stock e relatórios.');
  confirmText = input('Cancelar registo');

  confirm = output<string>();
  cancel = output<void>();

  motivo = signal('');
}
