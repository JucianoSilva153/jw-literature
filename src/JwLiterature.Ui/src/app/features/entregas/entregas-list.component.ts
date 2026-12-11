import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EntregaService, EntregaResumo, SentidoEntrega } from '../../core/services/entrega.service';
import { CongregacaoService } from '../../core/services/congregacao.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { formatDateToPT } from '../../shared/utils/date.utils';

@Component({
  selector: 'app-entregas-list',
  standalone: true,
  imports: [RouterLink, LoadingSpinnerComponent],
  template: `
    <div class="max-w-6xl mx-auto w-full pb-space-xl">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-space-md mb-space-lg">
        <div>
          <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">Entregas</h1>
          <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">
            Cedências e devoluções de stock às congregações do grupo.
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-space-sm">
          <a routerLink="/entregas/resumo"
             class="inline-flex items-center gap-1.5 h-10 px-space-md rounded-lg bg-surface-container-high text-on-surface font-body-sm font-medium hover:bg-surface-container-highest transition-colors">
            <span class="material-symbols-outlined text-[18px]">summarize</span>
            Resumo por congregação
          </a>
          <a routerLink="/entregas/nova"
             class="inline-flex items-center gap-space-xs h-10 px-space-lg rounded-lg bg-primary text-on-primary font-body-sm font-semibold hover:bg-primary-container transition-colors shadow-sm">
            <span class="material-symbols-outlined text-[18px]">add</span>
            Nova entrega
          </a>
        </div>
      </div>

      <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-space-sm mb-space-md">
        <select [value]="congregacao()" (change)="setCongregacao($event)"
          class="h-10 px-space-md rounded-lg bg-surface-container-low text-on-surface font-body-sm outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer">
          <option value="">Todas as congregações</option>
          @for (c of congregacoes(); track c.id) {
            <option [value]="c.id">{{ c.nome }}</option>
          }
        </select>
        <select [value]="sentido()" (change)="setSentido($event)"
          class="h-10 px-space-md rounded-lg bg-surface-container-low text-on-surface font-body-sm outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer">
          <option value="">Cedências e devoluções</option>
          <option value="Cedencia">Cedências</option>
          <option value="Devolucao">Devoluções</option>
        </select>
        <input type="date" [value]="de()" (change)="setDe($event)"
          class="h-10 px-space-md rounded-lg bg-surface-container-low text-on-surface font-numeric-table outline-none focus:ring-2 focus:ring-primary/20" />
        <input type="date" [value]="ate()" (change)="setAte($event)"
          class="h-10 px-space-md rounded-lg bg-surface-container-low text-on-surface font-numeric-table outline-none focus:ring-2 focus:ring-primary/20" />
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else {
        <div class="bg-surface-container-lowest rounded-xl shadow-sm overflow-x-auto">
          <table class="w-full text-left min-w-[850px]">
            <thead>
              <tr class="bg-surface-container-low text-on-surface-variant font-table-header text-table-header uppercase tracking-wider">
                <th class="py-space-sm px-space-md font-semibold">Data</th>
                <th class="py-space-sm px-space-md font-semibold">Congregação</th>
                <th class="py-space-sm px-space-md font-semibold">Sentido</th>
                <th class="py-space-sm px-space-sm font-semibold text-right">Itens</th>
                <th class="py-space-sm px-space-sm font-semibold text-right">Volumes</th>
                <th class="py-space-sm px-space-md font-semibold">Entregue por</th>
                <th class="py-space-sm px-space-md"></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-surface-container font-body-sm text-body-sm">
              @for (e of entregas(); track e.id) {
                <tr class="hover:bg-surface-container-low/60 transition-colors" [class.opacity-50]="e.cancelada">
                  <td class="py-space-sm px-space-md font-numeric-table text-on-surface-variant">{{ formatDate(e.data) }}</td>
                  <td class="py-space-sm px-space-md font-medium text-on-surface">{{ e.congregacaoNome }}</td>
                  <td class="py-space-sm px-space-md">
                    <span [class]="sentidoClass(e.sentido)">{{ sentidoLabel(e.sentido) }}</span>
                  </td>
                  <td class="py-space-sm px-space-sm text-right font-numeric-table">{{ e.totalItens }}</td>
                  <td class="py-space-sm px-space-sm text-right font-numeric-table font-semibold">{{ e.totalVolumes }}</td>
                  <td class="py-space-sm px-space-md text-on-surface-variant">{{ e.entreguePor || '—' }}</td>
                  <td class="py-space-sm px-space-md text-right">
                    <a [routerLink]="['/entregas', e.id]"
                       class="w-8 h-8 inline-flex items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-high hover:text-primary transition-colors">
                      <span class="material-symbols-outlined text-[18px]">chevron_right</span>
                    </a>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7" class="py-12 text-center font-body-md text-outline">Sem entregas registadas.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `
})
export class EntregasListComponent {
  private service = inject(EntregaService);
  private congregacaoService = inject(CongregacaoService);
  private notify = inject(NotificationService);

  entregas = signal<EntregaResumo[]>([]);
  congregacoes = signal<{ id: string; nome: string }[]>([]);
  loading = signal(true);
  congregacao = signal('');
  sentido = signal('');
  de = signal('');
  ate = signal('');

  constructor() {
    this.congregacaoService.getAll().subscribe(c => this.congregacoes.set(c));
    this.load();
  }

  load() {
    this.loading.set(true);
    this.service.getAll({
      congregacaoId: this.congregacao() || undefined,
      sentido: this.sentido() || undefined,
      de: this.de() || undefined,
      ate: this.ate() || undefined,
      incluirCanceladas: true
    }).subscribe({
      next: (data) => {
        this.entregas.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.notify.error('Erro ao carregar as entregas');
        this.loading.set(false);
      }
    });
  }

  setCongregacao(event: Event) {
    this.congregacao.set((event.target as HTMLSelectElement).value);
    this.load();
  }

  setSentido(event: Event) {
    this.sentido.set((event.target as HTMLSelectElement).value);
    this.load();
  }

  setDe(event: Event) {
    this.de.set((event.target as HTMLInputElement).value);
    this.load();
  }

  setAte(event: Event) {
    this.ate.set((event.target as HTMLInputElement).value);
    this.load();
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
