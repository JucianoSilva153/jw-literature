import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FechoService, Fecho, FechoItem } from '../../core/services/fecho.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { formatDateToPT } from '../../shared/utils/date.utils';

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'
];

@Component({
  selector: 'app-fecho-print',
  standalone: true,
  imports: [RouterLink, LoadingSpinnerComponent],
  styles: [`
    @media print {
      @page { size: A4 portrait; margin: 12mm; }
      body { background: white; }
    }
  `],
  template: `
    <div data-theme="light" class="min-h-screen bg-surface-container-lowest text-on-surface">
    <div class="max-w-4xl mx-auto w-full p-6 print:p-0">
      <div class="flex items-center justify-between gap-space-md mb-space-lg print:hidden">
        <a routerLink="/fechos" class="inline-flex items-center gap-1 text-on-surface-variant hover:text-link font-body-sm">
          <span class="material-symbols-outlined text-[18px]">arrow_back</span>
          Voltar aos fechos
        </a>
        <button (click)="imprimir()"
          class="inline-flex items-center gap-1.5 h-10 px-space-lg rounded-lg bg-primary text-on-primary font-body-sm font-semibold hover:bg-primary-container transition-colors">
          <span class="material-symbols-outlined text-[18px]">print</span>
          Imprimir
        </button>
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else if (fecho(); as f) {
        <div class="text-center mb-6">
          <h1 class="font-headline-md text-headline-md font-bold uppercase tracking-wide text-on-surface">
            Movimento Mensal de Publicações (S-28)
          </h1>
          <div class="mt-2 text-sm text-on-surface-variant grid grid-cols-2 gap-x-8 gap-y-1 text-left max-w-2xl mx-auto">
            <div><strong>Idioma:</strong> {{ f.idiomaNome }}</div>
            <div><strong>Mês/Ano:</strong> {{ mesLabel(f.mes) }} / {{ f.ano }}</div>
            <div><strong>Data de emissão:</strong> {{ hoje }}</div>
            <div><strong>Estado:</strong> {{ estadoLabel(f.estado) }}</div>
          </div>
        </div>

        <table class="w-full border-collapse text-sm">
          <thead>
            <tr class="border-y border-on-surface/40">
              <th class="text-left py-1.5 pr-2 font-semibold">Publicação</th>
              <th class="text-right py-1.5 px-2 font-semibold whitespace-nowrap">Estoque anterior</th>
              <th class="text-right py-1.5 px-2 font-semibold">Recebido</th>
              <th class="text-right py-1.5 px-2 font-semibold">Estoque atual</th>
              <th class="text-right py-1.5 pl-2 font-semibold">Movimento</th>
            </tr>
          </thead>
          <tbody>
            @for (grupo of grupos(); track grupo.categoria) {
              <tr>
                <td colspan="5" class="pt-3 pb-1 font-semibold text-on-surface uppercase tracking-wide text-xs">
                  {{ grupo.categoria }}
                </td>
              </tr>
              @for (item of grupo.itens; track item.id) {
                <tr class="border-b border-outline-variant/40">
                  <td class="py-1 pr-2">
                    {{ item.publicacaoNome }}
                    @if (item.codigo) { <span class="text-on-surface-variant">({{ item.codigo }})</span> }
                  </td>
                  <td class="text-right py-1 px-2">{{ item.stockAnterior }}</td>
                  <td class="text-right py-1 px-2">{{ item.recebido }}</td>
                  <td class="text-right py-1 px-2">{{ item.stockAtual }}</td>
                  <td class="text-right py-1 pl-2">{{ item.saidasOficiais }}</td>
                </tr>
              }
            }
          </tbody>
          <tfoot>
            <tr class="border-t-2 border-on-surface/60 font-semibold">
              <td class="py-2 pr-2">Totais</td>
              <td class="text-right py-2 px-2">{{ f.totais.stockAnterior }}</td>
              <td class="text-right py-2 px-2">{{ f.totais.recebido }}</td>
              <td class="text-right py-2 px-2">{{ f.totais.stockAtual }}</td>
              <td class="text-right py-2 pl-2">{{ f.totais.saidasOficiais }}</td>
            </tr>
          </tfoot>
        </table>

        <div class="mt-10 grid grid-cols-2 gap-10 text-sm">
          <div>
            <div class="border-t border-on-surface/60 pt-1">Servo de publicações</div>
          </div>
          <div>
            <div class="border-t border-on-surface/60 pt-1">Superintendente de serviço</div>
          </div>
        </div>

        <p class="mt-6 text-xs text-on-surface-variant">
          Documento gerado pela aplicação. O relatório oficial deve ser submetido no JW Hub.
        </p>
      }
    </div>
    </div>
  `
})
export class FechoPrintComponent {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(FechoService);
  private notify = inject(NotificationService);

  fecho = signal<Fecho | null>(null);
  loading = signal(true);
  hoje = formatDateToPT(new Date());

  grupos = computed(() => {
    const f = this.fecho();
    if (!f) return [];

    const map = new Map<string, FechoItem[]>();
    for (const item of f.itens) {
      const categoria = item.categoriaNome || 'Sem categoria';
      if (!map.has(categoria)) map.set(categoria, []);
      map.get(categoria)!.push(item);
    }

    return Array.from(map, ([categoria, itens]) => ({ categoria, itens }));
  });

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.router.navigate(['/fechos']);
      return;
    }

    this.service.getById(id).subscribe({
      next: (f) => {
        this.fecho.set(f);
        this.loading.set(false);
      },
      error: () => {
        this.notify.error('Erro ao carregar o fecho');
        this.loading.set(false);
      }
    });
  }

  imprimir() {
    window.print();
  }

  mesLabel(mes: number): string {
    return MESES[mes - 1] ?? String(mes);
  }

  estadoLabel(estado: string): string {
    switch (estado) {
      case 'EmPreparacao': return 'Em preparação';
      case 'Pronto': return 'Pronto';
      case 'Enviado': return 'Enviado';
      default: return estado;
    }
  }
}
