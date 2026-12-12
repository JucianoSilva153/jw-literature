import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Router } from '@angular/router';
import { FechoService, FechoResumo, EstadoFecho } from '../../core/services/fecho.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { formatDateToPT } from '../../shared/utils/date.utils';

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'
];

@Component({
  selector: 'app-fechos-list',
  standalone: true,
  imports: [RouterLink, LoadingSpinnerComponent],
  template: `
    <div class="max-w-6xl mx-auto w-full pb-space-xl">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-space-md mb-space-lg">
        <div>
          <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">Fechos Mensais</h1>
          <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">
            Inventário mensal por idioma. Relatório a enviar no JW Hub até ao dia 10.
          </p>
        </div>
        <div class="flex items-center gap-space-sm">
          <select [value]="mes()" (change)="setMes($event)"
            class="h-10 px-space-md rounded-lg bg-surface-container-lowest text-on-surface font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-sm cursor-pointer">
            @for (m of meses; track m.valor) {
              <option [value]="m.valor">{{ m.label }}</option>
            }
          </select>
          <select [value]="ano()" (change)="setAno($event)"
            class="h-10 px-space-md rounded-lg bg-surface-container-lowest text-on-surface font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-sm cursor-pointer">
            @for (a of anos; track a) {
              <option [value]="a">{{ a }}</option>
            }
          </select>
        </div>
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else {
        <div class="flex flex-wrap items-center gap-space-sm mb-space-md">
          <span class="inline-flex items-center gap-1.5 px-space-sm py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-caption text-caption">
            <span class="w-1.5 h-1.5 rounded-full bg-primary"></span>
            {{ prontos() }}/{{ resumos().length }} prontos
          </span>
          <span class="inline-flex items-center gap-1.5 px-space-sm py-0.5 rounded-full bg-primary-container/40 text-on-primary-container font-caption text-caption">
            <span class="w-1.5 h-1.5 rounded-full bg-primary"></span>
            {{ enviados() }}/{{ resumos().length }} enviados
          </span>
          <span class="font-caption text-caption text-on-surface-variant">
            Prazo: {{ formatDate(resumos()[0]?.prazo ?? '') }}
          </span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-gutter">
          @for (r of resumos(); track r.idiomaId) {
            <div class="bg-surface-container-lowest rounded-xl shadow-sm p-space-lg flex flex-col gap-space-md">
              <div class="flex items-start justify-between gap-space-sm">
                <div class="flex flex-col">
                  <span class="font-headline-sm text-headline-sm text-on-surface">{{ r.idiomaNome }}</span>
                  <span class="font-caption text-caption text-on-surface-variant">{{ mesLabel() }} / {{ r.ano }}</span>
                </div>
                <span [class]="estadoClass(r.estado)">{{ estadoLabel(r.estado) }}</span>
              </div>

              <div class="grid grid-cols-2 gap-space-sm">
                <div class="bg-surface-container-low rounded-lg p-space-sm">
                  <div class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Stock</div>
                  <div class="font-numeric-table text-numeric-table font-semibold text-on-surface">{{ r.totalStock }}</div>
                </div>
                <div class="bg-surface-container-low rounded-lg p-space-sm">
                  <div class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">Divergência</div>
                  <div class="font-numeric-table text-numeric-table font-semibold"
                       [class.text-error]="r.totalDivergencia !== 0"
                       [class.text-on-surface]="r.totalDivergencia === 0">
                    {{ r.totalDivergencia }}
                  </div>
                </div>
              </div>

              @if (r.id) {
                <div class="flex items-center justify-between font-caption text-caption text-on-surface-variant">
                  <span>{{ r.itensConcluidos }}/{{ r.totalItens }} itens concluídos</span>
                  <span [class.text-error]="r.estado !== 'Enviado' && r.diasAtePrazo < 0"
                        [class.text-amber-700]="r.estado !== 'Enviado' && r.diasAtePrazo >= 0 && r.diasAtePrazo <= 3">
                    {{ prazoTexto(r) }}
                  </span>
                </div>
                <div class="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                  <div class="h-full bg-primary transition-all"
                       [style.width.%]="r.totalItens > 0 ? (r.itensConcluidos / r.totalItens) * 100 : 0"></div>
                </div>
              } @else {
                <p class="font-caption text-caption text-on-surface-variant">{{ prazoTexto(r) }}</p>
              }

              <div class="flex items-center gap-space-sm mt-auto">
                @if (r.id) {
                  <a [routerLink]="['/fechos', r.id]"
                     class="flex-1 inline-flex items-center justify-center gap-space-xs h-10 rounded-lg bg-primary text-on-primary font-body-md text-body-md font-semibold hover:bg-primary-container transition-colors">
                    <span class="material-symbols-outlined text-[18px]">{{ r.estado === 'Enviado' ? 'visibility' : 'edit' }}</span>
                    {{ r.estado === 'Enviado' ? 'Ver fecho' : 'Abrir fecho' }}
                  </a>
                  @if (r.estado === 'Pronto' || r.estado === 'Enviado') {
                    <a [routerLink]="['/fechos', r.id, 'imprimir']" target="_blank"
                       class="w-10 h-10 inline-flex items-center justify-center rounded-lg bg-surface-container-high text-on-surface hover:bg-surface-container-highest transition-colors"
                       title="Imprimir S-28">
                      <span class="material-symbols-outlined text-[18px]">print</span>
                    </a>
                  }
                } @else {
                  <button (click)="criar(r)"
                          [disabled]="creating() === r.idiomaId"
                          class="flex-1 inline-flex items-center justify-center gap-space-xs h-10 rounded-lg bg-surface-container-high text-on-surface font-body-md text-body-md font-semibold hover:bg-surface-container-highest transition-colors disabled:opacity-50">
                    <span class="material-symbols-outlined text-[18px]">add</span>
                    {{ creating() === r.idiomaId ? 'A criar...' : 'Criar fecho' }}
                  </button>
                }
              </div>
            </div>
          }
        </div>
      }
    </div>
  `
})
export class FechosListComponent {
  private service = inject(FechoService);
  private router = inject(Router);
  private notify = inject(NotificationService);

  readonly meses = MESES.map((label, i) => ({ valor: i + 1, label }));
  readonly anos = Array.from({ length: 4 }, (_, i) => new Date().getFullYear() - i);

  resumos = signal<FechoResumo[]>([]);
  loading = signal(true);
  creating = signal<string | null>(null);

  private agora = new Date();
  ano = signal(new Date(this.agora.getFullYear(), this.agora.getMonth() - 1, 1).getFullYear());
  mes = signal(new Date(this.agora.getFullYear(), this.agora.getMonth() - 1, 1).getMonth() + 1);

  constructor() {
    this.load();
  }

  load() {
    this.loading.set(true);
    this.service.getResumo(this.ano(), this.mes()).subscribe({
      next: (data) => {
        this.resumos.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.notify.error('Erro ao carregar os fechos');
        this.loading.set(false);
      }
    });
  }

  setAno(event: Event) {
    this.ano.set(Number((event.target as HTMLSelectElement).value));
    this.load();
  }

  setMes(event: Event) {
    this.mes.set(Number((event.target as HTMLSelectElement).value));
    this.load();
  }

  mesLabel(): string {
    return MESES[this.mes() - 1];
  }

  prontos(): number {
    return this.resumos().filter(r => r.estado === 'Pronto' || r.estado === 'Enviado').length;
  }

  enviados(): number {
    return this.resumos().filter(r => r.estado === 'Enviado').length;
  }

  criar(r: FechoResumo) {
    this.creating.set(r.idiomaId);
    this.service.create(this.ano(), this.mes(), r.idiomaId).subscribe({
      next: (fecho) => {
        this.creating.set(null);
        this.router.navigate(['/fechos', fecho.id]);
      },
      error: (err) => {
        this.creating.set(null);
        this.notify.error(err?.error?.error ?? 'Erro ao criar o fecho');
      }
    });
  }

  prazoTexto(r: FechoResumo): string {
    if (r.estado === 'Enviado') return `Enviado em ${this.formatDate(r.dataEnvio)}`;
    if (r.diasAtePrazo < 0) return `Atrasado ${Math.abs(r.diasAtePrazo)} dias`;
    if (r.diasAtePrazo === 0) return 'Vence hoje';
    return `Faltam ${r.diasAtePrazo} dias`;
  }

  estadoLabel(estado: EstadoFecho | null): string {
    switch (estado) {
      case 'EmPreparacao': return 'Em preparação';
      case 'Pronto': return 'Pronto';
      case 'Enviado': return 'Enviado';
      case 'Cancelado': return 'Cancelado';
      default: return 'Por criar';
    }
  }

  estadoClass(estado: EstadoFecho | null): string {
    const base = 'inline-flex items-center px-space-sm py-0.5 rounded-full font-caption text-caption font-semibold ';
    switch (estado) {
      case 'Pronto': return base + 'bg-secondary-container text-on-secondary-container';
      case 'Enviado': return base + 'bg-primary-container/50 text-on-primary-container';
      case 'Cancelado': return base + 'bg-error-container text-on-error-container';
      case 'EmPreparacao': return base + 'bg-surface-container-high text-on-surface-variant';
      default: return base + 'bg-surface-container-highest text-on-surface-variant';
    }
  }

  formatDate(iso: string | null): string {
    if (!iso) return '—';
    return formatDateToPT(iso);
  }
}
