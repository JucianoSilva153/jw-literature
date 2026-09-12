import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { PublicacaoService } from '../../core/services/publicacao.service';
import { CategoriaService } from '../../core/services/categoria.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

@Component({
  selector: 'app-catalogo-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, LoadingSpinnerComponent],
  template: `
    <div class="max-w-4xl mx-auto w-full pb-space-xl">
      <nav class="flex items-center gap-space-xs font-caption text-caption text-on-surface-variant mb-space-md">
        <a routerLink="/catalogo" class="hover:text-primary transition-colors flex items-center gap-1">
          <span class="material-symbols-outlined text-[15px]">library_books</span>
          Catálogo
        </a>
        <span class="material-symbols-outlined text-[13px] text-outline">chevron_right</span>
        <span class="text-on-surface font-semibold">{{ isEdit ? 'Editar Publicação' : 'Nova Publicação' }}</span>
      </nav>

      <div class="mb-space-lg">
        <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">
          {{ isEdit ? 'Editar Publicação' : 'Nova Publicação' }}
        </h1>
        <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">
          Preencha os dados do material a registar no inventário.
        </p>
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else {
        <div class="bg-surface-container-lowest rounded-xl shadow-sm p-space-lg sm:p-space-xl flex flex-col gap-space-lg">
          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-space-lg">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-space-md">
              <div class="flex flex-col gap-1.5">
                <label class="flex items-center justify-between font-headline-sm text-headline-sm text-on-surface" for="codigo">
                  <span>Código</span>
                  <span class="font-caption text-caption text-outline">Opcional</span>
                </label>
                <input
                  id="codigo"
                  formControlName="codigo"
                  class="w-full h-11 px-space-md bg-surface-container-low text-on-surface font-body-md text-body-md rounded-lg outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 placeholder:text-outline transition-all"
                  placeholder="Ex: nwt-T"
                  type="text" />
              </div>
              <div class="flex flex-col gap-1.5">
                <label class="flex items-center justify-between font-headline-sm text-headline-sm text-on-surface" for="nome">
                  <span>Nome <span class="text-error">*</span></span>
                  <span class="font-caption text-caption text-outline">Obrigatório</span>
                </label>
                <input
                  id="nome"
                  formControlName="nome"
                  class="w-full h-11 px-space-md bg-surface-container-low text-on-surface font-body-md text-body-md rounded-lg outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 placeholder:text-outline transition-all"
                  placeholder="Nome da publicação"
                  type="text" />
              </div>
              <div class="flex flex-col gap-1.5">
                <label class="flex items-center justify-between font-headline-sm text-headline-sm text-on-surface" for="idioma">
                  <span>Idioma</span>
                  <span class="font-caption text-caption text-outline">Sugestões do catálogo</span>
                </label>
                <input
                  id="idioma"
                  formControlName="idioma"
                  list="idiomas-list"
                  class="w-full h-11 px-space-md bg-surface-container-low text-on-surface font-body-md text-body-md rounded-lg outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 placeholder:text-outline transition-all"
                  placeholder="Ex: Português"
                  type="text" />
                <datalist id="idiomas-list">
                  @for (idioma of idiomas(); track idioma) {
                    <option [value]="idioma"></option>
                  }
                </datalist>
              </div>
              <div class="flex flex-col gap-1.5">
                <label class="flex items-center justify-between font-headline-sm text-headline-sm text-on-surface" for="categoria">
                  <span>Categoria</span>
                  <span class="font-caption text-caption text-outline">Opcional</span>
                </label>
                <select
                  id="categoria"
                  formControlName="categoriaId"
                  class="w-full h-11 px-space-md bg-surface-container-low text-on-surface font-body-md text-body-md rounded-lg outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 cursor-pointer appearance-none">
                  <option [ngValue]="null">Sem categoria</option>
                  @for (cat of categorias(); track cat.id) {
                    <option [ngValue]="cat.id">{{ cat.nome }}</option>
                  }
                </select>
              </div>
            </div>

            <div class="flex items-center justify-between p-space-md rounded-lg bg-surface-container-low">
              <div class="flex flex-col">
                <span class="font-headline-sm text-headline-sm text-on-surface">Publicação periódica</span>
                <span class="font-body-sm text-body-sm text-on-surface-variant">Associar a uma assinatura para quantidade sugerida no stock.</span>
              </div>
              <button type="button" (click)="form.controls.ehPeriodico.setValue(!form.controls.ehPeriodico.value)"
                class="w-12 h-7 rounded-full transition-colors relative focus:outline-none"
                [class.bg-primary]="form.controls.ehPeriodico.value"
                [class.bg-surface-container-highest]="!form.controls.ehPeriodico.value">
                <span class="absolute top-0.5 w-6 h-6 rounded-full bg-surface-container-lowest shadow-sm transition-transform"
                  [class.translate-x-5]="form.controls.ehPeriodico.value"
                  [class.translate-x-0.5]="!form.controls.ehPeriodico.value"></span>
              </button>
            </div>

            <div class="pt-space-md mt-space-xs flex items-center justify-end gap-space-md">
              <button
                class="h-10 px-space-lg rounded-lg bg-surface-container-high text-on-surface font-headline-sm text-headline-sm hover:bg-surface-container-highest transition-colors"
                type="button"
                routerLink="/catalogo">
                Cancelar
              </button>
              <button
                class="h-10 px-space-xl rounded-lg bg-primary text-on-primary font-headline-sm text-headline-sm hover:bg-primary-container active:scale-[0.98] transition-all flex items-center gap-space-xs shadow-sm disabled:opacity-50"
                type="submit"
                [disabled]="saving()">
                @if (saving()) {
                  <span class="material-symbols-outlined text-[20px] animate-spin">progress_activity</span>
                } @else {
                  <span class="material-symbols-outlined text-[20px]">check</span>
                }
                <span>{{ saving() ? 'A guardar...' : 'Guardar' }}</span>
              </button>
            </div>
          </form>
        </div>
      }
    </div>
  `
})
export class CatalogoFormComponent {
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private pubService = inject(PublicacaoService);
  private catService = inject(CategoriaService);
  private notify = inject(NotificationService);

  isEdit = false;
  private pubId: string | null = null;
  loading = signal(false);
  saving = signal(false);
  categorias = signal<{ id: string; nome: string }[]>([]);
  idiomas = signal<string[]>([]);

  form = this.fb.group({
    codigo: [''],
    nome: ['', Validators.required],
    idioma: [''],
    categoriaId: [null as string | null],
    ehPeriodico: [false],
  });

  constructor() {
    this.loadCategorias();
    this.loadIdiomas();

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEdit = true;
      this.pubId = id;
      this.loading.set(true);
      this.pubService.getById(id).subscribe({
        next: (pub) => {
          this.form.patchValue({
            codigo: pub.codigo ?? '',
            nome: pub.nome,
            idioma: pub.idioma,
            categoriaId: pub.categoriaId,
            ehPeriodico: pub.ehPeriodico,
          });
          this.loading.set(false);
        },
        error: () => {
          this.notify.error('Erro ao carregar a publicação');
          this.router.navigate(['/catalogo']);
        }
      });
    }
  }

  loadCategorias() {
    this.catService.getAll().subscribe({
      next: (cats) => this.categorias.set(cats),
    });
  }

  loadIdiomas() {
    this.pubService.getAll().subscribe({
      next: (data) => this.idiomas.set([...new Set(data.map(p => p.idioma).filter(Boolean))].sort()),
    });
  }

  onSubmit() {
    if (this.form.invalid) return;
    this.saving.set(true);

    const payload = {
      codigo: this.form.value.codigo || null,
      nome: this.form.value.nome,
      idioma: this.form.value.idioma || '',
      categoriaId: this.form.value.categoriaId,
      ehPeriodico: this.form.value.ehPeriodico,
    };

    const request = this.isEdit
      ? this.pubService.update(this.pubId!, payload as any)
      : this.pubService.create(payload as any);

    request.subscribe({
      next: () => {
        this.notify.success(this.isEdit ? 'Publicação atualizada' : 'Publicação criada');
        this.router.navigate(['/catalogo']);
      },
      error: () => {
        this.saving.set(false);
        this.notify.error('Erro ao guardar a publicação');
      }
    });
  }
}