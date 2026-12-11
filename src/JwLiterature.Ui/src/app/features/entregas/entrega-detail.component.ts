import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EntregaService, Entrega, SentidoEntrega } from '../../core/services/entrega.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { CancelDialogComponent } from '../../shared/components/cancel-dialog.component';
import { formatDateToPT } from '../../shared/utils/date.utils';

@Component({
  selector: 'app-entrega-detail',
  standalone: true,
  imports: [RouterLink, LoadingSpinnerComponent, CancelDialogComponent],
  template: `
    <div class="max-w-4xl mx-auto w-full pb-space-xl">
      <nav class="flex items-center gap-space-xs font-caption text-caption text-on-surface-variant mb-space-md">
        <a routerLink="/entregas" class="hover:text-primary transition-colors flex items-center gap-1">
          <span class="material-symbols-outlined text-[15px]">handshake</span>
          Entregas
        </a>
        <span class="material-symbols-outlined text-[13px] text-outline">chevron_right</span>
        <span class="text-on-surface font-semibold">{{ entrega()?.congregacaoNome ?? 'Entrega' }}</span>
      </nav>

      @if (loading()) {
        <app-loading-spinner />
      } @else if (entrega(); as e) {
        <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-space-md mb-space-lg">
          <div>
            <div class="flex items-center gap-space-sm flex-wrap">
              <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">{{ e.congregacaoNome }}</h1>
              <span [class]="sentidoClass(e.sentido)">{{ sentidoLabel(e.sentido) }}</span>
              @if (e.cancelada) {
                <span class="inline-flex items-center px-space-sm py-0.5 rounded-full bg-error-container text-on-error-container font-caption text-caption font-semibold">Cancelada</span>
              }
            </div>
            <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">
              {{ formatDate(e.data) }}
              @if (e.entreguePor) { · {{ e.entreguePor }} }
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-space-sm">
            <a [routerLink]="['/entregas/resumo']" [queryParams]="{ congregacaoId: e.congregacaoId }"
               class="inline-flex items-center gap-1.5 h-10 px-space-md rounded-lg bg-surface-container-high text-on-surface font-body-sm font-medium hover:bg-surface-container-highest transition-colors">
              <span class="material-symbols-outlined text-[18px]">summarize</span>
              Resumo
            </a>
            @if (!e.cancelada) {
              <button (click)="cancelarOpen.set(true)" [disabled]="busy()"
                class="inline-flex items-center gap-1.5 h-10 px-space-md rounded-lg text-error font-body-sm font-medium hover:bg-error-container/40 transition-colors disabled:opacity-50">
                <span class="material-symbols-outlined text-[18px]">block</span>
                Cancelar entrega
              </button>
            }
          </div>
        </div>

        @if (e.observacoes) {
          <div class="mb-space-md p-space-md rounded-lg bg-surface-container-low text-on-surface-variant font-body-sm whitespace-pre-line">
            {{ e.observacoes }}
          </div>
        }
        @if (e.cancelada) {
          <div class="mb-space-md p-space-md rounded-lg bg-error-container/40 text-on-error-container font-body-sm">
            Cancelada: {{ e.canceladoMotivo }}
          </div>
        }

        <div class="grid grid-cols-2 gap-space-md mb-space-md">
          <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
            <div class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Itens</div>
            <div class="font-headline-lg text-headline-lg font-bold text-on-surface">{{ e.totalItens }}</div>
          </div>
          <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
            <div class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Volumes</div>
            <div class="font-headline-lg text-headline-lg font-bold text-on-surface">{{ e.totalVolumes }}</div>
          </div>
        </div>

        <div class="bg-surface-container-lowest rounded-xl shadow-sm overflow-x-auto">
          <table class="w-full text-left">
            <thead>
              <tr class="bg-surface-container-low text-on-surface-variant font-table-header text-table-header uppercase tracking-wider">
                <th class="py-space-sm px-space-md font-semibold">Publicação</th>
                <th class="py-space-sm px-space-md font-semibold text-right">Quantidade</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-surface-container font-body-sm">
              @for (item of e.itens; track item.id) {
                <tr>
                  <td class="py-space-sm px-space-md">
                    <div class="flex flex-col">
                      <span class="font-medium text-on-surface">{{ item.publicacaoNome }}</span>
                      @if (item.codigo) {
                        <span class="font-caption text-caption text-on-surface-variant">{{ item.codigo }}</span>
                      }
                    </div>
                  </td>
                  <td class="py-space-sm px-space-md text-right font-numeric-table font-semibold">{{ item.quantidade }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>

    @if (cancelarOpen()) {
      <app-cancel-dialog
        titulo="Cancelar entrega"
        mensagem="Os movimentos de stock gerados por esta entrega serão cancelados."
        confirmText="Cancelar entrega"
        (confirm)="cancelar($event)"
        (cancel)="cancelarOpen.set(false)" />
    }
  `
})
export class EntregaDetailComponent {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(EntregaService);
  private notify = inject(NotificationService);

  entrega = signal<Entrega | null>(null);
  loading = signal(true);
  busy = signal(false);
  cancelarOpen = signal(false);

  private id = '';

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.router.navigate(['/entregas']);
      return;
    }
    this.id = id;
    this.load();
  }

  load() {
    this.loading.set(true);
    this.service.getById(this.id).subscribe({
      next: (e) => {
        this.entrega.set(e);
        this.loading.set(false);
      },
      error: () => {
        this.notify.error('Erro ao carregar a entrega');
        this.loading.set(false);
      }
    });
  }

  cancelar(motivo: string) {
    const e = this.entrega();
    if (!e) return;
    this.busy.set(true);
    this.service.cancelar(e.id, motivo).subscribe({
      next: (atualizada) => {
        this.entrega.set(atualizada);
        this.cancelarOpen.set(false);
        this.busy.set(false);
        this.notify.success('Entrega cancelada');
      },
      error: (err) => {
        this.busy.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao cancelar a entrega');
      }
    });
  }

  sentidoLabel(sentido: SentidoEntrega): string {
    return sentido === 'Cedencia' ? 'Cedência' : 'Devolução';
  }

  sentidoClass(sentido: SentidoEntrega): string {
    const base = 'inline-flex items-center px-space-sm py-0.5 rounded-full font-caption text-caption font-semibold ';
    return sentido === 'Cedencia'
      ? base + 'bg-primary-container/50 text-on-primary-container'
      : base + 'bg-secondary-container text-on-secondary-container';
  }

  formatDate(iso: string): string {
    return formatDateToPT(iso);
  }
}
