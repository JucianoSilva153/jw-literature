import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  PublicacaoService,
  PublicacaoRequest,
  TipoItem,
  Formato,
  LocalArmazenamento
} from '../../core/services/publicacao.service';
import { CategoriaService } from '../../core/services/categoria.service';
import { IdiomaService, Idioma } from '../../core/services/idioma.service';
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
                <label class="flex items-center justify-between font-headline-sm text-headline-sm text-on-surface" for="simbolo">
                  <span>Símbolo</span>
                  <span class="font-caption text-caption text-outline">Opcional</span>
                </label>
                <input
                  id="simbolo"
                  formControlName="simbolo"
                  class="w-full h-11 px-space-md bg-surface-container-low text-on-surface font-body-md text-body-md rounded-lg outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 placeholder:text-outline transition-all"
                  placeholder="Ex: w26.11"
                  type="text" />
              </div>

              <div class="flex flex-col gap-1.5 md:col-span-2">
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
                @if (form.controls.nome.invalid && form.controls.nome.touched) {
                  <span class="font-caption text-caption text-error">O nome é obrigatório.</span>
                }
              </div>

              <div class="flex flex-col gap-1.5">
                <label class="flex items-center justify-between font-headline-sm text-headline-sm text-on-surface" for="idioma">
                  <span>Idioma <span class="text-error">*</span></span>
                  <span class="font-caption text-caption text-outline">Coordenado</span>
                </label>
                <select
                  id="idioma"
                  formControlName="idiomaId"
                  class="w-full h-11 px-space-md bg-surface-container-low text-on-surface font-body-md text-body-md rounded-lg outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 cursor-pointer appearance-none">
                  <option value="" disabled>Selecione um idioma...</option>
                  @for (idioma of idiomas(); track idioma.id) {
                    <option [value]="idioma.id">{{ idioma.nome }}</option>
                  }
                </select>
                @if (form.controls.idiomaId.invalid && form.controls.idiomaId.touched) {
                  <span class="font-caption text-caption text-error">Selecione o idioma.</span>
                }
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

              <div class="flex flex-col gap-1.5">
                <label class="flex items-center justify-between font-headline-sm text-headline-sm text-on-surface" for="tipoItem">
                  <span>Tipo de item</span>
                  <span class="font-caption text-caption text-outline">Classificação</span>
                </label>
                <select
                  id="tipoItem"
                  formControlName="tipoItem"
                  class="w-full h-11 px-space-md bg-surface-container-low text-on-surface font-body-md text-body-md rounded-lg outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 cursor-pointer appearance-none">
                  @for (tipo of tiposItem; track tipo.valor) {
                    <option [value]="tipo.valor">{{ tipo.label }}</option>
                  }
                </select>
              </div>

              <div class="flex flex-col gap-1.5">
                <label class="flex items-center justify-between font-headline-sm text-headline-sm text-on-surface" for="formato">
                  <span>Formato</span>
                  <span class="font-caption text-caption text-outline">Regular por defeito</span>
                </label>
                <select
                  id="formato"
                  formControlName="formato"
                  class="w-full h-11 px-space-md bg-surface-container-low text-on-surface font-body-md text-body-md rounded-lg outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 cursor-pointer appearance-none">
                  @for (formato of formatos; track formato.valor) {
                    <option [value]="formato.valor">{{ formato.label }}</option>
                  }
                </select>
              </div>

              <div class="flex flex-col gap-1.5">
                <label class="flex items-center justify-between font-headline-sm text-headline-sm text-on-surface" for="edicao">
                  <span>Edição</span>
                  <span class="font-caption text-caption text-outline">Opcional</span>
                </label>
                <input
                  id="edicao"
                  formControlName="edicao"
                  class="w-full h-11 px-space-md bg-surface-container-low text-on-surface font-body-md text-body-md rounded-lg outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 placeholder:text-outline transition-all"
                  placeholder="Ex: 2026"
                  type="text" />
              </div>

              <div class="flex flex-col gap-1.5">
                <label class="flex items-center justify-between font-headline-sm text-headline-sm text-on-surface" for="alvoMeses">
                  <span>Alvo de stock</span>
                  <span class="font-caption text-caption text-outline">Meses</span>
                </label>
                <input
                  id="alvoMeses"
                  formControlName="alvoMeses"
                  class="w-full h-11 px-space-md bg-surface-container-low text-on-surface font-body-md text-body-md rounded-lg outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 transition-all"
                  min="1"
                  max="12"
                  type="number" />
                @if (form.controls.alvoMeses.invalid && form.controls.alvoMeses.touched) {
                  <span class="font-caption text-caption text-error">Entre 1 e 12 meses.</span>
                }
              </div>

              <div class="flex flex-col gap-1.5 md:col-span-2">
                <label class="flex items-center justify-between font-headline-sm text-headline-sm text-on-surface" for="local">
                  <span>Onde fica guardado</span>
                  <span class="font-caption text-caption text-outline">Inventário</span>
                </label>
                <select
                  id="local"
                  formControlName="localArmazenamento"
                  class="w-full h-11 px-space-md bg-surface-container-low text-on-surface font-body-md text-body-md rounded-lg outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 cursor-pointer appearance-none">
                  @for (local of locais; track local.valor) {
                    <option [value]="local.valor">{{ local.label }}</option>
                  }
                </select>
                @if (form.controls.ehPedidoEspecial.value) {
                  <span class="font-caption text-caption text-amber-700">
                    Itens de pedido especial não entram no stock nem no fecho mensal.
                  </span>
                }
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-space-md">
              <div class="flex items-center justify-between p-space-md rounded-lg bg-surface-container-low">
                <div class="flex flex-col">
                  <span class="font-headline-sm text-headline-sm text-on-surface">Pedido especial</span>
                  <span class="font-body-sm text-body-sm text-on-surface-variant">Item pedido para uma pessoa; não fica em stock.</span>
                </div>
                <button type="button" (click)="toggle('ehPedidoEspecial')"
                  class="w-12 h-7 rounded-full transition-colors relative focus:outline-none shrink-0 ml-space-sm"
                  [class.bg-primary]="form.controls.ehPedidoEspecial.value"
                  [class.bg-surface-container-highest]="!form.controls.ehPedidoEspecial.value">
                  <span class="absolute top-0.5 w-6 h-6 rounded-full bg-surface-container-lowest shadow-sm transition-transform"
                    [class.translate-x-5]="form.controls.ehPedidoEspecial.value"
                    [class.translate-x-0.5]="!form.controls.ehPedidoEspecial.value"></span>
                </button>
              </div>

              <div class="flex items-center justify-between p-space-md rounded-lg bg-surface-container-low">
                <div class="flex flex-col">
                  <span class="font-headline-sm text-headline-sm text-on-surface">Ativo</span>
                  <span class="font-body-sm text-body-sm text-on-surface-variant">Itens inativos mantêm o histórico.</span>
                </div>
                <button type="button" (click)="toggle('ativo')"
                  class="w-12 h-7 rounded-full transition-colors relative focus:outline-none shrink-0 ml-space-sm"
                  [class.bg-primary]="form.controls.ativo.value"
                  [class.bg-surface-container-highest]="!form.controls.ativo.value">
                  <span class="absolute top-0.5 w-6 h-6 rounded-full bg-surface-container-lowest shadow-sm transition-transform"
                    [class.translate-x-5]="form.controls.ativo.value"
                    [class.translate-x-0.5]="!form.controls.ativo.value"></span>
                </button>
              </div>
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
  private idiomaService = inject(IdiomaService);
  private notify = inject(NotificationService);

  isEdit = false;
  private pubId: string | null = null;
  loading = signal(false);
  saving = signal(false);
  categorias = signal<{ id: string; nome: string }[]>([]);
  idiomas = signal<Idioma[]>([]);

  readonly tiposItem: { valor: TipoItem; label: string }[] = [
    { valor: 'Outro', label: 'Outro' },
    { valor: 'Periodico', label: 'Periódico' },
    { valor: 'Livro', label: 'Livro' },
    { valor: 'Brochura', label: 'Brochura' },
    { valor: 'Folheto', label: 'Folheto' },
    { valor: 'Convite', label: 'Convite' },
    { valor: 'Cartaz', label: 'Cartaz' },
    { valor: 'Equipamento', label: 'Equipamento' },
    { valor: 'Formulario', label: 'Formulário' },
  ];

  readonly formatos: { valor: Formato; label: string }[] = [
    { valor: 'Regular', label: 'Regular' },
    { valor: 'LetrasGrandes', label: 'Letras grandes' },
    { valor: 'Braille', label: 'Braille' },
    { valor: 'LinguaSinais', label: 'Língua de sinais' },
    { valor: 'Audio', label: 'Áudio' },
    { valor: 'Digital', label: 'Digital' },
  ];

  readonly locais: { valor: LocalArmazenamento; label: string }[] = [
    { valor: 'EstoqueCongregacao', label: 'Estoque da congregação' },
    { valor: 'EstoqueCompartilhado', label: 'Estoque compartilhado' },
    { valor: 'Equipamento', label: 'Equipamento' },
    { valor: 'GrupoTestemunho', label: 'Grupo de testemunho' },
    { valor: 'Nenhum', label: 'Nenhum (pedido especial)' },
  ];

  form = this.fb.group({
    codigo: [''],
    simbolo: [''],
    nome: ['', Validators.required],
    idiomaId: ['', Validators.required],
    categoriaId: [null as string | null],
    tipoItem: ['Outro' as TipoItem],
    formato: ['Regular' as Formato],
    edicao: [''],
    localArmazenamento: ['EstoqueCongregacao' as LocalArmazenamento],
    alvoMeses: [3, [Validators.required, Validators.min(1), Validators.max(12)]],
    ehPedidoEspecial: [false],
    ativo: [true],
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
            simbolo: pub.simbolo ?? '',
            nome: pub.nome,
            idiomaId: pub.idiomaId ?? '',
            categoriaId: pub.categoriaId,
            tipoItem: pub.tipoItem,
            formato: pub.formato,
            edicao: pub.edicao ?? '',
            localArmazenamento: pub.localArmazenamento,
            alvoMeses: pub.alvoMeses,
            ehPedidoEspecial: pub.ehPedidoEspecial,
            ativo: pub.ativo,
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
    this.idiomaService.getAll().subscribe({
      next: (idiomas) => {
        this.idiomas.set(idiomas);
        if (!this.isEdit && !this.form.controls.idiomaId.value && idiomas.length > 0) {
          this.form.controls.idiomaId.setValue(idiomas[0].id);
        }
      },
      error: () => this.notify.error('Erro ao carregar os idiomas'),
    });
  }

  toggle(campo: 'ehPedidoEspecial' | 'ativo') {
    this.form.controls[campo].setValue(!this.form.controls[campo].value);
  }

  onSubmit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);

    const v = this.form.value;
    const idioma = this.idiomas().find(i => i.id === v.idiomaId);

    const payload: PublicacaoRequest = {
      codigo: v.codigo || null,
      simbolo: v.simbolo || null,
      nome: v.nome!,
      idioma: idioma?.nome ?? '',
      idiomaId: v.idiomaId,
      categoriaId: v.categoriaId,
      tipoItem: v.tipoItem as TipoItem,
      formato: v.formato as Formato,
      edicao: v.edicao || null,
      localArmazenamento: v.localArmazenamento as LocalArmazenamento,
      alvoMeses: v.alvoMeses ?? 3,
      ehPeriodico: v.tipoItem === 'Periodico',
      ehPedidoEspecial: v.ehPedidoEspecial ?? false,
      ativo: v.ativo ?? true,
    };

    const request = this.isEdit
      ? this.pubService.update(this.pubId!, payload)
      : this.pubService.create(payload);

    request.subscribe({
      next: () => {
        this.notify.success(this.isEdit ? 'Publicação atualizada' : 'Publicação criada');
        this.router.navigate(['/catalogo']);
      },
      error: (err) => {
        this.saving.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao guardar a publicação');
      }
    });
  }
}
