import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EntregaService, ResumoEntrega } from '../../core/services/entrega.service';
import { CongregacaoService, Congregacao } from '../../core/services/congregacao.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

@Component({
  selector: 'app-entregas-resumo',
  standalone: true,
  imports: [RouterLink, LoadingSpinnerComponent],
  styles: [`
    @media print {
      @page { size: A4 portrait; margin: 12mm; }
      body { background: white; }
    }
  `],
  template: `
    <div class="max-w-5xl mx-auto w-full pb-space-xl print:p-0">
      <nav class="flex items-center gap-space-xs font-caption text-caption text-on-surface-variant mb-space-md print:hidden">
        <a routerLink="/entregas" class="hover:text-primary transition-colors flex items-center gap-1">
          <span class="material-symbols-outlined text-[15px]">handshake</span>
          Entregas
        </a>
        <span class="material-symbols-outlined text-[13px] text-outline">chevron_right</span>
        <span class="text-on-surface font-semibold">Resumo por congregação</span>
      </nav>

      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-space-md mb-space-lg print:hidden">
        <div>
          <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">Resumo por congregação</h1>
          <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">Saldo de publicações cedidas e devolvidas.</p>
        </div>
        <div class="flex items-center gap-space-sm">
          <button (click)="exportarCsv()" [disabled]="!resumo()"
            class="inline-flex items-center gap-1.5 h-10 px-space-md rounded-lg bg-surface-container-high text-on-surface font-body-sm font-medium hover:bg-surface-container-highest transition-colors disabled:opacity-40">
            <span class="material-symbols-outlined text-[18px]">download</span>
            CSV
          </button>
          <button (click)="imprimir()" [disabled]="!resumo()"
            class="inline-flex items-center gap-1.5 h-10 px-space-md rounded-lg bg-primary text-on-primary font-body-sm font-semibold hover:bg-primary-container transition-colors disabled:opacity-40">
            <span class="material-symbols-outlined text-[18px]">print</span>
            Imprimir
          </button>
        </div>
      </div>

      <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-space-sm mb-space-md print:hidden">
        <select [value]="congregacaoId()" (change)="setCongregacao($event)"
          class="h-10 px-space-md rounded-lg bg-surface-container-low text-on-surface font-body-sm outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer">
          <option value="">Selecione a congregação...</option>
          @for (c of congregacoes(); track c.id) {
            <option [value]="c.id">{{ c.nome }}</option>
          }
        </select>
        <input type="date" [value]="de()" (change)="setDe($event)"
          class="h-10 px-space-md rounded-lg bg-surface-container-low text-on-surface font-numeric-table outline-none focus:ring-2 focus:ring-primary/20" />
        <input type="date" [value]="ate()" (change)="setAte($event)"
          class="h-10 px-space-md rounded-lg bg-surface-container-low text-on-surface font-numeric-table outline-none focus:ring-2 focus:ring-primary/20" />
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else if (resumo(); as r) {
        <div class="text-center mb-6 hidden print:block">
          <h1 class="font-headline-md text-headline-md font-bold uppercase tracking-wide text-on-surface">
            Resumo de Entregas por Congregação
          </h1>
          <p class="mt-1 text-sm text-on-surface-variant">
            {{ r.congregacaoNome }}
            @if (r.de || r.ate) {
              · {{ r.de ?? '...' }} a {{ r.ate ?? '...' }}
            }
          </p>
        </div>

        <div class="bg-surface-container-lowest rounded-xl shadow-sm overflow-x-auto">
          <table class="w-full text-left min-w-[700px]">
            <thead>
              <tr class="bg-surface-container-low text-on-surface-variant font-table-header text-table-header uppercase tracking-wider">
                <th class="py-space-sm px-space-md font-semibold">Publicação</th>
                <th class="py-space-sm px-space-md font-semibold">Idioma</th>
                <th class="py-space-sm px-space-md font-semibold text-right">Cedido</th>
                <th class="py-space-sm px-space-md font-semibold text-right">Devolvido</th>
                <th class="py-space-sm px-space-md font-semibold text-right">Em posse</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-surface-container font-body-sm">
              @for (item of r.itens; track item.publicacaoId) {
                <tr>
                  <td class="py-space-sm px-space-md">
                    <div class="flex flex-col">
                      <span class="font-medium text-on-surface">{{ item.publicacaoNome }}</span>
                      @if (item.codigo) {
                        <span class="font-caption text-caption text-on-surface-variant">{{ item.codigo }}</span>
                      }
                    </div>
                  </td>
                  <td class="py-space-sm px-space-md text-on-surface-variant">{{ item.idiomaNome || '—' }}</td>
                  <td class="py-space-sm px-space-md text-right font-numeric-table">{{ item.cedido }}</td>
                  <td class="py-space-sm px-space-md text-right font-numeric-table">{{ item.devolvido }}</td>
                  <td class="py-space-sm px-space-md text-right font-numeric-table font-semibold"
                      [class.text-error]="item.emPosse < 0">{{ item.emPosse }}</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="py-10 text-center font-body-md text-outline">Sem movimentos no período.</td>
                </tr>
              }
            </tbody>
            <tfoot>
              <tr class="bg-surface-container-low font-numeric-table font-semibold text-on-surface">
                <td colspan="2" class="py-space-sm px-space-md">Totais</td>
                <td class="py-space-sm px-space-md text-right">{{ totalCedido() }}</td>
                <td class="py-space-sm px-space-md text-right">{{ totalDevolvido() }}</td>
                <td class="py-space-sm px-space-md text-right">{{ totalEmPosse() }}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <p class="mt-3 font-caption text-caption text-on-surface-variant">
          “Em posse” = cedido − devolvido. É uma estimativa de controlo, não um inventário oficial.
        </p>
      } @else {
        <div class="py-12 text-center font-body-md text-outline bg-surface-container-lowest rounded-xl shadow-sm">
          Selecione uma congregação para ver o resumo.
        </div>
      }
    </div>
  `
})
export class EntregasResumoComponent {
  private service = inject(EntregaService);
  private congregacaoService = inject(CongregacaoService);
  private route = inject(ActivatedRoute);
  private notify = inject(NotificationService);

  congregacoes = signal<Congregacao[]>([]);
  resumo = signal<ResumoEntrega | null>(null);
  loading = signal(false);
  congregacaoId = signal('');
  de = signal('');
  ate = signal('');

  constructor() {
    this.congregacaoService.getAll().subscribe(congs => {
      this.congregacoes.set(congs);
      const q = this.route.snapshot.queryParamMap.get('congregacaoId');
      const inicial = q && congs.some(c => c.id === q) ? q : (congs[0]?.id ?? '');
      if (inicial) {
        this.congregacaoId.set(inicial);
        this.load();
      }
    });
  }

  setCongregacao(event: Event) {
    this.congregacaoId.set((event.target as HTMLSelectElement).value);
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

  load() {
    const id = this.congregacaoId();
    if (!id) {
      this.resumo.set(null);
      return;
    }

    this.loading.set(true);
    this.service.getResumo(id, this.de() || undefined, this.ate() || undefined).subscribe({
      next: (r) => {
        this.resumo.set(r);
        this.loading.set(false);
      },
      error: () => {
        this.notify.error('Erro ao carregar o resumo');
        this.loading.set(false);
      }
    });
  }

  totalCedido(): number {
    return this.resumo()?.itens.reduce((s, i) => s + i.cedido, 0) ?? 0;
  }

  totalDevolvido(): number {
    return this.resumo()?.itens.reduce((s, i) => s + i.devolvido, 0) ?? 0;
  }

  totalEmPosse(): number {
    return this.resumo()?.itens.reduce((s, i) => s + i.emPosse, 0) ?? 0;
  }

  imprimir() {
    window.print();
  }

  exportarCsv() {
    const r = this.resumo();
    if (!r) return;

    const linhas = [
      ['Publicação', 'Código', 'Idioma', 'Cedido', 'Devolvido', 'Em posse'],
      ...r.itens.map(i => [
        i.publicacaoNome,
        i.codigo ?? '',
        i.idiomaNome ?? '',
        String(i.cedido),
        String(i.devolvido),
        String(i.emPosse)
      ]),
      ['Totais', '', '', String(this.totalCedido()), String(this.totalDevolvido()), String(this.totalEmPosse())]
    ];

    const csv = linhas
      .map(cols => cols.map(c => `"${c.replace(/"/g, '""')}"`).join(';'))
      .join('\r\n');

    const blob = new Blob(["\ufeff" + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resumo-entregas-${r.congregacaoNome.replace(/\s+/g, '-').toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
