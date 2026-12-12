import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RemessaService, Divergencia, TipoDivergencia } from '../../core/services/remessa.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { CancelDialogComponent } from '../../shared/components/cancel-dialog.component';

@Component({
  selector: 'app-divergencias-list',
  standalone: true,
  imports: [RouterLink, LoadingSpinnerComponent, CancelDialogComponent],
  template: `
    <div class="max-w-6xl mx-auto w-full pb-space-xl">
      <nav class="flex items-center gap-space-xs font-caption text-caption text-on-surface-variant mb-space-md">
        <a routerLink="/remessas" class="hover:text-primary transition-colors flex items-center gap-1">
          <span class="material-symbols-outlined text-[15px]">local_shipping</span>
          Remessas
        </a>
        <span class="material-symbols-outlined text-[13px] text-outline">chevron_right</span>
        <span class="text-on-surface font-semibold">Divergências</span>
      </nav>

      <div class="mb-space-lg">
        <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">Divergências abertas</h1>
        <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">
          Faltas, danos e quantidades a mais. Contacte o Departamento de Expedição antes de devolver itens.
        </p>
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else {
        <div class="bg-surface-container-lowest rounded-xl shadow-sm overflow-x-auto">
          <table class="w-full text-left min-w-[900px]">
            <thead>
              <tr class="bg-surface-container-low text-on-surface-variant font-table-header text-table-header uppercase tracking-wider">
                <th class="py-space-sm px-space-md font-semibold">Remessa</th>
                <th class="py-space-sm px-space-md font-semibold">Publicação</th>
                <th class="py-space-sm px-space-sm font-semibold">Tipo</th>
                <th class="py-space-sm px-space-sm font-semibold text-right">Enviada</th>
                <th class="py-space-sm px-space-sm font-semibold text-right">Recebida</th>
                <th class="py-space-sm px-space-sm font-semibold text-right">Dias</th>
                <th class="py-space-sm px-space-md font-semibold">Observação</th>
                <th class="py-space-sm px-space-md"></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-surface-container font-body-sm text-body-sm">
              @for (d of divergencias(); track d.itemId) {
                <tr class="hover:bg-surface-container-low/60 transition-colors">
                  <td class="py-space-sm px-space-md">
                    <a [routerLink]="['/remessas', d.remessaId]" class="font-numeric-table font-semibold text-primary hover:underline">
                      {{ d.remessaNumero }}
                    </a>
                  </td>
                  <td class="py-space-sm px-space-md">{{ d.publicacaoNome }}</td>
                  <td class="py-space-sm px-space-sm">
                    <span [class]="tipoClass(d.divergencia)">{{ tipoLabel(d.divergencia) }}</span>
                  </td>
                  <td class="py-space-sm px-space-sm text-right font-numeric-table">{{ d.quantidadeEnviada }}</td>
                  <td class="py-space-sm px-space-sm text-right font-numeric-table">{{ d.quantidadeRecebida }}</td>
                  <td class="py-space-sm px-space-sm text-right font-numeric-table"
                      [class.text-error]="d.diasEmAberto > 7">{{ d.diasEmAberto }}</td>
                  <td class="py-space-sm px-space-md text-on-surface-variant">{{ d.observacao || '—' }}</td>
                  <td class="py-space-sm px-space-md text-right">
                    <button (click)="resolverTarget.set(d)"
                      class="inline-flex items-center gap-1 px-space-sm py-1 rounded bg-surface-container hover:bg-primary hover:text-on-primary text-on-surface font-body-sm font-medium transition-colors">
                      <span class="material-symbols-outlined text-[16px]">check</span>
                      Resolver
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="8" class="py-12 text-center">
                    <div class="flex flex-col items-center gap-1 text-on-surface-variant">
                      <span class="material-symbols-outlined text-[32px] text-primary">verified</span>
                      <span class="font-body-md">Sem divergências abertas.</span>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>

    @if (resolverTarget(); as d) {
      <app-cancel-dialog
        titulo="Resolver divergência"
        mensagem="Registe o que foi feito (ex.: reenvio pedido à Betel, item devolvido, correção de contagem)."
        confirmText="Marcar resolvida"
        (confirm)="resolver(d, $event)"
        (cancel)="resolverTarget.set(null)" />
    }
  `
})
export class DivergenciasListComponent {
  private service = inject(RemessaService);
  private notify = inject(NotificationService);

  divergencias = signal<Divergencia[]>([]);
  loading = signal(true);
  resolverTarget = signal<Divergencia | null>(null);

  constructor() {
    this.load();
  }

  load() {
    this.loading.set(true);
    this.service.getDivergencias().subscribe({
      next: (data) => {
        this.divergencias.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.notify.error('Erro ao carregar as divergências');
        this.loading.set(false);
      }
    });
  }

  resolver(d: Divergencia, nota: string) {
    this.service.resolver(d.itemId, nota).subscribe({
      next: () => {
        this.notify.success('Divergência resolvida');
        this.resolverTarget.set(null);
        this.load();
      },
      error: (err) => {
        this.notify.error(err?.error?.error ?? 'Erro ao resolver a divergência');
        this.resolverTarget.set(null);
      }
    });
  }

  tipoLabel(tipo: TipoDivergencia): string {
    switch (tipo) {
      case 'Falta': return 'Falta';
      case 'Danificado': return 'Danificado';
      case 'QuantidadeAMais': return 'A mais';
      default: return 'Nenhuma';
    }
  }

  tipoClass(tipo: TipoDivergencia): string {
    const base = 'inline-flex items-center px-space-sm py-0.5 rounded-full font-caption text-caption font-semibold ';
    switch (tipo) {
      case 'Falta': return base + 'bg-error-container text-on-error-container';
      case 'Danificado': return base + 'bg-amber-100 text-amber-800';
      case 'QuantidadeAMais': return base + 'bg-secondary-container text-on-secondary-container';
      default: return base + 'bg-surface-container-high text-on-surface-variant';
    }
  }
}
