import { Component, computed, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormControl } from '@angular/forms';
import { RouterLink } from '@angular/router';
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
  imports: [ReactiveFormsModule, RouterLink, LoadingSpinnerComponent],
  template: `
    <div class="max-w-6xl mx-auto w-full pb-space-xl">
      <div class="mb-space-lg flex flex-wrap items-center justify-between gap-gutter">
        <div>
          <h1 class="font-headline-xl text-headline-xl text-on-surface">Stock atual</h1>
          @if (!loading()) {
            <p class="text-body-md text-on-surface-variant">{{ totalStock() }} unidades em armazém</p>
          }
        </div>
        <a routerLink="/movimentos/novo" [queryParams]="{ tipo: 'Transferencia' }"
           class="h-11 px-space-lg rounded-lg bg-primary text-on-primary text-body-md font-semibold flex items-center hover:bg-primary-container transition-colors">
          Transferir para balcão
        </a>
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else {
        @if (countBaixo() > 0) {
          <div class="mb-space-md flex items-start gap-space-md px-space-lg py-space-md bg-surface-container-lowest border border-outline-variant/40 rounded-lg text-body-md">
            <span class="material-symbols-outlined text-error text-[24px]" aria-hidden="true">warning</span>
            <span>
              {{ countBaixo() === 1 ? '1 publicação está' : countBaixo() + ' publicações estão' }} sem stock.
              <a routerLink="/pedidos/novo" class="text-link underline">Criar pedido</a>
            </span>
          </div>
        }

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
            <div class="hidden sm:flex flex-wrap items-center gap-space-sm" role="group" aria-label="Estado">
              @for (f of filtros(); track f.valor) {
                <button
                  type="button"
                  [attr.aria-pressed]="estadoControl() === f.valor"
                  [class]="'h-10 px-space-md rounded-lg border border-outline-variant/40 text-body-sm font-medium transition-colors ' + (estadoControl() === f.valor ? 'bg-surface-container-highest text-on-surface' : 'text-link hover:bg-surface-container-high')"
                  (click)="setEstado(f.valor)">{{ f.label }}</button>
              }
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
                <tr class="bg-surface-container-low/80 backdrop-blur text-on-surface-variant font-table-header text-table-header select-none">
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
                        <div class="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-link shrink-0">
                          <span class="material-symbols-outlined text-[18px]">{{ row.periodico ? 'article' : 'auto_stories' }}</span>
                        </div>
                        <div class="flex flex-col min-w-0">
                          <div class="flex items-center gap-1.5 flex-wrap">
                            <span class="font-semibold text-link">{{ row.publicacaoNome }}</span>
                            @if (row.codigo) {
                              <span class="font-numeric-badge text-numeric-badge px-1.5 py-0.5 rounded bg-surface-container-high text-on-surface-variant">{{ row.codigo }}</span>
                            }
                          </div>
                          <span class="font-caption text-caption text-on-surface-variant truncate">{{ row.periodico ? 'Periódico' : 'Publicação' }}</span>
                        </div>
                      </div>
                    </td>
                    <td class="py-3 px-space-md text-on-surface-variant">{{ row.idioma || '—' }}</td>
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
                    <td class="py-3 px-space-md text-right font-numeric-table text-numeric-table font-bold" [class.text-error]="row.coberturaEmMeses !== null && row.coberturaEmMeses < 1" [class.text-warning]="row.coberturaEmMeses !== null && row.coberturaEmMeses > 3" [class.text-on-surface]="row.coberturaEmMeses === null || (row.coberturaEmMeses >= 1 && row.coberturaEmMeses <= 3)">
                      @if (row.coberturaEmMeses !== null) {
                        {{ row.coberturaEmMeses }}
                        <span class="text-[11px] font-normal text-on-surface-variant">m</span>
                      } @else {
                        <span class="text-outline">—</span>
                      }
                    </td>
                    <td class="py-3 px-space-md text-center">
                      @if (estado(row) === 'baixo') {
                        <span class="text-error font-semibold">Baixo</span>
                      } @else if (estado(row) === 'excesso') {
                        <span class="text-warning font-semibold">Excesso</span>
                      } @else {
                        <span class="text-on-surface-variant">Normal</span>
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

  filtros(): { valor: EstadoFiltro; label: string }[] {
    const baixo = this.countBaixo();
    const excesso = this.countExcesso();
    return [
      { valor: 'todos', label: 'Todos' },
      { valor: 'baixo', label: `Baixo (${baixo})` },
      { valor: 'normal', label: `Normal (${this.rows().length - baixo - excesso})` },
      { valor: 'excesso', label: `Excesso (${excesso})` },
    ];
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
