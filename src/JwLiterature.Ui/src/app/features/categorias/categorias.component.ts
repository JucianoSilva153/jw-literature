import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CategoriaService, Categoria } from '../../core/services/categoria.service';
import { NotificationService } from '../../core/services/notification.service';
import { ModalComponent } from '../../shared/components/modal.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

@Component({
  selector: 'app-categorias',
  standalone: true,
  imports: [ReactiveFormsModule, ModalComponent, ConfirmDialogComponent, LoadingSpinnerComponent],
  template: `
    <div class="max-w-4xl mx-auto w-full pb-space-xl">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-space-md">
        <div class="flex flex-col">
          <div class="flex items-center gap-space-md">
            <span class="inline-flex items-center px-space-md py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-numeric-badge text-[10px] uppercase tracking-wide">
              {{ categorias().length }} Categorias
            </span>
          </div>
          <h1 class="font-headline-xl text-headline-xl text-on-surface mt-space-xs">Categorias</h1>
          <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">Classificação das publicações no catálogo</p>
        </div>
        <button
          class="inline-flex items-center justify-center gap-space-xs px-space-lg py-2.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary hover:text-on-primary-container font-headline-sm text-headline-sm shadow-md transition-all active:scale-[0.98] cursor-pointer self-start sm:self-auto"
          type="button"
          (click)="openCreate()">
          <span class="material-symbols-outlined text-[19px]">add</span>
          <span>Nova Categoria</span>
        </button>
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else {
        <div class="w-full max-w-4xl flex flex-col gap-space-sm mt-space-lg">
          @for (c of categorias(); track c.id) {
            <div class="group flex items-center justify-between p-space-md rounded-xl bg-surface-container-lowest shadow-[0_1px_3px_rgba(0,0,0,0.04)] hover:shadow-md hover:bg-surface-container-low transition-all">
              <div class="flex items-center gap-space-md min-w-0">
                <div class="w-10 h-10 rounded-lg bg-surface-container-high flex items-center justify-center text-primary group-hover:bg-primary-fixed group-hover:text-on-primary-fixed transition-colors flex-shrink-0">
                  <span class="material-symbols-outlined text-[22px]">folder</span>
                </div>
                <div class="flex flex-col min-w-0">
                  <span class="font-headline-sm text-headline-sm text-on-surface truncate">{{ c.nome }}</span>
                </div>
              </div>
              <div class="flex items-center gap-space-xs ml-space-md flex-shrink-0">
                <button
                  aria-label="Editar categoria"
                  class="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-primary hover:bg-surface-container-high transition-colors"
                  type="button"
                  (click)="openEdit(c)">
                  <span class="material-symbols-outlined text-[19px]">edit</span>
                </button>
                <button
                  aria-label="Remover categoria"
                  class="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-error hover:bg-error-container transition-colors"
                  type="button"
                  (click)="deleteCandidate.set(c)">
                  <span class="material-symbols-outlined text-[19px]">delete</span>
                </button>
              </div>
            </div>
          } @empty {
            <div class="py-12 text-center font-body-md text-body-md text-outline bg-surface-container-lowest rounded-xl shadow-sm">
              Ainda não existem categorias registadas.
            </div>
          }
        </div>
      }
    </div>

    @if (modalOpen()) {
      <app-modal (closeEvent)="closeModal()">
        <div class="flex items-start justify-between">
          <div class="flex flex-col gap-space-xs">
            <h2 class="font-headline-lg text-headline-lg text-on-surface" id="modal-title">
              {{ editingId() ? 'Editar Categoria' : 'Nova Categoria' }}
            </h2>
            <p class="font-body-sm text-body-sm text-on-surface-variant">
              {{ editingId() ? 'Atualizar a categoria selecionada.' : 'Adicionar uma nova categoria.' }}
            </p>
          </div>
          <button
            aria-label="Fechar"
            class="w-8 h-8 -mr-2 -mt-1 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer"
            type="button"
            (click)="closeModal()">
            <span class="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <form class="flex flex-col" [formGroup]="form" (ngSubmit)="save()">
          <div class="flex flex-col gap-space-xs">
            <label class="font-body-sm text-body-sm text-on-surface" for="categoria-nome-input">Nome</label>
            <div class="relative flex items-center">
              <span class="absolute left-3 material-symbols-outlined text-outline text-[19px]">folder</span>
              <input
                autofocus
                formControlName="nome"
                class="w-full h-11 pl-10 pr-space-md rounded-lg bg-surface-container-lowest text-on-surface font-body-md text-body-md placeholder:text-outline outline-none shadow-sm focus:ring-2 focus:ring-primary/40 transition-all"
                placeholder="ex: Revistas"
                required
                type="text" />
            </div>
            @if (form.controls.nome.invalid && form.controls.nome.touched) {
              <span class="font-caption text-caption text-error">O nome é obrigatório.</span>
            }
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
      <app-confirm-dialog
        titulo="Eliminar categoria"
        mensagem="Tem a certeza que pretende eliminar a categoria &quot;{{ c.nome }}&quot;? As publicações associadas deixarão de ter esta classificação."
        (confirm)="confirmDelete(c)"
        (cancel)="deleteCandidate.set(null)" />
    }
  `
})
export class CategoriasComponent {
  private fb = inject(FormBuilder);
  private service = inject(CategoriaService);
  private notify = inject(NotificationService);

  categorias = signal<Categoria[]>([]);
  loading = signal(true);
  saving = signal(false);
  modalOpen = signal(false);
  editingId = signal<string | null>(null);
  deleteCandidate = signal<Categoria | null>(null);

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
        this.categorias.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.notify.error('Erro ao carregar as categorias');
        this.loading.set(false);
      }
    });
  }

  openCreate() {
    this.editingId.set(null);
    this.form.reset();
    this.modalOpen.set(true);
  }

  openEdit(c: Categoria) {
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
        this.notify.success(id ? 'Categoria atualizada' : 'Categoria criada');
        this.load();
      },
      error: () => {
        this.saving.set(false);
        this.notify.error('Erro ao guardar a categoria');
      }
    });
  }

  confirmDelete(c: Categoria) {
    this.service.delete(c.id).subscribe({
      next: () => {
        this.notify.success(`Categoria "${c.nome}" eliminada`);
        this.deleteCandidate.set(null);
        this.load();
      },
      error: () => {
        this.notify.error('Erro ao eliminar a categoria');
        this.deleteCandidate.set(null);
      }
    });
  }
}
