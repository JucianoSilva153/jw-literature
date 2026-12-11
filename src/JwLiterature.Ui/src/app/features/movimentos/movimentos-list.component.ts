import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MovimentoService, Movimento, TipoMovimento } from '../../core/services/movimento.service';
import { PublicacaoService } from '../../core/services/publicacao.service';
import { NotificationService } from '../../core/services/notification.service';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { CancelDialogComponent } from '../../shared/components/cancel-dialog.component';
import { formatDateToPT } from '../../shared/utils/date.utils';

const TIPO_LABELS: Record<TipoMovimento, string> = {
  Entrada: 'Entrada',
  SaidaPublicador: 'Saída a Publicador',
  SaidaUsoGeral: 'Uso Geral',
  Cedencia: 'Cedência',
  Ajuste: 'Ajuste',
  Devolucao: 'Devolução',
  Transferencia: 'Transferência',
};

const TIPO_ICONS: Record<TipoMovimento, string> = {
  Entrada: 'input',
  SaidaPublicador: 'person_check',
  SaidaUsoGeral: 'meeting_room',
  Cedencia: 'share_location',
  Ajuste: 'tune',
  Devolucao: 'undo',
  Transferencia: 'swap_horiz',
};

@Component({
  selector: 'app-movimentos-list',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule, StatusBadgeComponent, LoadingSpinnerComponent, CancelDialogComponent],
  template: `
    <div class="max-w-6xl mx-auto w-full pb-space-xl">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-space-md mb-space-lg">
        <div>
          <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">Movimentos</h1>
          <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">Registos de entradas e saídas de stock.</p>
        </div>
        <a routerLink="/movimentos/novo"
           class="h-10 px-space-xl rounded-lg bg-primary text-on-primary font-headline-sm text-headline-sm hover:bg-primary-container active:scale-[0.98] transition-all flex items-center gap-space-xs shadow-sm">
          <span class="material-symbols-outlined text-[20px]">add</span>
          Novo Movimento
        </a>
      </div>

      <!-- Filters -->
      <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-space-md">
        <div class="flex flex-col gap-1.5">
          <label class="font-caption text-caption text-on-surface-variant uppercase tracking-wider font-semibold">De</label>
          <div class="flex items-center gap-1.5 flex-1 bg-surface-container-low px-2 py-1 rounded-lg">
            <span class="material-symbols-outlined text-[16px] text-outline">calendar_today</span>
            <input [formControl]="deControl" type="date" class="w-full bg-transparent font-numeric-table text-numeric-table text-on-surface outline-none" />
          </div>
        </div>
        <div class="flex flex-col gap-1.5">
          <label class="font-caption text-caption text-on-surface-variant uppercase tracking-wider font-semibold">Até</label>
          <div class="flex items-center gap-1.5 flex-1 bg-surface-container-low px-2 py-1 rounded-lg">
            <span class="material-symbols-outlined text-[16px] text-outline">event</span>
            <input [formControl]="ateControl" type="date" class="w-full bg-transparent font-numeric-table text-numeric-table text-on-surface outline-none" />
          </div>
        </div>
        <div class="flex flex-col gap-1.5">
          <label class="font-caption text-caption text-on-surface-variant uppercase tracking-wider font-semibold">Publicação</label>
          <div class="relative bg-surface-container-low rounded-lg">
            <select [formControl]="publicacaoControl" class="w-full appearance-none bg-transparent px-space-md py-2 text-on-surface font-body-sm text-body-sm outline-none cursor-pointer pr-8">
              <option value="">Todas as Publicações</option>
              @for (p of publicacoes(); track p.id) {
                <option [value]="p.id">{{ p.nome }}</option>
              }
            </select>
            <span class="material-symbols-outlined absolute right-2 top-2 text-outline pointer-events-none text-[18px]">expand_more</span>
          </div>
        </div>
        <div class="flex flex-col gap-1.5">
          <label class="font-caption text-caption text-on-surface-variant uppercase tracking-wider font-semibold">Tipo de Movimento</label>
          <div class="relative bg-surface-container-low rounded-lg">
            <select [formControl]="tipoControl" class="w-full appearance-none bg-transparent px-space-md py-2 text-on-surface font-body-sm text-body-sm outline-none cursor-pointer pr-8">
              <option value="">Todos os Tipos</option>
              <option value="Entrada">Entrada</option>
              <option value="SaidaPublicador">Saída a Publicador</option>
              <option value="SaidaUsoGeral">Uso Geral</option>
              <option value="Cedencia">Cedência</option>
              <option value="Ajuste">Ajuste</option>
              <option value="Devolucao">Devolução</option>
              <option value="Transferencia">Transferência</option>
            </select>
            <span class="material-symbols-outlined absolute right-2 top-2 text-outline pointer-events-none text-[18px]">expand_more</span>
          </div>
        </div>
      </div>

      <div class="flex items-center justify-between mt-space-md pt-space-sm">
        <span class="inline-flex items-center gap-1.5 px-space-sm py-0.5 bg-secondary-container text-on-secondary-container rounded-full font-numeric-badge text-numeric-badge">
          <span class="w-1.5 h-1.5 rounded-full bg-primary"></span>
          {{ movimentos().length }} movimentos registados
        </span>
        @if (hasFilters()) {
          <button class="flex items-center gap-1 text-on-surface-variant hover:text-error transition-colors font-body-sm text-body-sm px-space-sm py-1 rounded hover:bg-error-container/20" (click)="clearFilters()">
            <span class="material-symbols-outlined text-[16px]">filter_alt_off</span>
            Limpar filtros
          </button>
        }
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else {
        <div class="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden flex flex-col mt-space-sm">
          <div class="overflow-x-auto">
            <table class="w-full text-left">
              <thead>
                <tr class="bg-surface-container-low text-on-surface-variant font-table-header text-table-header uppercase select-none">
                  <th class="py-3 px-4 font-semibold">Data</th>
                  <th class="py-3 px-4 font-semibold">Publicação</th>
                  <th class="py-3 px-4 font-semibold">Tipo</th>
                  <th class="py-3 px-4 font-semibold text-right">Qtd.</th>
                  <th class="py-3 px-4 font-semibold">Congregação / Publicador</th>
                  <th class="py-3 px-4 font-semibold">Observações</th>
                  <th class="py-3 px-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody class="font-body-sm text-body-sm divide-y divide-surface-container">
                @for (m of movimentos(); track m.id) {
                  <tr class="hover:bg-surface-container-low/70 transition-colors group"
                      [class.opacity-50]="m.cancelado">
                    <td class="py-3.5 px-4 whitespace-nowrap">
                      <span class="font-body-sm text-body-sm font-medium text-on-surface">{{ formatDate(m.data) }}</span>
                    </td>
                    <td class="py-3.5 px-4 whitespace-nowrap">
                      <div class="flex items-center gap-2">
                        <div class="w-7 h-7 rounded bg-surface-container-high flex items-center justify-center text-primary">
                          <span class="material-symbols-outlined text-[16px]">{{ tipoIcon(m.tipo) }}</span>
                        </div>
                        <div class="flex flex-col">
                          <span class="font-headline-sm text-headline-sm text-on-surface">{{ m.publicacaoNome }}</span>
                          @if (publicacaoCodigo(m.publicacaoId); as codigo) {
                            <span class="font-numeric-table text-caption text-outline">{{ codigo }}</span>
                          }
                        </div>
                      </div>
                    </td>
                    <td class="py-3.5 px-4 whitespace-nowrap">
                      <div class="flex items-center gap-1.5">
                        <app-status-badge [text]="tipoLabel(m.tipo)" [variant]="tipoVariant(m.tipo)" />
                        @if (m.cancelado) {
                          <span class="inline-flex items-center px-1.5 py-0.5 rounded bg-surface-container-highest text-on-surface-variant font-caption text-caption">
                            Cancelado
                          </span>
                        }
                      </div>
                    </td>
                    <td class="py-3.5 px-4 text-right whitespace-nowrap">
                      @if (isEntrada(m.tipo) || (m.tipo === 'Ajuste' && m.quantidade >= 0)) {
                        <span class="font-numeric-table text-numeric-table font-semibold text-secondary px-2 py-0.5 rounded bg-secondary-container/40">+{{ m.quantidade }}</span>
                      } @else {
                        <span class="font-numeric-table text-numeric-table font-semibold text-error px-2 py-0.5 rounded bg-error-container/40">{{ m.tipo === 'Ajuste' ? m.quantidade : '-' + m.quantidade }}</span>
                      }
                    </td>
                    <td class="py-3.5 px-4">
                      <div class="flex flex-col">
                        @if (m.publicador) {
                          <span class="font-body-sm text-body-sm text-on-surface font-medium">{{ m.publicador }}</span>
                        }
                        @if (m.congregacaoNome) {
                          <span class="font-caption text-caption text-on-surface-variant">{{ m.congregacaoNome }}</span>
                        }
                      </div>
                    </td>
                    <td class="py-3.5 px-4 text-on-surface-variant max-w-xs truncate">
                      {{ m.observacoes || '—' }}
                    </td>
                    <td class="py-3.5 px-3 text-right whitespace-nowrap">
                      @if (!m.cancelado) {
                        <button
                          class="w-8 h-8 inline-flex items-center justify-center rounded-lg text-on-surface-variant hover:text-error hover:bg-error-container transition-colors"
                          title="Cancelar movimento"
                          (click)="cancelCandidate.set(m)">
                          <span class="material-symbols-outlined text-[18px]">block</span>
                        </button>
                      } @else {
                        <span class="material-symbols-outlined text-[18px] text-outline" [title]="m.canceladoMotivo ?? 'Cancelado'">block</span>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="7" class="px-4 py-10 text-center font-body-md text-body-md text-outline">
                      Nenhum movimento encontrado.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    </div>

    @if (cancelCandidate(); as m) {
      <app-cancel-dialog
        titulo="Cancelar movimento"
        mensagem="O movimento mantém-se no histórico, mas deixa de contar para o stock."
        confirmText="Cancelar movimento"
        (confirm)="confirmarCancelamento(m, $event)"
        (cancel)="cancelCandidate.set(null)" />
    }
  `
})
export class MovimentosListComponent {
  private service = inject(MovimentoService);
  private pubService = inject(PublicacaoService);
  private notify = inject(NotificationService);

  movimentos = signal<Movimento[]>([]);
  publicacoes = signal<{ id: string; nome: string; codigo: string | null }[]>([]);
  loading = signal(true);
  cancelCandidate = signal<Movimento | null>(null);

  deControl = new FormControl('');
  ateControl = new FormControl('');
  publicacaoControl = new FormControl('');
  tipoControl = new FormControl('');

  constructor() {
    this.pubService.getAll().subscribe({
      next: (data) => this.publicacoes.set(data.map(p => ({ id: p.id, nome: p.nome, codigo: p.codigo }))),
    });

    this.deControl.valueChanges.subscribe(() => this.search());
    this.ateControl.valueChanges.subscribe(() => this.search());
    this.publicacaoControl.valueChanges.subscribe(() => this.search());
    this.tipoControl.valueChanges.subscribe(() => this.search());

    this.search();
  }

  search() {
    this.loading.set(true);
    this.service.getAll({
      de: this.deControl.value || undefined,
      ate: this.ateControl.value || undefined,
      publicacaoId: this.publicacaoControl.value || undefined,
      tipo: this.tipoControl.value || undefined,
      incluirCancelados: true,
    }).subscribe({
      next: (data) => {
        this.movimentos.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.notify.error('Erro ao carregar movimentos');
        this.loading.set(false);
      }
    });
  }

  hasFilters(): boolean {
    return !!(this.deControl.value || this.ateControl.value || this.publicacaoControl.value || this.tipoControl.value);
  }

  clearFilters() {
    this.deControl.setValue('');
    this.ateControl.setValue('');
    this.publicacaoControl.setValue('');
    this.tipoControl.setValue('');
  }

  formatDate(iso: string): string {
    return formatDateToPT(iso);
  }

  tipoLabel(tipo: TipoMovimento): string {
    return TIPO_LABELS[tipo] ?? tipo;
  }

  tipoIcon(tipo: TipoMovimento): string {
    return TIPO_ICONS[tipo] ?? 'swap_vert';
  }

  tipoVariant(tipo: TipoMovimento): 'success' | 'primary' | 'info' | 'warning' {
    switch (tipo) {
      case 'Entrada':
      case 'Devolucao': return 'success';
      case 'SaidaPublicador': return 'primary';
      case 'Cedencia': return 'warning';
      default: return 'info';
    }
  }

  isEntrada(tipo: TipoMovimento): boolean {
    return tipo === 'Entrada' || tipo === 'Devolucao';
  }

  publicacaoCodigo(publicacaoId: string): string | null {
    return this.publicacoes().find(p => p.id === publicacaoId)?.codigo ?? null;
  }

  confirmarCancelamento(m: Movimento, motivo: string) {
    this.service.cancelar(m.id, motivo).subscribe({
      next: () => {
        this.notify.success('Movimento cancelado');
        this.cancelCandidate.set(null);
        this.search();
      },
      error: (err) => {
        this.notify.error(err?.error?.error ?? 'Erro ao cancelar o movimento');
        this.cancelCandidate.set(null);
      }
    });
  }
}