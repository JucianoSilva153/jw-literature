import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PedidoService, Pedido, EstadoPedido, TipoPedido } from '../../core/services/pedido.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { CancelDialogComponent } from '../../shared/components/cancel-dialog.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { formatDateToPT, todayIso } from '../../shared/utils/date.utils';

@Component({
  selector: 'app-pedido-detail',
  standalone: true,
  imports: [RouterLink, LoadingSpinnerComponent, CancelDialogComponent, ModalComponent],
  template: `
    <div class="max-w-4xl mx-auto w-full pb-space-xl">
      <nav class="flex items-center gap-space-xs font-caption text-caption text-on-surface-variant mb-space-md">
        <a routerLink="/pedidos" class="hover:text-primary transition-colors flex items-center gap-1">
          <span class="material-symbols-outlined text-[15px]">shopping_cart</span>
          Pedidos
        </a>
        <span class="material-symbols-outlined text-[13px] text-outline">chevron_right</span>
        <span class="text-on-surface font-semibold">{{ pedido()?.publicacaoNome || pedido()?.descricaoLivre || 'Pedido' }}</span>
      </nav>

      @if (loading()) {
        <app-loading-spinner />
      } @else if (pedido(); as p) {
        <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-space-md mb-space-lg">
          <div>
            <div class="flex items-center gap-space-sm flex-wrap">
              <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">
                {{ p.publicacaoNome || p.descricaoLivre }}
              </h1>
              <span [class]="estadoClass(p.estado)">{{ estadoLabel(p.estado) }}</span>
            </div>
            <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">
              {{ tipoLabel(p.tipo) }} · {{ formatDate(p.data) }}
              @if (p.idiomaNome) { · {{ p.idiomaNome }} }
              @if (p.recorrenteId) { · gerado de recorrência }
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-space-sm">
            @if (p.estado === 'Registado') {
              <a [routerLink]="['/pedidos', p.id, 'editar']"
                 class="inline-flex items-center gap-1.5 h-10 px-space-md rounded-lg bg-surface-container-high text-on-surface font-body-sm font-medium hover:bg-surface-container-highest transition-colors">
                <span class="material-symbols-outlined text-[18px]">edit</span>
                Editar
              </a>
              <button (click)="enviarOpen.set(true)" [disabled]="busy()"
                class="inline-flex items-center gap-1.5 h-10 px-space-md rounded-lg bg-primary text-on-primary font-body-sm font-semibold hover:bg-primary-container transition-colors disabled:opacity-50">
                <span class="material-symbols-outlined text-[18px]">send</span>
                Enviado no JW Hub
              </button>
            }
            @if (p.estado === 'Registado' || p.estado === 'EnviadoJW' || p.estado === 'RecebidoParcial') {
              <button (click)="receberOpen.set(true)" [disabled]="busy()"
                class="inline-flex items-center gap-1.5 h-10 px-space-md rounded-lg bg-secondary-container text-on-secondary-container font-body-sm font-semibold hover:bg-secondary-container/80 transition-colors disabled:opacity-50">
                <span class="material-symbols-outlined text-[18px]">inventory</span>
                Receber
              </button>
            }
            @if (p.estado !== 'Recebido' && p.estado !== 'Cancelado') {
              <button (click)="cancelarOpen.set(true)" [disabled]="busy()"
                class="inline-flex items-center gap-1.5 h-10 px-space-md rounded-lg text-error font-body-sm font-medium hover:bg-error-container/40 transition-colors disabled:opacity-50">
                <span class="material-symbols-outlined text-[18px]">block</span>
                Cancelar
              </button>
            }
          </div>
        </div>

        <div class="grid grid-cols-2 lg:grid-cols-4 gap-space-md mb-space-md">
          <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
            <div class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Pedido</div>
            <div class="font-headline-lg text-headline-lg font-bold text-on-surface">{{ p.quantidade }}</div>
          </div>
          <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
            <div class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Recebido</div>
            <div class="font-headline-lg text-headline-lg font-bold text-secondary">{{ p.quantidadeRecebida }}</div>
          </div>
          <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
            <div class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Enviado JW</div>
            <div class="font-headline-md text-headline-md font-semibold text-on-surface">{{ formatDate(p.dataEnvioJW) }}</div>
          </div>
          <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
            <div class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Receção</div>
            <div class="font-headline-md text-headline-md font-semibold text-on-surface">{{ formatDate(p.dataRececao) }}</div>
          </div>
        </div>

        <div class="bg-surface-container-lowest rounded-xl shadow-sm p-space-lg flex flex-col gap-space-md">
          @if (p.solicitante) {
            <div>
              <div class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Solicitante</div>
              <div class="font-body-md text-body-md text-on-surface">{{ p.solicitante }}</div>
            </div>
          }
          @if (p.observacoes) {
            <div>
              <div class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Observações</div>
              <div class="font-body-md text-body-md text-on-surface whitespace-pre-line">{{ p.observacoes }}</div>
            </div>
          }
          @if (p.cancelado) {
            <div class="p-space-sm rounded-lg bg-error-container/40 text-on-error-container font-body-sm">
              Cancelado: {{ p.canceladoMotivo }}
            </div>
          }
          @if (p.tipo === 'Especial') {
            <div class="p-space-sm rounded-lg bg-amber-50 text-amber-900 font-body-sm">
              Este item não entra no stock nem no fecho mensal.
            </div>
          }
        </div>
      }
    </div>

    @if (enviarOpen()) {
      <app-modal (closeEvent)="enviarOpen.set(false)">
        <h2 class="font-headline-lg text-headline-lg text-on-surface">Marcar como enviado no JW Hub</h2>
        <div class="flex flex-col gap-1.5">
          <label class="font-body-sm text-body-sm text-on-surface" for="data-envio">Data de envio</label>
          <input id="data-envio" type="date" [value]="dataEnvio()" (change)="dataEnvio.set($any($event.target).value)"
            class="w-full h-11 px-space-md rounded-lg bg-surface-container-low text-on-surface font-body-md outline-none focus:ring-2 focus:ring-primary/20" />
        </div>
        <div class="flex items-center justify-end gap-space-md pt-1">
          <button type="button" class="h-10 px-space-lg rounded-lg bg-surface-container-high text-on-surface font-headline-sm hover:bg-surface-container-highest transition-colors"
            (click)="enviarOpen.set(false)">Cancelar</button>
          <button type="button" [disabled]="busy()" (click)="enviar()"
            class="h-10 px-space-lg rounded-lg bg-primary text-on-primary font-headline-sm hover:bg-primary-container transition-colors disabled:opacity-50">
            Confirmar
          </button>
        </div>
      </app-modal>
    }

    @if (receberOpen()) {
      <app-modal (closeEvent)="receberOpen.set(false)">
        <h2 class="font-headline-lg text-headline-lg text-on-surface">Registar receção</h2>
        <p class="font-body-sm text-body-sm text-on-surface-variant">Indique o total recebido até agora.</p>
        <div class="flex flex-col gap-1.5">
          <label class="font-body-sm text-body-sm text-on-surface" for="qtd-recebida">Quantidade recebida (total)</label>
          <input id="qtd-recebida" type="number" min="1" [value]="quantidadeRecebida()"
            (change)="setQuantidadeRecebida($event)"
            class="w-full h-11 px-space-md rounded-lg bg-surface-container-low text-on-surface font-numeric-table outline-none focus:ring-2 focus:ring-primary/20" />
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
            Confirmar
          </button>
        </div>
      </app-modal>
    }

    @if (cancelarOpen()) {
      <app-cancel-dialog
        titulo="Cancelar pedido"
        mensagem="O pedido mantém-se no histórico, mas deixa de contar como pendente."
        confirmText="Cancelar pedido"
        (confirm)="cancelar($event)"
        (cancel)="cancelarOpen.set(false)" />
    }
  `
})
export class PedidoDetailComponent {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(PedidoService);
  private notify = inject(NotificationService);

  pedido = signal<Pedido | null>(null);
  loading = signal(true);
  busy = signal(false);
  enviarOpen = signal(false);
  receberOpen = signal(false);
  cancelarOpen = signal(false);
  dataEnvio = signal(todayIso());
  dataRececao = signal(todayIso());
  quantidadeRecebida = signal(1);

  private id = '';

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.router.navigate(['/pedidos']);
      return;
    }
    this.id = id;
    this.load();
  }

  load() {
    this.loading.set(true);
    this.service.getById(this.id).subscribe({
      next: (p) => {
        this.pedido.set(p);
        this.quantidadeRecebida.set(p.quantidade);
        this.loading.set(false);
      },
      error: () => {
        this.notify.error('Erro ao carregar o pedido');
        this.loading.set(false);
      }
    });
  }

  setQuantidadeRecebida(event: Event) {
    this.quantidadeRecebida.set(Number((event.target as HTMLInputElement).value));
  }

  enviar() {
    const p = this.pedido();
    if (!p) return;
    this.busy.set(true);
    this.service.marcarEnviado(p.id, this.dataEnvio()).subscribe({
      next: (atualizado) => {
        this.pedido.set(atualizado);
        this.enviarOpen.set(false);
        this.busy.set(false);
        this.notify.success('Pedido marcado como enviado');
      },
      error: (err) => {
        this.busy.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao marcar como enviado');
      }
    });
  }

  receber() {
    const p = this.pedido();
    if (!p) return;
    this.busy.set(true);
    this.service.receber(p.id, this.quantidadeRecebida(), this.dataRececao()).subscribe({
      next: (atualizado) => {
        this.pedido.set(atualizado);
        this.receberOpen.set(false);
        this.busy.set(false);
        this.notify.success('Receção registada');
      },
      error: (err) => {
        this.busy.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao registar a receção');
      }
    });
  }

  cancelar(motivo: string) {
    const p = this.pedido();
    if (!p) return;
    this.busy.set(true);
    this.service.cancelar(p.id, motivo).subscribe({
      next: (atualizado) => {
        this.pedido.set(atualizado);
        this.cancelarOpen.set(false);
        this.busy.set(false);
        this.notify.success('Pedido cancelado');
      },
      error: (err) => {
        this.busy.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao cancelar o pedido');
      }
    });
  }

  tipoLabel(tipo: TipoPedido): string {
    switch (tipo) {
      case 'Recorrente': return 'Pedido recorrente';
      case 'Especial': return 'Pedido especial';
      default: return 'Pedido único';
    }
  }

  estadoLabel(estado: EstadoPedido): string {
    switch (estado) {
      case 'Registado': return 'Registado';
      case 'EnviadoJW': return 'Enviado no JW Hub';
      case 'RecebidoParcial': return 'Recebido parcial';
      case 'Recebido': return 'Recebido';
      case 'Cancelado': return 'Cancelado';
    }
  }

  estadoClass(estado: EstadoPedido): string {
    const base = 'inline-flex items-center px-space-sm py-0.5 rounded-full font-caption text-caption font-semibold ';
    switch (estado) {
      case 'EnviadoJW': return base + 'bg-primary-container/50 text-on-primary-container';
      case 'RecebidoParcial': return base + 'bg-amber-100 text-amber-800';
      case 'Recebido': return base + 'bg-secondary-container text-on-secondary-container';
      case 'Cancelado': return base + 'bg-surface-container-highest text-on-surface-variant';
      default: return base + 'bg-surface-container-high text-on-surface-variant';
    }
  }

  formatDate(iso: string | null): string {
    return iso ? formatDateToPT(iso) : '—';
  }
}
