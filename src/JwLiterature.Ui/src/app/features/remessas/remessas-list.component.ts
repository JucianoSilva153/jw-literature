import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RemessaService, RemessaResumo, EstadoRemessa } from '../../core/services/remessa.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { formatDateToPT } from '../../shared/utils/date.utils';

@Component({
  selector: 'app-remessas-list',
  standalone: true,
  imports: [RouterLink, LoadingSpinnerComponent],
  template: `
    <div class="max-w-6xl mx-auto w-full pb-space-xl">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-space-md mb-space-lg">
        <div>
          <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">Remessas</h1>
          <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">
            Notas de envio da Betel, conferência e divergências.
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-space-sm">
          <a routerLink="/remessas/divergencias"
             class="inline-flex items-center gap-1.5 h-10 px-space-md rounded-lg bg-surface-container-high text-on-surface font-body-sm font-medium hover:bg-surface-container-highest transition-colors">
            <span class="material-symbols-outlined text-[18px]">report</span>
            Divergências
            @if (divergencias() > 0) {
              <span class="inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-error text-on-error text-[10px] font-bold">{{ divergencias() }}</span>
            }
          </a>
          <a routerLink="/remessas/nova"
             class="inline-flex items-center gap-space-xs h-10 px-space-lg rounded-lg bg-primary text-on-primary font-body-sm font-semibold hover:bg-primary-container transition-colors shadow-sm">
            <span class="material-symbols-outlined text-[18px]">add</span>
            Nova remessa
          </a>
        </div>
      </div>

      <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-space-md mb-space-md">
        <div class="flex flex-col gap-1.5">
          <label class="font-caption text-caption text-on-surface-variant uppercase tracking-wider font-semibold">Estado</label>
          <select [value]="estado()" (change)="setEstado($event)"
            class="h-10 px-space-md rounded-lg bg-surface-container-low text-on-surface font-body-sm outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer">
            <option value="">Todas</option>
            <option value="EmTransito">Em trânsito</option>
            <option value="Recebida">Recebida</option>
            <option value="ComDivergencia">Com divergência</option>
            <option value="Cancelada">Cancelada</option>
          </select>
        </div>
        <div class="flex flex-col gap-1.5">
          <label class="font-caption text-caption text-on-surface-variant uppercase tracking-wider font-semibold">De</label>
          <input type="date" [value]="de()" (change)="setDe($event)"
            class="h-10 px-space-md rounded-lg bg-surface-container-low text-on-surface font-numeric-table outline-none focus:ring-2 focus:ring-primary/20" />
        </div>
        <div class="flex flex-col gap-1.5">
          <label class="font-caption text-caption text-on-surface-variant uppercase tracking-wider font-semibold">Até</label>
          <input type="date" [value]="ate()" (change)="setAte($event)"
            class="h-10 px-space-md rounded-lg bg-surface-container-low text-on-surface font-numeric-table outline-none focus:ring-2 focus:ring-primary/20" />
        </div>
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else {
        <div class="bg-surface-container-lowest rounded-xl shadow-sm overflow-x-auto">
          <table class="w-full text-left min-w-[900px]">
            <thead>
              <tr class="bg-surface-container-low text-on-surface-variant font-table-header text-table-header uppercase tracking-wider">
                <th class="py-space-sm px-space-md font-semibold">Número</th>
                <th class="py-space-sm px-space-md font-semibold">Envio / Receção</th>
                <th class="py-space-sm px-space-md font-semibold">Congregação</th>
                <th class="py-space-sm px-space-md font-semibold">Idioma</th>
                <th class="py-space-sm px-space-sm font-semibold text-right">Itens</th>
                <th class="py-space-sm px-space-sm font-semibold text-right">Enviado</th>
                <th class="py-space-sm px-space-sm font-semibold text-right">Recebido</th>
                <th class="py-space-sm px-space-md font-semibold text-center">Estado</th>
                <th class="py-space-sm px-space-md"></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-surface-container font-body-sm text-body-sm">
              @for (r of remessas(); track r.id) {
                <tr class="hover:bg-surface-container-low/60 transition-colors">
                  <td class="py-space-sm px-space-md">
                    <a [routerLink]="['/remessas', r.id]" class="font-numeric-table font-semibold text-primary hover:underline">
                      {{ r.numero }}
                    </a>
                    @if (r.diasEmTransito > 0) {
                      <div class="font-caption text-caption text-on-surface-variant">{{ r.diasEmTransito }} dias em trânsito</div>
                    }
                  </td>
                  <td class="py-space-sm px-space-md font-numeric-table text-numeric-table text-on-surface-variant">
                    <div>{{ formatDate(r.dataEnvio) }}</div>
                    @if (r.dataRececao) {
                      <div class="text-secondary">{{ formatDate(r.dataRececao) }}</div>
                    }
                  </td>
                  <td class="py-space-sm px-space-md">{{ r.congregacaoNome }}</td>
                  <td class="py-space-sm px-space-md text-on-surface-variant">{{ r.idiomaNome || '—' }}</td>
                  <td class="py-space-sm px-space-sm text-right font-numeric-table">{{ r.totalItens }}</td>
                  <td class="py-space-sm px-space-sm text-right font-numeric-table">{{ r.totalEnviado }}</td>
                  <td class="py-space-sm px-space-sm text-right font-numeric-table">{{ r.totalRecebido }}</td>
                  <td class="py-space-sm px-space-md text-center">
                    <span [class]="estadoClass(r.estado)">{{ estadoLabel(r.estado) }}</span>
                    @if (r.divergenciasAbertas > 0) {
                      <div class="font-caption text-caption text-error mt-1">{{ r.divergenciasAbertas }} em aberto</div>
                    }
                  </td>
                  <td class="py-space-sm px-space-md text-right">
                    <a [routerLink]="['/remessas', r.id]"
                       class="w-8 h-8 inline-flex items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-high hover:text-primary transition-colors">
                      <span class="material-symbols-outlined text-[18px]">chevron_right</span>
                    </a>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="9" class="py-12 text-center font-body-md text-outline">Sem remessas registadas.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `
})
export class RemessasListComponent {
  private service = inject(RemessaService);
  private notify = inject(NotificationService);

  remessas = signal<RemessaResumo[]>([]);
  divergencias = signal(0);
  loading = signal(true);
  estado = signal('');
  de = signal('');
  ate = signal('');

  constructor() {
    this.load();
  }

  load() {
    this.loading.set(true);
    this.service.getAll({
      estado: this.estado() || undefined,
      de: this.de() || undefined,
      ate: this.ate() || undefined,
      incluirCanceladas: true
    }).subscribe({
      next: (data) => {
        this.remessas.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.notify.error('Erro ao carregar as remessas');
        this.loading.set(false);
      }
    });

    this.service.getDivergencias().subscribe({
      next: (d) => this.divergencias.set(d.length),
    });
  }

  setEstado(event: Event) {
    this.estado.set((event.target as HTMLSelectElement).value);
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
