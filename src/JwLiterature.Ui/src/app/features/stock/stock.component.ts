import { Component, computed, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormControl } from '@angular/forms';
import { StockService, StockItem } from '../../core/services/stock.service';
import { PublicacaoService, Publicacao } from '../../core/services/publicacao.service';
import { CategoriaService } from '../../core/services/categoria.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

type EstadoFiltro = 'todos' | 'baixo' | 'normal' | 'excesso';

interface StockRow extends StockItem {
  idioma: string;
  categoriaNome: string | null;
}

@Component({
  selector: 'app-stock',
  standalone: true,
  imports: [ReactiveFormsModule, LoadingSpinnerComponent],
  template: `
    <div class="max-w-6xl mx-auto w-full pb-space-xl">
      <div class="mb-space-lg">
        <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">Stock Atual</h1>
        <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">Situação atual do inventário e níveis de cobertura.</p>
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else {
        <!-- KPIs -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-space-md mb-space-md">
          <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex items-center justify-between">
            <div class="flex flex-col">
              <span class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Total em Armazém</span>
              <div class="flex items-baseline gap-2 mt-1">
                <span class="font-headline-lg text-headline-lg font-bold text-on-surface">{{ totalStock() }}</span>
                <span class="font-caption text-caption text-on-surface-variant">unidades</span>
              </div>
            </div>
            <div class="w-10 h-10 rounded-lg bg-surface-container-high flex items-center justify-center text-primary">
              <span class="material-symbols-outlined text-[22px]">inventory_2</span>
            </div>
          </div>
          <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex items-center justify-between">
            <div class="flex flex-col">
              <span class="font-caption text-caption text-error uppercase tracking-wider font-semibold">Em Rutura / Nível Baixo</span>
              <div class="flex items-baseline gap-2 mt-1">
                <span class="font-headline-lg text-headline-lg font-bold text-error">{{ countBaixo() }}</span>
                <span class="font-caption text-caption text-error font-medium">críticos (&lt; 1 mês)</span>
              </div>
            </div>
            <div class="w-10 h-10 rounded-lg bg-error-container/60 flex items-center justify-center text-error">
              <span class="material-symbols-outlined text-[22px]">warning</span>
            </div>
          </div>
          <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex items-center justify-between">
            <div class="flex flex-col">
              <span class="font-caption text-caption text-amber-700 uppercase tracking-wider font-semibold">Em Sobrestoque</span>
              <div class="flex items-baseline gap-2 mt-1">
                <span class="font-headline-lg text-headline-lg font-bold text-amber-800">{{ countExcesso() }}</span>
                <span class="font-caption text-caption text-amber-700 font-medium">em excesso (&gt; 3 meses)</span>
              </div>
            </div>
            <div class="w-10 h-10 rounded-lg bg-amber-100/70 flex items-center justify-center text-amber-800">
              <span class="material-symbols-outlined text-[22px]">layers_clear</span>
            </div>
          </div>
        </div>

        <!-- Filter toolbar -->
        <div class="bg-surface-container-lowest rounded-xl p-space-sm shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-space-sm mb-space-sm">
          <div class="flex flex-wrap items-center gap-space-sm flex-1">
            <div class="flex items-center gap-space-xs bg-surface-container-low px-space-md py-1.5 rounded-lg flex-1 min-w-[240px] max-w-md">
              <span class="material-symbols-outlined text-outline text-[18px]">search</span>
              <input
                [formControl]="searchControl"
                class="bg-transparent font-body-sm text-body-sm text-on-surface placeholder:text-outline outline-none w-full"
                placeholder="Filtrar por título, código (ex. BIB-01)..."
                type="text" />
            </div>
            <div class="relative inline-block">
              <select [formControl]="categoriaControl" class="appearance-none bg-surface-container-low text-on-surface font-body-sm text-body-sm pl-space-md pr-8 py-2 rounded-lg outline-none cursor-pointer hover:bg-surface-container-high transition-colors font-medium">
                <option value="">Todas as Categorias</option>
                @for (c of categorias(); track c.id) {
                  <option [value]="c.id">{{ c.nome }}</option>
                }
              </select>
              <span class="material-symbols-outlined absolute right-2 top-2.5 pointer-events-none text-outline text-[18px]">expand_more</span>
            </div>
            <div class="relative inline-block">
              <select [formControl]="idiomaControl" class="appearance-none bg-surface-container-low text-on-surface font-body-sm text-body-sm pl-space-md pr-8 py-2 rounded-lg outline-none cursor-pointer hover:bg-surface-container-high transition-colors font-medium">
                <option value="">Todos os Idiomas</option>
                @for (i of idiomas(); track i) {
                  <option [value]="i">{{ i }}</option>
                }
              </select>
              <span class="material-symbols-outlined absolute right-2 top-2.5 pointer-events-none text-outline text-[18px]">expand_more</span>
            </div>
            <div class="relative inline-block sm:hidden">
              <select [formControl]="estadoMobileControl" class="appearance-none bg-surface-container-low text-on-surface font-body-sm text-body-sm pl-space-md pr-8 py-2 rounded-lg outline-none cursor-pointer hover:bg-surface-container-high transition-colors font-medium">
                <option value="todos">Todos os estados</option>
                <option value="baixo">Baixo</option>
                <option value="normal">Normal</option>
                <option value="excesso">Excesso</option>
              </select>
              <span class="material-symbols-outlined absolute right-2 top-2.5 pointer-events-none text-outline text-[18px]">expand_more</span>
            </div>
            <div class="hidden sm:flex items-center bg-surface-container-low p-1 rounded-lg gap-0.5">
              <button
                class="px-2.5 py-1 rounded-md font-caption text-caption font-medium transition-colors"
                [class.bg-surface-container-lowest]="estadoControl() === 'todos'"
                [class.text-on-surface]="estadoControl() === 'todos'"
                [class.shadow-sm]="estadoControl() === 'todos'"
                [class.text-on-surface-variant]="estadoControl() !== 'todos'"
                [class.hover:bg-surface-container-high]="estadoControl() !== 'todos'"
                (click)="setEstado('todos')">Todos</button>
              <button
                class="px-2.5 py-1 rounded-md font-caption text-caption font-medium transition-colors text-error"
                [class.bg-surface-container-lowest]="estadoControl() === 'baixo'"
                [class.shadow-sm]="estadoControl() === 'baixo'"
                [class.hover:bg-surface-container-high]="estadoControl() !== 'baixo'"
                (click)="setEstado('baixo')">Baixo ({{ countBaixo() }})</button>
              <button
                class="px-2.5 py-1 rounded-md font-caption text-caption font-medium transition-colors text-primary"
                [class.bg-surface-container-lowest]="estadoControl() === 'normal'"
                [class.shadow-sm]="estadoControl() === 'normal'"
                [class.hover:bg-surface-container-high]="estadoControl() !== 'normal'"
                (click)="setEstado('normal')">Normal</button>
              <button
                class="px-2.5 py-1 rounded-md font-caption text-caption font-medium transition-colors text-amber-700"
                [class.bg-surface-container-lowest]="estadoControl() === 'excesso'"
                [class.shadow-sm]="estadoControl() === 'excesso'"
                [class.hover:bg-surface-container-high]="estadoControl() !== 'excesso'"
                (click)="setEstado('excesso')">Excesso ({{ countExcesso() }})</button>
            </div>
          </div>
          <div class="flex items-center justify-end px-2 text-on-surface-variant font-caption text-caption">
            <span>{{ filtered().length }} registos visíveis</span>
          </div>
        </div>

        <!-- Table -->
        <div class="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden flex flex-col">
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="bg-surface-container-low/80 backdrop-blur text-on-surface-variant font-table-header text-table-header uppercase tracking-wider select-none">
                  <th class="py-3 px-space-md w-[42%] font-semibold">Publicação</th>
                  <th class="py-3 px-space-md w-[14%] font-semibold">Idioma</th>
                  <th class="py-3 px-space-md w-[10%] text-right font-semibold">Stock Atual</th>
                  <th class="py-3 px-space-md w-[9%] text-right font-semibold">Balcão</th>
                  <th class="py-3 px-space-md w-[10%] text-right font-semibold">Depósito</th>
                  <th class="py-3 px-space-md w-[14%] text-right font-semibold">Média Mensal</th>
                  <th class="py-3 px-space-md w-[10%] text-right font-semibold">Cobertura</th>
                  <th class="py-3 px-space-md w-[8%] text-center font-semibold">Estado</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-surface-container-high font-body-sm text-body-sm text-on-surface">
                @for (row of filtered(); track row.publicacaoId) {
                  <tr class="hover:bg-surface-container transition-colors group cursor-default">
                    <td class="py-3 px-space-md">
                      <div class="flex items-center gap-space-sm">
                        <div class="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-primary shrink-0">
                          <span class="material-symbols-outlined text-[18px]">{{ row.periodico ? 'article' : 'auto_stories' }}</span>
                        </div>
                        <div class="flex flex-col min-w-0">
                          <div class="flex items-center gap-1.5 flex-wrap">
                            <span class="font-semibold text-on-surface group-hover:text-primary transition-colors truncate">{{ row.publicacaoNome }}</span>
                            @if (row.codigo) {
                              <span class="font-numeric-badge text-numeric-badge px-1.5 py-0.5 rounded bg-surface-container-high text-on-surface-variant">{{ row.codigo }}</span>
                            }
                          </div>
                          <span class="font-caption text-caption text-on-surface-variant truncate">{{ row.periodico ? 'Periódico' : 'Publicação' }}</span>
                        </div>
                      </div>
                    </td>
                    <td class="py-3 px-space-md">
                      <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded font-caption text-caption bg-surface-container text-on-surface font-medium">
                        <span class="w-1.5 h-1.5 rounded-full bg-primary"></span>
                        {{ row.idioma || '—' }}
                      </span>
                    </td>
                    <td class="py-3 px-space-md text-right font-numeric-table text-numeric-table font-semibold" [class.text-error]="row.stockAtual <= 0" [class.text-on-surface]="row.stockAtual > 0">
                      {{ row.stockAtual }}
                      <span class="text-[11px] font-normal text-on-surface-variant">unid.</span>
                    </td>
                    <td class="py-3 px-space-md text-right font-numeric-table text-numeric-table text-on-surface">
                      {{ row.saldoBalcao }}
                    </td>
                    <td class="py-3 px-space-md text-right font-numeric-table text-numeric-table text-on-surface-variant">
                      {{ row.saldoDeposito }}
                    </td>
                    <td class="py-3 px-space-md text-right font-numeric-table text-numeric-table text-on-surface-variant">
                      @if (row.mediaMensalSaidas > 0) {
                        {{ row.mediaMensalSaidas }} <span class="text-[11px]">unid./mês</span>
                      } @else {
                        <span class="text-outline">—</span>
                      }
                    </td>
                    <td class="py-3 px-space-md text-right font-numeric-table text-numeric-table font-bold" [class.text-error]="row.coberturaEmMeses !== null && row.coberturaEmMeses < 1" [class.text-amber-700]="row.coberturaEmMeses !== null && row.coberturaEmMeses > 3" [class.text-on-surface]="row.coberturaEmMeses === null || (row.coberturaEmMeses >= 1 && row.coberturaEmMeses <= 3)">
                      @if (row.coberturaEmMeses !== null) {
                        {{ row.coberturaEmMeses }}
                        <span class="text-[11px] font-normal text-on-surface-variant">m</span>
                      } @else {
                        <span class="text-outline">—</span>
                      }
                    </td>
                    <td class="py-3 px-space-md text-center">
                      @if (estado(row) === 'baixo') {
                        <span class="inline-flex items-center justify-center gap-1 px-2 py-1 rounded font-numeric-badge text-numeric-badge bg-error-container text-on-error-container font-semibold uppercase tracking-wider">
                          <span class="w-1.5 h-1.5 rounded-full bg-error animate-pulse"></span>
                          Baixo
                        </span>
                      } @else if (estado(row) === 'excesso') {
                        <span class="inline-flex items-center justify-center gap-1 px-2 py-1 rounded font-numeric-badge text-numeric-badge bg-amber-100 text-amber-800 font-semibold uppercase tracking-wider">
                          <span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                          Excesso
                        </span>
                      } @else {
                        <span class="inline-flex items-center justify-center gap-1 px-2 py-1 rounded font-numeric-badge text-numeric-badge bg-secondary-container text-on-secondary-container font-semibold uppercase tracking-wider">
                          <span class="w-1.5 h-1.5 rounded-full bg-secondary"></span>
                          Normal
                        </span>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="8" class="px-4 py-10 text-center font-body-md text-body-md text-outline">Sem registos de stock.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    </div>
  `
})
export class StockComponent {
  private stockService = inject(StockService);
  private pubService = inject(PublicacaoService);
  private catService = inject(CategoriaService);
  private notify = inject(NotificationService);

  rows = signal<StockRow[]>([]);
  categorias = signal<{ id: string; nome: string }[]>([]);
  idiomas = signal<string[]>([]);
  loading = signal(true);

  searchControl = new FormControl('');
  categoriaControl = new FormControl('');
  idiomaControl = new FormControl('');
  estadoMobileControl = new FormControl<EstadoFiltro>('todos');
  private estadoFiltro = signal<EstadoFiltro>('todos');

  constructor() {
    this.catService.getAll().subscribe(cats => this.categorias.set(cats));
    this.estadoMobileControl.valueChanges.subscribe(e => this.setEstado(e ?? 'todos'));
    this.load();
  }

  load() {
    this.stockService.getAll().subscribe({
      next: (stock) => {
        this.pubService.getAll().subscribe(pubs => {
          const pubMap = new Map(pubs.map(p => [p.id, p]));
          this.rows.set(stock.map(s => {
            const pub = pubMap.get(s.publicacaoId);
            return { ...s, idioma: pub?.idioma ?? '', categoriaNome: pub?.categoriaNome ?? null };
          }));
          this.idiomas.set([...new Set(pubs.map(p => p.idioma).filter(Boolean))].sort());
          this.loading.set(false);
        });
      },
      error: () => {
        this.notify.error('Erro ao carregar o stock');
        this.loading.set(false);
      }
    });
  }

  estadoControl() {
    return this.estadoFiltro();
  }

  setEstado(e: EstadoFiltro) {
    this.estadoFiltro.set(e);
    if (this.estadoMobileControl.value !== e) {
      this.estadoMobileControl.setValue(e, { emitEvent: false });
    }
  }

  estado(row: StockRow): 'baixo' | 'normal' | 'excesso' {
    if (row.stockAtual <= 0) return 'baixo';
    if (row.coberturaEmMeses !== null && row.coberturaEmMeses > 3) return 'excesso';
    return 'normal';
  }

  totalStock(): number {
    return this.rows().reduce((acc, r) => acc + r.stockAtual, 0);
  }

  countBaixo(): number {
    return this.rows().filter(r => this.estado(r) === 'baixo').length;
  }

  countExcesso(): number {
    return this.rows().filter(r => this.estado(r) === 'excesso').length;
  }

  filtered(): StockRow[] {
    const search = (this.searchControl.value ?? '').toLowerCase();
    const cat = this.categoriaControl.value;
    const idioma = this.idiomaControl.value;
    const est = this.estadoFiltro();
    return this.rows().filter(r => {
      if (search && !r.publicacaoNome.toLowerCase().includes(search) && !(r.codigo ?? '').toLowerCase().includes(search)) return false;
      if (cat && r.categoriaNome !== this.categorias().find(c => c.id === cat)?.nome) return false;
      if (idioma && r.idioma !== idioma) return false;
      if (est !== 'todos' && this.estado(r) !== est) return false;
      return true;
    });
  }
}
