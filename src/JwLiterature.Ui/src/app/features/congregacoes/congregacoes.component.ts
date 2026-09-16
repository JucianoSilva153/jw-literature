import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CongregacaoService, Congregacao } from '../../core/services/congregacao.service';
import { NotificationService } from '../../core/services/notification.service';
import { ModalComponent } from '../../shared/components/modal.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

@Component({
  selector: 'app-congregacoes',
  standalone: true,
  imports: [ReactiveFormsModule, ModalComponent, ConfirmDialogComponent, LoadingSpinnerComponent],
  template: `
    <div class="max-w-4xl mx-auto w-full pb-space-xl">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-space-md">
        <div class="flex flex-col">
          <div class="flex items-center gap-space-md">
            <span class="inline-flex items-center px-space-md py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-numeric-badge text-[10px] uppercase tracking-wide">
              {{ congregacoes().length }} Registadas
            </span>
          </div>
          <h1 class="font-headline-xl text-headline-xl text-on-surface mt-space-xs">Congregações</h1>
          <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">Gestão de congregações locais atendidas pelo depósito</p>
        </div>
        <button
          class="inline-flex items-center justify-center gap-space-xs px-space-lg py-2.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary hover:text-on-primary-container font-headline-sm text-headline-sm shadow-md transition-all active:scale-[0.98] cursor-pointer self-start sm:self-auto"
          type="button"
          (click)="openCreate()">
          <span class="material-symbols-outlined text-[19px]">add</span>
          <span>Nova Congregação</span>
        </button>
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else {
        <div class="w-full max-w-4xl flex flex-col gap-space-sm mt-space-lg">
          @for (c of congregacoes(); track c.id) {
            <div class="group flex items-center justify-between p-space-md rounded-xl bg-surface-container-lowest shadow-[0_1px_3px_rgba(0,0,0,0.04)] hover:shadow-md hover:bg-surface-container-low transition-all">
              <div class="flex items-center gap-space-md min-w-0">
                <div class="w-10 h-10 rounded-lg bg-surface-container-high flex items-center justify-center text-primary group-hover:bg-primary-fixed group-hover:text-on-primary-fixed transition-colors flex-shrink-0">
                  <span class="material-symbols-outlined text-[22px]">apartment</span>
                </div>
                <div class="flex flex-col min-w-0">
                  <span class="font-headline-sm text-headline-sm text-on-surface truncate">{{ c.nome }}</span>
                  <span class="font-body-sm text-body-sm text-on-surface-variant flex items-center gap-1.5 mt-0.5">
                    <span class="w-1.5 h-1.5 rounded-full bg-tertiary-container"></span>
                    Ativa
                  </span>
                </div>
              </div>
              <div class="flex items-center gap-space-xs ml-space-md flex-shrink-0">
                <button
                  aria-label="Editar congregação"
                  class="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-primary hover:bg-surface-container-high transition-colors"
                  type="button"
                  (click)="openEdit(c)">
                  <span class="material-symbols-outlined text-[19px]">edit</span>
                </button>
                <button
                  aria-label="Remover congregação"
                  class="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-error hover:bg-error-container transition-colors"
                  type="button"
                  (click)="deleteCandidate.set(c)">
                  <span class="material-symbols-outlined text-[19px]">delete</span>
                </button>
              </div>
            </div>
          } @empty {
            <div class="py-12 text-center font-body-md text-body-md text-outline bg-surface-container-lowest rounded-xl shadow-sm">
              Ainda não existem congregações registadas.
            </div>
          }
        </div>
      }
    </div>

    @if (modalOpen()) {
      <app-modal (closeEvent)="closeModal()">
        <div class="flex items-start justify-between">
          <div class="flex flex-col pr-space-md">
            <h2 class="font-headline-lg text-headline-lg text-on-surface" id="modal-title">
              {{ editingId() ? 'Editar Congregação' : 'Nova Congregação' }}
            </h2>
            <p class="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
              {{ editingId() ? 'Atualizar os dados da congregação.' : 'Adicionar uma nova congregação ao sistema.' }}
            </p>
          </div>
          <button
            aria-label="Fechar"
            class="w-8 h-8 -mr-2 -mt-1 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
            type="button"
            (click)="closeModal()">
            <span class="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <form class="flex flex-col" [formGroup]="form" (ngSubmit)="save()">
          <div class="flex flex-col gap-space-xs">
            <label class="font-table-header text-table-header uppercase text-on-surface-variant tracking-wider" for="congregation-name-input">
              Nome da Congregação
            </label>
            <div class="relative flex items-center">
              <span class="absolute left-3 material-symbols-outlined text-outline text-[19px]">account_balance</span>
              <input
                autofocus
                formControlName="nome"
                class="w-full h-11 pl-10 pr-space-md rounded-lg bg-surface-container-lowest text-on-surface font-body-md text-body-md placeholder:text-outline outline-none shadow-sm focus:bg-surface-container-low transition-all"
                placeholder="ex: Congregação Parque das Nações"
                required
                type="text" />
            </div>
            @if (form.controls.nome.invalid && form.controls.nome.touched) {
              <span class="font-caption text-caption text-error">O nome é obrigatório.</span>
            }
            <span class="font-caption text-caption text-on-surface-variant mt-1">
              Esta denominação será utilizada em guias de remessa e movimentos de stock.
            </span>
          </div>
          <div class="px-space-xl -mx-space-xl py-space-lg bg-surface-container-low flex items-center justify-end gap-space-sm mt-space-md">
            <button
              class="px-space-md py-2 rounded-lg bg-surface-container-lowest hover:bg-surface-container-high text-on-surface font-headline-sm text-headline-sm shadow-sm transition-colors cursor-pointer"
              type="button"
              (click)="closeModal()">
              Cancelar
            </button>
            <button
              class="px-space-lg py-2 rounded-lg bg-primary hover:bg-primary-container text-on-primary hover:text-on-primary-container font-headline-sm text-headline-sm shadow-sm transition-all active:scale-[0.98] flex items-center gap-1 cursor-pointer disabled:opacity-50"
              type="submit"
              [disabled]="saving()">
              @if (saving()) {
                <span class="material-symbols-outlined text-[18px] animate-spin">progress_activity</span>
              } @else {
                <span class="material-symbols-outlined text-[18px]">check</span>
              }
              <span>Guardar</span>
            </button>
          </div>
        </form>
      </app-modal>
    }

    @if (deleteCandidate(); as c) {
      <app-confirm-dialog (confirm)="confirmDelete(c)" (cancel)="deleteCandidate.set(null)" />
    }
  `
})
export class CongregacoesComponent {
  private fb = inject(FormBuilder);
  private service = inject(CongregacaoService);
  private notify = inject(NotificationService);

  congregacoes = signal<Congregacao[]>([]);
  loading = signal(true);
  saving = signal(false);
  modalOpen = signal(false);
  editingId = signal<string | null>(null);
  deleteCandidate = signal<Congregacao | null>(null);

  form = this.fb.group({
    nome: ['', Validators.required],
  });

  constructor() {
    this.load();
  }

  load() {
    this.loading.set(true);
    this.service.getAll().subscribe({
      next: (data) => {
        this.congregacoes.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.notify.error('Erro ao carregar congregações');
        this.loading.set(false);
      }
    });
  }

  openCreate() {
    this.editingId.set(null);
    this.form.reset();
    this.modalOpen.set(true);
  }

  openEdit(c: Congregacao) {
    this.editingId.set(c.id);
    this.form.patchValue({ nome: c.nome });
    this.modalOpen.set(true);
  }

  closeModal() {
    if (this.saving()) return;
    this.modalOpen.set(false);
  }

  save() {
    if (this.form.invalid) {
      this.form.controls.nome.markAsTouched();
      return;
    }
    this.saving.set(true);
    const nome = this.form.value.nome!.trim();
    const id = this.editingId();

    const request = id
      ? this.service.update(id, { nome })
      : this.service.create({ nome });

    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.modalOpen.set(false);
        this.notify.success(id ? 'Congregação atualizada' : 'Congregação criada');
        this.load();
      },
      error: () => {
        this.saving.set(false);
        this.notify.error('Erro ao guardar a congregação');
      }
    });
  }

  confirmDelete(c: Congregacao) {
    this.service.delete(c.id).subscribe({
      next: () => {
        this.notify.success(`Congregação "${c.nome}" eliminada`);
        this.deleteCandidate.set(null);
        this.load();
      },
      error: () => {
        this.notify.error('Erro ao eliminar a congregação');
        this.deleteCandidate.set(null);
      }
    });
  }
}