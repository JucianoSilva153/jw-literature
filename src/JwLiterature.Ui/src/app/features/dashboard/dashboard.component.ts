import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { PublicacaoService, Publicacao } from '../../core/services/publicacao.service';
import { StockService, StockItem } from '../../core/services/stock.service';
import { MovimentoService, Movimento } from '../../core/services/movimento.service';
import { PedidoService, Pedido } from '../../core/services/pedido.service';
import { FechoService, FechoResumo, EstadoFecho } from '../../core/services/fecho.service';
import { PainelService, Painel, SeveridadePainel } from '../../core/services/painel.service';
import { formatDateToPT } from '../../shared/utils/date.utils';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="max-w-[1440px] mx-auto w-full pb-space-xl">
      <!-- Header -->
      <header class="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm pb-space-lg">
        <div>
          <div class="flex items-center gap-space-sm">
            <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">Dashboard</h1>
            <span class="inline-flex items-center gap-1.5 px-space-sm py-0.5 rounded-full bg-surface-container-high text-on-surface-variant font-caption text-caption">
              <span class="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></span>
              Depósito Ativo
            </span>
          </div>
          <p class="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
            Visão consolidada de inventário, alertas críticos e movimentações
          </p>
        </div>
        <div class="flex items-center gap-space-md self-start sm:self-auto">
          <div class="flex items-center gap-space-xs px-space-md py-space-xs bg-surface-container-lowest rounded-xl shadow-sm">
            <span class="material-symbols-outlined text-outline text-[18px]">calendar_today</span>
            <span class="font-numeric-table text-numeric-table text-on-surface-variant">{{ hojeFormatado }}</span>
            <span class="text-outline-variant text-[12px]">•</span>
            <span class="font-caption text-caption text-primary flex items-center gap-0.5">
              <span class="material-symbols-outlined text-[14px]">check_circle</span>
              Sincronizado
            </span>
          </div>
        </div>
      </header>

      <!-- Rotina de hoje -->
      <section class="mb-space-lg bg-surface-container-lowest rounded-xl shadow-sm p-space-md">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-space-sm mb-space-md">
          <div class="flex items-center gap-space-xs">
            <span class="material-symbols-outlined text-primary text-[20px]">checklist</span>
            <h2 class="font-headline-sm text-headline-sm text-on-surface">Rotina de hoje</h2>
          </div>
          @if (painel(); as p) {
            <div class="flex flex-wrap items-center gap-space-xs">
              <span class="inline-flex items-center gap-1 px-space-sm py-0.5 rounded-full bg-error-container text-on-error-container font-caption text-caption font-semibold">
                {{ p.resumo.criticos }} críticos
              </span>
              <span class="inline-flex items-center gap-1 px-space-sm py-0.5 rounded-full bg-amber-100 text-amber-800 font-caption text-caption font-semibold">
                {{ p.resumo.alertas }} alertas
              </span>
              <span class="inline-flex items-center gap-1 px-space-sm py-0.5 rounded-full bg-surface-container-high text-on-surface-variant font-caption text-caption">
                {{ p.resumo.informacoes }} info
              </span>
              <span class="inline-flex items-center gap-1 px-space-sm py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-caption text-caption">
                {{ p.resumo.ok }} ok
              </span>
            </div>
          }
        </div>

        @if (painel(); as p) {
          <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-space-sm">
            @for (b of p.blocos; track b.chave) {
              <div class="rounded-lg bg-surface-container-low p-space-sm flex flex-col gap-space-xs border-l-4"
                   [class.border-error]="b.severidade === 'Critico'"
                   [class.border-amber-500]="b.severidade === 'Alerta'"
                   [class.border-primary]="b.severidade === 'Info'"
                   [class.border-green-500]="b.severidade === 'Ok'">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-body-sm font-semibold text-on-surface">{{ b.titulo }}</span>
                  <span class="font-caption text-caption" [class]="severidadeTextClass(b.severidade)">{{ b.contagem }}</span>
                </div>
                <div class="flex flex-col gap-1">
                  @for (i of b.itens.slice(0, 3); track i.titulo + (i.link ?? '')) {
                    <a [routerLink]="i.link ?? b.link ?? '/'"
                       class="flex flex-col rounded px-1 py-0.5 hover:bg-surface-container transition-colors">
                      <span class="font-caption text-caption font-medium text-on-surface truncate">{{ i.titulo }}</span>
                      @if (i.detalhe) {
                        <span class="font-caption text-caption text-on-surface-variant truncate">{{ i.detalhe }}</span>
                      }
                    </a>
                  }
                </div>
                @if (b.contagem > 3) {
                  <a [routerLink]="b.link ?? '/'" class="font-caption text-caption text-primary hover:underline">
                    Ver todos ({{ b.contagem }})
                  </a>
                }
              </div>
            }
          </div>
        }
      </section>

      <!-- Fechos do mês anterior -->
      <section class="mb-space-lg bg-surface-container-lowest rounded-xl shadow-sm p-space-md">
        <div class="flex items-center justify-between gap-space-sm mb-space-sm">
          <div class="flex items-center gap-space-xs">
            <span class="material-symbols-outlined text-primary text-[20px]">event_available</span>
            <h2 class="font-headline-sm text-headline-sm text-on-surface">Fechos do mês anterior</h2>
          </div>
          <a routerLink="/fechos" class="text-primary font-body-sm text-body-sm font-medium hover:underline flex items-center gap-0.5">
            Gerir fechos
            <span class="material-symbols-outlined text-[16px]">arrow_forward</span>
          </a>
        </div>
        @if (fechosResumo().length === 0) {
          <p class="font-body-sm text-body-sm text-on-surface-variant">Sem fechos disponíveis.</p>
        } @else {
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-space-sm">
            @for (f of fechosResumo(); track f.idiomaId) {
              <a [routerLink]="f.id ? ['/fechos', f.id] : ['/fechos']"
                 class="rounded-lg bg-surface-container-low p-space-sm hover:bg-surface-container transition-colors">
                <div class="flex items-center justify-between gap-space-xs">
                  <span class="font-body-sm text-body-sm font-semibold text-on-surface truncate">{{ f.idiomaNome }}</span>
                  <span [class]="estadoClass(f.estado)">{{ estadoLabel(f.estado) }}</span>
                </div>
                <div class="font-caption text-caption text-on-surface-variant mt-1">
                  @if (f.id) {
                    {{ f.itensConcluidos }}/{{ f.totalItens }} itens · {{ prazoLabel(f) }}
                  } @else {
                    Por criar · {{ prazoLabel(f) }}
                  }
                </div>
              </a>
            }
          </div>
        }
      </section>

      <!-- 4 KPI Cards -->
      <section class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter mb-space-xl">
        <!-- Total de Publicações -->
        <div class="relative overflow-hidden bg-surface-container-lowest rounded-xl p-space-lg shadow-sm hover:shadow-md transition-shadow">
          <div class="flex items-start justify-between">
            <span class="font-caption text-caption text-on-surface-variant uppercase tracking-wider font-semibold">Total de Publicações</span>
            <div class="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-primary">
              <span class="material-symbols-outlined text-[18px]">menu_book</span>
            </div>
          </div>
          <div class="mt-space-md flex items-baseline gap-space-xs">
            <span class="font-headline-xl text-[32px] font-bold text-on-surface font-numeric-table tracking-tight">{{ totalPublicacoes() }}</span>
          </div>
          <p class="font-body-sm text-body-sm text-on-surface-variant mt-1">Total de itens catalogados</p>
          <div class="mt-space-md pt-space-xs flex items-center justify-between text-on-surface-variant font-caption text-caption">
            <span>Em circulação: {{ emCirculacao() }}</span>
            <span class="text-primary font-medium">{{ percentualAtivo() }}% ativo</span>
          </div>
        </div>

        <!-- Alertas de Stock Baixo -->
        <div class="relative overflow-hidden bg-surface-container-lowest rounded-xl p-space-lg shadow-sm hover:shadow-md transition-shadow">
          <div class="absolute left-0 top-0 bottom-0 w-1 bg-error"></div>
          <div class="flex items-start justify-between">
            <span class="font-caption text-caption text-error uppercase tracking-wider font-semibold">Alertas de Stock Baixo</span>
            <div class="w-8 h-8 rounded-lg bg-error-container/40 flex items-center justify-center text-error">
              <span class="material-symbols-outlined text-[18px]">warning</span>
            </div>
          </div>
          <div class="mt-space-md flex items-baseline gap-space-xs">
            <span class="font-headline-xl text-[32px] font-bold text-error font-numeric-table tracking-tight">{{ qtdBaixo() }}</span>
            <span class="font-caption text-caption text-error font-medium">Requer reposição</span>
          </div>
          <p class="font-body-sm text-body-sm text-on-surface-variant mt-1">Abaixo do nível mínimo estipulado</p>
          <div class="mt-space-md pt-space-xs flex items-center gap-space-xs text-error font-caption text-caption">
            <span class="w-2 h-2 rounded-full bg-error"></span>
            <span>{{ qtdBaixo() > 0 ? qtdBaixo() + ' em rutura iminente' : 'Sem alertas' }}</span>
          </div>
        </div>

        <!-- Alertas de Excesso -->
        <div class="relative overflow-hidden bg-surface-container-lowest rounded-xl p-space-lg shadow-sm hover:shadow-md transition-shadow">
          <div class="absolute left-0 top-0 bottom-0 w-1 bg-amber-500"></div>
          <div class="flex items-start justify-between">
            <span class="font-caption text-caption text-amber-700 uppercase tracking-wider font-semibold">Alertas de Excesso</span>
            <div class="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center text-amber-600">
              <span class="material-symbols-outlined text-[18px]">inventory</span>
            </div>
          </div>
          <div class="mt-space-md flex items-baseline gap-space-xs">
            <span class="font-headline-xl text-[32px] font-bold text-amber-900 font-numeric-table tracking-tight">{{ qtdExcesso() }}</span>
            <span class="font-caption text-caption text-amber-700 font-medium">+3 meses</span>
          </div>
          <p class="font-body-sm text-body-sm text-on-surface-variant mt-1">Sem rotação ou movimentação recente</p>
          <div class="mt-space-md pt-space-xs flex items-center justify-between text-on-surface-variant font-caption text-caption">
            <span>{{ volumesImobilizados() }} volumes imobilizados</span>
            <span class="text-amber-700 font-medium">Revisar</span>
          </div>
        </div>

        <!-- Pedidos Pendentes -->
        <div class="relative overflow-hidden bg-surface-container-lowest rounded-xl p-space-lg shadow-sm hover:shadow-md transition-shadow">
          <div class="flex items-start justify-between">
            <span class="font-caption text-caption text-on-surface-variant uppercase tracking-wider font-semibold">Pedidos</span>
            <div class="w-8 h-8 rounded-lg bg-secondary-container/40 flex items-center justify-center text-secondary">
              <span class="material-symbols-outlined text-[18px]">assignment_late</span>
            </div>
          </div>
          <div class="mt-space-md flex items-baseline gap-space-xs">
            <span class="font-headline-xl text-[32px] font-bold text-on-surface font-numeric-table tracking-tight">{{ qtdPendentes() }}</span>
            <span class="font-caption text-caption text-secondary font-medium">Pendentes</span>
          </div>
          <p class="font-body-sm text-body-sm text-on-surface-variant mt-1">A aguardar expedição ou entrega</p>
          <div class="mt-space-md pt-space-xs flex items-center justify-between text-on-surface-variant font-caption text-caption">
            <span>{{ solicitantes() }} solicitantes</span>
          </div>
        </div>
      </section>

      <!-- Seção: Atenção Prioritária + Painel Lateral -->
      <section class="flex flex-col lg:flex-row gap-gutter mb-space-xl">
        <!-- Tabela: Publicações que precisam de atenção -->
        <div class="flex-1 bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden flex flex-col">
          <div class="p-space-lg flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
            <div>
              <div class="flex items-center gap-space-xs">
                <span class="w-2 h-2 rounded-full bg-error"></span>
                <h2 class="font-headline-md text-headline-md text-on-surface tracking-tight">Publicações que precisam de atenção</h2>
              </div>
              <p class="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                Itens com desvios significativos em relação aos limites ideais de armazenamento
              </p>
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
                  <tr class="bg-surface-container-low text-on-surface-variant font-table-header text-table-header uppercase tracking-wider">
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
                        <div class="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-primary shrink-0">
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
                          [class.text-amber-70]="item.stockAtual > 0 && isExcesso(item)">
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
                          <span class="inline-flex items-center gap-1.5 px-space-md py-1 rounded-full bg-amber-50 text-amber-800 font-caption text-caption font-semibold">
                            <span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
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
            <span>A mostrar {{ publicacoesAtencao().length }} de {{ totalPublicacoes() }} publicações</span>
            <a class="text-primary font-medium hover:underline flex items-center gap-0.5" routerLink="/stock">
              Ver todas as publicações
              <span class="material-symbols-outlined text-[16px]">arrow_forward</span>
            </a>
          </div>
        </div>

        <!-- Painel Lateral -->
        <div class="w-full lg:w-80 flex flex-col gap-gutter">
          <!-- Equilíbrio de Stock (Donut) -->
          <div class="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between">
                <h3 class="font-headline-sm text-headline-sm text-on-surface">Equilíbrio de Stock</h3>
                <span class="font-caption text-caption text-primary font-semibold">{{ percentualSaudavel() }}% Saudável</span>
              </div>
              <p class="font-caption text-caption text-on-surface-variant mt-1">Conformidade com os limites recomendados</p>
            </div>
            <!-- Donut Chart -->
            <div class="my-space-md flex items-center justify-center relative">
              <svg class="w-36 h-36 transform -rotate-90" viewBox="0 0 100 100">
                <!-- Background -->
                <circle class="text-surface-container-high" cx="50" cy="50" fill="transparent" r="40" stroke="currentColor" stroke-width="12"></circle>
                <!-- Regular -->
                <circle class="text-primary" cx="50" cy="50" fill="transparent" r="40" stroke="currentColor"
                  [attr.stroke-dasharray]="CIRCUMFERENCE" [attr.stroke-dashoffset]="offsetRegular()" stroke-linecap="round" stroke-width="12"></circle>
                <!-- Excesso -->
                <circle class="text-amber-500" cx="50" cy="50" fill="transparent" r="40" stroke="currentColor"
                  [attr.stroke-dasharray]="CIRCUMFERENCE" [attr.stroke-dashoffset]="offsetExcesso()" stroke-linecap="round" stroke-width="12"></circle>
                <!-- Baixo -->
                <circle class="text-error" cx="50" cy="50" fill="transparent" r="40" stroke="currentColor"
                  [attr.stroke-dasharray]="CIRCUMFERENCE" [attr.stroke-dashoffset]="offsetBaixo()" stroke-linecap="round" stroke-width="12"></circle>
              </svg>
              <div class="absolute flex flex-col items-center justify-center text-center">
                <span class="font-numeric-table font-bold text-headline-lg text-on-surface leading-none">{{ totalPublicacoes() }}</span>
                <span class="font-caption text-[10px] uppercase text-on-surface-variant mt-0.5">Total Itens</span>
              </div>
            </div>
            <!-- Legenda -->
            <div class="space-y-space-xs font-caption text-caption">
              <div class="flex items-center justify-between">
                <span class="flex items-center gap-1.5 text-on-surface-variant">
                  <span class="w-2.5 h-2.5 rounded-full bg-primary"></span>
                  Stock Regular (Ótimo)
                </span>
                <span class="font-numeric-table font-semibold text-on-surface">{{ qtdRegular() }}</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="flex items-center gap-1.5 text-on-surface-variant">
                  <span class="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                  Excesso de Stock
                </span>
                <span class="font-numeric-table font-semibold text-on-surface">{{ qtdExcesso() }}</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="flex items-center gap-1.5 text-on-surface-variant">
                  <span class="w-2.5 h-2.5 rounded-full bg-error"></span>
                  Stock Crítico / Baixo
                </span>
                <span class="font-numeric-table font-semibold text-on-surface">{{ qtdBaixo() }}</span>
              </div>
            </div>
          </div>

          <!-- Últimas Saídas -->
          <div class="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm">
            <div class="flex items-center justify-between mb-space-sm">
              <h3 class="font-headline-sm text-headline-sm text-on-surface">Últimas Saídas</h3>
              <span class="font-caption text-caption text-on-surface-variant">Recente</span>
            </div>
            @if (ultimasSaidas().length === 0) {
              <p class="font-body-sm text-body-sm text-on-surface-variant text-center py-space-md">Sem movimentos registados</p>
            } @else {
              <div class="space-y-space-sm">
                @for (mov of ultimasSaidas(); track mov.id) {
                  <div class="flex items-center justify-between p-2 rounded-lg bg-surface-container-low">
                    <div class="flex items-center gap-2">
                      <span class="material-symbols-outlined text-primary text-[18px]">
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
        </div>
      </section>

      <!-- Ações Rápidas -->
      <section class="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm mb-space-lg">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-space-md">
          <div>
            <h2 class="font-headline-md text-headline-md text-on-surface tracking-tight">Ações Rápidas</h2>
            <p class="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
              Operações logísticas imediatas para agilizar o fluxo de publicações
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-space-sm">
            <button (click)="router.navigate(['/movimentos/novo'])"
              class="inline-flex items-center gap-space-sm px-space-lg py-2.5 bg-primary text-on-primary font-body-md text-body-md font-semibold rounded-lg hover:bg-primary-container shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-primary-fixed focus:ring-offset-2 active:scale-[0.99]">
              <span class="material-symbols-outlined text-[20px]">swap_horiz</span>
              <span>Registar Movimento</span>
            </button>
            <button (click)="router.navigate(['/contagem-fisica'])"
              class="inline-flex items-center gap-space-sm px-space-lg py-2.5 bg-surface-container-lowest text-on-surface font-body-md text-body-md font-semibold rounded-lg hover:bg-surface-container transition-all shadow-sm focus:outline-none focus:ring-2 focus:ring-outline-variant focus:ring-offset-2">
              <span class="material-symbols-outlined text-outline text-[20px]">checklist</span>
              <span>Nova Contagem</span>
            </button>
            <button (click)="router.navigate(['/pedidos/novo'])"
              class="inline-flex items-center gap-space-sm px-space-lg py-2.5 bg-surface-container-lowest text-on-surface font-body-md text-body-md font-semibold rounded-lg hover:bg-surface-container transition-all shadow-sm focus:outline-none focus:ring-2 focus:ring-outline-variant focus:ring-offset-2">
              <span class="material-symbols-outlined text-outline text-[20px]">add_shopping_cart</span>
              <span>Novo Pedido</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  `
})
export class DashboardComponent implements OnInit {
  private pubService = inject(PublicacaoService);
  private stockService = inject(StockService);
  private movService = inject(MovimentoService);
  private pedidoService = inject(PedidoService);
  private fechoService = inject(FechoService);
  private painelService = inject(PainelService);
  router = inject(Router);

  private periodoFechos = (() => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - 1);
    return { ano: d.getFullYear(), mes: d.getMonth() + 1 };
  })();

  Math = Math;
  readonly CIRCUMFERENCE = 251.2;

  private pubs = signal<Publicacao[]>([]);
  private stocks = signal<StockItem[]>([]);
  private movimentos = signal<Movimento[]>([]);
  private pedidos = signal<Pedido[]>([]);
  private catsMap = signal<Map<string, string>>(new Map());
  fechosResumo = signal<FechoResumo[]>([]);
  painel = signal<Painel | null>(null);

  todayDate = new Date();
  hojeFormatado = formatDateToPT(this.todayDate);

  totalPublicacoes = computed(() => this.pubs().length);
  emCirculacao = computed(() => this.pubs().filter(p => !p.ehPeriodico).length);
  percentualAtivo = computed(() => {
    const t = this.totalPublicacoes();
    return t > 0 ? Math.round((this.emCirculacao() / t) * 100) : 0;
  });

  qtdBaixo = computed(() => this.stocks().filter(s => s.alerta?.startsWith('Stock esgotado')).length);
  qtdExcesso = computed(() => this.stocks().filter(s => s.alerta?.startsWith('Excesso')).length);
  qtdRegular = computed(() => this.stocks().filter(s => !s.alerta).length);

  publicacoesAtencao = computed(() => this.stocks().filter(s => s.alerta !== null));

  volumesImobilizados = computed(() =>
    this.stocks().filter(s => s.alerta?.startsWith('Excesso')).reduce((sum, s) => sum + s.stockAtual, 0)
  );

  qtdPendentes = computed(() =>
    this.pedidos().filter(p => !p.cancelado && p.estado !== 'Recebido' && p.estado !== 'Cancelado').length);

  solicitantes = computed(() => {
    const set = new Set<string>();
    this.pedidos()
      .filter(p => !p.cancelado && p.estado !== 'Recebido' && p.estado !== 'Cancelado')
      .forEach(p => { if (p.solicitante) set.add(p.solicitante); });
    return set.size;
  });

  ultimasSaidas = computed(() =>
    [...this.movimentos()]
      .filter(m => m.tipo !== 'Entrada' && m.tipo !== 'Devolucao' && !m.cancelado)
      .sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime())
      .slice(0, 4)
  );

  percentualSaudavel = computed(() => {
    const total = this.stocks().length;
    return total > 0 ? Math.round((this.qtdRegular() / total) * 100) : 100;
  });

  offsetRegular = computed(() => this.CIRCUMFERENCE * (1 - this.qtdRegular() / Math.max(this.stocks().length, 1)));
  offsetExcesso = computed(() => this.CIRCUMFERENCE * (1 - this.qtdExcesso() / Math.max(this.stocks().length, 1)));
  offsetBaixo = computed(() => this.CIRCUMFERENCE * (1 - this.qtdBaixo() / Math.max(this.stocks().length, 1)));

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
      case 'Enviado': return base + 'bg-primary-container/50 text-on-primary-container';
      case 'Cancelado': return base + 'bg-error-container text-on-error-container';
      case 'EmPreparacao': return base + 'bg-surface-container-high text-on-surface-variant';
      default: return base + 'bg-surface-container-highest text-on-surface-variant';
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
      case 'Alerta': return 'text-amber-700 font-semibold';
      case 'Info': return 'text-primary font-semibold';
      default: return 'text-secondary font-semibold';
    }
  }

  ngOnInit() {
    forkJoin({
      pubs: this.pubService.getAll(),
      stocks: this.stockService.getAll(),
      movimentos: this.movService.getAll(),
      pedidos: this.pedidoService.getAll(),
      fechos: this.fechoService.getResumo(this.periodoFechos.ano, this.periodoFechos.mes),
      painel: this.painelService.get()
    }).subscribe(({ pubs, stocks, movimentos, pedidos, fechos, painel }) => {
      this.pubs.set(pubs);
      this.stocks.set(stocks);
      this.movimentos.set(movimentos);
      this.pedidos.set(pedidos);
      this.fechosResumo.set(fechos);
      this.painel.set(painel);

      const map = new Map<string, string>();
      pubs.forEach(p => map.set(p.id, p.categoriaNome || '—'));
      this.catsMap.set(map);
    });
  }
}
