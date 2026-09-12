import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { PedidoEspecialService, PedidoEspecial, EstadoPedido } from '../../core/services/pedido-especial.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { formatDateAbreviadoPT as _formatDateAbreviadoPT } from '../../shared/utils/date.utils';

const ORDEM_ESTADOS: Record<EstadoPedido, EstadoPedido | null> = {
  'Pendente': 'Chegou',
  'Chegou': 'Entregue',
  'Entregue': null,
};

@Component({
  selector: 'app-pedidos-especiais-list',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule, LoadingSpinnerComponent, ConfirmDialogComponent],
  template: `
    <div class="max-w-6xl mx-auto w-full pb-space-xl">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-space-md pb-space-lg">
        <div class="flex flex-col">
          <div class="flex items-center gap-space-sm">
            <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">Pedidos Especiais</h1>
            <span class="inline-flex items-center px-space-xs py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-numeric-badge text-numeric-badge">
              {{ ativos() }} Ativos
            </span>
          </div>
          <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">
            Registo e acompanhamento de encomendas individuais de publicações
          </p>
        </div>
        <a
          routerLink="/pedidos-especiais/novo"
          class="inline-flex items-center gap-space-xs px-space-lg py-space-sm rounded-lg bg-primary text-on-primary hover:bg-primary-container shadow-sm hover:shadow transition-all duration-150 font-body-md text-body-md font-semibold self-start md:self-auto">
          <span class="material-symbols-outlined text-[20px]">add</span>
          <span>+ Novo Pedido</span>
        </a>
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else {
        <!-- KPIs -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-space-md mb-space-lg">
          <div class="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between">
            <div class="flex items-center justify-between">
              <span class="font-caption text-caption uppercase tracking-wider text-on-surface-variant font-semibold">Total Registado</span>
              <span class="material-symbols-outlined text-outline text-[20px]">inventory_2</span>
            </div>
            <div class="mt-space-sm flex items-baseline gap-space-xs">
              <span class="font-headline-lg text-headline-lg font-bold text-on-surface font-numeric-table">{{ total() }}</span>
              <span class="font-caption text-caption text-on-surface-variant">pedidos</span>
            </div>
          </div>
          <div class="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between">
            <div class="flex items-center justify-between">
              <span class="font-caption text-caption uppercase tracking-wider text-on-surface-variant font-semibold">Pendentes</span>
              <span class="w-2.5 h-2.5 rounded-full bg-outline"></span>
            </div>
            <div class="mt-space-sm flex items-baseline gap-space-xs">
              <span class="font-headline-lg text-headline-lg font-bold text-on-surface font-numeric-table">{{ porEstado('Pendente') }}</span>
              <span class="font-caption text-caption text-on-surface-variant">a aguardar remessa</span>
            </div>
          </div>
          <div class="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between">
            <div class="flex items-center justify-between">
              <span class="font-caption text-caption uppercase tracking-wider text-on-surface-variant font-semibold">Chegou ao Balcão</span>
              <span class="w-2.5 h-2.5 rounded-full bg-secondary"></span>
            </div>
            <div class="mt-space-sm flex items-baseline gap-space-xs">
              <span class="font-headline-lg text-headline-lg font-bold text-primary font-numeric-table">{{ porEstado('Chegou') }}</span>
              <span class="font-caption text-caption text-on-surface-variant">prontos para entrega</span>
            </div>
          </div>
          <div class="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between">
            <div class="flex items-center justify-between">
              <span class="font-caption text-caption uppercase tracking-wider text-on-surface-variant font-semibold">Entregues</span>
              <span class="material-symbols-outlined text-primary text-[20px]">task_alt</span>
            </div>
            <div class="mt-space-sm flex items-baseline gap-space-xs">
              <span class="font-headline-lg text-headline-lg font-bold text-on-surface font-numeric-table">{{ porEstado('Entregue') }}</span>
              <span class="font-caption text-caption text-on-surface-variant">concluídos</span>
            </div>
          </div>
        </div>

        <!-- Filters + Table -->
        <div class="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden flex flex-col">
          <div class="p-space-md flex flex-col lg:flex-row lg:items-center justify-between gap-space-sm">
            <div class="flex flex-wrap items-center gap-space-sm flex-1">
              <div class="flex items-center gap-space-xs bg-surface-container-low px-space-md py-1.5 rounded-lg flex-1 min-w-[260px] max-w-md">
                <span class="material-symbols-outlined text-outline text-[18px]">search</span>
                <input
                  [formControl]="searchControl"
                  class="bg-transparent font-body-sm text-body-sm text-on-surface placeholder:text-outline outline-none w-full"
                  placeholder="Pesquisar por publicação, código ou publicador..."
                  type="text" />
              </div>
              <div class="flex items-center gap-space-xs bg-surface-container-low px-space-sm py-1.5 rounded-lg">
                <span class="material-symbols-outlined text-outline text-[16px]">filter_list</span>
                <label class="font-caption text-caption text-on-surface-variant font-medium" for="filtroEstado">Estado:</label>
                <select [formControl]="estadoControl" id="filtroEstado" class="bg-transparent font-body-sm text-body-sm font-medium text-on-surface focus:outline-none cursor-pointer pr-1">
                  <option value="">Todos os Estados</option>
                  @for (e of TIPOS_ESTADO; track e) {
                    <option [value]="e">{{ e }}</option>
                  }
                </select>
              </div>
              <button
                class="text-on-surface-variant hover:text-on-surface px-space-xs py-1 rounded font-body-sm text-body-sm transition-colors"
                (click)="limparFiltros()">Limpar</button>
            </div>
            <div class="flex items-center gap-space-xs text-on-surface-variant font-caption text-caption self-end lg:self-center">
              <span>A mostrar:</span>
              <span class="font-numeric-badge text-numeric-badge text-on-surface px-1.5 py-0.5 rounded bg-surface-container-high">{{ filtered().length }}</span>
              <span>pedidos</span>
            </div>
          </div>

          <div class="w-full overflow-x-auto">
            <table class="w-full border-collapse text-left">
              <thead>
                <tr class="bg-surface-container-low text-on-surface-variant font-table-header text-table-header uppercase">
                  <th class="py-space-sm px-space-md font-semibold tracking-wider">Publicação / Descrição</th>
                  <th class="py-space-sm px-space-md font-semibold tracking-wider">Publicador Solicitante</th>
                  <th class="py-space-sm px-space-md font-semibold tracking-wider">Data do Pedido</th>
                  <th class="py-space-sm px-space-md font-semibold tracking-wider">Estado Atual</th>
                  <th class="py-space-sm px-space-md font-semibold tracking-wider text-right">Ações Operacionais</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-surface-container font-body-sm text-body-sm">
                @for (pedido of filtered(); track pedido.id) {
                  <tr class="hover:bg-surface-container-low/70 transition-colors group">
                    <td class="py-space-sm px-space-md">
                      <div class="flex flex-col">
                        <span class="font-headline-sm text-headline-sm text-on-surface group-hover:text-primary transition-colors">
                          {{ pedido.publicacaoNome || 'Artigo Avulso / Não Catalogado' }}
                        </span>
                        <div class="flex items-center gap-space-xs mt-0.5 flex-wrap">
                          @if (pedido.descricaoLivre) {
                            <span class="material-symbols-outlined text-outline text-[15px]">edit_note</span>
                            <span class="font-caption text-caption text-on-surface-variant">{{ pedido.descricaoLivre }}</span>
                          }
                          @if (pedido.publicacaoId === null) {
                            <span class="px-1.5 py-0.2 rounded text-[10px] uppercase font-bold bg-surface-container-highest text-on-surface-variant">Fora de Catálogo</span>
                          }
                        </div>
                      </div>
                    </td>
                    <td class="py-space-sm px-space-md">
                      <div class="flex items-center gap-space-xs">
                        <div class="w-6 h-6 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface font-caption text-caption font-bold">
                          {{ iniciais(pedido.publicador) }}
                        </div>
                        <span class="font-body-md text-body-md text-on-surface font-medium">{{ pedido.publicador }}</span>
                      </div>
                    </td>
                    <td class="py-space-sm px-space-md font-numeric-table text-numeric-table text-on-surface-variant">
                      {{ formatDateAbreviadoPT(pedido.dataPedido) }}
                    </td>
                    <td class="py-space-sm px-space-md">
                      @if (pedido.estado === 'Pendente') {
                        <span class="inline-flex items-center gap-1.5 px-space-sm py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant font-numeric-badge text-numeric-badge font-semibold">
                          <span class="w-1.5 h-1.5 rounded-full bg-outline"></span>
                          Pendente
                        </span>
                      } @else if (pedido.estado === 'Chegou') {
                        <span class="inline-flex items-center gap-1.5 px-space-sm py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-numeric-badge text-numeric-badge font-semibold">
                          <span class="w-1.5 h-1.5 rounded-full bg-primary"></span>
                          Chegou
                        </span>
                      } @else {
                        <span class="inline-flex items-center gap-1.5 px-space-sm py-0.5 rounded-full bg-primary-container/20 text-primary font-numeric-badge text-numeric-badge font-semibold">
                          <span class="w-1.5 h-1.5 rounded-full bg-primary"></span>
                          Entregue
                        </span>
                      }
                    </td>
                    <td class="py-space-sm px-space-md text-right">
                      <div class="inline-flex items-center justify-end gap-space-xs">
                        @if (pedido.estado !== 'Entregue') {
                          <button
                            [disabled]="advancing()"
                            class="inline-flex items-center gap-1 px-space-sm py-1 rounded bg-surface-container hover:bg-primary hover:text-on-primary text-on-surface font-body-sm text-body-sm font-medium transition-all shadow-sm disabled:opacity-50"
                            (click)="avancarEstado(pedido)"
                            title="Avançar para o próximo estado">
                            <span>Avançar Estado</span>
                            <span class="material-symbols-outlined text-[16px]">chevron_right</span>
                          </button>
                        } @else {
                          <span class="inline-flex items-center gap-1 text-on-surface-variant font-caption text-caption">
                            <span class="material-symbols-outlined text-[16px] text-primary">done_all</span>
                            Concluído
                          </span>
                        }
                        <button
                          class="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-error-container hover:text-error transition-colors"
                          title="Eliminar pedido"
                          (click)="pedirEliminacao(pedido)">
                          <span class="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="5" class="px-4 py-12 text-center">
                      <div class="flex flex-col items-center gap-1 text-on-surface-variant">
                        <span class="material-symbols-outlined text-[32px] text-outline">inbox</span>
                        <span class="font-body-md text-body-md">Sem pedidos especiais registados.</span>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div class="p-space-md bg-surface-container-lowest flex flex-col sm:flex-row items-center justify-between gap-space-sm">
            <div class="font-caption text-caption text-on-surface-variant">
              Mostrando <span class="font-semibold text-on-surface">{{ filtered().length }}</span> de
              <span class="font-semibold text-on-surface">{{ pedidos().length }}</span> encomendas registadas
            </div>
          </div>
        </div>
      }

      @if (confirmId() !== null) {
        <app-confirm-dialog
          titulo="Eliminar pedido especial"
          mensagem="Tem a certeza que pretende eliminar este pedido? Esta ação não pode ser revertida."
          confirmText="Eliminar"
          (confirmClicked)="confirmarEliminacao()"
          (cancelClicked)="cancelEliminacao()" />
      }
    </div>
  `
})
export class PedidosEspeciaisListComponent {
  private service = inject(PedidoEspecialService);
  private notify = inject(NotificationService);

  readonly TIPOS_ESTADO: EstadoPedido[] = ['Pendente', 'Chegou', 'Entregue'];

  pedidos = signal<PedidoEspecial[]>([]);
  loading = signal(true);
  advancing = signal(false);

  searchControl = new FormControl('');
  estadoControl = new FormControl('');

  confirmId = signal<string | null>(null);
  deleteTarget = signal<PedidoEspecial | null>(null);

  formatDateAbreviadoPT(date: string | Date | null | undefined): string {
    return _formatDateAbreviadoPT(date);
  }

  pedirEliminacao(pedido: PedidoEspecial) {
    this.deleteTarget.set(pedido);
    this.confirmId.set(pedido.id);
  }

  confirmarEliminacao() {
    const alvo = this.deleteTarget();
    if (!alvo) return;
    this.service.delete(alvo.id).subscribe({
      next: () => {
        this.notify.success('Pedido eliminado');
        this.confirmId.set(null);
        this.deleteTarget.set(null);
        this.load();
      },
      error: () => {
        this.notify.error('Erro ao eliminar o pedido');
        this.confirmId.set(null);
        this.deleteTarget.set(null);
      }
    });
  }

  cancelEliminacao() {
    this.confirmId.set(null);
    this.deleteTarget.set(null);
  }

  constructor() {
    this.load();
  }

  load() {
    this.service.getAll().subscribe({
      next: (data) => {
        this.pedidos.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.notify.error('Erro ao carregar os pedidos especiais');
        this.loading.set(false);
      }
    });
  }

  ativos(): number {
    return this.pedidos().filter(p => p.estado !== 'Entregue').length;
  }

  total(): number {
    return this.pedidos().length;
  }

  porEstado(estado: EstadoPedido): number {
    return this.pedidos().filter(p => p.estado === estado).length;
  }

  iniciais(nome: string): string {
    return nome
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map(n => n[0]?.toUpperCase() ?? '')
      .join('');
  }

  estadoSeguinte(estado: EstadoPedido): EstadoPedido | null {
    return ORDEM_ESTADOS[estado];
  }

  filtered(): PedidoEspecial[] {
    const termo = (this.searchControl.value ?? '').toLowerCase().trim();
    const estado = this.estadoControl.value;
    return this.pedidos().filter(p => {
      if (estado && p.estado !== estado) return false;
      if (!termo) return true;
      const alvo = `${p.publicacaoNome ?? ''} ${p.descricaoLivre ?? ''} ${p.publicador}`.toLowerCase();
      return alvo.includes(termo);
    });
  }

  limparFiltros() {
    this.searchControl.setValue('');
    this.estadoControl.setValue('');
  }

  avancarEstado(pedido: PedidoEspecial) {
    const proximo = this.estadoSeguinte(pedido.estado);
    if (!proximo) return;
    this.advancing.set(true);
    this.service.updateEstado(pedido.id, proximo).subscribe({
      next: () => {
        this.advancing.set(false);
        this.notify.success(`Estado alterado para "${proximo}"`);
        this.load();
      },
      error: (err) => {
        this.advancing.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao alterar o estado');
      }
    });
  }
}