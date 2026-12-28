import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { PublicacaoService, Publicacao } from '../../core/services/publicacao.service';
import { StockService, StockItem } from '../../core/services/stock.service';
import { MovimentoService, Movimento } from '../../core/services/movimento.service';
import { FechoService, FechoResumo, EstadoFecho } from '../../core/services/fecho.service';
import { PainelService, Painel, SeveridadePainel } from '../../core/services/painel.service';

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'
];

const ICONES: Record<string, string> = {
  'remessas': 'local_shipping',
  'divergencias': 'rule',
  'pedidos': 'assignment',
  'recorrentes': 'event_repeat',
  'stock-rutura': 'inventory_2',
  'stock-excesso': 'stacks',
  'sugestoes': 'add_shopping_cart',
};

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule],
  template: `
    <div class="max-w-[1440px] mx-auto w-full pb-space-xl flex flex-col gap-space-xl">
      <h1 class="font-headline-xl text-headline-xl text-on-surface">Rotina de hoje</h1>

      <!-- Pesquisa e atalhos -->
      <div class="bg-surface-container-lowest rounded-xl border border-outline-variant/40 overflow-hidden focus-within:ring-2 focus-within:ring-link">
        <form (submit)="pesquisar($event)" class="flex items-center gap-space-md px-space-lg bg-surface-container">
          <span class="material-symbols-outlined text-on-surface-variant text-[22px]">search</span>
          <input
            [formControl]="pesquisa"
            (keydown.escape)="pesquisa.setValue('')"
            data-pesquisa
            aria-label="Pesquisar publicações"
            placeholder="Pesquisar publicações ou códigos (Ctrl+K)"
            class="flex-1 min-w-0 h-13 bg-transparent text-[17px] text-on-surface placeholder:text-on-surface-variant outline-none"
            type="text" />
        </form>
        <div class="flex flex-wrap gap-x-7 px-space-lg">
          @for (a of atalhos; track a.path) {
            <a [routerLink]="a.path" class="min-h-11 flex items-center text-body-sm text-link hover:underline">{{ a.label }}</a>
          }
        </div>
      </div>

      <div class="flex flex-col xl:flex-row gap-space-lg xl:items-start">
        <!-- Blocos da rotina -->
        <section aria-label="Rotina" class="flex-1 min-w-0 grid grid-cols-1 md:grid-cols-2 gap-gutter">
          @for (b of blocos(); track b.chave) {
            <div class="bg-surface-container-lowest rounded-xl px-space-lg pt-space-lg pb-space-sm flex flex-col">
              <div class="flex items-start justify-between gap-space-sm mb-space-xs">
                <div>
                  <h2 class="text-[17px] leading-6 font-bold text-on-surface">{{ b.titulo }}</h2>
                  <p [class]="'text-body-sm ' + severidadeTextClass(b.severidade)">{{ b.contagem }} {{ b.contagem === 1 ? 'item' : 'itens' }}</p>
                </div>
                <span class="material-symbols-outlined text-on-surface-variant text-[32px]!" style="font-variation-settings: 'wght' 300" aria-hidden="true">{{ icone(b.chave) }}</span>
              </div>
              @for (i of b.itens.slice(0, 3); track $index) {
                <a [routerLink]="i.link ?? b.link ?? '/'" class="group min-h-11 py-1.5 flex flex-col justify-center">
                  <span class="text-body-md text-link group-hover:underline truncate">{{ i.titulo }}</span>
                  @if (i.detalhe) {
                    <span class="text-[13px] leading-[18px] text-on-surface-variant truncate">{{ i.detalhe }}</span>
                  }
                </a>
              }
              @if (b.contagem > 3) {
                <a [routerLink]="b.link ?? '/'" class="min-h-11 flex items-center text-body-md text-link hover:underline">Ver todos ({{ b.contagem }})</a>
              }
            </div>
          } @empty {
            @if (painel()) {
              <div class="md:col-span-2 bg-surface-container-lowest rounded-xl p-space-lg text-body-md text-on-surface-variant">Sem pendências para hoje.</div>
            }
          }
        </section>

        <!-- Fecho do mês anterior -->
        <section class="w-full xl:w-80 shrink-0 bg-surface-container-lowest rounded-xl p-space-lg flex flex-col gap-space-md">
          <div class="flex items-center gap-gutter">
            <div class="w-[68px] shrink-0 text-center border border-outline-variant/40" aria-hidden="true">
              <div class="bg-primary text-on-primary text-[13px] font-bold leading-6">{{ prazoMes }}</div>
              <div class="bg-surface text-[30px] leading-11">10</div>
            </div>
            <div>
              <h2 class="text-[17px] leading-6 font-bold text-on-surface">Fecho de {{ nomeMesFecho }}</h2>
              <p class="text-body-sm text-on-surface-variant">Data-limite do envio</p>
            </div>
          </div>
          <div>
            @for (f of fechosResumo(); track f.idiomaId) {
              <a [routerLink]="f.id ? ['/fechos', f.id] : ['/fechos']"
                 class="group min-h-11 py-2 border-t border-outline-variant/30 flex items-center justify-between gap-space-sm">
                <span class="min-w-0">
                  <span class="block text-body-md text-link group-hover:underline truncate">{{ f.idiomaNome }}</span>
                  <span class="block text-[13px] leading-[18px] text-on-surface-variant">
                    @if (f.id) { {{ f.itensConcluidos }} de {{ f.totalItens }} itens, }{{ prazoLabel(f) }}
                  </span>
                </span>
                <span [class]="estadoClass(f.estado)">{{ estadoLabel(f.estado) }}</span>
              </a>
            } @empty {
              <p class="text-body-sm text-on-surface-variant">Sem fechos disponíveis.</p>
            }
          </div>
          <a routerLink="/fechos" class="h-11 rounded-lg bg-primary text-on-primary text-body-md font-semibold flex items-center justify-center hover:bg-primary-container transition-colors">Gerir fechos</a>
        </section>
      </div>

      <section class="flex flex-col lg:flex-row gap-gutter lg:items-start">
        <!-- Tabela: Publicações que precisam de atenção -->
        <div class="flex-1 min-w-0 bg-surface-container-lowest rounded-xl overflow-hidden flex flex-col">
          <div class="p-space-lg flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
            <div>
              <h2 class="font-headline-md text-headline-sm text-on-surface tracking-tight">Publicações que precisam de atenção</h2>
            </div>
          </div>
          @if (publicacoesAtencao().length === 0) {
            <div class="p-space-xl text-center">
              <span class="material-symbols-outlined text-[48px] text-on-surface-variant/40 mb-space-sm block">check_circle</span>
              <p class="font-body-sm text-body-sm text-on-surface-variant">Nenhuma publicação com alertas no momento.</p>
            </div>
          } @else {
            <div class="overflow-x-auto w-full">
              <table class="w-full text-left">
                <thead>
                  <tr class="bg-surface-container-low text-on-surface-variant font-table-header text-table-header">
                    <th class="py-space-md px-space-lg" scope="col">Nome da Publicação</th>
                    <th class="py-space-md px-space-md" scope="col">Categoria</th>
                    <th class="py-space-md px-space-md text-right" scope="col">Stock Atual</th>
                    <th class="py-space-md px-space-md text-right" scope="col">Nível Recomendado</th>
                    <th class="py-space-md px-space-lg text-center" scope="col">Estado / Alerta</th>
                  </tr>
                </thead>
                <tbody class="font-body-sm text-body-sm text-on-surface">
                  @for (item of publicacoesAtencao(); track item.publicacaoId) {
                    <tr class="hover:bg-surface-container-low/60 transition-colors">
                      <td class="py-space-md px-space-lg font-medium text-on-surface flex items-center gap-space-sm">
                        <div class="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-link shrink-0">
                          <span class="material-symbols-outlined text-[18px]">
                            {{ item.periodico ? 'auto_stories' : item.stockAtual <= 0 ? 'menu_book' : 'description' }}
                          </span>
                        </div>
                        <div>
                          <div class="font-semibold text-on-surface">{{ item.publicacaoNome }}</div>
                          @if (item.codigo) {
                            <div class="font-caption text-caption text-on-surface-variant font-numeric-table">COD: {{ item.codigo }}</div>
                          }
                        </div>
                      </td>
                      <td class="py-space-md px-space-md">
                        <span class="px-2 py-0.5 rounded bg-surface-container-high text-on-surface-variant font-caption text-caption font-semibold">
                          {{ getCategoriaNome(item.publicacaoId) }}
                        </span>
                      </td>
                      <td class="py-space-md px-space-md text-right font-numeric-table font-semibold text-[14px]"
                          [class.text-error]="item.stockAtual <= 0"
                          [class.text-warning]="item.stockAtual > 0 && isExcesso(item)">
                        {{ item.stockAtual }}
                      </td>
                      <td class="py-space-md px-space-md text-right font-numeric-table text-on-surface-variant">
                        {{ item.quantidadeSugerida ? item.quantidadeSugerida + ' unid.' : '—' }}
                      </td>
                      <td class="py-space-md px-space-lg text-center">
                        @if (isEsgotado(item)) {
                          <span class="inline-flex items-center gap-1.5 px-space-md py-1 rounded-full bg-error-container/60 text-error font-caption text-caption font-semibold">
                            <span class="w-1.5 h-1.5 rounded-full bg-error"></span>
                            Stock Baixo
                          </span>
                        } @else if (isExcesso(item)) {
                          <span class="inline-flex items-center gap-1.5 px-space-md py-1 rounded-full bg-warning-container text-on-warning-container font-caption text-caption font-semibold">
                            <span class="w-1.5 h-1.5 rounded-full bg-warning-container0"></span>
                            Excesso (+{{ item.coberturaEmMeses ? Math.round(item.coberturaEmMeses) : 3 }} meses)
                          </span>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
          <div class="p-space-md bg-surface-container-lowest flex items-center justify-between font-caption text-caption text-on-surface-variant mt-auto">
            <span>{{ publicacoesAtencao().length }} de {{ totalPublicacoes() }} publicações</span>
            <a class="text-link font-medium hover:underline flex items-center gap-0.5" routerLink="/stock">
              Ver todas as publicações
              <span class="material-symbols-outlined text-[16px]">arrow_forward</span>
            </a>
          </div>
        </div>

          <!-- Últimas Saídas -->
          <div class="bg-surface-container-lowest w-full lg:w-80 shrink-0 rounded-xl p-space-lg">
            <div class="flex items-center justify-between mb-space-sm">
              <h3 class="font-headline-sm text-headline-sm text-on-surface">Últimas saídas</h3>
            </div>
            @if (ultimasSaidas().length === 0) {
              <p class="font-body-sm text-body-sm text-on-surface-variant text-center py-space-md">Sem movimentos registados</p>
            } @else {
              <div class="space-y-space-sm">
                @for (mov of ultimasSaidas(); track mov.id) {
                  <div class="flex items-center justify-between p-2 rounded-lg bg-surface-container-low">
                    <div class="flex items-center gap-2">
                      <span class="material-symbols-outlined text-link text-[18px]">
                        {{ mov.tipo === 'SaidaPublicador' ? 'local_shipping' : mov.tipo === 'SaidaUsoGeral' ? 'inventory_2' : 'swap_horiz' }}
                      </span>
                      <div>
                        <div class="font-body-sm text-body-sm font-medium text-on-surface">{{ mov.congregacaoNome }}</div>
                        <div class="font-caption text-caption text-on-surface-variant">{{ mov.quantidade }} volumes entregues</div>
                      </div>
                    </div>
                    <span class="font-numeric-table text-caption text-on-surface-variant">{{ formatHora(mov.data) }}</span>
                  </div>
                }
              </div>
            }
          </div>
      </section>
    </div>
  `
})
export class DashboardComponent implements OnInit {
  private pubService = inject(PublicacaoService);
  private stockService = inject(StockService);
  private movService = inject(MovimentoService);
  private fechoService = inject(FechoService);
  private painelService = inject(PainelService);
  private router = inject(Router);

  private periodoFechos = (() => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - 1);
    return { ano: d.getFullYear(), mes: d.getMonth() + 1 };
  })();

  Math = Math;

  private pubs = signal<Publicacao[]>([]);
  private stocks = signal<StockItem[]>([]);
  private movimentos = signal<Movimento[]>([]);
  private catsMap = signal<Map<string, string>>(new Map());
  fechosResumo = signal<FechoResumo[]>([]);
  painel = signal<Painel | null>(null);

  pesquisa = new FormControl('');

  atalhos = [
    { path: '/movimentos/novo', label: 'Novo movimento' },
    { path: '/remessas', label: 'Receber remessa' },
    { path: '/pedidos/novo', label: 'Novo pedido' },
    { path: '/contagem-fisica', label: 'Contar stock' },
  ];

  nomeMesFecho = MESES[this.periodoFechos.mes - 1];
  // O prazo é o dia 10 do mês a seguir ao do fecho.
  prazoMes = MESES[this.periodoFechos.mes % 12].slice(0, 3).toUpperCase() + '.';

  /** Os fechos têm o seu próprio cartão, ao lado. */
  blocos = computed(() => (this.painel()?.blocos ?? []).filter(b => b.chave !== 'fechos'));

  totalPublicacoes = computed(() => this.pubs().length);
  publicacoesAtencao = computed(() => this.stocks().filter(s => s.alerta !== null));

  ultimasSaidas = computed(() =>
    [...this.movimentos()]
      .filter(m => m.tipo !== 'Entrada' && m.tipo !== 'Devolucao' && !m.cancelado)
      .sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime())
      .slice(0, 4)
  );

  pesquisar(event: Event) {
    event.preventDefault();
    const q = (this.pesquisa.value ?? '').trim();
    this.router.navigate(['/catalogo'], { queryParams: q ? { q } : {} });
  }

  icone(chave: string): string {
    return ICONES[chave] ?? 'info';
  }

  getCategoriaNome(publicacaoId: string): string {
    return this.catsMap().get(publicacaoId) || '—';
  }

  isEsgotado(item: StockItem): boolean {
    return !!item.alerta?.startsWith('Stock esgotado');
  }

  isExcesso(item: StockItem): boolean {
    return !!item.alerta?.startsWith('Excesso');
  }

  formatHora(data: string): string {
    if (!data) return '';
    const d = new Date(data);
    return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
  }

  estadoLabel(estado: EstadoFecho | null): string {
    switch (estado) {
      case 'EmPreparacao': return 'Em preparação';
      case 'Pronto': return 'Pronto';
      case 'Enviado': return 'Enviado';
      case 'Cancelado': return 'Cancelado';
      default: return 'Por criar';
    }
  }

  estadoClass(estado: EstadoFecho | null): string {
    const base = 'inline-flex items-center px-1.5 py-0.5 rounded-full font-caption text-caption font-semibold shrink-0 ';
    switch (estado) {
      case 'Pronto': return base + 'bg-secondary-container text-on-secondary-container';
      case 'Enviado': return base + 'bg-info-container text-on-info-container';
      case 'Cancelado': return base + 'bg-error-container text-on-error-container';
      case 'EmPreparacao': return base + 'bg-surface-container-high text-on-surface-variant';
      default: return base + 'bg-surface-container-highest text-on-surface';
    }
  }

  prazoLabel(f: FechoResumo): string {
    if (f.estado === 'Enviado') return 'enviado';
    if (f.diasAtePrazo < 0) return `atrasado ${Math.abs(f.diasAtePrazo)}d`;
    if (f.diasAtePrazo === 0) return 'vence hoje';
    return `faltam ${f.diasAtePrazo}d`;
  }

  severidadeTextClass(severidade: SeveridadePainel): string {
    switch (severidade) {
      case 'Critico': return 'text-error font-semibold';
      case 'Alerta': return 'text-warning font-semibold';
      case 'Info': return 'text-link font-semibold';
      default: return 'text-secondary font-semibold';
    }
  }

  ngOnInit() {
    forkJoin({
      pubs: this.pubService.getAll(),
      stocks: this.stockService.getAll(),
      movimentos: this.movService.getAll(),
      fechos: this.fechoService.getResumo(this.periodoFechos.ano, this.periodoFechos.mes),
      painel: this.painelService.get()
    }).subscribe(({ pubs, stocks, movimentos, fechos, painel }) => {
      this.pubs.set(pubs);
      this.stocks.set(stocks);
      this.movimentos.set(movimentos);
      this.fechosResumo.set(fechos);
      this.painel.set(painel);

      const map = new Map<string, string>();
      pubs.forEach(p => map.set(p.id, p.categoriaNome || '—'));
      this.catsMap.set(map);
    });
  }
}
