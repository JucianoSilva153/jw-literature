import { Component, inject, signal } from '@angular/core';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { ReactiveFormsModule, FormControl } from '@angular/forms';
import { PublicacaoService, Publicacao, TipoItem, LocalArmazenamento } from '../../core/services/publicacao.service';
import { CategoriaService } from '../../core/services/categoria.service';
import { IdiomaService, Idioma } from '../../core/services/idioma.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';

const TIPO_LABELS: Record<TipoItem, string> = {
  Outro: 'Outro',
  Periodico: 'Periódico',
  Livro: 'Livro',
  Brochura: 'Brochura',
  Folheto: 'Folheto',
  Convite: 'Convite',
  Cartaz: 'Cartaz',
  Equipamento: 'Equipamento',
  Formulario: 'Formulário',
};

const LOCAL_LABELS: Record<LocalArmazenamento, string> = {
  EstoqueCongregacao: 'Congregação',
  EstoqueCompartilhado: 'Compartilhado',
  Equipamento: 'Equipamento',
  GrupoTestemunho: 'Grupo de testemunho',
  Nenhum: 'Sem stock',
};

@Component({
  selector: 'app-catalogo-list',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule, LoadingSpinnerComponent, ConfirmDialogComponent],
  template: `
    <div class="max-w-6xl mx-auto w-full pb-space-xl">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-space-md mb-space-lg">
        <div>
          <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">Catálogo</h1>
          <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">Gerir publicações e materiais do inventário.</p>
        </div>
        <a routerLink="/catalogo/novo"
           class="h-10 px-space-xl rounded-lg bg-primary text-on-primary font-headline-sm text-headline-sm hover:bg-primary-container active:scale-[0.98] transition-all flex items-center gap-space-xs shadow-sm">
          <span class="material-symbols-outlined text-[20px]">add</span>
          Nova Publicação
        </a>
      </div>

      <!-- Filters -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-space-sm mb-space-md">
        <div class="relative lg:col-span-2">
          <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-lg pointer-events-none">search</span>
          <input
            [formControl]="searchControl"
            class="w-full h-10 pl-10 pr-3 rounded-lg bg-surface-container-lowest text-on-surface font-body-md text-body-md placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-sm transition-all"
            placeholder="Pesquisar por nome, código ou símbolo..."
            type="text" />
        </div>
        <select [formControl]="categoriaControl"
          class="h-10 px-space-md rounded-lg bg-surface-container-lowest text-on-surface font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-sm cursor-pointer appearance-none">
          <option value="">Todas as categorias</option>
          @for (cat of categorias(); track cat.id) {
            <option [value]="cat.id">{{ cat.nome }}</option>
          }
        </select>
        <select [formControl]="idiomaControl"
          class="h-10 px-space-md rounded-lg bg-surface-container-lowest text-on-surface font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-sm cursor-pointer appearance-none">
          <option value="">Todos os idiomas</option>
          @for (idioma of idiomas(); track idioma.id) {
            <option [value]="idioma.id">{{ idioma.nome }}</option>
          }
        </select>
        <select [formControl]="tipoControl"
          class="h-10 px-space-md rounded-lg bg-surface-container-lowest text-on-surface font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-sm cursor-pointer appearance-none">
          <option value="">Todos os tipos</option>
          @for (tipo of tipos; track tipo.valor) {
            <option [value]="tipo.valor">{{ tipo.label }}</option>
          }
        </select>
        <select [formControl]="localControl"
          class="h-10 px-space-md rounded-lg bg-surface-container-lowest text-on-surface font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-sm cursor-pointer appearance-none">
          <option value="">Todos os locais</option>
          @for (local of locais; track local.valor) {
            <option [value]="local.valor">{{ local.label }}</option>
          }
        </select>
      </div>

      <!-- Table -->
      @if (loading()) {
        <app-loading-spinner />
      } @else {
        <div class="bg-surface-container-lowest rounded-xl shadow-sm overflow-x-auto">
          <div class="min-w-[960px]">
            <table class="w-full">
            <thead>
              <tr class="bg-surface-container-low">
                <th class="font-table-header text-table-header text-on-surface-variant uppercase tracking-wider text-left px-space-lg py-space-sm">Código</th>
                <th class="font-table-header text-table-header text-on-surface-variant uppercase tracking-wider text-left px-space-lg py-space-sm">Nome</th>
                <th class="font-table-header text-table-header text-on-surface-variant uppercase tracking-wider text-left px-space-lg py-space-sm">Idioma</th>
                <th class="font-table-header text-table-header text-on-surface-variant uppercase tracking-wider text-left px-space-lg py-space-sm">Categoria</th>
                <th class="font-table-header text-table-header text-on-surface-variant uppercase tracking-wider text-left px-space-lg py-space-sm">Tipo / Formato</th>
                <th class="font-table-header text-table-header text-on-surface-variant uppercase tracking-wider text-left px-space-lg py-space-sm">Local</th>
                <th class="font-table-header text-table-header text-on-surface-variant uppercase tracking-wider text-center px-space-lg py-space-sm">Estado</th>
                <th class="font-table-header text-table-header text-on-surface-variant uppercase tracking-wider text-right px-space-lg py-space-sm">Ações</th>
              </tr>
            </thead>
            <tbody>
              @for (pub of filtered(); track pub.id) {
                <tr class="border-t border-outline-variant/30 hover:bg-surface-container-low/50 transition-colors"
                    [class.opacity-60]="!pub.ativo">
                  <td class="px-space-lg py-space-sm font-numeric-table text-numeric-table text-on-surface-variant">{{ pub.codigo || '—' }}</td>
                  <td class="px-space-lg py-space-sm">
                    <div class="flex flex-col">
                      <span class="font-body-md text-body-md text-on-surface font-medium">{{ pub.nome }}</span>
                      @if (pub.simbolo) {
                        <span class="font-caption text-caption text-on-surface-variant font-numeric-table">{{ pub.simbolo }}</span>
                      }
                    </div>
                  </td>
                  <td class="px-space-lg py-space-sm font-body-md text-body-md text-on-surface-variant">{{ pub.idioma }}</td>
                  <td class="px-space-lg py-space-sm font-body-md text-body-md text-on-surface-variant">{{ pub.categoriaNome || '—' }}</td>
                  <td class="px-space-lg py-space-sm">
                    <div class="flex flex-col">
                      <span class="font-body-sm text-body-sm text-on-surface">{{ tipoLabel(pub.tipoItem) }}</span>
                      <span class="font-caption text-caption text-on-surface-variant">{{ formatoLabel(pub.formato) }}{{ pub.edicao ? ' · ' + pub.edicao : '' }}</span>
                    </div>
                  </td>
                  <td class="px-space-lg py-space-sm">
                    <span class="inline-flex items-center px-space-sm py-0.5 rounded-full bg-surface-container-high text-on-surface-variant font-caption text-caption">
                      {{ localLabel(pub.localArmazenamento) }}
                    </span>
                  </td>
                  <td class="px-space-lg py-space-sm text-center">
                    <div class="flex flex-col items-center gap-1">
                      @if (!pub.ativo) {
                        <span class="inline-flex items-center px-space-md py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant font-caption text-caption">Inativo</span>
                      } @else if (pub.ehPedidoEspecial) {
                        <span class="inline-flex items-center px-space-md py-0.5 rounded-full bg-tertiary-container text-on-tertiary-container font-caption text-caption">Especial</span>
                      } @else {
                        <span class="inline-flex items-center px-space-md py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-caption text-caption">Ativo</span>
                      }
                    </div>
                  </td>
                  <td class="px-space-lg py-space-sm">
                    <div class="flex items-center justify-end gap-1">
                      <a [routerLink]="['/catalogo', pub.id, 'editar']"
                         class="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
                         title="Editar">
                        <span class="material-symbols-outlined text-[20px]">edit</span>
                      </a>
                      <button
                        class="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-error-container hover:text-on-error-container transition-colors"
                        title="Apagar"
                        (click)="deleteCandidate.set(pub)">
                        <span class="material-symbols-outlined text-[20px]">delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="8" class="px-space-lg py-10 text-center font-body-md text-body-md text-outline">
                    Nenhuma publicação encontrada.
                  </td>
                </tr>
              }
            </tbody>
          </table>
          </div>
        </div>
      }
    </div>

    @if (deleteCandidate(); as pub) {
      <app-confirm-dialog (confirm)="confirmDelete(pub)" (cancel)="deleteCandidate.set(null)" />
    }
  `
})
export class CatalogoListComponent {
  private pubService = inject(PublicacaoService);
  private catService = inject(CategoriaService);
  private idiomaService = inject(IdiomaService);
  private notify = inject(NotificationService);
  private route = inject(ActivatedRoute);

  publicacoes = signal<Publicacao[]>([]);
  categorias = signal<{ id: string; nome: string }[]>([]);
  idiomas = signal<Idioma[]>([]);
  loading = signal(true);
  deleteCandidate = signal<Publicacao | null>(null);

  readonly tipos: { valor: TipoItem; label: string }[] = [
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

  readonly locais: { valor: LocalArmazenamento; label: string }[] = [
    { valor: 'EstoqueCongregacao', label: 'Congregação' },
    { valor: 'EstoqueCompartilhado', label: 'Compartilhado' },
    { valor: 'Equipamento', label: 'Equipamento' },
    { valor: 'GrupoTestemunho', label: 'Grupo de testemunho' },
    { valor: 'Nenhum', label: 'Sem stock' },
  ];

  searchControl = new FormControl('');
  categoriaControl = new FormControl('');
  idiomaControl = new FormControl('');
  tipoControl = new FormControl('');
  localControl = new FormControl('');

  constructor() {
    this.route.queryParamMap.subscribe(params => {
      const q = params.get('q');
      if (q !== null) {
        this.searchControl.setValue(q, { emitEvent: false });
      }
    });
    this.load();
  }

  load() {
    this.loading.set(true);
    this.pubService.getAll().subscribe({
      next: (data) => {
        this.publicacoes.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.notify.error('Erro ao carregar o catálogo');
        this.loading.set(false);
      }
    });
    this.catService.getAll().subscribe({
      next: (cats) => this.categorias.set(cats),
    });
    this.idiomaService.getAll().subscribe({
      next: (idiomas) => this.idiomas.set(idiomas),
    });
  }

  filtered(): Publicacao[] {
    const search = this.searchControl.value?.toLowerCase() ?? '';
    const catId = this.categoriaControl.value;
    const idiomaId = this.idiomaControl.value;
    const tipo = this.tipoControl.value;
    const local = this.localControl.value;
    return this.publicacoes().filter(p =>
      (!search || p.nome.toLowerCase().includes(search)
        || (p.codigo ?? '').toLowerCase().includes(search)
        || (p.simbolo ?? '').toLowerCase().includes(search)) &&
      (!catId || p.categoriaId === catId) &&
      (!idiomaId || p.idiomaId === idiomaId) &&
      (!tipo || p.tipoItem === tipo) &&
      (!local || p.localArmazenamento === local)
    );
  }

  tipoLabel(tipo: TipoItem): string {
    return TIPO_LABELS[tipo] ?? tipo;
  }

  formatoLabel(formato: string): string {
    return formato === 'LetrasGrandes' ? 'Letras grandes'
      : formato === 'LinguaSinais' ? 'Língua de sinais'
      : formato;
  }

  localLabel(local: LocalArmazenamento): string {
    return LOCAL_LABELS[local] ?? local;
  }

  confirmDelete(pub: Publicacao) {
    this.pubService.delete(pub.id).subscribe({
      next: () => {
        this.notify.success(`Publicação "${pub.nome}" eliminada`);
        this.deleteCandidate.set(null);
        this.load();
      },
      error: () => {
        this.notify.error('Erro ao eliminar a publicação');
        this.deleteCandidate.set(null);
      }
    });
  }
}
