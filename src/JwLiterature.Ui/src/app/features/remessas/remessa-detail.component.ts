import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  RemessaService,
  Remessa,
  RemessaItem,
  EstadoRemessa,
  TipoDivergencia,
  AtualizarRemessaItemRequest
} from '../../core/services/remessa.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { CancelDialogComponent } from '../../shared/components/cancel-dialog.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { formatDateToPT, todayIso } from '../../shared/utils/date.utils';

@Component({
  selector: 'app-remessa-detail',
  standalone: true,
  imports: [RouterLink, LoadingSpinnerComponent, CancelDialogComponent, ModalComponent],
  template: `
    <div class="max-w-7xl mx-auto w-full pb-space-xl">
      <nav class="flex items-center gap-space-xs font-caption text-caption text-on-surface-variant mb-space-md">
        <a routerLink="/remessas" class="hover:text-primary transition-colors flex items-center gap-1">
          <span class="material-symbols-outlined text-[15px]">local_shipping</span>
          Remessas
        </a>
        <span class="material-symbols-outlined text-[13px] text-outline">chevron_right</span>
        <span class="text-on-surface font-semibold">{{ remessa()?.numero ?? 'Remessa' }}</span>
      </nav>

      @if (loading()) {
        <app-loading-spinner />
      } @else if (remessa(); as r) {
        <div class="flex flex-col lg:flex-row lg:items-start justify-between gap-space-md mb-space-lg">
          <div>
            <div class="flex items-center gap-space-sm flex-wrap">
              <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">{{ r.numero }}</h1>
              <span [class]="estadoClass(r.estado)">{{ estadoLabel(r.estado) }}</span>
            </div>
            <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">
              {{ r.congregacaoNome }}
              @if (r.idiomaNome) { · {{ r.idiomaNome }} }
              · Envio {{ formatDate(r.dataEnvio) }}
              @if (r.dataRececao) { · Receção {{ formatDate(r.dataRececao) }} }
            </p>
            @if (r.diasEmTransito > 0 && r.estado === 'EmTransito') {
              <p class="font-caption text-caption text-amber-700 mt-1">{{ r.diasEmTransito }} dias em trânsito</p>
            }
          </div>

          <div class="flex flex-wrap items-center gap-space-sm">
            @if (r.estado === 'EmTransito') {
              <a [routerLink]="['/remessas', r.id, 'editar']"
                 class="inline-flex items-center gap-1.5 h-10 px-space-md rounded-lg bg-surface-container-high text-on-surface font-body-sm font-medium hover:bg-surface-container-highest transition-colors">
                <span class="material-symbols-outlined text-[18px]">edit</span>
                Editar
              </a>
              <button (click)="receberOpen.set(true)" [disabled]="busy()"
                class="inline-flex items-center gap-1.5 h-10 px-space-md rounded-lg bg-primary text-on-primary font-body-sm font-semibold hover:bg-primary-container transition-colors disabled:opacity-50">
                <span class="material-symbols-outlined text-[18px]">inventory</span>
                Marcar como recebida
              </button>
              <button (click)="cancelarOpen.set(true)" [disabled]="busy()"
                class="inline-flex items-center gap-1.5 h-10 px-space-md rounded-lg text-error font-body-sm font-medium hover:bg-error-container/40 transition-colors disabled:opacity-50">
                <span class="material-symbols-outlined text-[18px]">block</span>
                Cancelar
              </button>
            }
            @if (r.estado === 'Recebida' || r.estado === 'ComDivergencia') {
              <button (click)="corrigirOpen.set(true)" [disabled]="busy()"
                class="inline-flex items-center gap-1.5 h-10 px-space-md rounded-lg bg-surface-container-high text-on-surface font-body-sm font-medium hover:bg-surface-container-highest transition-colors disabled:opacity-50">
                <span class="material-symbols-outlined text-[18px]">undo</span>
                Corrigir receção
              </button>
            }
            @if (r.divergenciasAbertas > 0) {
              <a routerLink="/remessas/divergencias"
                 class="inline-flex items-center gap-1.5 h-10 px-space-md rounded-lg bg-error-container text-on-error-container font-body-sm font-semibold hover:bg-error-container/80 transition-colors">
                <span class="material-symbols-outlined text-[18px]">report</span>
                {{ r.divergenciasAbertas }} divergências
              </a>
            }
          </div>
        </div>

        @if (r.mensagemBetel) {
          <div class="mb-space-md p-space-md rounded-lg bg-amber-50 border-l-4 border-amber-500 text-amber-900 font-body-sm whitespace-pre-line">
            <strong>Mensagem da Betel:</strong> {{ r.mensagemBetel }}
          </div>
        }
        @if (r.observacoes) {
          <div class="mb-space-md p-space-md rounded-lg bg-surface-container-low text-on-surface-variant font-body-sm whitespace-pre-line">
            {{ r.observacoes }}
          </div>
        }

        <div class="grid grid-cols-2 lg:grid-cols-4 gap-space-md mb-space-md">
          <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
            <div class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Itens</div>
            <div class="font-headline-lg text-headline-lg font-bold text-on-surface">{{ r.totalItens }}</div>
          </div>
          <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
            <div class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Enviado</div>
            <div class="font-headline-lg text-headline-lg font-bold text-on-surface">{{ r.totalEnviado }}</div>
          </div>
          <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
            <div class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Recebido</div>
            <div class="font-headline-lg text-headline-lg font-bold text-secondary">{{ r.totalRecebido }}</div>
          </div>
          <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
            <div class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Divergências</div>
            <div class="font-headline-lg text-headline-lg font-bold"
                 [class.text-error]="r.divergenciasAbertas > 0"
                 [class.text-on-surface]="r.divergenciasAbertas === 0">{{ r.divergenciasAbertas }}</div>
          </div>
        </div>

        <div class="bg-surface-container-lowest rounded-xl shadow-sm overflow-x-auto">
          <table class="w-full text-left min-w-[1000px]">
            <thead>
              <tr class="bg-surface-container-low text-on-surface-variant font-table-header text-table-header uppercase tracking-wider">
                <th class="py-space-sm px-space-md font-semibold">Publicação</th>
                <th class="py-space-sm px-space-sm font-semibold">Destino</th>
                <th class="py-space-sm px-space-sm font-semibold text-right">Enviada</th>
                <th class="py-space-sm px-space-sm font-semibold text-right">Recebida</th>
                <th class="py-space-sm px-space-sm font-semibold">Divergência</th>
                <th class="py-space-sm px-space-md font-semibold">Observação</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-surface-container font-body-sm text-body-sm">
              @for (item of r.itens; track item.id) {
                <tr [class.bg-error-container/20]="item.divergencia !== 'Nenhuma'">
                  <td class="py-space-sm px-space-md">
                    <div class="flex flex-col">
                      <span class="font-medium text-on-surface">{{ item.publicacaoNome }}</span>
                      @if (item.codigo) {
                        <span class="font-caption text-caption text-on-surface-variant">{{ item.codigo }}</span>
                      }
                    </div>
                  </td>
                  <td class="py-space-sm px-space-sm">
                    @if (item.entraNoStock) {
                      <span class="inline-flex items-center px-1.5 py-0.5 rounded bg-secondary-container text-on-secondary-container font-caption text-caption">Stock</span>
                    } @else {
                      <span class="inline-flex items-center px-1.5 py-0.5 rounded bg-surface-container-high text-on-surface-variant font-caption text-caption">Fora do stock</span>
                    }
                  </td>
                  <td class="py-space-sm px-space-sm text-right font-numeric-table">{{ item.quantidadeEnviada }}</td>
                  <td class="py-space-sm px-space-sm text-right">
                    <input type="number" min="0" [value]="item.quantidadeRecebida"
                      [disabled]="r.estado !== 'EmTransito'"
                      (change)="setQuantidade(item, $event)"
                      class="w-20 text-right bg-surface-container-low rounded px-2 py-1 font-numeric-table outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-70" />
                  </td>
                  <td class="py-space-sm px-space-sm">
                    <select [value]="item.divergencia" [disabled]="r.estado !== 'EmTransito'"
                      (change)="setDivergencia(item, $event)"
                      class="bg-surface-container-low rounded px-2 py-1 font-body-sm outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-70">
                      <option value="Nenhuma">Nenhuma</option>
                      <option value="Falta">Falta</option>
                      <option value="Danificado">Danificado</option>
                      <option value="QuantidadeAMais">A mais</option>
                    </select>
                    @if (item.resolvida) {
                      <div class="font-caption text-caption text-primary mt-1">Resolvida</div>
                    }
                  </td>
                  <td class="py-space-sm px-space-md">
                    <input type="text" [value]="item.observacao ?? ''" [disabled]="r.estado !== 'EmTransito'"
                      (change)="setObservacao(item, $event)"
                      placeholder="Nota"
                      class="w-full bg-surface-container-low rounded px-2 py-1 font-body-sm outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-70" />
                    @if (item.resolvidaNota) {
                      <div class="font-caption text-caption text-on-surface-variant mt-1">{{ item.resolvidaNota }}</div>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="py-10 text-center font-body-md text-outline">Sem itens.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        @if (r.estado === 'EmTransito') {
          <p class="font-caption text-caption text-on-surface-variant mt-space-sm">
            A conferência é guardada automaticamente. Só ao marcar como recebida é que o stock é atualizado.
          </p>
        }
      }
    </div>

    @if (receberOpen()) {
      <app-modal (closeEvent)="receberOpen.set(false)">
        <div class="flex flex-col gap-space-xs">
          <h2 class="font-headline-lg text-headline-lg text-on-surface">Marcar remessa como recebida</h2>
          <p class="font-body-sm text-body-sm text-on-surface-variant">
            Os itens de stock serão adicionados ao inventário. Esta ação pode ser corrigida depois.
          </p>
        </div>
        <div class="flex flex-col gap-1.5">
          <label class="font-body-sm text-body-sm text-on-surface" for="data-rececao">Data de receção</label>
          <input id="data-rececao" type="date" [value]="dataRececao()" (change)="dataRececao.set($any($event.target).value)"
            class="w-full h-11 px-space-md rounded-lg bg-surface-container-low text-on-surface font-body-md outline-none focus:ring-2 focus:ring-primary/20" />
        </div>
        <div class="flex items-center justify-end gap-space-md pt-1">
          <button type="button" class="h-10 px-space-lg rounded-lg bg-surface-container-high text-on-surface font-headline-sm hover:bg-surface-container-highest transition-colors"
            (click)="receberOpen.set(false)">Cancelar</button>
          <button type="button" [disabled]="busy()" (click)="receber()"
            class="h-10 px-space-lg rounded-lg bg-primary text-on-primary font-headline-sm hover:bg-primary-container transition-colors disabled:opacity-50">
            Confirmar receção
          </button>
        </div>
      </app-modal>
    }

    @if (corrigirOpen()) {
      <app-cancel-dialog
        titulo="Corrigir receção"
        mensagem="Os movimentos de entrada gerados por esta remessa serão cancelados e a remessa volta a trânsito."
        confirmText="Corrigir receção"
        (confirm)="corrigir($event)"
        (cancel)="corrigirOpen.set(false)" />
    }

    @if (cancelarOpen()) {
      <app-cancel-dialog
        titulo="Cancelar remessa"
        mensagem="A remessa fica cancelada e não gera movimentos de stock."
        confirmText="Cancelar remessa"
        (confirm)="cancelar($event)"
        (cancel)="cancelarOpen.set(false)" />
    }
  `
})
export class RemessaDetailComponent {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(RemessaService);
  private notify = inject(NotificationService);

  remessa = signal<Remessa | null>(null);
  loading = signal(true);
  busy = signal(false);
  receberOpen = signal(false);
  corrigirOpen = signal(false);
  cancelarOpen = signal(false);
  dataRececao = signal(todayIso());

  private id = '';

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.router.navigate(['/remessas']);
      return;
    }
    this.id = id;
    this.load();
  }

  load() {
    this.loading.set(true);
    this.service.getById(this.id).subscribe({
      next: (r) => {
        this.remessa.set(r);
        this.loading.set(false);
      },
      error: () => {
        this.notify.error('Erro ao carregar a remessa');
        this.loading.set(false);
      }
    });
  }

  setQuantidade(item: RemessaItem, event: Event) {
    const quantidadeRecebida = Number((event.target as HTMLInputElement).value);
    const divergencia = item.divergencia === 'Danificado'
      ? 'Danificado'
      : this.inferirDivergencia(item.quantidadeEnviada, quantidadeRecebida);

    const observacao = divergencia === 'Danificado' && !item.observacao ? 'Danificado' : item.observacao;

    this.atualizar(item, { quantidadeRecebida, divergencia, observacao });
  }

  setDivergencia(item: RemessaItem, event: Event) {
    const divergencia = (event.target as HTMLSelectElement).value as TipoDivergencia;
    const observacao = divergencia === 'Danificado' && !item.observacao ? 'Danificado' : item.observacao;
    this.atualizar(item, {
      quantidadeRecebida: item.quantidadeRecebida,
      divergencia,
      observacao
    });
  }

  setObservacao(item: RemessaItem, event: Event) {
    const observacao = (event.target as HTMLInputElement).value;
    this.atualizar(item, {
      quantidadeRecebida: item.quantidadeRecebida,
      divergencia: item.divergencia,
      observacao
    });
  }

  private inferirDivergencia(enviada: number, recebida: number): TipoDivergencia {
    if (recebida === enviada) return 'Nenhuma';
    return recebida < enviada ? 'Falta' : 'QuantidadeAMais';
  }

  private atualizar(item: RemessaItem, data: AtualizarRemessaItemRequest) {
    const r = this.remessa();
    if (!r || r.estado !== 'EmTransito') return;

    this.busy.set(true);
    this.service.atualizarItem(r.id, item.id, data).subscribe({
      next: (atualizada) => {
        this.remessa.set(atualizada);
        this.busy.set(false);
      },
      error: (err) => {
        this.busy.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao guardar a conferência');
        this.load();
      }
    });
  }

  receber() {
    const r = this.remessa();
    if (!r) return;
    this.busy.set(true);
    this.service.receber(r.id, this.dataRececao()).subscribe({
      next: (atualizada) => {
        this.remessa.set(atualizada);
        this.receberOpen.set(false);
        this.busy.set(false);
        this.notify.success('Remessa recebida');
      },
      error: (err) => {
        this.busy.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao receber a remessa');
      }
    });
  }

  corrigir(motivo: string) {
    const r = this.remessa();
    if (!r) return;
    this.busy.set(true);
    this.service.corrigir(r.id, motivo).subscribe({
      next: (atualizada) => {
        this.remessa.set(atualizada);
        this.corrigirOpen.set(false);
        this.busy.set(false);
        this.notify.success('Receção corrigida');
      },
      error: (err) => {
        this.busy.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao corrigir a receção');
      }
    });
  }

  cancelar(motivo: string) {
    const r = this.remessa();
    if (!r) return;
    this.busy.set(true);
    this.service.cancelar(r.id, motivo).subscribe({
      next: (atualizada) => {
        this.remessa.set(atualizada);
        this.cancelarOpen.set(false);
        this.busy.set(false);
        this.notify.success('Remessa cancelada');
      },
      error: (err) => {
        this.busy.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao cancelar a remessa');
      }
    });
  }

  estadoLabel(estado: EstadoRemessa): string {
    switch (estado) {
      case 'EmTransito': return 'Em trânsito';
      case 'Recebida': return 'Recebida';
      case 'ComDivergencia': return 'Com divergência';
      case 'Cancelada': return 'Cancelada';
    }
  }

  estadoClass(estado: EstadoRemessa): string {
    const base = 'inline-flex items-center px-space-sm py-0.5 rounded-full font-caption text-caption font-semibold ';
    switch (estado) {
      case 'Recebida': return base + 'bg-primary-container/50 text-on-primary-container';
      case 'ComDivergencia': return base + 'bg-error-container text-on-error-container';
      case 'Cancelada': return base + 'bg-surface-container-highest text-on-surface-variant';
      default: return base + 'bg-secondary-container text-on-secondary-container';
    }
  }

  formatDate(iso: string | null): string {
    return iso ? formatDateToPT(iso) : '—';
  }
}
