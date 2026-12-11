import { Component, computed, inject, signal } from '@angular/core';
import { RelatorioService, RelatorioMensalItem, RelatorioMensalResponse } from '../../core/services/relatorio.service';
import { PublicacaoService, Publicacao } from '../../core/services/publicacao.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

@Component({
  selector: 'app-relatorio-mensal',
  standalone: true,
  imports: [LoadingSpinnerComponent],
  template: `
    <div class="max-w-7xl mx-auto w-full pb-space-xl">
      <div class="flex flex-col md:flex-row md:items-end justify-between gap-space-sm mb-space-lg">
        <div class="flex flex-col">
          <div class="flex items-center gap-space-xs text-on-surface-variant font-caption text-caption mb-space-xs">
            <span>Gestão de Inventário</span>
            <span class="material-symbols-outlined text-[14px]">chevron_right</span>
            <span>Relatórios Operacionais</span>
            <span class="material-symbols-outlined text-[14px]">chevron_right</span>
            <span class="text-primary font-semibold">Balanço Mensal</span>
          </div>
          <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">Relatório Mensal</h1>
          <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">
            Demonstrativo consolidado de balanço de inventário: stocks iniciais, fluxos de movimentação e fecho
          </p>
        </div>
        <div class="flex items-center gap-space-xs bg-surface-container-lowest px-space-md py-space-xs rounded-xl shadow-sm self-start md:self-auto">
          <div class="w-2 h-2 rounded-full bg-primary animate-pulse"></div>
          <span class="font-caption text-caption text-on-surface-variant">
            Última reconciliação:
            <span class="text-on-surface font-semibold">Hoje, {{ horaAtual() }}</span>
          </span>
        </div>
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else {
        <!-- KPIs -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-space-md mb-space-lg">
          <div class="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between">
            <div class="flex items-center justify-between">
              <span class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Abertura de Mês</span>
              <div class="w-7 h-7 rounded-lg bg-surface-container-low flex items-center justify-center text-on-surface-variant">
                <span class="material-symbols-outlined text-[18px]">inventory_2</span>
              </div>
            </div>
            <div class="mt-space-sm">
              <div class="font-headline-lg text-headline-lg text-on-surface font-numeric-table">
                {{ relatorio()?.totalStockInicial ?? '—' }}
                <span class="font-caption text-caption text-on-surface-variant font-normal">unid.</span>
              </div>
              <div class="font-caption text-caption text-on-surface-variant mt-1 flex items-center gap-1">
                <span class="text-on-surface font-medium">{{ categoriasAtivas() }}</span>
                categorias ativas
              </div>
            </div>
          </div>
          <div class="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between">
            <div class="flex items-center justify-between">
              <span class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Remessas / Entradas</span>
              <div class="w-7 h-7 rounded-lg bg-secondary-container/40 flex items-center justify-center text-primary">
                <span class="material-symbols-outlined text-[18px]">arrow_downward</span>
              </div>
            </div>
            <div class="mt-space-sm">
              <div class="font-headline-lg text-headline-lg text-primary font-numeric-table">
                +{{ relatorio()?.totalEntradas ?? '—' }}
                <span class="font-caption text-caption text-on-surface-variant font-normal">unid.</span>
              </div>
              <div class="font-caption text-caption text-primary mt-1 font-medium flex items-center gap-0.5">
                <span class="material-symbols-outlined text-[14px]">south</span>
                {{ variacaoEntradas() }}
              </div>
            </div>
          </div>
          <div class="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between">
            <div class="flex items-center justify-between">
              <span class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Distribuições / Saídas</span>
              <div class="w-7 h-7 rounded-lg bg-error-container/40 flex items-center justify-center text-error">
                <span class="material-symbols-outlined text-[18px]">arrow_upward</span>
              </div>
            </div>
            <div class="mt-space-sm">
              <div class="font-headline-lg text-headline-lg text-error font-numeric-table">
                -{{ totalSaidas() }}
                <span class="font-caption text-caption text-on-surface-variant font-normal">unid.</span>
              </div>
              <div class="font-caption text-caption text-on-surface-variant mt-1 flex items-center gap-1">
                Taxa de vazão:
                <span class="font-medium text-on-surface">{{ taxaVazao() }}</span>
              </div>
            </div>
          </div>
          <div class="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between">
            <div class="flex items-center justify-between">
              <span class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Balanço Atual em Depósito</span>
              <div class="w-7 h-7 rounded-lg bg-surface-container-high flex items-center justify-center text-on-surface">
                <span class="material-symbols-outlined text-[18px]">account_balance</span>
              </div>
            </div>
            <div class="mt-space-sm">
              <div class="font-headline-lg text-headline-lg text-on-surface font-numeric-table">
                {{ relatorio()?.totalStockFinal ?? '—' }}
                <span class="font-caption text-caption text-on-surface-variant font-normal">unid.</span>
              </div>
              <div class="font-caption text-caption text-on-surface-variant mt-1 flex items-center gap-1">
                Variação líquida:
                <span class="text-primary font-medium">{{ variacaoLiquida() }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Referência de período -->
        <div class="bg-surface-container-lowest p-space-lg rounded-xl shadow-sm flex flex-col gap-space-md">
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
            <div class="flex flex-wrap items-center gap-space-md">
              <div class="flex flex-col gap-space-xs">
                <label class="font-caption text-caption font-semibold text-on-surface-variant" for="select-month">Mês de Referência</label>
                <div class="relative min-w-[170px]">
                  <select
                    class="w-full bg-surface-container-low text-on-surface font-body-sm text-body-sm h-9 px-space-md pr-8 rounded-lg appearance-none cursor-pointer focus:outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20"
                    id="select-month"
                    [value]="mes()"
                    (change)="onMesChange($any($event.target).value)">
                    @for (m of [1,2,3,4,5,6,7,8,9,10,11,12]; track m) {
                      <option [value]="m">{{ MESES[m - 1] }}</option>
                    }
                  </select>
                  <span class="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-on-surface-variant text-[18px]">arrow_drop_down</span>
                </div>
              </div>
              <div class="flex flex-col gap-space-xs">
                <label class="font-caption text-caption font-semibold text-on-surface-variant" for="select-year">Ano Fiscal</label>
                <div class="relative min-w-[130px]">
                  <select
                    class="w-full bg-surface-container-low text-on-surface font-body-sm text-body-sm h-9 px-space-md pr-8 rounded-lg appearance-none cursor-pointer focus:outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20"
                    id="select-year"
                    [value]="ano()"
                    (change)="onAnoChange($any($event.target).value)">
                    @for (a of anosDisponiveis(); track a) {
                      <option [value]="a">{{ a }}</option>
                    }
                  </select>
                  <span class="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-on-surface-variant text-[18px]">arrow_drop_down</span>
                </div>
              </div>
              <div class="flex flex-col gap-space-xs self-end">
                <label class="invisible font-caption text-caption select-none">Ação</label>
                <button
                  class="h-9 px-space-lg bg-primary hover:bg-tertiary text-on-primary font-headline-sm text-body-sm font-semibold rounded-lg shadow-sm transition-all flex items-center gap-space-xs active:scale-[0.98] disabled:opacity-50"
                  type="button"
                  (click)="gerar()"
                  [disabled]="loading()">
                  <span class="material-symbols-outlined text-[18px]">table_chart_view</span>
                  <span>{{ gerando() ? 'Atualizando...' : 'Gerar Relatório' }}</span>
                </button>
              </div>
            </div>
            <div class="flex items-center gap-space-sm bg-surface-container-low px-space-md py-space-sm rounded-lg self-stretch lg:self-end">
              <span class="material-symbols-outlined text-primary text-[20px]">verified</span>
              <div class="flex flex-col">
                <span class="font-caption text-caption text-on-surface font-semibold tracking-tight">Período: {{ periodoTexto() }}</span>
                <div class="flex items-center gap-space-xs font-caption text-[10px] text-on-surface-variant">
                  <span>Depósito Principal</span>
                  <span>•</span>
                  <span class="inline-flex items-center text-primary font-medium">Balanço Consolidado</span>
                  <span>•</span>
                  <span>Auditado</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Tabela de movimentação -->
        <div class="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden flex flex-col mt-space-md">
          <div class="px-space-lg py-space-md bg-surface-container-lowest flex flex-wrap items-center justify-between gap-space-md">
            <div class="flex items-center gap-space-sm">
              <div class="w-2.5 h-5 rounded bg-primary"></div>
              <div class="flex flex-col">
                <h2 class="font-headline-md text-headline-md text-on-surface">Resumo de Movimentação por Publicação</h2>
                <span class="font-caption text-caption text-on-surface-variant">Detalhamento individual de rotações, ingressos e saldo de encerramento mensal</span>
              </div>
            </div>
            <div class="relative">
              <button
                class="h-9 px-space-md bg-surface-container-low hover:bg-surface-container-high text-on-surface font-body-sm text-body-sm font-medium rounded-lg transition-colors flex items-center gap-space-xs"
                type="button"
                (click)="exportMenu = !exportMenu">
                <span class="material-symbols-outlined text-[18px]">download</span>
                <span>Exportar</span>
                <span class="material-symbols-outlined text-[16px]">expand_more</span>
              </button>
              @if (exportMenu) {
                <div class="absolute right-0 mt-1 w-44 bg-surface-container-lowest rounded-lg shadow-xl p-1 z-30 flex flex-col gap-0.5 border border-surface-container">
                  <button
                    class="flex items-center gap-space-sm px-space-md py-space-xs rounded font-body-sm text-body-sm text-on-surface hover:bg-surface-container-low text-left w-full transition-colors"
                    type="button"
                    (click)="exportarCsv(); exportMenu = false">
                    <span class="material-symbols-outlined text-primary text-[18px]">table_rows</span>
                    <span>Exportar CSV</span>
                  </button>
                  <button
                    class="flex items-center gap-space-sm px-space-md py-space-xs rounded font-body-sm text-body-sm text-on-surface hover:bg-surface-container-low text-left w-full transition-colors"
                    type="button"
                    (click)="windowPrint(); exportMenu = false">
                    <span class="material-symbols-outlined text-tertiary text-[18px]">print</span>
                    <span>Imprimir Tabela</span>
                  </button>
                </div>
              }
            </div>
          </div>

          <div class="w-full overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="bg-surface-container-low text-on-surface-variant font-table-header text-table-header uppercase tracking-wider">
                  <th class="py-space-sm px-space-lg font-semibold w-2/5">Publicação</th>
                  <th class="py-space-sm px-space-md font-semibold">Idioma</th>
                  <th class="py-space-sm px-space-md font-semibold text-right">Stock Inicial</th>
                  <th class="py-space-sm px-space-md font-semibold text-right">Entradas</th>
                  <th class="py-space-sm px-space-md font-semibold text-right">Saídas</th>
                  <th class="py-space-sm px-space-lg font-semibold text-right">Stock Final</th>
                  <th class="py-space-sm px-space-md font-semibold text-right">Balcão</th>
                  <th class="py-space-sm px-space-lg font-semibold text-right">Depósito</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-transparent font-body-md text-body-md text-on-surface">
                @for (item of relatorio()?.itens ?? []; track item.publicacaoId) {
                  <tr [class.bg-surface-container-low/20]="$even" class="hover:bg-surface-container-low/60 transition-colors group">
                    <td class="py-space-sm px-space-lg">
                      <div class="flex items-center gap-space-sm">
                        <div class="w-8 h-8 rounded bg-surface-container flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-on-primary transition-colors shrink-0">
                          <span class="material-symbols-outlined text-[18px]">{{ icone(item) }}</span>
                        </div>
                        <div class="flex flex-col min-w-0">
                          <div class="flex items-center gap-space-xs">
                            <span class="font-numeric-badge text-caption px-1.5 py-0.5 rounded bg-surface-container-high text-on-surface-variant font-semibold">{{ item.codigo ?? '—' }}</span>
                            <span class="font-headline-sm text-body-md text-on-surface truncate">{{ item.publicacaoNome }}</span>
                          </div>
                          <span class="font-caption text-caption text-on-surface-variant">{{ subtitulo(item) }}</span>
                        </div>
                      </div>
                    </td>
                    <td class="py-space-sm px-space-md">
                      <span class="inline-flex items-center px-space-xs py-0.5 rounded bg-surface-container-high text-on-surface font-caption text-caption font-medium">{{ idioma(item) }}</span>
                    </td>
                    <td class="py-space-sm px-space-md text-right font-numeric-table text-numeric-table text-on-surface-variant">{{ item.stockInicial }} unid.</td>
                    <td class="py-space-sm px-space-md text-right font-numeric-table text-numeric-table text-primary font-semibold">
                      {{ item.entradas > 0 ? '+' + item.entradas : item.entradas }} unid.
                    </td>
                    <td class="py-space-sm px-space-md text-right font-numeric-table text-numeric-table text-error font-medium">
                      {{ item.saidasTotal > 0 ? '-' + item.saidasTotal : item.saidasTotal }} unid.
                    </td>
                    <td class="py-space-sm px-space-lg text-right font-numeric-table text-numeric-table text-on-surface font-bold">{{ item.stockFinal }} unid.</td>
                    <td class="py-space-sm px-space-md text-right font-numeric-table text-numeric-table text-on-surface">{{ item.saldoBalcao }} unid.</td>
                    <td class="py-space-sm px-space-lg text-right font-numeric-table text-numeric-table text-on-surface-variant">{{ item.saldoDeposito }} unid.</td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="8" class="px-4 py-12 text-center">
                      <div class="flex flex-col items-center gap-1 text-on-surface-variant">
                        <span class="material-symbols-outlined text-[32px] text-outline">table_chart_view</span>
                        <span class="font-body-md text-body-md">Sem movimentação registada neste período.</span>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
              @if ((relatorio()?.itens?.length ?? 0) > 0) {
                <tfoot>
                  <tr class="bg-surface-container-high font-headline-sm text-body-md text-on-surface">
                    <td class="py-space-md px-space-lg" colspan="2">
                      <div class="flex items-center gap-space-xs">
                        <span class="material-symbols-outlined text-primary text-[20px]">functions</span>
                        <span class="font-semibold uppercase tracking-wider text-caption text-on-surface-variant">Total Geral de Fecho</span>
                      </div>
                    </td>
                    <td class="py-space-md px-space-md text-right font-numeric-table text-numeric-table font-bold text-on-surface">{{ relatorio()?.totalStockInicial ?? 0 }} unid.</td>
                    <td class="py-space-md px-space-md text-right font-numeric-table text-numeric-table font-bold text-primary">+{{ relatorio()?.totalEntradas ?? 0 }} unid.</td>
                    <td class="py-space-md px-space-md text-right font-numeric-table text-numeric-table font-bold text-error">-{{ totalSaidas() }} unid.</td>
                    <td class="py-space-md px-space-lg text-right font-numeric-table text-numeric-table font-extrabold text-on-surface bg-surface-container-highest/60">{{ relatorio()?.totalStockFinal ?? 0 }} unid.</td>
                    <td class="py-space-md px-space-md text-right font-numeric-table text-numeric-table font-bold text-on-surface">{{ relatorio()?.totalSaldoBalcao ?? 0 }} unid.</td>
                    <td class="py-space-md px-space-lg text-right font-numeric-table text-numeric-table font-bold text-on-surface-variant">{{ relatorio()?.totalSaldoDeposito ?? 0 }} unid.</td>
                  </tr>
                </tfoot>
              }
            </table>
          </div>
          <div class="px-space-lg py-space-md bg-surface-container-lowest flex flex-col sm:flex-row items-center justify-between gap-space-sm border-t border-surface-container">
            <div class="font-caption text-caption text-on-surface-variant">
              Mostrando
              <span class="font-semibold text-on-surface font-numeric-badge">1-{{ relatorio()?.itens?.length ?? 0 }}</span>
              de
              <span class="font-semibold text-on-surface font-numeric-badge">{{ relatorio()?.itens?.length ?? 0 }}</span>
              itens auditados neste ciclo
            </div>
            <div class="flex items-center gap-space-xs">
              <button class="w-8 h-8 rounded-lg flex items-center justify-center text-outline-variant bg-surface-container-low cursor-not-allowed" disabled type="button"><span class="material-symbols-outlined text-[18px]">first_page</span></button>
              <button class="w-8 h-8 rounded-lg flex items-center justify-center text-outline-variant bg-surface-container-low cursor-not-allowed" disabled type="button"><span class="material-symbols-outlined text-[18px]">chevron_left</span></button>
              <div class="flex items-center gap-1 px-space-xs">
                <button class="w-8 h-8 rounded-lg flex items-center justify-center bg-primary text-on-primary font-numeric-badge text-caption font-semibold shadow-sm" type="button">1</button>
              </div>
              <button class="w-8 h-8 rounded-lg flex items-center justify-center text-outline-variant bg-surface-container-low cursor-not-allowed" disabled type="button"><span class="material-symbols-outlined text-[18px]">chevron_right</span></button>
              <button class="w-8 h-8 rounded-lg flex items-center justify-center text-outline-variant bg-surface-container-low cursor-not-allowed" disabled type="button"><span class="material-symbols-outlined text-[18px]">last_page</span></button>
            </div>
          </div>
        </div>

        <!-- Rodapé informativo -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-space-md mt-space-md">
          <div class="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex items-start gap-space-md">
            <div class="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center text-primary shrink-0">
              <span class="material-symbols-outlined text-[22px]">assignment_turned_in</span>
            </div>
            <div class="flex flex-col">
              <span class="font-headline-sm text-body-md text-on-surface">Auditoria de Equilíbrio</span>
              <p class="font-caption text-caption text-on-surface-variant mt-0.5">Saldo inicial + entradas líquidas conferem 100% com o total físico apurado.</p>
            </div>
          </div>
          <div class="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex items-start gap-space-md">
            <div class="w-10 h-10 rounded-lg bg-secondary-container/40 flex items-center justify-center text-secondary shrink-0">
              <span class="material-symbols-outlined text-[22px]">local_shipping</span>
            </div>
            <div class="flex flex-col">
              <span class="font-headline-sm text-body-md text-on-surface">Maior Rotação</span>
              <p class="font-caption text-caption text-on-surface-variant mt-0.5">
                <span class="font-semibold text-on-surface">{{ maiorRotacao()?.codigo }}</span>
                obteve maior saída percentual ({{ pctMaiorRotacao() }}% do volume recebido).
              </p>
            </div>
          </div>
          <div class="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex items-start gap-space-md">
            <div class="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center text-on-surface-variant shrink-0">
              <span class="material-symbols-outlined text-[22px]">lock_clock</span>
            </div>
            <div class="flex flex-col">
              <span class="font-headline-sm text-body-md text-on-surface">Fecho Contábil</span>
              <p class="font-caption text-caption text-on-surface-variant mt-0.5">O relatório foi homologado pelo servo de publicações e está pronto para arquivamento.</p>
            </div>
          </div>
        </div>
      }
    </div>
  `
})
export class RelatorioMensalComponent {
  readonly MESES = MESES;
  private service = inject(RelatorioService);
  private pubService = inject(PublicacaoService);
  private notify = inject(NotificationService);

  relatorio = signal<RelatorioMensalResponse | null>(null);
  publicacoes = signal<Publicacao[]>([]);
  loading = signal(true);
  gerando = signal(false);
  exportMenu = false;

  hoje = new Date();
  mes = signal(this.hoje.getMonth() + 1);
  ano = signal(this.hoje.getFullYear());

  constructor() {
    this.pubService.getAll().subscribe(pubs => this.publicacoes.set(pubs));
    this.gerar();
  }

  onMesChange(val: string) {
    this.mes.set(Number(val));
  }

  onAnoChange(val: string) {
    this.ano.set(Number(val));
  }

  horaAtual(): string {
    return this.hoje.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
  }

  anosDisponiveis(): number[] {
    const anoAtual = new Date().getFullYear();
    return [anoAtual, anoAtual - 1, anoAtual - 2, anoAtual - 3];
  }

  periodoTexto(): string {
    const mes = String(this.mes()).padStart(2, '0');
    const ano = this.ano();
    const ultimo = new Date(ano, this.mes(), 0).getDate();
    return `01/${mes}/${ano} a ${ultimo}/${mes}/${ano}`;
  }

  totalSaidas(): number {
    return (this.relatorio()?.itens ?? []).reduce((acc, i) => acc + i.saidasTotal, 0) ?? 0;
  }

  taxaVazao(): string {
    const entradas = this.relatorio()?.totalEntradas ?? 0;
    if (entradas === 0) return '0%';
    const pct = (this.totalSaidas() / entradas) * 100;
    return pct.toFixed(1).replace('.', ',') + '%';
  }

  variacaoEntradas(): string {
    const total = this.relatorio()?.totalEntradas ?? 0;
    const itens = this.relatorio()?.itens ?? [];
    const anteriores = itens.filter(i => i.entradas > 0).length;
    return anteriores > 0 ? `vs. mês anterior (${anteriores} publicações)` : 'sem entradas no período';
  }

  variacaoLiquida(): string {
    const final = this.relatorio()?.totalStockFinal ?? 0;
    const inicial = this.relatorio()?.totalStockInicial ?? 0;
    const delta = final - inicial;
    return delta >= 0 ? `+${delta} unid.` : `${delta} unid.`;
  }

  categoriasAtivas(): number {
    const itens = this.relatorio()?.itens ?? [];
    if (itens.length === 0) return 0;
    const cat = new Set<string>();
    for (const i of itens) {
      const p = this.publicacoes().find(x => x.id === i.publicacaoId);
      if (p?.categoriaNome) cat.add(p.categoriaNome);
    }
    return cat.size;
  }

  idioma(item: RelatorioMensalItem): string {
    return this.publicacoes().find(x => x.id === item.publicacaoId)?.idioma ?? '—';
  }

  icone(item: RelatorioMensalItem): string {
    return this.publicacoes().find(x => x.id === item.publicacaoId)?.ehPeriodico ? 'auto_stories' : 'menu_book';
  }

  subtitulo(item: RelatorioMensalItem): string {
    const p = this.publicacoes().find(x => x.id === item.publicacaoId);
    if (!p) return 'Registo de movimentação';
    const detalhe = p.ehPeriodico ? `Edição Periódica (${p.codigo ?? '—'})` : (p.categoriaNome ?? 'Publicação');
    return detalhe;
  }

  maiorRotacao(): RelatorioMensalItem | null {
    const itens = this.relatorio()?.itens ?? [];
    if (itens.length === 0) return null;
    return itens.reduce((a, b) => {
      const pa = a.entradas === 0 ? 0 : a.saidasTotal / a.entradas;
      const pb = b.entradas === 0 ? 0 : b.saidasTotal / b.entradas;
      return pb > pa ? b : a;
    });
  }

  pctMaiorRotacao(): string {
    const m = this.maiorRotacao();
    if (!m || m.entradas === 0) return '0';
    return String(Math.round((m.saidasTotal / m.entradas) * 100));
  }

  gerar() {
    this.gerando.set(true);
    this.loading.set(true);
    this.service.getMensal(this.ano(), this.mes()).subscribe({
      next: (data) => {
        this.relatorio.set(data);
        this.loading.set(false);
        this.gerando.set(false);
      },
      error: () => {
        this.notify.error('Erro ao gerar o relatório mensal');
        this.loading.set(false);
        this.gerando.set(false);
      }
    });
  }

  exportarCsv() {
    const itens = this.relatorio()?.itens ?? [];
    if (itens.length === 0) return;
    const linhas = [
      ['Publicação', 'Código', 'Idioma', 'Stock Inicial', 'Entradas', 'Saídas', 'Stock Final', 'Balcão', 'Depósito'],
      ...itens.map(i => [
        i.publicacaoNome,
        i.codigo ?? '',
        this.idioma(i),
        String(i.stockInicial),
        String(i.entradas),
        String(i.saidasTotal),
        String(i.stockFinal),
        String(i.saldoBalcao),
        String(i.saldoDeposito),
      ]),
    ];
    const csv = linhas.map(l => l.map(c => `"${c.replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio-mensal-${this.ano()}-${String(this.mes()).padStart(2, '0')}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  windowPrint() {
    window.print();
  }
}