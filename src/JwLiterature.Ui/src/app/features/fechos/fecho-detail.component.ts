import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FechoService, Fecho, FechoItem, EstadoFecho, FechoItemUpdate } from '../../core/services/fecho.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { CancelDialogComponent } from '../../shared/components/cancel-dialog.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { formatDateToPT, todayIso } from '../../shared/utils/date.utils';

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'
];

@Component({
  selector: 'app-fecho-detail',
  standalone: true,
  imports: [RouterLink, LoadingSpinnerComponent, CancelDialogComponent, ModalComponent],
  template: `
    <div class="max-w-7xl mx-auto w-full pb-space-xl">
      <nav class="flex items-center gap-space-xs font-caption text-caption text-on-surface-variant mb-space-md">
        <a routerLink="/fechos" class="hover:text-primary transition-colors flex items-center gap-1">
          <span class="material-symbols-outlined text-[15px]">event_available</span>
          Fechos
        </a>
        <span class="material-symbols-outlined text-[13px] text-outline">chevron_right</span>
        <span class="text-on-surface font-semibold">{{ fecho()?.idiomaNome ?? 'Fecho' }}</span>
      </nav>

      @if (loading()) {
        <app-loading-spinner />
      } @else if (fecho(); as f) {
        <div class="flex flex-col lg:flex-row lg:items-start justify-between gap-space-md mb-space-lg">
          <div>
            <div class="flex items-center gap-space-sm flex-wrap">
              <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">
                {{ f.idiomaNome }} — {{ mesLabel(f.mes) }} / {{ f.ano }}
              </h1>
              <span [class]="estadoClass(f.estado)">{{ estadoLabel(f.estado) }}</span>
            </div>
            <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">
              Prazo: {{ formatDate(f.prazo) }} · {{ prazoTexto(f) }}
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-space-sm">
            @if (f.estado === 'EmPreparacao') {
              <button (click)="recalcular()" [disabled]="busy()"
                class="inline-flex items-center gap-1.5 h-10 px-space-md rounded-lg bg-surface-container-high text-on-surface font-body-sm text-body-sm font-medium hover:bg-surface-container-highest transition-colors disabled:opacity-50">
                <span class="material-symbols-outlined text-[18px]">refresh</span>
                Recalcular
              </button>
              <button (click)="marcarPronto()" [disabled]="busy()"
                class="inline-flex items-center gap-1.5 h-10 px-space-md rounded-lg bg-primary text-on-primary font-body-sm text-body-sm font-semibold hover:bg-primary-container transition-colors disabled:opacity-50">
                <span class="material-symbols-outlined text-[18px]">task_alt</span>
                Marcar pronto
              </button>
            }
            @if (f.estado === 'Pronto') {
              <button (click)="enviarOpen.set(true)" [disabled]="busy()"
                class="inline-flex items-center gap-1.5 h-10 px-space-md rounded-lg bg-primary text-on-primary font-body-sm text-body-sm font-semibold hover:bg-primary-container transition-colors disabled:opacity-50">
                <span class="material-symbols-outlined text-[18px]">send</span>
                Registar envio
              </button>
            }
            @if (f.estado === 'Pronto' || f.estado === 'Enviado') {
              <button (click)="reabrirOpen.set(true)" [disabled]="busy()"
                class="inline-flex items-center gap-1.5 h-10 px-space-md rounded-lg bg-surface-container-high text-on-surface font-body-sm text-body-sm font-medium hover:bg-surface-container-highest transition-colors disabled:opacity-50">
                <span class="material-symbols-outlined text-[18px]">undo</span>
                Reabrir
              </button>
              <a [routerLink]="['/fechos', f.id, 'imprimir']" target="_blank"
                 class="inline-flex items-center gap-1.5 h-10 px-space-md rounded-lg bg-surface-container-high text-on-surface font-body-sm text-body-sm font-medium hover:bg-surface-container-highest transition-colors">
                <span class="material-symbols-outlined text-[18px]">print</span>
                S-28
              </a>
            }
            @if (f.estado !== 'Enviado') {
              <button (click)="cancelarOpen.set(true)" [disabled]="busy()"
                class="inline-flex items-center gap-1.5 h-10 px-space-md rounded-lg text-error font-body-sm text-body-sm font-medium hover:bg-error-container/40 transition-colors disabled:opacity-50">
                <span class="material-symbols-outlined text-[18px]">delete</span>
                Cancelar
              </button>
            }
          </div>
        </div>

        @if (f.observacoes) {
          <div class="mb-space-md p-space-md rounded-lg bg-surface-container-low border-l-4 border-primary text-on-surface-variant font-body-sm text-body-sm whitespace-pre-line">
            {{ f.observacoes }}
          </div>
        }

        <div class="grid grid-cols-2 lg:grid-cols-4 gap-space-md mb-space-md">
          <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
            <div class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Itens</div>
            <div class="font-headline-lg text-headline-lg font-bold text-on-surface">{{ f.totais.stockAtual }}</div>
            <div class="font-caption text-caption text-on-surface-variant">stock atual total</div>
          </div>
          <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
            <div class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Recebido</div>
            <div class="font-headline-lg text-headline-lg font-bold text-secondary">+{{ f.totais.recebido }}</div>
            <div class="font-caption text-caption text-on-surface-variant">no mês</div>
          </div>
          <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
            <div class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Saídas registadas</div>
            <div class="font-headline-lg text-headline-lg font-bold text-on-surface">{{ f.totais.saidasRegistadas }}</div>
            <div class="font-caption text-caption text-on-surface-variant">publicadores + cedências</div>
          </div>
          <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
            <div class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Divergência</div>
            <div class="font-headline-lg text-headline-lg font-bold"
                 [class.text-error]="f.totais.divergencia !== 0"
                 [class.text-on-surface]="f.totais.divergencia === 0">{{ f.totais.divergencia }}</div>
            <div class="font-caption text-caption text-on-surface-variant">oficial − registada</div>
          </div>
        </div>

        <div class="bg-surface-container-lowest rounded-xl shadow-sm p-space-md mb-space-md flex items-center gap-space-md">
          <div class="flex-1">
            <div class="flex items-center justify-between font-caption text-caption text-on-surface-variant mb-1">
              <span>{{ concluidos() }} de {{ f.itens.length }} itens concluídos</span>
              <span>{{ percentagem() }}%</span>
            </div>
            <div class="w-full h-2 rounded-full bg-surface-container-high overflow-hidden">
              <div class="h-full bg-primary transition-all" [style.width.%]="percentagem()"></div>
            </div>
          </div>
          <span class="font-caption text-caption text-on-surface-variant">
            Ajustes do mês: <strong class="text-on-surface">{{ f.totais.ajustes }}</strong>
          </span>
        </div>

        <div class="bg-surface-container-lowest rounded-xl shadow-sm overflow-x-auto">
          <table class="w-full text-left min-w-[1250px]">
            <thead>
              <tr class="bg-surface-container-low text-on-surface-variant font-table-header text-table-header uppercase tracking-wider">
                <th class="py-space-sm px-space-md font-semibold">Item</th>
                <th class="py-space-sm px-space-sm font-semibold text-right">Stock ant.</th>
                <th class="py-space-sm px-space-sm font-semibold text-right">Recebido</th>
                <th class="py-space-sm px-space-sm font-semibold text-right">Ajustes</th>
                <th class="py-space-sm px-space-sm font-semibold text-right">Stock atual</th>
                <th class="py-space-sm px-space-sm font-semibold text-right">Balcão</th>
                <th class="py-space-sm px-space-sm font-semibold text-right">Depósito</th>
                <th class="py-space-sm px-space-sm font-semibold text-right">Saídas reg.</th>
                <th class="py-space-sm px-space-sm font-semibold text-right">Saídas of.</th>
                <th class="py-space-sm px-space-sm font-semibold text-right">Div.</th>
                <th class="py-space-sm px-space-sm font-semibold text-center">Concl.</th>
                <th class="py-space-sm px-space-md font-semibold">Observações</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-surface-container font-body-sm text-body-sm">
              @for (item of f.itens; track item.id) {
                <tr [class.bg-error-container/20]="item.divergencia !== 0 && item.concluido">
                  <td class="py-space-sm px-space-md">
                    <div class="flex flex-col">
                      <span class="font-medium text-on-surface">{{ item.publicacaoNome }}</span>
                      <span class="font-caption text-caption text-on-surface-variant">
                        {{ item.categoriaNome || 'Sem categoria' }}
                        {{ item.codigo ? ' · ' + item.codigo : '' }}
                        {{ item.simbolo ? ' · ' + item.simbolo : '' }}
                      </span>
                    </div>
                  </td>
                  <td class="py-space-sm px-space-sm text-right font-numeric-table">{{ item.stockAnterior }}</td>
                  <td class="py-space-sm px-space-sm text-right font-numeric-table text-secondary">+{{ item.recebido }}</td>
                  <td class="py-space-sm px-space-sm text-right font-numeric-table" [class.text-error]="item.ajustes < 0">{{ item.ajustes }}</td>
                  <td class="py-space-sm px-space-sm text-right">
                    <input type="number" min="0" [value]="item.stockAtual" [disabled]="!editavel()"
                      (change)="setStock(item, $event)"
                      [title]="item.stockAtualEditado ? 'Valor confirmado manualmente' : 'Valor calculado'"
                      class="w-20 text-right rounded px-2 py-1 font-numeric-table outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-70"
                      [class.bg-primary-container]="item.stockAtualEditado"
                      [class.bg-surface-container-low]="!item.stockAtualEditado" />
                  </td>
                  <td class="py-space-sm px-space-sm text-right font-numeric-table">{{ item.saldoBalcao }}</td>
                  <td class="py-space-sm px-space-sm text-right font-numeric-table"
                      [class.text-error]="item.saldoDeposito < 0">{{ item.saldoDeposito }}</td>
                  <td class="py-space-sm px-space-sm text-right font-numeric-table">{{ item.saidasRegistadas }}</td>
                  <td class="py-space-sm px-space-sm text-right font-numeric-table">{{ item.saidasOficiais }}</td>
                  <td class="py-space-sm px-space-sm text-right">
                    <span class="inline-flex items-center justify-end px-2 py-0.5 rounded font-numeric-badge text-numeric-badge font-semibold"
                          [class.bg-error-container]="item.divergencia !== 0"
                          [class.text-error]="item.divergencia !== 0"
                          [class.bg-surface-container-high]="item.divergencia === 0"
                          [class.text-on-surface-variant]="item.divergencia === 0">
                      {{ item.divergencia }}
                    </span>
                  </td>
                  <td class="py-space-sm px-space-sm text-center">
                    <input type="checkbox" [checked]="item.concluido" [disabled]="!editavel()"
                      (change)="setConcluido(item, $event)"
                      class="w-4 h-4 accent-[var(--color-primary)]" />
                  </td>
                  <td class="py-space-sm px-space-md">
                    <input type="text" [value]="item.observacoes ?? ''" [disabled]="!editavel()"
                      (change)="setObservacoes(item, $event)"
                      placeholder="Nota (obrigatória se houver divergência)"
                      class="w-full bg-surface-container-low rounded px-2 py-1 font-body-sm outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-70" />
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="12" class="py-10 text-center font-body-md text-outline">
                    Sem itens para este idioma.
                  </td>
                </tr>
              }
            </tbody>
            <tfoot>
              <tr class="bg-surface-container-low font-numeric-table text-numeric-table font-semibold text-on-surface">
                <td class="py-space-sm px-space-md">Totais</td>
                <td class="py-space-sm px-space-sm text-right">{{ f.totais.stockAnterior }}</td>
                <td class="py-space-sm px-space-sm text-right">{{ f.totais.recebido }}</td>
                <td class="py-space-sm px-space-sm text-right">{{ f.totais.ajustes }}</td>
                <td class="py-space-sm px-space-sm text-right">{{ f.totais.stockAtual }}</td>
                <td class="py-space-sm px-space-sm text-right">{{ f.totais.saldoBalcao }}</td>
                <td class="py-space-sm px-space-sm text-right">{{ f.totais.saldoDeposito }}</td>
                <td class="py-space-sm px-space-sm text-right">{{ f.totais.saidasRegistadas }}</td>
                <td class="py-space-sm px-space-sm text-right">{{ f.totais.saidasOficiais }}</td>
                <td class="py-space-sm px-space-sm text-right">{{ f.totais.divergencia }}</td>
                <td colspan="2"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      }
    </div>

    @if (enviarOpen()) {
      <app-modal (closeEvent)="enviarOpen.set(false)">
        <div class="flex flex-col gap-space-xs">
          <h2 class="font-headline-lg text-headline-lg text-on-surface">Registar envio no JW Hub</h2>
          <p class="font-body-sm text-body-sm text-on-surface-variant">
            Indique a data em que o relatório foi enviado. Depois disso, o fecho fica imutável.
          </p>
        </div>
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
            Confirmar envio
          </button>
        </div>
      </app-modal>
    }

    @if (reabrirOpen()) {
      <app-cancel-dialog
        titulo="Reabrir fecho"
        mensagem="O fecho volta a preparação para correção. Se já foi enviado, indique o motivo."
        confirmText="Reabrir"
        (confirm)="reabrir($event)"
        (cancel)="reabrirOpen.set(false)" />
    }

    @if (cancelarOpen()) {
      <app-cancel-dialog
        titulo="Cancelar fecho"
        mensagem="O fecho será eliminado. Só é possível enquanto não foi enviado."
        confirmText="Eliminar fecho"
        (confirm)="cancelar($event)"
        (cancel)="cancelarOpen.set(false)" />
    }
  `
})
export class FechoDetailComponent {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(FechoService);
  private notify = inject(NotificationService);

  fecho = signal<Fecho | null>(null);
  loading = signal(true);
  busy = signal(false);
  enviarOpen = signal(false);
  reabrirOpen = signal(false);
  cancelarOpen = signal(false);
  dataEnvio = signal(todayIso());

  editavel = computed(() => this.fecho()?.estado === 'EmPreparacao');
  concluidos = computed(() => this.fecho()?.itens.filter(i => i.concluido).length ?? 0);
  percentagem = computed(() => {
    const total = this.fecho()?.itens.length ?? 0;
    return total > 0 ? Math.round((this.concluidos() / total) * 100) : 0;
  });

  private id = '';

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.router.navigate(['/fechos']);
      return;
    }
    this.id = id;
    this.load();
  }

  load() {
    this.loading.set(true);
    this.service.getById(this.id).subscribe({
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

  setStock(item: FechoItem, event: Event) {
    const stockAtual = Number((event.target as HTMLInputElement).value);
    this.update(item, { stockAtual });
  }

  setConcluido(item: FechoItem, event: Event) {
    const concluido = (event.target as HTMLInputElement).checked;
    this.update(item, { concluido });
  }

  setObservacoes(item: FechoItem, event: Event) {
    const observacoes = (event.target as HTMLInputElement).value;
    this.update(item, { observacoes });
  }

  private update(item: FechoItem, overrides: Partial<FechoItemUpdate>) {
    const f = this.fecho();
    if (!f || !this.editavel()) return;

    const data: FechoItemUpdate = {
      stockAtual: overrides.stockAtual ?? item.stockAtual,
      concluido: overrides.concluido ?? item.concluido,
      observacoes: overrides.observacoes ?? item.observacoes,
    };

    this.busy.set(true);
    this.service.updateItem(f.id, item.id, data).subscribe({
      next: (atualizado) => {
        this.fecho.set(atualizado);
        this.busy.set(false);
      },
      error: (err) => {
        this.busy.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao guardar o item');
        this.load();
      }
    });
  }

  recalcular() {
    const f = this.fecho();
    if (!f) return;
    this.busy.set(true);
    this.service.recalcular(f.id).subscribe({
      next: (atualizado) => {
        this.fecho.set(atualizado);
        this.busy.set(false);
        this.notify.success('Valores recalculados');
      },
      error: (err) => {
        this.busy.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao recalcular');
      }
    });
  }

  marcarPronto() {
    const f = this.fecho();
    if (!f) return;
    this.busy.set(true);
    this.service.marcarPronto(f.id).subscribe({
      next: (atualizado) => {
        this.fecho.set(atualizado);
        this.busy.set(false);
        this.notify.success('Fecho marcado como pronto');
      },
      error: (err) => {
        this.busy.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao marcar como pronto');
      }
    });
  }

  enviar() {
    const f = this.fecho();
    if (!f) return;
    this.busy.set(true);
    this.service.enviar(f.id, this.dataEnvio()).subscribe({
      next: (atualizado) => {
        this.fecho.set(atualizado);
        this.enviarOpen.set(false);
        this.busy.set(false);
        this.notify.success('Envio registado');
      },
      error: (err) => {
        this.busy.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao registar o envio');
      }
    });
  }

  reabrir(motivo: string) {
    const f = this.fecho();
    if (!f) return;
    this.busy.set(true);
    this.service.reabrir(f.id, motivo).subscribe({
      next: (atualizado) => {
        this.fecho.set(atualizado);
        this.reabrirOpen.set(false);
        this.busy.set(false);
        this.notify.success('Fecho reaberto');
      },
      error: (err) => {
        this.busy.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao reabrir');
      }
    });
  }

  cancelar(motivo: string) {
    const f = this.fecho();
    if (!f) return;
    this.busy.set(true);
    this.service.cancelar(f.id, motivo).subscribe({
      next: () => {
        this.busy.set(false);
        this.notify.success('Fecho eliminado');
        this.router.navigate(['/fechos']);
      },
      error: (err) => {
        this.busy.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao cancelar o fecho');
      }
    });
  }

  mesLabel(mes: number): string {
    return MESES[mes - 1] ?? String(mes);
  }

  prazoTexto(f: Fecho): string {
    if (f.estado === 'Enviado') return `Enviado em ${this.formatDate(f.dataEnvio)}`;
    if (f.diasAtePrazo < 0) return `Atrasado ${Math.abs(f.diasAtePrazo)} dias`;
    if (f.diasAtePrazo === 0) return 'Vence hoje';
    return `Faltam ${f.diasAtePrazo} dias`;
  }

  estadoLabel(estado: EstadoFecho): string {
    switch (estado) {
      case 'EmPreparacao': return 'Em preparação';
      case 'Pronto': return 'Pronto';
      case 'Enviado': return 'Enviado';
      case 'Cancelado': return 'Cancelado';
    }
  }

  estadoClass(estado: EstadoFecho): string {
    const base = 'inline-flex items-center px-space-sm py-0.5 rounded-full font-caption text-caption font-semibold ';
    switch (estado) {
      case 'Pronto': return base + 'bg-secondary-container text-on-secondary-container';
      case 'Enviado': return base + 'bg-primary-container/50 text-on-primary-container';
      case 'Cancelado': return base + 'bg-error-container text-on-error-container';
      default: return base + 'bg-surface-container-high text-on-surface-variant';
    }
  }

  formatDate(iso: string | null): string {
    if (!iso) return '—';
    return formatDateToPT(iso);
  }
}
